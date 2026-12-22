# Encoding and QA

## Contents
- Why encoding matters for scrubbing
- Desktop encode
- Mobile encode
- Flow-specific finishing notes
- Stage 1: visual seam and motion audit
- Stage 2: live browser audit
- Quick fixes

## Why encoding matters for scrubbing

Scrubbing sets `video.currentTime` from the scroll position on every frame. Two things decide whether that feels smooth:

1. **Seekability.** Many hosts, and `python3 -m http.server`, do not serve byte ranges, which pins `video.seekable` to `[0,0]` and clamps every seek to frame 0, so the video looks frozen. The engine fetches each clip as a Blob and plays it from an object URL, which is always seekable. Short keyframe spacing is still worth having because decoding a seek costs the frames between the keyframe and the target.
2. **Audio.** Flow's clips carry 0.03 to 0.05 s more sound than picture. Stripping audio (`-an`) removes that mismatch, and nothing here uses sound.

## Desktop encode

```
node scripts/prepare-assets.mjs encode-desktop --in dive1.mp4 --out assets/vid/farm.mp4
```

Defaults: no audio, H.264 yuv420p, `crf 20`, GOP 8, `+faststart`, a light unsharp. It keeps the source resolution. Omni's native video is 720p; a free 1080p upscale exists on paid plans for clips of 10 s or less. If you only have the 720p original and want a 1080 master, add `--upscale-1080` (lanczos; it adds pixels, not detail). Use the same settings for every clip so quality is uniform.

## Mobile encode

```
node scripts/prepare-assets.mjs encode-mobile --in dive1-9x16.mp4 --out assets/vid/farm-m.mp4 --poster-out assets/farm-m.webp
```

Defaults: 720 wide, GOP 4 (a phone decoder's seek cost grows with frames since the last keyframe), `crf 23`, no audio. It **refuses a landscape clip**: the mobile version is the native 9:16 chain, not a crop. `--crop-fallback` exists only for the case where the user saw the credit cost, declined the portrait chain, and approved a centre-crop in words. Say so in the final report when it is used. `--poster-out` writes frame 0 of the encoded clip as WebP; wire it as `stillMobile`.

Stills for the page: `node scripts/prepare-assets.mjs still-to-webp --in <stills dir> --out assets/` (never upscales; `cwebp`, else ffmpeg, else Pillow).

## Flow-specific finishing notes

- **The sparkle watermark.** Google's video models put a small four-point sparkle in the bottom-right corner (about 71 px at 1080p). Tell the user it is there. `flow_assemble` with `remove_watermark: true` can paint it out on a joined film, but Meander serves separate clips, so for a page decide with the user: crop the stage slightly, accept it, or leave it. The invisible SynthID mark stays either way and platforms expect AI-content disclosure.
- **Sharpness snap at a handoff.** An Omni clip softens over its 8 to 10 s while the next clip opens crisp from a still, which can read as a small "skip". The engine crossfade hides most of it. If a seam still pops, raise `crossfade` a little for that page.
- **Audio never matters here**, so do not pay attention to Veo's sound.

## Stage 1: visual seam and motion audit

Run after encoding and before building the page. Open every PNG with `read_file` (the model reads images).

1. Seam sheet: for each adjacent pair, end of clip i and start of clip i+1.
   ```
   node scripts/prepare-assets.mjs seam-contact-sheet --pairs last_a.png:first_b.png,last_b.png:first_c.png --out qa/seams.png
   ```
   Judge by composition, camera angle, and props, not by pixel difference: at 720p a correctly locked seam can still differ in shimmer. A real mismatch shows different content.
2. Motion strip per clip:
   ```
   node scripts/prepare-assets.mjs motion-strip --clip dive1.mp4 --out qa/dive1-strip.png
   ```
   First and last frames alone miss a mid-move morph. Look for objects that change identity, burned-in text, a cut, or (architecture A) a camera that turns around.
3. Streams: `ffprobe -v error -show_streams -of json <clip>` must show h264, yuv420p, no audio stream, and `height > width` for every `-m.mp4`.

To keep your own context small, hand this stage to the **`meander-qa`** subagent (`invoke_subagent`, `TypeName: "meander-qa"`) with the folder and the architecture; it replies with a PASS/FAIL list.

## Stage 2: live browser audit

1. Serve the folder: `python3 -m http.server 8080` as a daemon (`run_command` with `IsDaemon: true`).
2. Drive it with a real browser, whichever your surface offers:
   - **Antigravity IDE / VS Code extension:** `/browser <task>` runs the browser subagent in your local Chrome (Chrome 144+ with remote debugging allowed at `chrome://inspect/#remote-debugging`).
   - **Antigravity App:** the built-in browser handles plain-language browser tasks.
   - **Antigravity CLI:** use the `chrome-devtools` skill (Chrome DevTools MCP) if installed, else headless Chrome/Playwright via `run_command`.
3. Check:
   - Console has no errors and no asset returns 404.
   - `video.seekable.end(0) > 0` for a loaded clip, and `video.currentTime` moves as you scroll through its band.
   - A screenshot just before and just after each seam looks continuous.
   - First scene shows immediately (its poster is the LCP image).
   - With emulated `prefers-reduced-motion: reduce` the page shows stills and no video.
   - Mobile build only: emulate about 390x844 with CPU throttled 4 to 6x, scroll fast, and check the clip tracks without freezing, `videoWidth < videoHeight` for the served clip, and the poster matches the clip's first frame.
4. Stop the server (`manage_task` kill).

## Quick fixes

| Symptom | Cause and fix |
|---|---|
| Pop at a seam | A connector used a still instead of the neighbour's rendered frame. Re-extract with `extract-seams` and re-render that connector |
| Video frozen at frame 0 | Served without byte ranges and loaded another way. Use the engine's Blob loading |
| Heavy files | Not encoded with `encode-desktop` (GOP 8, crf 20) |
| Phone scrub stutters | Serve the `-m.mp4` encodes; tighten GOP to 2 if still choppy |
| Blank scene on iOS | The poster was hidden before a frame painted, or `muted`/`playsinline` were stripped. Keep the engine's defaults |
| Page jumps on mobile | A custom resize handler runs on URL-bar changes; keep the engine's width-only rule |
