# Mode 4: Bespoke Fly-Through World (Google Flow)

Build a multi-scene **scroll-scrubbed "fly through the world" landing page** generated in Google Flow through `flow-mcp` (stills: Nano Banana, free; clips: Omni 1.2 Flash, paid in Flow credits). The page scrubs pre-rendered video by scroll position using `assets/meander-engine.js` (zero-dependency Blob-URL `<video>` chain).

You produce: `N` scene stills, `N` camera clips, `(Arch B only) N-1` connector clips, scrub-encoded MP4s, WebP posters, and a working standalone or framework-mounted page.

## The six rules that decide quality and cost

1. **No paid clip without an approved total.** Probe Flow's live quote first (`max_credits: 0`), show the real total, and queue paid video only after a yes.
2. **Seams are frame-identical.** Connectors and chained legs start/end on frames extracted from the **rendered** neighbouring clips (`extract-seams`), never on the original stills.
3. **Clips are 10 s or less.** Past 10 s Omni 720p costs double (6 credits/s) and the free 1080p upscale stops. Dives/legs of 8 s and connectors of 5 s cost 24 and 15 credits at 720p.
4. **Frames or references, never both.** Flow drops `reference_images` when `first_frame` or `last_frame` is set. Use a byte-identical style preamble in every still prompt.
5. **Mobile is a native 9:16 chain or an explicitly approved stopgap.** A 16:9 centre-crop shows ~1/3 of the scene. Offer the native chain (~2× video credits).
6. **Never pay twice for one clip.** `still_working` + `task_id` means poll `flow_wait`, never repeat the call. If a clip finished in Flow without a local file, use `flow_assets` then `flow_download` (free).

Keep a short `build-log.md` in the project folder recording each job ID, scene, file, and credits spent so you can resume without re-spending.

## Step 0 — Preflight
Run `node scripts/preflight.mjs --mode flow`. If `flow-mcp` is missing or unregistered, read `references/antigravity-setup.md` and run `node scripts/setup-flow-mcp.mjs --flow-mcp-dir <path> --dry-run`, then without `--dry-run`. Have the user run `npm run login` inside `flow-mcp` and sign in to Google by hand (never type credentials). Then call `flow_status` `{ "detailed": true }`, relay any `hint`, and read `references/flow-pipeline.md`.

## Step 1 — Interview
If the user says not to ask questions, ask only the subject (if missing) and spend approval in Step 2, stating defaults in one short list.

1. **Subject** (open prose): business or idea, one-line pitch, brand name. Never suggest a made-up list of industries.
2. **Brand kit:** 4–6 named hexes, display name, tone (provided, proposed, or read from their site).
3. **Art direction:** default soft matte clay isometric diorama with tilt-shift look (alternates in `references/prompts.md`: flat papercraft, glossy toy, claymation, neon night, photoreal architectural). Becomes the verbatim style preamble.
4. **Camera style (always asked by feel):**
   - *Fly through the world* (**Architecture B**): dives into each scene, pulls up, hops to the next. Expressive; suits miniatures.
   - *One continuous walkthrough* (**Architecture A**): single forward flight, never pulling back. Suits grounded/photoreal worlds. No connectors.
   - *Locked isometric glide* (**Architecture A + locked-iso clause**): fixed isometric angle, world slides past. Calmest and cheapest to re-roll.
5. **Journey:** 5–7 ordered scenes (`id`, `label`, `subject`, `eyebrow`, `title`, one-line `body`, 0–3 `tags`). Final scene is hero product + CTA.
6. **Mobile (always asked):** "Desktop only" or "Desktop + mobile (native 9:16, ~2× video credits)" with the exact credit figure.

## Step 2 — Budget gate
1. Probe live price per distinct model/resolution/duration (`max_credits: 0` probe in `references/flow-pipeline.md`).
2. Compute total: Arch B = `N` dives + `N-1` connectors; Arch A = `N` legs; native mobile doubles video total; add ~15% for re-rolls. Stills cost 0.
3. Present plan, per-clip quote, total, `credits_remaining`, and pacing (1 clip at a time with 25–70 s pause). Note free accounts have 50 credits/day.
4. `ask_question`: *Approve this spend* / *Draft at 360p first (~1/3 cost, then re-render at 720p)* / *Change the plan*.
5. Queue nothing paid before approval.

