# Meander

An Antigravity plugin and skill that builds an immersive **scroll-scrubbed "fly through the world" landing page** with **Google Flow**, driven through [`flow-mcp`](../flow-mcp). As the visitor scrolls, a pre-rendered camera dives into each scene and flows on to the next with no visible cut. Stills come from Nano Banana (free); clips come from Omni 1.2 Flash in Flow credits. The page just scrubs video by scroll position, with a portable zero-dependency engine.

It is the Google Flow counterpart of [`scroll-world`](../scroll-world), rebuilt for Antigravity: native plugin, subagent, rules, and scripts that run on Linux, macOS and Windows.

## What is inside

```
meander/
├── plugin.json                  Antigravity plugin manifest
├── assets/logo.svg
├── rules/meander-flow-guardrails.md   spend, seam and double-spend guardrails (loaded when relevant)
├── agents/meander-qa.md               read-only seam and playback QA subagent
└── skills/meander/
    ├── SKILL.md                       the procedure (/meander)
    ├── references/                    prompts, flow-mcp recipes and prices, encoding and QA, Antigravity setup
    ├── scripts/
    │   ├── preflight.mjs              read-only readiness check
    │   ├── setup-flow-mcp.mjs         register flow-mcp in mcp_config.json (--dry-run first)
    │   ├── prepare-assets.mjs         WebP, seam frames, desktop/mobile encodes, contact sheets
    │   └── knockout.py                background knockout and 9:16 start canvases
    └── assets/
        ├── meander-engine.js          the scroll-scrub engine
        ├── index-template.html        standalone starter page
        └── mcp_config.example.json
```

## Requirements

- [`flow-mcp`](../flow-mcp), built (`npm install && npm run build`) and signed in (`npm run login`). Needs Node 22+ and Google Chrome.
- A Google account with Flow credits: 50 a day free; a paid Google AI plan adds more.
- `ffmpeg` and `ffprobe`. Python 3 with Pillow for `knockout.py` (and as a WebP fallback). `cwebp` is optional.

Run `node skills/meander/scripts/preflight.mjs` for a full report with exact fix commands.

## Install

Antigravity CLI:

```bash
agy plugin validate --strict ./meander
agy plugin install ./meander
agy plugin list
```

Antigravity IDE and App read the same places. Copy this folder to `~/.gemini/config/plugins/meander` (all projects) or `<workspace>/.agents/plugins/meander` (one project). To install only the skill, copy `skills/meander` to `~/.gemini/config/skills/` or `~/.agents/skills/`.

Then connect Flow once:

```bash
node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir /path/to/flow-mcp --dry-run
node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir /path/to/flow-mcp
```

Reload MCP servers (`/mcp` in the CLI) and ask: *"check my Flow session"*. Full notes, including OS specifics: `skills/meander/references/antigravity-setup.md`.

## Use

Ask for a scroll-through world, or run `/meander`:

> Build a scroll-scrubbed diorama landing page for my specialty coffee roastery using Google Flow.

The agent interviews you (subject, brand, camera style, mobile), shows the credit total from Flow's live quote and waits for your approval, makes the stills, renders and inspects the clips, encodes them, builds the page and audits the seams.

## Credits at a glance

| Item | Cost |
|---|---|
| Stills | 0 |
| Omni 1.2 Flash clip, 720p | 3 credits a second to 10 s, then 6 |
| Omni 1.2 Flash clip, 360p | 1 credit a second to 10 s, then 2 |

A 5-scene "fly through" (5 dives of 8 s and 4 connectors of 5 s at 720p) is about 180 credits; the same at 360p is about 60; a native mobile chain doubles the video cost. Meander always asks before spending.

## Notes

- Flow automation drives Flow's web interface through `flow-mcp` and can break when Google changes it; see flow-mcp's own README for its terms-of-service note.
- Generated clips carry Google's small sparkle watermark and an invisible SynthID mark. Disclosure of AI-generated content is yours to handle.
- Generated assets are produced per project and are not shipped here.

MIT licensed. See [LICENSE](LICENSE).
