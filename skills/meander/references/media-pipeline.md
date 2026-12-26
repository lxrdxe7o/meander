# Unified Media Pipeline

Great pages are carried by their media. Choose media before locking layout around it.

## 5-Tier Order of Preference

1. **The user's own assets** — photos, logos, product renders, or a steady walk-through clip. Ask once if clearly needed; otherwise do not block.
2. **Generate bespoke media & 3D assets** — using your existing MCP servers:
   - **Google Flow (`flow-mcp`):** free Nano Banana stills and frame-locked Omni 1.2 Flash / Veo video (see `references/flow-pipeline.md` and `references/prompts.md`; **always quote `max_credits: 0` and get approval before paid video**).
   - **Blender (`blender` / `blender_blender`):** free CC0 Polyhaven/PolyPizza/Sketchfab models, HDRIs & PBR textures (`search_assets` → `import_asset` → `.glb` export), approved `generate_3d` hero meshes, optional `generate_gaussian_world`, and camera-exact 3D-to-video (`generate_video`, 4-step approval gate). See `references/mcp-ecosystem.md`.
   - **Other generators:** use the formulas below (`image-generator` subagent, etc.).
3. **Curated Media Shelf (166 assets)** — via local `meander` MCP (`search_media` → returns exact `sheet-N.jpg` path). Open the contact sheets (`media/sheet-1.jpg`..`sheet-7.jpg`) with `read_file`, pick by eye, and copy the **exact URL** from `media/MEDIA.md`.
   - Match **edge colour** to page background, **subject position** opposite copy, **palette** to brand, and **motion type** (loop vs scrub).
   - Skip recognisable characters, celebrities, logos, or brands.
   - `site preview` entries (#147–166) are **only** for portfolio/project grids — never as hero backgrounds.
   - Tell the user which shelf items are stand-ins they may want to replace.
4. **MIT Walk-In Stand-In Media** — for Mode 3 physical-place sites without footage, use `https://motionsites-ai.github.io/<ref>/assets/<file>` (exact filenames in the walk-in prompt). Add a visible `Stand-in film` tag, keep `assets/CREDITS.txt`, use tone panels instead of contradicting photos, and deliver a shot list.
5. **Code, WebGL, or Type-Led Hero** — mega display word (`14–28vw`) + mono labels, monochrome + grain + soft static directional falloff (`≤8%` alpha), `5%` dot grid, custom inline-SVG mark, or Three.js/WebGL2 shader. **Never** use grey placeholder boxes, random stock photos, or lorem-picsum.

Before relying on any external URL, verify it responds (ranged GET or `shoot.py` report). Never invent URLs or file paths. When hosting heavy MP4s or `.glb` files externally, **Cloudflare R2** (`cloudflare_cloudflare`) serves them with CORS (`Access-Control-Allow-Origin: *`) and HTTP byte-range headers (`Accept-Ranges: bytes`).

## What Makes Hero Media Work
- **One subject, one continuous shot, no cuts.** Slow ambient motion (gentle orbit, drift, float, subtle push-in). Nothing enters or leaves the frame.
- **Loopable:** end matches start, or mask seam with rAF fade, boomerang, or crossfade.
- **Edges match page background** (flat `#000`, `#fff`, or brand hex) so no seams or dark wash overlays are needed.
- **Defined empty zone** (left half, top 35–40%, or bottom band) where copy lives for the entire duration.
- **Restrained palette:** 2–3 hues + 1 luminous highlight against dark or neutral field; cinematic grade (24fps, soft volumetric light, shallow DOF).
- **No baked text, logos, UI, or watermarks** inside the footage. Paired stills (spotlight/parallax) must be pixel-aligned.

## Prompt Formulas (Still, Motion, Cut-Out, Joint Sequence)

**Still keyframe (16:9, 2K+):**
```
[shot type] of [ONE subject], [material/finish], [pose/state],
placed in the [right third | lower half | center-bottom], occupying ~30% of frame,
[seamless backdrop | environment] that falls off to pure [#000000 | #FFFFFF | brand hex] at all edges,
[lighting: soft rim light / volumetric haze / single warm key],
palette limited to [2–3 colours], [one luminous highlight],
[style: photoreal CGI render | cinematic 35mm still, shallow DOF | hand-painted anime-film background | high-key studio],
large empty negative space on the [left half | top 40%] reserved for a headline,
no text, no logos, no UI, no watermark, 16:9, ultra-detailed.
```

**Motion loop (image-to-video, 5–10 s):**
```
Single continuous shot, no cuts. Camera: [locked | very slow push-in ~5% | slow 15° orbit].
Subject: [rotates slowly in place | floats gently | grass sways | fabric ripples | light pulses softly].
Nothing enters or leaves frame; background stays flat [colour]; lighting constant.
Slow and calm, ~half real-time. 24 fps, 8–10 seconds, seamless loop: last frame matches first.
```

**Cut-out sets:** `"full body [subject] isolated on flat [chroma colour], even studio light, 3:4, consistent style across the set"` → run `python3 scripts/knockout.py knockout` → export WebP with alpha (`≤500 KB`).

**Joint stills for scroll stories:** generate `K+1` stills (16:9) with a byte-identical style line (light, lens, material, bg, palette), passing the previous still as a reference when supported, reserving explicit negative space for each beat's copy. Generate `K` clips between adjacent stills (`first_frame` = still `k`, `last_frame` = still `k+1`, 4–8 s, no sound). For Flow-specific rules (never mix `reference_images` with `first_frame`/`last_frame`, ≤10 s cliff, seam extraction from rendered clips), always defer to `references/flow-pipeline.md`.

**Checks before shipping generated media:** inspect 0%, 50%, and 100% frames — empty text zone in all three, edge colour matches `--bg`, zero stray text/morph artefacts, invisible loop or seam join.

## Placement Rules (CSS & HTML)
- **Background video:** `position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;` with `autoplay muted loop playsinline preload="auto"` and `poster`.
- **Focal control:** `object-position` (e.g. `70% center`), oversize `110–120%`, or translate offsets so subject clears text. Re-aim on mobile or drop below copy in square/4:5 container.
- **Cut-outs:** `object-fit: contain; object-position: bottom; draggable="false"; pointer-events: none;`, sized by `vh`, preloaded with `new Image()`.
- **Tiles:** rounded `overflow: hidden` fixed aspect-ratio box; hover `scale(1.05)` over `700ms`; bottom scrim only where text sits.
- **HLS (`.m3u8`):** native when `video.canPlayType('application/vnd.apple.mpegurl')`, else `hls.js`.
- **Accessibility:** decorative media gets `alt=""` / `aria-hidden="true"`; meaningful images get descriptive `alt`.

## Preparing Video & Posters (`prepare-assets.mjs` & `ffmpeg`)

Prefer `node scripts/prepare-assets.mjs` (cross-platform, auto-detects `libx264`/`libopenh264` and `cwebp`/`libwebp`/Pillow):
```bash
# Seamless looping hero MP4 (with optional 1 s tail-to-head crossfade & poster)
node scripts/prepare-assets.mjs encode-loop --in raw.mp4 --out assets/hero.mp4 --crossfade 1 --poster-out assets/poster.webp
# Scroll-story WebCodecs scrub.js film (plus 1280px mobile copy & poster)
node scripts/prepare-assets.mjs encode-scrub-film --in raw.mp4 --out assets/clip-1.mp4 --mobile-out assets/clip-1-m.mp4 --poster-out assets/still-1.webp
# Meander multi-scene Blob <video> encodes (desktop GOP 8, native 9:16 mobile GOP 4)
node scripts/prepare-assets.mjs encode-desktop --in raw.mp4 --out assets/vid/scene.mp4
node scripts/prepare-assets.mjs encode-mobile --in raw-9x16.mp4 --out assets/vid/scene-m.mp4 --poster-out assets/scene-m.webp
# Stills to WebP (preserves alpha from knockout.py)
node scripts/prepare-assets.mjs still-to-webp --in stills/ --out assets/
```

Raw `ffmpeg` equivalents when customising:
```bash
ffmpeg -i in.mp4 -an -vf "scale=1920:-2,fps=24" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart hero.mp4
ffmpeg -i in.mp4 -an -vf "scale=960:-2,fps=24" -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -movflags +faststart hero-mobile.mp4
ffmpeg -i hero.mp4 -frames:v 1 -vf "scale=1920:-2" -q:v 80 poster.webp
```
