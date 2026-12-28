# Mode 2: Cinematic Scroll Story

Build a page where **scrolling is the play button**: a film or coded scene advances frame by frame as the visitor scrolls, copy arrives on hold-to-read windows, and scrolling up plays everything in reverse.

## Workflow

### 1. Read the brief
Settle what the business is, its name, and the single action a visitor should take at the end (buy, book, call, visit). Ask only for what you cannot invent; otherwise decide and list your choices at the end.

### 2. Pick ONE design archetype
Match what the business sells and how the story moves (`get_design` or `designs/INDEX.md`):

| Design ID | Scroll move | Best for |
|---|---|---|
| `cinematic-scroll/burger-stack` | Product floats apart into labelled layers, closes, joins full range | Food, layered products, components |
| `cinematic-scroll/energy-fibres` | Light strands morph scene to scene into a dashboard (all code, no film) | Software, energy, finance, data |
| `cinematic-scroll/coffee-spiral-scroll` | Camera dives into liquid/product and lands at the range | Drinks, beauty, rich textures |
| `cinematic-scroll/stone-mill-matcha` | Making-of steps one per scene, then shop | Crafts, kitchens, makers, processes |
| `cinematic-scroll/knitwear` | One object travels a world that turns out to be the product | Fashion, home, toys, playful brands |
| `cinematic-scroll/protein-bars` | One 3D product turns, travels down the page, lands in shop | Packaged goods with variants |
| `cinematic-scroll/freight-services-hero` | Job completes start-to-finish, then services slide past | Trades, logistics, repair, services |
| `cinematic-scroll/fox-couture` | Camera circles one character/object and pulls back | Fashion, mascots, single hero item |
| `cinematic-scroll/moss-island` | Flies over landscape and lands where the data lives | Nature, travel, property, science |
| `cinematic-scroll/renaissance-film` | One long pull-back: every frame inside a bigger one | Culture, studios, events, heritage |
| `showcase/pregap-cd-shop` | Scroll film lands on 3D holographic disc + jewel-case cart | Music, drops, physical media |
| `showcase/street-drop` | Fashion film + infinite draggable archive wall + drawer | Lookbooks, streetwear, drops |
| `showcase/infinity-zoom` | Infinite WebGL 2 exponential zoom ring | Real estate, worlds, editorial |

State which design you picked and why in one line, then read its prompt **in full** (`get_design`).

### 3. Plan & swap in the user's business
Keep the reference's structure, scroll math, layout rhythm, and timing windows. Replace brand, subject, media, copy, palette, and fonts. Write the new scene list in one line each before coding. Never leave reference imagery or branding on the page.

### 4. Source or generate the film
- **Default engine:** `assets/scrub.js` (WebCodecs `VideoDecoder` + `mp4box.js` canvas frame-cache) — best for **1–5 clips, ≤15 MB total desktop** (`assets/scroll-story-template.html` is a ready starter).
- **Large multi-scene chains (>5 clips / >25 s / zero CDN):** switch to `assets/meander-engine.js` (Blob-URL `<video>`). See `references/encoding-and-qa.md`.
- **Media paths** (see `references/media-pipeline.md`):
  1. **User's clips:** encode with `node scripts/prepare-assets.mjs encode-scrub-film --in ... --out ... --mobile-out ... --poster-out ...`.
  2. **Google Flow (`flow-mcp`):** generate `K+1` joint stills (16:9, byte-identical style line, negative space reserved for copy) and `K` start→end clips (`first_frame` + `last_frame`, 4–8 s, ≤10 s cliff). **Always quote with `max_credits: 0` and get user approval before spending.** Follow `references/flow-pipeline.md`.
  3. **Blender (`blender` / `blender_blender`):** for real 3D product stories (`protein-bars`, `pregap-cd-shop`) export `.glb` meshes from `search_assets` (CC0) or approved `generate_3d`, or use Blender camera blocking → `generate_video` (4-step approval gate) for exact camera-locked clips. See `references/mcp-ecosystem.md`.
  4. **Code instead of film:** for abstract topics (energy, data, sound, money), use WebGL/SVG/Three.js — sharper and lighter than weak video.
  5. **No media tools:** build standalone coded/drawn scenes and hand over a ready-to-paste shot list (one prompt per still and per clip).

### 5. Build with the single-clock loop
One clock drives everything so forward and reverse stay locked:
1. Eased scroll position in screens: `s += (goal - s) * (1 - Math.exp(-dt / 120))` (instant jump when `prefers-reduced-motion: reduce`).
2. Film time `t` mapped through a piecewise `[screens, t]` table — **flat where visitors read**, steep between beats.
3. Every caption, label, and CTA reads the same `s` with an `[inFrom, inTo, outFrom, outTo]` opacity window (`inert` when hidden).
4. Stage is `position: sticky; top: 0; height: 100svh` (~1.2–1.8 screens per scene). First frame poster sits underneath the canvas as a CSS background so the stage is never black.
5. **Never** scrub raw `<video>.currentTime` on unencoded AI footage (usually 1 keyframe = severe stutter).

Craft & phone rules:
- One big idea per scene + at most one short line beneath; never overlap copy and subject.
- Distinct display font suited to the brand; 2–3 colors + 1 accent.
- No filler badge farms, invented stat rows, fake reviews, or fake "Submitted!" confirmations.
- Tune `focus(t)` per scene for `390px` phones; tap targets ≥ 44px; `overflow-x: clip`.
- Mark any invented business facts in `[square brackets]` and list them at hand-off.

### 6. Check every stop & hand off
Serve over HTTP (required for Worker fetch) and run:
```bash
python3 scripts/shoot.py index.html shots/ --scroll-stops 6 --reduced-motion
```
(Or delegate to `meander-qa`.) Check every stop on desktop (`1440px`) and mobile (`390px`): zero blank/black frames, zero text-over-subject collisions, clean reverse scroll, zero console errors, reduced motion renders stills cleanly. Deliver how to run, which reference you started from, and every placeholder invented.
