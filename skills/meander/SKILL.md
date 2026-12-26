---
name: meander
description: >-
  Unified master web design and cinematic experience system. Use whenever the user asks to design,
  build, redesign, polish, or prompt an award-level website, landing page, hero section, portfolio,
  SaaS page, interactive 3D/WebGL showcase, cinematic scroll story, walk-in virtual tour for a
  physical place (shop, cafe, gym, salon, hotel, gallery, tower), or a scroll-scrubbed fly-through
  world made with Google Flow (flow-mcp). Don't use for backend-only tasks or linear social/UGC
  video edits with no web page.
license: MIT
compatibility: >-
  Works fully offline with the bundled zero-dependency local meander catalog MCP (Node 22+).
  Orchestrates your existing MCP servers when present: Stitch (stitch_StitchMCP), Blender
  (blender / blender_blender), Google Flow (flow-mcp), and Cloudflare (cloudflare_cloudflare).
  Optional: Python 3 + Playwright/Chrome for visual QA (shoot.py), ffmpeg/ffprobe + Pillow for media.
---

# Meander — Unified Master Web Design Skill

Combines gallery-grade web craft (**36 bundled reference designs**, **58 tested technique recipes**, **166 curated media assets**, and 10-criterion visual QA) with **dual scroll-scrub engines** (`scrub.js` + `meander-engine.js`) and your existing MCP stack (**Stitch**, **Blender**, **Google Flow**, and **Cloudflare**) — zero external design MCP subscription required.

## Step 1 — Pick the build mode

Match the user's goal to one mode and read its playbook before building:

| Mode | When to choose it | Reference design library | Engine | Playbook |
|---|---|---|---|---|
| **1. Web Builder** | Hero, landing page, portfolio, SaaS, agency, redesign, or prompt for Lovable / Bolt / v0 / Cursor / Manus / AI Studio / Kimi | 16 `web-builder/*` + 4 `showcase/*` (or bespoke Stitch layouts) | Loop video, WebGL/3D, CSS motion | `references/modes/web-builder.md` |
| **2. Cinematic Scroll** | Scrolling scrubs a product/process film or coded sequence forward and back with hold-to-read captions | 10 `cinematic-scroll/*` + `pregap-cd-shop`, `street-drop`, `infinity-zoom` | `assets/scrub.js` (≤15 MB, 1–5 clips) | `references/modes/cinematic-scroll.md` |
| **3. Walk-In** | Visitor walks, flies, or rides into a physical place (shop, salon, gym, cafe, hotel, gallery, tower) | 6 `walk-in/*` (MIT open-source + stand-in media available) | `assets/scrub.js` or Three.js / WebGL | `references/modes/walk-in.md` |
| **4. Flow World** | Bespoke multi-scene AI fly-through diorama or photoreal world rendered in Google Flow via `flow-mcp` | Original intake + `references/prompts.md` | `assets/meander-engine.js` (zero-dep Blob `<video>`) | `references/modes/flow-world.md` |

**Hybrid composition:** Modes 1–3 can generate bespoke stills/films with Google Flow (`flow-mcp`), and Mode 4 inherits all design-system tokens, typography/surface craft, techniques, and visual QA from `references/design-system/`.

## Step 2 — MCP orchestration (use your existing servers)

Prefer targeted MCP calls over dumping large files into context. See `references/mcp-ecosystem.md` for full recipes:

1. **Bundled Local Catalog MCP (`meander`, offline, zero auth):**
   - `search_designs({ query, mode, trait })` → pick ONE reference, then `get_design({ id, section?, outline_only? })`.
   - `search_techniques({ query, category, max_cost })` → `get_technique({ id })` (returns only ONE recipe + preamble, not a 55 KB file).
   - `search_media({ query, type })` → exact URL + `sheet-N.jpg` path to inspect visually with `read_file`.
   - `get_design_tokens({ topic })` → exact slice (`typography`, `colour`, `motion`, `review-rubric`, `flow-pricing`, `scrub-engine`, `mcp-ecosystem`, `all-topics`, etc.).
   - File fallback (no MCP): `designs/INDEX.md`, `references/techniques/INDEX.md`, `media/MEDIA.md` + `media/sheet-1..7.jpg`.
2. **Google Stitch (`stitch_StitchMCP`):** custom visual layout exploration, side-by-side variants, inline `project_preview`, and `DESIGN.md` token extraction/application.
3. **Blender (`blender` / `blender_blender`):** free CC0 Polyhaven/PolyPizza/Sketchfab assets (`search_assets` → `import_asset` → `.glb` export for Three.js), bespoke 3D heroes (`generate_3d`), Gaussian worlds (`generate_gaussian_world`), and camera-exact 3D-to-video (`generate_video`, confirm cost first).
4. **Google Flow (`flow` / `flow-mcp`):** free Nano Banana stills + frame-locked Omni/Veo video chains — always follow `references/flow-pipeline.md`.
5. **Cloudflare (`cloudflare_cloudflare`):** optional live deployment of static/Workers sites and CORS + byte-range R2 media hosting.

## Step 3 — Universal design & engineering invariants

