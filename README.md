# Meander v2.0

A unified master Antigravity plugin, skill, design system, and offline catalog MCP for building gallery-grade websites, cinematic scroll stories, spatial walk-in tours, and bespoke **Google Flow** fly-through worlds — with zero external design MCP subscription required.

Combines the open design catalog, technique recipes, media shelf, WebCodecs scrub engine, and visual QA workflow from [MotionSites](https://github.com/Motionsites-AI) with Meander's frame-locked Google Flow (`flow-mcp`) pipeline, zero-dependency `meander-engine.js`, and your existing MCP servers (**Stitch**, **Blender**, **Google Flow**, and **Cloudflare**).

## Four Build Modes

| Mode | What it builds | Library | Engine |
|---|---|---|---|
| **1. Web Builder** | Award-level heroes, landing pages, portfolios, SaaS, redesigns, external builder prompts (Lovable, Bolt, v0, Cursor, Manus, AI Studio, Kimi) | 16 `web-builder` + 4 `showcase` designs (or bespoke Stitch layouts) | Loop video, WebGL/3D, CSS motion |
| **2. Cinematic Scroll** | Scroll-story pages where scrolling plays a film or coded sequence forward and back with hold-to-read captions | 10 `cinematic-scroll` + 3 showcases | `assets/scrub.js` (WebCodecs canvas) |
| **3. Walk-In** | Spatial tours where visitors walk, fly, or ride into a real shop, cafe, gym, salon, hotel, gallery, or tower | 6 `walk-in` open-source designs (+ MIT stand-in media) | `assets/scrub.js` or Three.js / WebGL |
| **4. Flow World** | Bespoke multi-scene AI fly-through worlds generated in Google Flow (`flow-mcp`) with frame-locked seams and optional native 9:16 mobile | Custom intake + `references/prompts.md` | `assets/meander-engine.js` (Blob `<video>`) |

## MCP Ecosystem (Offline-First)

| Server | Bundled? | Auth | Purpose in Meander |
|---|---|---|---|
| **`meander`** (`node ${PLUGIN_ROOT}/mcp/server.mjs`) | Yes (`mcp_config.json`) | None | 6 zero-dependency offline tools (`search_designs`, `get_design`, `search_techniques`, `get_technique`, `search_media`, `get_design_tokens`) + 6 resources across **36 designs**, **58 techniques**, and **166 media entries** |
| **`stitch_StitchMCP`** | Existing plugin | Existing | Bespoke visual layout exploration, side-by-side variants, inline `project_preview`, `DESIGN.md` extraction/application |
| **`blender` / `blender_blender`** | Existing MCP/plugin | Existing | Free CC0 Polyhaven/PolyPizza/Sketchfab models, HDRIs & PBR textures, bespoke `.glb` exports for Three.js, Gaussian worlds, camera-exact 3D-to-video |
| **`flow`** (`flow-mcp`) | Existing / optional | Google login | Bespoke AI stills (Nano Banana, 0 credits) and frame-locked videos (Omni 1.2 Flash / Veo) |
| **`cloudflare_cloudflare`** | Existing plugin | Existing | Optional deployment of static/Workers sites and CORS + byte-range R2 media hosting |

## What is inside

```
meander/
├── plugin.json                        Antigravity plugin manifest (v2.0.0)
├── mcp_config.json                    Bundled offline local "meander" MCP server
├── LICENSE                            MIT license
├── THIRD_PARTY_LICENSES.md            MIT vs © MotionSites attribution & boundaries
├── assets/logo.svg
├── mcp/server.mjs                     Zero-dependency Node 22+ stdio MCP server (6 tools, 6 resources)
├── rules/
│   ├── meander-web-craft.md           Gallery-grade craft & anti-slop guardrails
│   └── meander-flow-guardrails.md     Flow spend, seam & double-spend guardrails
├── agents/meander-qa.md               Dual-mode read-only QA subagent (Visual/DOM + Film/Seam)
└── skills/meander/
    ├── SKILL.md                       Unified master skill router (/meander)
    ├── designs/                       INDEX.md + 36 designs (web-builder, cinematic-scroll, walk-in, showcase)
    ├── media/                         MEDIA.md (166 entries) + sheet-1.jpg .. sheet-7.jpg
    ├── references/
    │   ├── modes/                     web-builder, cinematic-scroll, walk-in, flow-world
    │   ├── design-system/             craft, review, spec-template, builders
    │   ├── techniques/                INDEX.md + 7 recipe files (58 tested recipes)
    │   ├── mcp-ecosystem.md           Recipes for Stitch, Blender, Flow, Cloudflare & local meander MCP
    │   ├── media-pipeline.md          5-tier media hierarchy + generation formulas
    │   └── prompts.md · flow-pipeline.md · encoding-and-qa.md · antigravity-setup.md
    ├── assets/                        scrub.js, meander-engine.js, scroll-story-template.html, index-template.html, mcp_config.example.json
    └── scripts/                       preflight.mjs, prepare-assets.mjs, shoot.py, knockout.py, setup-flow-mcp.mjs
```

## Install & Verify

```bash
agy plugin validate --strict ./meander
agy plugin install ./meander
agy plugin list
```

Check readiness:
```bash
node skills/meander/scripts/preflight.mjs --mode web   # Web Design + local & companion MCPs
node skills/meander/scripts/preflight.mjs --mode flow  # Google Flow video pipeline
node skills/meander/scripts/preflight.mjs              # Everything
```

Optional extras:
- **Playwright (visual QA with `shoot.py`):** `pip install playwright && python3 -m playwright install chromium`
- **Google Flow (`flow-mcp`):** if not already built/registered, run `node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir /path/to/flow-mcp --dry-run` (see `skills/meander/references/antigravity-setup.md`).

## Example Prompts

- *"Build an award-level dark SaaS landing page hero for our AI developer tool."*
- *"Explore 3 hero layout variants in Stitch, extract a DESIGN.md, and build the winner with Meander motion."*
- *"Create a cinematic scroll-story website for my specialty coffee roastery."*
- *"Build a walk-in website for my barbershop, Kings & Co, where visitors can book a cut."*
- *"Generate a 3D hero .glb in Blender and wire it into a Three.js landing page."*
- *"Build a scroll-scrubbed diorama fly-through world for my bakery using Google Flow."*

## Google Flow Credits at a Glance

| Item | Cost |
|---|---|
| Nano Banana stills | 0 |
| Omni 1.2 Flash, 720p | 3 credits/s to 10 s, then 6/s |
| Omni 1.2 Flash, 360p | 1 credit/s to 10 s, then 2/s |

A 5-scene Architecture B fly-through (5×8 s dives + 4×5 s connectors at 720p) is ~180 credits (360p draft: ~60). Native 9:16 mobile doubles video cost. Meander always quotes live and asks before spending. Generated clips carry Google's bottom-right sparkle watermark and invisible SynthID mark.

## Licensing

See [LICENSE](LICENSE) and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). Original Meander code and MotionSites' skills, technique recipes, cinematic-scroll, walk-in, and showcase prompts are MIT. The 16 `designs/web-builder/*` prompts and `media/*` shelf assets remain © MotionSites (usable for personal and client websites built with this skill; may not be resold or redistributed as a prompt or media collection).
