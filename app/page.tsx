'use client'

import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'

type AgentStep = {
  id: string
  label: string
  status: 'pending' | 'active' | 'done'
}

const INITIAL_STEPS: AgentStep[] = [
  { id: 'parse', label: 'Parsing brief', status: 'pending' },
  { id: 'components', label: 'Planning components', status: 'pending' },
  { id: 'tokens', label: 'Mapping design tokens', status: 'pending' },
  { id: 'spec', label: 'Generating spec', status: 'pending' },
  { id: 'script', label: 'Building Figma script', status: 'pending' },
]

const EXAMPLE_PRD = `Feature: Shipment Tracking Dashboard

User goal: Merchants can see all active shipments at a glance and take bulk actions (cancel, reschedule) without drilling into individual orders.

Key data shown:
- Shipment table: tracking number, recipient name, city, status badge, last update
- Summary stats row: total active, out for delivery, failed, returned
- Filter bar: by status, city, date range
- Bulk action toolbar (appears on row selection): cancel, reschedule, export

States needed: empty (no shipments), loading skeleton, error state, success after bulk action.

Primary CTA: "Export selected" button
Secondary: status filter pills
Destructive: cancel shipments (requires confirmation modal)`

export default function Home() {
  const [prd, setPrd] = useState('')
  const [screenType, setScreenType] = useState('dashboard')
  const [breakpoint, setBreakpoint] = useState('Desktop 1440px')
  const [mode, setMode] = useState('Light')
  const [direction, setDirection] = useState('LTR')
  const [isRunning, setIsRunning] = useState(false)
  const [output, setOutput] = useState('')
  const [steps, setSteps] = useState<AgentStep[]>(INITIAL_STEPS)
  const [activeTab, setActiveTab] = useState<'spec' | 'script'>('spec')
  const [specContent, setSpecContent] = useState('')
  const [scriptContent, setScriptContent] = useState('')
  const [copied, setCopied] = useState<'spec' | 'script' | null>(null)
  const [error, setError] = useState('')

  const outputRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  // Auto-scroll output
  useEffect(() => {
    if (outputRef.current && isRunning) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [output, isRunning])

  // Parse output into spec + script sections
  useEffect(() => {
    const scriptMatch = output.match(/```(?:javascript|js)\n([\s\S]*?)```\s*$/m)
    if (scriptMatch) {
      setScriptContent(scriptMatch[1].trim())
    }
    // Spec is everything before the last code block
    const specPart = output.replace(/```(?:javascript|js)\n[\s\S]*?```\s*$/, '').trim()
    if (specPart) setSpecContent(specPart)
    else setSpecContent(output)
  }, [output])

  const updateStep = (id: string, status: AgentStep['status']) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, status } : s))
  }

  const handleRun = async () => {
    if (!prd.trim() || isRunning) return
    setIsRunning(true)
    setOutput('')
    setSpecContent('')
    setScriptContent('')
    setError('')
    setSteps(INITIAL_STEPS.map(s => ({ ...s, status: 'pending' })))

    abortRef.current = new AbortController()

    try {
      const res = await fetch('/api/design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prd, screenType, breakpoint, mode, direction }),
        signal: abortRef.current.signal,
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Request failed')
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (!raw || raw === '[DONE]') continue

          try {
            const event = JSON.parse(raw)
            if (event.type === 'text') {
              setOutput(prev => prev + event.content)
            } else if (event.type === 'step') {
              const { stepId, status } = event
              updateStep(stepId, status)
            } else if (event.type === 'error') {
              setError(event.message)
            }
          } catch {}
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setError(err.message)
      }
    } finally {
      setIsRunning(false)
      setSteps(prev => prev.map(s => s.status === 'active' ? { ...s, status: 'done' } : s))
    }
  }

  const handleStop = () => {
    abortRef.current?.abort()
    setIsRunning(false)
  }

  const handleCopy = async (type: 'spec' | 'script') => {
    const text = type === 'spec' ? specContent : scriptContent
    await navigator.clipboard.writeText(text)
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  const hasOutput = output.length > 0

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50">
      {/* ── Header ── */}
      <header className="sticky top-0 z-10 bg-white border-b border-neutral-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-bosta rounded-lg flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-bold tracking-tight">B</span>
          </div>
          <span className="font-semibold text-sm text-neutral-900">Bosta Design Agent</span>
          <span className="hidden sm:inline text-[10px] text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full font-medium">
            Untitled UI Super Kit · RedBox V3
          </span>
        </div>
        <a
          href="https://www.figma.com/community/file/untitled-ui"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors"
        >
          Kit docs ↗
        </a>
      </header>

      {/* ── Main layout ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left panel: Input ── */}
        <aside className="w-full max-w-sm xl:max-w-md shrink-0 border-r border-neutral-200 bg-white flex flex-col overflow-y-auto">
          <div className="p-6 flex flex-col gap-5 flex-1">
            <div>
              <h1 className="text-base font-semibold text-neutral-900 mb-0.5">PRD → Figma design spec</h1>
              <p className="text-xs text-neutral-500 leading-relaxed">
                Paste a feature brief or PRD. The agent maps it to Untitled UI components, assigns Figma variables, and outputs a handoff-ready spec + executable Figma script.
              </p>
            </div>

            {/* PRD textarea */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-neutral-700">Feature brief or PRD</label>
                <button
                  onClick={() => setPrd(EXAMPLE_PRD)}
                  className="text-[10px] text-bosta hover:text-bosta-hover font-medium"
                >
                  Load example
                </button>
              </div>
              <textarea
                value={prd}
                onChange={e => setPrd(e.target.value)}
                placeholder="Describe the screen or feature. Include: user goal, key actions, data shown, edge cases, states needed…"
                rows={10}
                className="w-full px-3.5 py-3 text-xs border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosta/20 focus:border-bosta resize-none text-neutral-900 placeholder-neutral-400 leading-relaxed"
              />
            </div>

            {/* Settings */}
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'Screen type', value: screenType, setter: setScreenType,
                  options: ['dashboard', 'onboarding', 'settings', 'empty-state', 'mobile', 'marketing', 'form']
                },
                {
                  label: 'Breakpoint', value: breakpoint, setter: setBreakpoint,
                  options: ['Desktop 1440px', 'Mobile 390px', 'Tablet 768px']
                },
                {
                  label: 'Mode', value: mode, setter: setMode,
                  options: ['Light', 'Dark']
                },
                {
                  label: 'Direction', value: direction, setter: setDirection,
                  options: ['LTR', 'RTL']
                },
              ].map(({ label, value, setter, options }) => (
                <div key={label}>
                  <label className="block text-[10px] font-medium text-neutral-500 mb-1 uppercase tracking-wide">{label}</label>
                  <select
                    value={value}
                    onChange={e => setter(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-bosta/20 focus:border-bosta text-neutral-800 bg-white"
                  >
                    {options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>

            {/* CTA */}
            <div className="flex gap-2 mt-auto">
              <button
                onClick={handleRun}
                disabled={isRunning || !prd.trim()}
                className="flex-1 bg-bosta hover:bg-bosta-hover disabled:bg-neutral-200 disabled:text-neutral-400 text-white text-xs font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isRunning ? (
                  <>
                    <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Designing…
                  </>
                ) : (
                  'Generate design spec →'
                )}
              </button>
              {isRunning && (
                <button
                  onClick={handleStop}
                  className="px-3 py-2.5 text-xs text-neutral-600 border border-neutral-300 rounded-xl hover:bg-neutral-50 transition-colors"
                >
                  Stop
                </button>
              )}
            </div>

            {/* Agent progress steps */}
            {(isRunning || hasOutput) && (
              <div className="border border-neutral-100 rounded-xl p-3 bg-neutral-50">
                <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide mb-2">Agent progress</p>
                <div className="flex flex-col gap-1.5">
                  {steps.map(step => (
                    <div key={step.id} className="flex items-center gap-2">
                      <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                        {step.status === 'done' && (
                          <svg className="w-3.5 h-3.5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                        {step.status === 'active' && (
                          <span className="w-3 h-3 border-2 border-bosta border-t-transparent rounded-full animate-spin" />
                        )}
                        {step.status === 'pending' && (
                          <span className="w-2 h-2 rounded-full bg-neutral-300" />
                        )}
                      </span>
                      <span className={`text-xs ${step.status === 'active' ? 'text-bosta font-medium' : step.status === 'done' ? 'text-neutral-600' : 'text-neutral-400'}`}>
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-600">
                <strong>Error:</strong> {error}
              </div>
            )}
          </div>
        </aside>

        {/* ── Right panel: Output ── */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {hasOutput ? (
            <>
              {/* Tab bar */}
              <div className="flex items-center gap-1 px-6 py-3 border-b border-neutral-200 bg-white shrink-0">
                <button
                  onClick={() => setActiveTab('spec')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${activeTab === 'spec' ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}`}
                >
                  Design spec
                </button>
                {scriptContent && (
                  <button
                    onClick={() => setActiveTab('script')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${activeTab === 'script' ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}`}
                  >
                    Figma script
                    <span className="ml-1.5 text-[10px] text-bosta bg-bosta-light px-1.5 py-0.5 rounded-full">Run in Figma</span>
                  </button>
                )}
                <div className="flex-1" />
                <button
                  onClick={() => handleCopy(activeTab)}
                  className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900 border border-neutral-200 px-2.5 py-1.5 rounded-lg transition-colors"
                >
                  {copied === activeTab ? (
                    <>
                      <svg className="w-3.5 h-3.5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Copied!
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                      Copy
                    </>
                  )}
                </button>
              </div>

              {/* Content */}
              <div ref={outputRef} className="flex-1 overflow-y-auto output-scroll">
                {activeTab === 'spec' && (
                  <div className={`md-output max-w-3xl mx-auto px-8 py-8 ${isRunning ? 'cursor-blink' : ''}`}>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ className, children, ...props }) {
                          const match = /language-(\w+)/.exec(className || '')
                          const isBlock = !props.ref
                          return isBlock && match ? (
                            <SyntaxHighlighter
                              style={vscDarkPlus}
                              language={match[1]}
                              PreTag="div"
                            >
                              {String(children).replace(/\n$/, '')}
                            </SyntaxHighlighter>
                          ) : (
                            <code className={className} {...props}>{children}</code>
                          )
                        }
                      }}
                    >
                      {specContent || output}
                    </ReactMarkdown>
                  </div>
                )}

                {activeTab === 'script' && scriptContent && (
                  <div className="p-6">
                    <div className="max-w-3xl mx-auto">
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-xs text-amber-800 leading-relaxed">
                        <strong className="block mb-1">How to run this script in Figma</strong>
                        Open Figma → select your target file → go to <code className="bg-amber-100 px-1 rounded">Plugins → Development → Open Console</code>, paste the script, and press <kbd className="bg-white border border-amber-200 rounded px-1 py-0.5 text-[10px]">Enter</kbd>. The frames will be created on the current page.
                      </div>
                      <SyntaxHighlighter
                        style={vscDarkPlus}
                        language="javascript"
                        showLineNumbers
                        customStyle={{ borderRadius: 12, fontSize: '0.75rem' }}
                      >
                        {scriptContent}
                      </SyntaxHighlighter>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Empty state */
            <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
              <div className="w-16 h-16 bg-bosta-light rounded-2xl flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-bosta" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" />
                </svg>
              </div>
              <h2 className="text-sm font-semibold text-neutral-900 mb-1">Design spec will appear here</h2>
              <p className="text-xs text-neutral-400 max-w-xs leading-relaxed">
                Paste your PRD on the left and hit <strong className="text-neutral-600">Generate</strong>. You'll get a complete Untitled UI component plan, token annotations, and a Figma script to create the frames.
              </p>

              <div className="mt-8 grid grid-cols-3 gap-4 max-w-md w-full">
                {[
                  { icon: '🗂️', label: 'Component mapping', desc: 'Every element mapped to a kit instance' },
                  { icon: '🎨', label: 'Token annotations', desc: 'All colors as Figma variables' },
                  { icon: '⚡', label: 'Figma script', desc: 'One-click frame creation in Figma' },
                ].map(item => (
                  <div key={item.label} className="bg-white border border-neutral-200 rounded-xl p-3 text-left">
                    <span className="text-xl">{item.icon}</span>
                    <p className="text-xs font-medium text-neutral-700 mt-1.5 mb-0.5">{item.label}</p>
                    <p className="text-[10px] text-neutral-400 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
