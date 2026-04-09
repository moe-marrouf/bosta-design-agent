import Anthropic from '@anthropic-ai/sdk'
import { SYSTEM_PROMPT } from '@/lib/system-prompt'

export const runtime = 'nodejs'
export const maxDuration = 120 // 2 minutes — long enough for complex designs

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

// Map keywords in the stream to step progress signals
const STEP_KEYWORDS: Array<{ pattern: RegExp; stepId: string }> = [
  { pattern: /\[STEP:parse\]|parsing brief|extract.*requirements/i, stepId: 'parse' },
  { pattern: /\[STEP:components\]|planned composition|component.*plan/i, stepId: 'components' },
  { pattern: /\[STEP:tokens\]|tokens used|mapping.*token/i, stepId: 'tokens' },
  { pattern: /\[STEP:spec\]|## Layout|## Components/i, stepId: 'spec' },
  { pattern: /\[STEP:script\]|```javascript|figma\.createFrame/i, stepId: 'script' },
]

function encodeSSE(data: object): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`)
}

export async function POST(req: Request) {
  // Validate API key is configured
  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: 'ANTHROPIC_API_KEY is not set. See .env.example.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }

  let body: {
    prd: string
    screenType: string
    breakpoint: string
    mode: string
    direction: string
  }

  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const { prd, screenType, breakpoint, mode, direction } = body

  if (!prd?.trim()) {
    return new Response(JSON.stringify({ error: 'PRD content is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Build the user message from inputs
  const userMessage = `Design brief:

${prd.trim()}

---
Configuration:
- Screen type: ${screenType}
- Breakpoint: ${breakpoint}
- Mode: ${mode}
- Direction: ${direction}

Follow the workflow exactly: parse brief → component composition plan → full design spec markdown → Figma plugin script. Output everything. Ship it.`

  const completedSteps = new Set<string>()

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        try {
          controller.enqueue(encodeSSE(data))
        } catch {
          // Controller may be closed
        }
      }

      try {
        // Kick off parse step immediately
        send({ type: 'step', stepId: 'parse', status: 'active' })

        const stream = await anthropic.messages.stream({
          model: 'claude-opus-4-6',
          max_tokens: 8192,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: userMessage }],
        })

        let accumulatedText = ''

        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            const chunk = event.delta.text
            accumulatedText += chunk

            // Send text chunk to client
            send({ type: 'text', content: chunk })

            // Detect step transitions from accumulated text
            for (const { pattern, stepId } of STEP_KEYWORDS) {
              if (!completedSteps.has(stepId) && pattern.test(accumulatedText)) {
                completedSteps.add(stepId)

                // Mark previous steps done, this one active
                const stepOrder = ['parse', 'components', 'tokens', 'spec', 'script']
                const currentIdx = stepOrder.indexOf(stepId)

                for (let i = 0; i < currentIdx; i++) {
                  send({ type: 'step', stepId: stepOrder[i], status: 'done' })
                }
                send({ type: 'step', stepId, status: 'active' })
              }
            }
          }
        }

        // Mark all steps done on completion
        const stepOrder = ['parse', 'components', 'tokens', 'spec', 'script']
        for (const stepId of stepOrder) {
          send({ type: 'step', stepId, status: 'done' })
        }

        send({ type: 'text', content: '' }) // flush
        controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'))
        controller.close()
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)

        // Anthropic API error hints
        let hint = ''
        if (message.includes('401')) hint = ' — check your ANTHROPIC_API_KEY'
        if (message.includes('529') || message.includes('overloaded')) hint = ' — API is busy, retry in a moment'

        send({ type: 'error', message: `${message}${hint}` })
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // disable nginx buffering for SSE
    },
  })
}