## Step 3 — Stills (0 credits)
Generate one `16:9` still per scene sharing the byte-identical style preamble (`flow_generate` with `type: "image"`, or `flow_agent_images` for looser parallel drafts — use one path for all N in `<Brand>-stills`). **Inspect every still with `read_file`** for shared angle, palette, lighting, island scale, and centred framing. Re-roll off-style stills. Optional floating scenes: `python3 scripts/knockout.py knockout <stills>` (keep solid originals for clip start frames). Posters: `node scripts/prepare-assets.mjs still-to-webp --in <stills> --out assets/`.

## Step 4 — Render the chain
Follow `references/flow-pipeline.md` for exact calls (`type: "video"`, `model: "Omni 1.2 Flash"`, `aspect_ratio: "16:9"`, explicit `resolution`, `duration`, `max_credits` matching approved quote, separate project folder per phase).

- **Architecture B:** Queue all `N` dives (`first_frame` = still, 8 s) → `flow_wait` → `extract-seams` → inspect each `motion-strip` + first/last frame → queue `N-1` connectors (`first_frame` = `last_<dive i>.png`, `last_frame` = `first_<dive i+1>.png`, 5 s) → inspect.
- **Architecture A:** **One leg per call.** Leg 0 starts on still 0; each later leg starts on the previous leg's rendered `last_<leg>.png` with **no** `last_frame`. Keep motion-handoff clauses verbatim. Extract & inspect after each leg before starting the next.
- **Mobile chain (if chosen):** Parallel `9:16` chain frame-locked against its own `9:16` renders. Start canvases from `knockout.py portrait-canvas --bg <BG_HEX>` (dioramas) or native `9:16` stills (photoreal).

## Step 5 — Encode
- Desktop: `node scripts/prepare-assets.mjs encode-desktop --in <clip> --out assets/vid/<name>.mp4` (uniform settings, H.264 yuv420p, GOP 8, crf 20, `-an`, `+faststart`).
- Mobile (native 9:16 only): `node scripts/prepare-assets.mjs encode-mobile --in <clip> --out assets/vid/<name>-m.mp4 --poster-out assets/<name>-m.webp` (GOP 4, 720 wide; `--crop-fallback` only if user explicitly approved stopgap).

## Step 6 — Assemble the page
Copy `assets/meander-engine.js` and `assets/index-template.html` into the project (or integrate `mountMeander` into React/Vue/Svelte/Astro calling `destroy()` on unmount). Set theme vars (`--meander-bg` = scene background), give hero/finale longer `scroll` + `linger` (keep ≤0.6), pass `connectors` (Arch B) or `[]` with `crossfade: 0.08` (Arch A), and add `*Mobile` keys only when built. Apply MotionSites typography/polish tokens from `references/design-system/craft.md` and `references/techniques/` where appropriate. Preload the first poster.

## Step 7 — Dual QA
1. **Visual seams & motion:** `seam-contact-sheet` per adjacent pair + `motion-strip` per clip (or delegate to `meander-qa`). Judge composition, angle, and props, not pixel diff.
2. **Live browser:** serve over HTTP, run `python3 scripts/shoot.py index.html shots/ --scroll-stops 6 --reduced-motion` (plus Chrome/DevTools check for `video.seekable.end(0) > 0`, `currentTime` tracking, 390×844 throttled mobile portrait check).
Fix by re-rolling only the bad clip, re-extracting its seams, and redoing adjacent connectors.

## Step 8 — Hand off
Report file paths, run command, credits spent vs estimate, mobile mode (native or crop stopgap), and what to inspect. Disclose the bottom-right sparkle watermark and invisible SynthID mark (AI-content disclosure is the user's responsibility). Offer follow-up tweaks (copy, `scroll`/`linger`, re-rolling a scene).

## Gotchas

| Symptom or temptation | What to do |
|---|---|
| User asks for 12 s or 15 s clips | Explain the 10 s price cliff; use 8 s dives and 5 s connectors, or `flow_extend` only for one hero shot |
| `max_credits` default of 25 skips a 30-credit clip | Set `max_credits` to the approved per-clip quote |
| Connector built from stills "to parallelise" | Not allowed: pops. Render dives first, then extract frames |
| "Attach a style reference to every dive" | Dropped by Flow when `first_frame` is set. Use the preamble |
| `flow_wait` returned unfinished | Call it again. Never requeue |
| Prompt names an unwanted object ("no phone") | Describe what is in frame instead; naming can draw it |
| Mid-clip "at 6 s it opens into a plaza" | Name the destination from the start with no timestamp |
| `.mp4` from `flow_generate` is silent | Fine: Meander strips audio; never prompt for sound |
| Upscaled 1080p never arrives | Download `original` and run `encode-desktop --upscale-1080` |
| Seam pop after switching model | Use one model for the chain; stubborn clip may try Veo 3.1 - Lite checked by eye |
