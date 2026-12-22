---
name: meander
description: >-
  Use when the user wants a scroll-scrubbed "fly through the world" landing page, a diorama or
  3D-world hero, or a continuous camera-flight web experience made with Google Flow through
  flow-mcp. Don't use for ordinary static landing pages, or for linear social/UGC video edits
  with no scroll-scrub page (call the flow_* tools directly for those).
license: MIT
compatibility: Needs the flow-mcp MCP server (Node 22+, Google Chrome, a Google account with Flow credits), ffmpeg and ffprobe, and optionally Python 3 with Pillow.
---

# Meander

Builds a landing page where **scroll drives a camera**: it dives from outside a scene into its interior, then flows on into the next scene with no visible cut. The art is generated in Google Flow through the `flow-mcp` tools (stills: Nano Banana, free; clips: Omni 1.2 Flash, paid in Flow credits). The page only scrubs pre-rendered video by scroll position; the camera genuinely moves.

You produce: N scene stills, N camera clips, (architecture B only) N-1 connector clips, scrub-encoded files, and a framework-agnostic engine that plays the whole chain as one flight.

## The six rules that decide quality and cost

1. **No paid clip without an approved total.** Get Flow's live quote first (`references/flow-pipeline.md`, "Quote before you spend"), put the real credit total in front of the user, and queue video only after a yes. A paid job cannot be undone, and an unapproved batch is the most expensive mistake available.
2. **Seams are frame-identical.** A connector or the next leg starts and ends on frames extracted from the RENDERED neighbouring clips (`extract-seams`), never on the original stills. Every render differs a little, so a still-based seam pops. Render and inspect the dives first, then the connectors.
3. **Clips are 10 s or less.** Past 10 s an Omni 720p second costs double and the free 1080p upscale stops. Dives and legs of 8 s and connectors of 5 s cost 24 and 15 credits at 720p.
4. **Frames or references, never both.** Flow's composer drops `reference_images` when `first_frame` or `last_frame` is set. Style consistency comes from the byte-identical style preamble in every still prompt, not from a reference image.
5. **Mobile is a native 9:16 chain or an explicitly labelled stopgap.** A centre-crop of a 16:9 clip shows about a third of the scene. Offer the native chain with its roughly doubled cost; ship the crop only when the user chose it knowing that.
6. **Never pay twice for one clip.** A reply with `still_working` and `task_id` is not a failure: poll `flow_wait`, never repeat the call. A clip that finished in Flow but has no local file is fetched with `flow_assets` then `flow_download` (free). An empty queue proves nothing.

## Working in Antigravity

- **Track the build** with `update_steps`, using the eight steps below. Mark each done as you finish it.
- **Ask with `ask_question`** for enumerable choices (camera, mobile, tier, approval). Ask the **subject as an open question in plain prose**: a made-up list of industries decides the user's business for them. Skip anything the user already stated.
- **Look at images with `read_file`** (it shows PNG and JPEG to you). Stills, seam sheets and motion strips are judged by eye.
- **Delegate QA** to the bundled `meander-qa` subagent (`invoke_subagent`, `TypeName: "meander-qa"`) so contact sheets stay out of your context.
- **Scripts are black boxes.** Run `node scripts/<name>.mjs --help` or `python3 scripts/knockout.py --help` first, then call them; do not read their source. Paths below are relative to this skill's folder. Bundled scripts never spend credits.
- **flow-mcp tools** are lazy by default: read `<app-data-dir>/mcp/flow/<tool>.json` for the schema, then `call_mcp_tool`. If the six hot tools are marked eager they are called directly. See `references/antigravity-setup.md`.
- Keep a short `build-log.md` in the project folder: each job id, scene, file and credits. It is how you resume after an interruption without re-spending.

## Step 0 - Preflight

Run `node scripts/preflight.mjs`. It checks Node 22+, ffmpeg, Chrome, Python/Pillow, and whether flow-mcp is built and registered. If flow-mcp is missing or unregistered, read `references/antigravity-setup.md` and run `node scripts/setup-flow-mcp.mjs --flow-mcp-dir <path> --dry-run` for the user to approve, then without `--dry-run`. Tell the user to run `npm run login` inside flow-mcp and sign in to Google by hand: you cannot, and must never type credentials. Then call `flow_status` `{ "detailed": true }` and relay any `hint`; plan and credits come from here. Read `references/flow-pipeline.md` once now.