1. **Reference-first, never generic.** Build from ONE strong reference design; adapt copy, palette, typography, and media completely for the user's brand.
2. **One signature, max one heavy effect.** Pair 1 memorable signature interaction/visual with 2–4 quiet supporting techniques. Do not stack competing effects or add purple/indigo blob slop.
3. **No white/black flash.** First CSS rule sets `html, body { background: var(--bg); }`, matching the hero media's edge color.
4. **Real media or intentional code/type.** Never use grey placeholder boxes, invented URLs, lorem-picsum, or emoji as icons (use inline SVG).
5. **Pick the right scrub engine.** Never scrub raw `<video>.currentTime` on unencoded AI footage (usually 1 keyframe). Use `assets/scrub.js` (WebCodecs frame cache) for 1–5 clips (≤15 MB) or `assets/meander-engine.js` (Blob object URL + short GOP) for larger chains.
6. **Resilient & accessible.** Support `prefers-reduced-motion` (live), `100vh`/`100dvh`, `overflow-x: clip`, `:focus-visible`, `inert` on hidden scroll overlays, `≥44px` tap targets, and visible rest states if JS fails.
7. **Honest CTAs & placeholders.** Never fake booking/submit confirmations. Mark invented real-business facts in `[square brackets]` and list them at hand-off.
8. **Flow spend gate (`flow-mcp`).** Always call `flow_status` + `max_credits: 0` live quote probe and get user approval before ANY paid video. Keep clips ≤10 s (price cliff), never mix `reference_images` with `first_frame`/`last_frame`, and never repeat a `still_working` call (poll `flow_wait`; recover via `flow_assets` + `flow_download`).
9. **Frame-locked seams & native mobile.** Extract seams from rendered clips (`extract-seams`), never from stills. Never ship a 16:9 centre-crop as the mobile version without explicit user opt-in.
10. **Visual QA before hand-off.** You cannot judge a page you have not seen. Always run `scripts/shoot.py` (or `meander-qa`) and fix blocking issues + the two weakest rubric items.

## Step 4 — Unified 6-stage workflow

1. **Brief & Mode:** classify into Mode 1–4. Decide don't interrogate for Modes 1–3; interview subject/camera/mobile for Mode 4.
2. **Reference & Signature:** pick ONE design + signature technique + token system (`references/design-system/craft.md`).
3. **Media:** follow the 5-tier hierarchy in `references/media-pipeline.md` (user → Flow/generate → curated shelf → MIT walk-in stand-in → code/type-led).
4. **Build:** existing project stack if present, else standalone `index.html` (starter templates: `assets/scroll-story-template.html`, `assets/index-template.html`).
5. **Dual QA:** `python3 scripts/shoot.py index.html shots/ [--scroll-stops N] [--reduced-motion]` + `references/design-system/review.md`. For scrubbed video chains, also run `seam-contact-sheet`, `motion-strip`, and `ffprobe` via `meander-qa`.
6. **Deliver:** file paths, run instructions, final desktop screenshot, choices/placeholders list, credits spent (if Flow/Blender paid generation), sparkle-watermark/SynthID disclosure (if Flow), and optional Cloudflare deploy offer.

## Antigravity working conventions

- Track multi-step builds with `update_steps`.
- Use `ask_question` only for enumerable choices / Flow spend approvals (ask Mode 4 subject as open prose).
- Inspect images (`media/sheet-*.jpg`, stills, seam sheets, motion strips, `shots/*.png`) with `read_file`.
- Delegate heavy visual/stream QA to the bundled **`meander-qa`** subagent (`invoke_subagent`, `TypeName: "meander-qa"`).
- Treat bundled scripts as black boxes: run `--help` first, never spend credits from scripts.

## Progressive reference map

| Path | What it holds |
|---|---|
| `designs/INDEX.md` + `designs/{web-builder,cinematic-scroll,walk-in,showcase}/` | 36 complete reference build prompts |
| `media/MEDIA.md` + `media/sheet-1..7.jpg` | 166 curated public media entries + visual contact sheets |
| `references/modes/{web-builder,cinematic-scroll,walk-in,flow-world}.md` | Full procedure per build mode |
| `references/design-system/{craft,review,spec-template,builders}.md` | Taste tokens, 10-point rubric, spec template, 7 builder adapters |
| `references/techniques/` (`INDEX.md` + 7 recipe files) | 58 tested motion, surface, type, scroll, interaction, WebGL, UI recipes |
| `references/mcp-ecosystem.md` | Orchestration recipes for `meander`, Stitch, Blender, Flow & Cloudflare MCPs |
| `references/media-pipeline.md` | 5-tier media sourcing, generation formulas, placement CSS |
| `references/prompts.md` · `references/flow-pipeline.md` | Flow intake, style preambles, Arch A/B templates, credits, recovery |
| `references/encoding-and-qa.md` · `references/antigravity-setup.md` | Engine matrix, encoding recipes, 3-tier MCP & Playwright setup |
| `assets/{scrub.js,meander-engine.js,scroll-story-template.html,index-template.html,mcp_config.example.json}` | Scroll engines, starter templates, MCP config example |
| `scripts/{preflight.mjs,prepare-assets.mjs,shoot.py,knockout.py,setup-flow-mcp.mjs}` | Readiness check, asset encoding, visual/DOM QA, alpha knockout, Flow setup |
