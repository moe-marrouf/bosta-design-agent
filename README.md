# Bosta Design Agent

A web app that takes a PRD or feature brief and produces a complete Figma design spec using the Untitled UI Super Kit (RedBox V3). Built for the Bosta product and design team.

**What it outputs:**
- Full component composition plan (kit component paths + variant props)
- Handoff-ready markdown spec with Figma variables, spacing tokens, state documentation
- An executable Figma plugin script that creates the actual frames in Figma

---

## Stack

- **Next.js 14** (App Router, streaming)
- **Anthropic Claude** via `@anthropic-ai/sdk` (streaming with `claude-opus-4-6`)
- **Tailwind CSS** + `@tailwindcss/typography`
- **react-markdown** + **react-syntax-highlighter** for rendered output

---

## Local development

```bash
# 1. Clone / download
cd bosta-design-agent

# 2. Install dependencies
npm install

# 3. Set up env
cp .env.example .env.local
# Edit .env.local — add your ANTHROPIC_API_KEY

# 4. Run dev server
npm run dev
# → http://localhost:3000
```

---

## Deploy to Vercel (recommended)

1. Push this folder to a GitHub repo
2. Import the repo in [Vercel](https://vercel.com/new)
3. In **Environment Variables**, add:
   - `ANTHROPIC_API_KEY` → your key from https://console.anthropic.com/
4. Hit **Deploy**

Vercel handles SSE streaming natively. No extra config needed.

---

## Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

railway login
railway init
railway up

# Add env var
railway variables set ANTHROPIC_API_KEY=sk-ant-...
```

---

## How to use the Figma script

After generating a spec:

1. Click the **Figma script** tab in the output panel
2. Open your Figma file
3. Go to `Plugins → Development → Open console` (or use Figma desktop)
4. Paste the script and press **Enter**
5. Frames are created on the current page — then swap in real kit component instances

> **Note:** The script creates the structural layout with correct dimensions, Auto Layout, spacing tokens, and placeholder fills. For full kit component instances (buttons, inputs, badges etc.), open the frames in Figma and place instances from the Untitled UI Super Kit file (`5VzZkuxC0PAAPEcKEJz1yV`).

---

## Project structure

```
bosta-design-agent/
├── app/
│   ├── layout.tsx          # Root layout + metadata
│   ├── page.tsx            # Main UI (two-panel: input / output)
│   ├── globals.css         # Tailwind + typography overrides
│   └── api/
│       └── design/
│           └── route.ts    # Streaming API — calls Claude, emits SSE
├── lib/
│   └── system-prompt.ts    # The embedded Untitled UI designer skill
├── .env.example            # Required env vars
├── next.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

---

## Adding team members

Since this is a hosted web app with no auth layer, you control access at the infrastructure level:

- **Vercel**: Use [Password Protection](https://vercel.com/docs/concepts/deployments/password-protection) (Pro plan) or deploy behind a VPN
- **Railway**: Expose only to your internal network
- **Quick option**: Add a simple shared-secret check in `middleware.ts`

---

## Extending the agent

The design agent behaviour lives entirely in `lib/system-prompt.ts`. To extend it:

- Add new screen types → update the screen type options in `app/page.tsx` and add handling in the prompt
- Add new kit components → append to the component library section in the system prompt
- Add Figma REST API reads → fetch live component data from `https://api.figma.com/v1/files/5VzZkuxC0PAAPEcKEJz1yV/components` using `FIGMA_ACCESS_TOKEN` and inject into the user message before calling Claude

---

## Known limitations

- **Component instances in Figma:** The generated script creates structural frames and layout — not actual kit component instances. You still need to open Figma and place button/input/badge instances from the kit manually. The spec tells you exactly which component and which variant to use.
- **Dark mode in script:** The Figma Plugin API doesn't support variable mode switching in script context. The script uses Light mode hex values with variable name comments for reference.
- **RTL:** The spec documents RTL direction correctly. The generated script creates the LTR frame — flip horizontal direction in Figma's frame settings.