## Step 1 - Interview

If the user says not to ask questions, ask only the subject (when missing) and the spend approval in Step 2, state your defaults for everything else in one short list, and carry on.

1. **Subject** (open prose): the business or idea, a one-line pitch, a brand name if there is one.
2. **Brand kit:** 4 to 6 named hex values, a display name, a tone. Offer: they hand it over, you propose it for approval, or you read it from their site.
3. **Art direction:** default soft matte clay diorama, isometric, tilt-shift miniature. Alternatives are in `references/prompts.md`. The choice becomes the style preamble reused verbatim in every still.
4. **Camera style, always asked, by feel.** It is the film's personality:
   - *Fly through the world* (architecture **B**): the camera dives into each scene, pulls up and hops to the next. Expressive; reverses direction at seams, which suits miniatures.
   - *One continuous walkthrough* (architecture **A**): a single forward flight gliding scene to scene, never pulling back. Suits grounded or photoreal worlds. No connectors.
   - *Locked isometric glide* (architecture **A** plus the locked-iso clause): one fixed angle for the whole film, the world sliding past. Calmest and cheapest to re-roll.
5. **Journey:** 5 to 7 ordered scenes from the subject's own value chain, each with `subject`, `eyebrow`, `title`, one-line `body`, 0 to 3 tags. The last is the hero product and the call to action. Propose a set; let the user edit.
6. **Mobile, always asked:** "Desktop only" or "Desktop + mobile (native 9:16, about twice the video credits)". State the credit number. Desktop-only still degrades gracefully on a phone; the engine's phone handling is always on.

Intake slots and prompt templates are in `references/prompts.md`.

## Step 2 - Budget gate

1. Probe the live price for each distinct model, resolution and duration you plan (`max_credits: 0` probe, see `references/flow-pipeline.md`).
2. Compute: architecture B is `N` dives + `N-1` connectors; architecture A is `N` legs; a mobile chain doubles it; add about 15% for re-rolls. Stills cost 0.
3. Show the user: the plan, the per-clip quote, the total, their `credits_remaining`, and Flow's pacing (one generation at a time with a 25 to 70 s pause, so 9 clips take a long while).
4. `ask_question`: *Approve this spend* / *Draft the whole chain at 360p first (about a third of the cost, then re-render at 720p)* / *Change the plan*. Suggest the draft unprompted when the balance is tight or the concept is risky. A free account has 50 credits a day and may need several days; say so.
5. Queue nothing paid before the answer.

## Step 3 - Stills (free)

One 16:9 still per scene, all sharing the identical style preamble (`references/prompts.md`). Make them with `flow_generate` (`type: "image"`, exact prompts) or `flow_agent_images` (fast parallel, looser). Use one path for all N. Put them in a folder of their own (`<Brand>-stills`).

**Look at every still** with `read_file`. They must read as one world: same angle, palette, light, island scale, centred subject. Re-roll any off-style one before going on. Optional floating scenes: `python3 scripts/knockout.py knockout <stills>` (keep the solid-background originals as clip start frames). Posters: `node scripts/prepare-assets.mjs still-to-webp --in <stills> --out assets/`.

## Step 4 - Render the chain

Follow `references/flow-pipeline.md` for exact calls. Always `type: "video"`, `model: "Omni 1.2 Flash"`, `aspect_ratio: "16:9"`, explicit `resolution` and `duration`, a `max_credits` that matches what was approved, and a separate project folder per phase.

- **Architecture B.** (1) Queue all N dives in one call (`first_frame` = the still, 8 s). (2) `flow_wait` until finished. (3) `node scripts/prepare-assets.mjs extract-seams --clips ... --names ... --out-dir seams/`. (4) Open each dive's `motion-strip` and its first and last frame; re-roll a dive that morphs, grows text, or ends badly. (5) Queue the N-1 connectors with `first_frame` = `last_<dive i>.png` and `last_frame` = `first_<dive i+1>.png` (5 s). (6) Inspect them.
- **Architecture A.** One leg per call. Leg 0 starts on still 0; each later leg starts on the previous leg's real last frame and has **no** `last_frame`. After every leg extract its last frame and motion strip, look, and only then start the next. Use the leg prompt with the motion-handoff clauses verbatim.
- **Mobile chain (if chosen).** A second chain, `aspect_ratio: "9:16"`, frame-locked against its own 9:16 renders. Start canvases come from `python3 scripts/knockout.py portrait-canvas --bg <BG_HEX>` (dioramas) or native 9:16 stills (photoreal).

