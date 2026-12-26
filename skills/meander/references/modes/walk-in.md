# Mode 3: Walk-In Website

Build a site whose first screen lets visitors **walk, fly, or ride into a real physical place** (shop, cafe, gym, salon, hotel, gallery, showroom, building) by scrolling or dragging, ending on a real action (book, buy, visit, call).

## Workflow

### 1. Read the brief (decide, don't interrogate)
Settle:
- **The place:** type, real name, and the one action visitors should take at the end.
- **The walk:** starting spot (usually street/exterior) → destination that sells it (chair, counter, floor, rooftop view).
- **Existing media:** walk-through video, photos, or none.

Ask only for what you cannot invent (real name, whether they have footage). Never fabricate prices, addresses, opening hours, or reviews — mark them in `[square brackets]`.

### 2. Pick ONE reference by *walk structure*
Choose by how the camera moves, not by industry match (`get_design` or `designs/INDEX.md`):

| Design ID | The walk | Best for |
|---|---|---|
| `walk-in/barbershop-walk-in` | One scroll-scrubbed film: street → doors → chair, then story, services, price list | Most local businesses: salons, clinics, studios, cafes, shops (**default**) |
| `walk-in/gym-flythrough` | One film flies down a room, holds for plan cards, rises overhead | Gyms, venues, offices, showrooms |
| `walk-in/alpine-tower-ride` | Stops (stills) joined by short flight clips with counter & labels | Buildings, hotels, real estate, multi-space tours |
| `walk-in/chaverse-tea-house` | Short film plays once on load, lands on ink-brush product slider (no scrubbing) | Restaurants, cafes, bars, few signature products (**lightest**) |
| `walk-in/ghost-gallery` | Real 3D curved hall (Three.js): scroll/drag, open item, add to bag | Galleries, print shops, portfolios, 6–20 items (no film needed) |
| `walk-in/bakery-tour` | Free room-to-room WebGL movement with minimap & live switches | Interactive destination tours (**most work**) |

Tie-breaks: bookings or price list → `barbershop-walk-in`; few signature products → `chaverse-tea-house`. State your pick in one line and read its prompt **in full**.

If a detail leaves any doubt, inspect the working open-source HTML with base64 fonts stripped:
```bash
curl -s https://raw.githubusercontent.com/Motionsites-AI/<slug>/main/index.html | sed -E 's/base64,[A-Za-z0-9+\/=]{200,}/base64,CUT/g'
```

### 3. Plan the walk (3–6 stops)
Write one line per stop: what the camera sees + what the page says or offers. Put the real CTA on the last stop. Show the plan to the user briefly (cheapest moment to adjust), or include it in hand-off if not asking.

### 4. Sort out the media (3 paths)
Tell the user plainly which path you used:
- **Path A — User's walk-through footage:** trim to best 4–8 s of one steady forward move (stabilise shaky footage first). Export H.264 1920×1080, 25–30 fps, no audio (~100–200 frames ideal; 30 s is too heavy for frame-cache decode). Extract frame 0 as `poster.webp`.
- **Path B — Generate via Google Flow (`flow-mcp`) or Blender:**
  - *Flow:* generate 16:9 stop stills with identical style/lens/light line, then frame-locked start→end clips (`first_frame` + `last_frame`, 4–8 s). Idle loops use identical start & end stills. **Quote with `max_credits: 0` and get approval before spending.** Follow `references/flow-pipeline.md`.
  - *Blender (`blender` / `blender_blender`):* for 3D rooms (`ghost-gallery`) export CC0/generated `.glb` assets, or block out an exact interior camera path and render with `generate_video` (following its 4-step approval gate) or request a `generate_gaussian_world` splat. See `references/mcp-ecosystem.md`.
- **Path C — MIT stand-in media:** fetch from `https://motionsites-ai.github.io/<ref>/assets/<file>` (exact names in the prompt; GitHub Pages sends CORS `*`).
  - Show a subtle visible tag: `Stand-in film`.
  - Do NOT reuse contradicting photos (e.g. shave photo on a cafe site) — use a matching tone panel labelled with what belongs there.
  - Write `assets/CREDITS.txt` (`from Motionsites-AI/<ref>, MIT`).
  - Always include a ready-to-paste shot list in the hand-off.

### 5. Build & scrub-engine gotchas (`scrub.js` / Worker frame cache)
Build inside the existing project stack, or one self-contained `index.html` with `assets/`. Keep the reference's scroll engine math and retune film-specific numbers (loop points, phone `focus(t)`, crops, visual-cue fades). Scale headline sizes if changing display font width. Put a gradient/panel behind copy over moving frames.

Avoid the bugs that break walk-in sites:
- **Never scrub `<video>.currentTime` on unencoded video** — generated clips often have 1 keyframe and freeze/stutter.
- **Absolute URL inside Blob Worker:** pass `new URL('assets/walk.mp4', location.href).href`.
- **Never test via `file://`:** `fetch()` inside workers requires HTTP (`python3 -m http.server 8000` or `shoot.py`'s auto-server).
- **Zero black flash:** show the poster as CSS `background-image` under the canvas while decoding, and keep it when `VideoDecoder` is missing.
- **Bounded memory:** keep JPEG blobs in RAM, only ~36–40 decoded `ImageBitmap`s in an LRU window, closing distant ones.
- **Mobile decode cap:** decode at max `1280px` wide when shorter side `< 820px`.
- **Repeated frames:** detect/skip duplicate consecutive frames in AI footage (see `barbershop-walk-in`).
- **Idle loops:** restart on `ended` if loop point equals duration.
- **Multi-clip walks:** load sequentially in walk order (2 at a time), holding last frame until next clip starts (see `alpine-tower-ride`).
- **Do not unnecessarily re-encode** original crisp footage if size is reasonable; recompression softens and shifts seam frames.

### 6. Real CTA, Check & Hand Over
- End CTA must work: booking URL, `mailto:`, `tel:`, or real form endpoint — never fake `"You're booked!"` (label preview forms clearly).
- Check with `python3 scripts/shoot.py index.html shots/ --scroll-stops 5 --reduced-motion` (or `meander-qa`): poster shows immediately, smooth reverse scroll, clean phone view, clean console.
- Hand over: run instructions, files to swap with user media, `[square bracket]` placeholders, and stand-in notice/shot list if Path C was used.