While jobs run, call `flow_wait` repeatedly and report progress. If a clip is refused or keeps failing, use the recovery table in `references/flow-pipeline.md`.

## Step 5 - Encode

- Desktop: `node scripts/prepare-assets.mjs encode-desktop --in <clip> --out assets/vid/<name>.mp4` for every clip, the same settings for all.
- Mobile (native 9:16 only): `encode-mobile --in <clip> --out assets/vid/<name>-m.mp4 --poster-out assets/<name>-m.webp`. It refuses landscape input; pass `--crop-fallback` only for an approved stopgap.
- Details and why: `references/encoding-and-qa.md`.

## Step 6 - Assemble the page

Copy `assets/meander-engine.js` and `assets/index-template.html` into the user's project (or adapt the call into their framework) and fill the `mountMeander` config: one section per scene (`still`, `clip`, copy, `accent`), `connectors` (architecture B, N-1 entries) or `[]` (architecture A, with `crossfade: 0.08`), and the `*Mobile` keys only when the mobile chain exists. Set theme variables to the brand (`--meander-bg` equal to the scene background). Give the hero and finale a higher `scroll` and some `linger`; keep transit scenes brisk. The engine returns `{ destroy, jumpTo, layout }`; call `destroy()` on unmount in a framework. It handles Blob loading, lazy prefetch, seam crossfade, pinned copy, a route rail with `aria-current`, live `prefers-reduced-motion`, and phone hardening. Preload the first poster as in the template.

## Step 7 - QA

Do not skip this; seams are the thing most likely to be wrong.

1. Visual: `seam-contact-sheet` for every adjacent pair and a `motion-strip` per clip; look at them, or delegate to `meander-qa`. Judge composition, angle and props, not pixel difference.
2. Live: serve the folder (daemon) and test in a real browser: `/browser` in the IDE, the built-in browser in the App, the `chrome-devtools` skill or headless Chrome in the CLI. Check console errors, that `video.seekable.end(0) > 0` and `currentTime` follows scroll, screenshots either side of each seam, reduced motion shows stills, and (mobile build) portrait clips at a throttled phone viewport.
3. Fix by re-rolling the one bad clip, re-extracting its seam frames and redoing any connector that touches it.

Full protocol: `references/encoding-and-qa.md`.

## Step 8 - Hand off

Report: where the files and page are, how to run it, credits spent against the estimate, the mobile mode (native or crop stopgap), and what to look at. Mention that Flow's clips carry a small sparkle watermark in the bottom-right corner and that AI-content disclosure is the user's to handle. Offer next tweaks (copy, pacing `scroll`/`linger`, re-rolling a scene).

## Gotchas

| Symptom or temptation | What to do |
|---|---|
| User asks for 12 s or 15 s clips | Explain the 10 s price cliff; use 8 s dives and 5 s connectors, or `flow_extend` only for one hero shot |
| `max_credits` default of 25 skips a 30-credit clip | Set `max_credits` to the approved per-clip quote |
| Connector built from the stills "to parallelise" | Not allowed: it pops. Render dives first, then extract frames |
| "Attach a style reference to every dive" | Dropped by Flow when `first_frame` is set. Use the preamble |
| `flow_wait` returned unfinished | Call it again. Do not requeue |
| Prompt names an unwanted object ("no phone") | Describe what is in frame instead; naming can draw it |
| Mid-clip "at 6 s it opens into a plaza" | Name the destination from the start with no timestamp |
| `.mp4` in a `flow_generate` result is silent | Fine: Meander strips audio; never prompt for sound |
| Upscaled 1080p never arrives | Download `original` and use `encode-desktop --upscale-1080` |
| Seam pop only after switching model | One model for the chain; a stubborn single clip may use Veo 3.1 - Lite, checked by eye |

## References

- `references/prompts.md`: intake slots, style preambles, Flow prompt rules, and every prompt template (stills, legs, dives, connectors, copy).
- `references/flow-pipeline.md`: credits, quote probe, exact `flow_*` calls per phase, pacing, recovery.
- `references/encoding-and-qa.md`: encodes, Flow finishing notes, the two-stage QA protocol.
- `references/antigravity-setup.md`: installing Meander and flow-mcp on the CLI, IDE and App, OS notes.
