# Flow pipeline: flow-mcp recipes, prices, recovery

Facts here come from flow-mcp's own source and notes (Dec 2026). Flow's UI and prices move; the live quote from `flow_generate` always wins over any number below.

## Contents
- Calling flow-mcp from Antigravity
- Credits and plans
- Quote before you spend
- Phase 0: session and project
- Phase 1: stills
- Phase 2A: architecture A legs
- Phase 2B and 3: architecture B dives and connectors
- Phase 4: the native 9:16 mobile chain
- Pacing and project folders
- Recovery and anti-double-spend

## Calling flow-mcp from Antigravity

`flow-mcp` is a local stdio MCP server that drives a dedicated Chrome window signed in to Flow. In Antigravity every MCP tool is **lazy** unless marked eager in `mcp_config.json`:

1. Read the schema at `<app-data-dir>/mcp/<serverName>/<toolName>.json` (the system prompt names the exact directory; for the CLI it is `~/.gemini/antigravity-cli/mcp/flow/`).
2. Call it with the built-in `call_mcp_tool` (`ServerName`, `ToolName`, `Arguments`).

With the six hot tools marked `"eager": true` (see `assets/mcp_config.example.json` or `scripts/setup-flow-mcp.mjs`) they appear directly as `mcp_flow_flow_generate` and so on. Either way the arguments below are identical.

**Time limit:** no flow-mcp call holds longer than about 45 s. A slower call answers `{ still_working: true, task_id }` and keeps running. Pass that id to `flow_wait`; never repeat the call. `flow_wait` returns within about 40 s even when jobs are still running, so call it again until `finished` is `true`.

## Credits and plans

Flow gives every Google account 50 credits a day (no rollover). Paid Google AI plans add monthly pools, clips of 11 to 15 s, Extend and free upscales.

| Item | Cost |
|---|---|
| Images (newest Nano Banana, currently 3; also 2.1 and 2 Lite) | 0 credits at x1. Native shapes include `16:9` and `9:16`. `download_quality: "upscaled"` gives 2K, free |
| Omni 1.2 Flash, 720p | 3 credits a second up to 10 s, then 6 a second |
| Omni 1.2 Flash, 360p | 1 credit a second up to 10 s, then 2 a second |
| Veo 3.1 - Lite | 4, 6 or 8 s, no `resolution` option. 8 s quoted 10 on Pro and 5 on Ultra; trust the live quote |
| Extend (`flow_extend`) | 1 credit a second at 360p, 3 at 720p, 3 to 10 s per hop, paid plans only |
| Upscale to 1080p | Free up to 10 s on paid plans, then 1 credit a second |

Omni 1.2 Flash clip prices (credits):

| Length | 720p | 360p |
|---|---|---|
| 5 s | 15 | 5 |
| 8 s | 24 | 8 |
| 10 s | 30 | 10 |
| 12 s | 42 | 14 |
| 15 s | 60 | 20 |

**The 10 second cliff.** Past 10 s the 720p price doubles per second (a 12 s clip costs 42 instead of 36, and 15 s jumps to 60) and the free upscale stops. Keep every clip at 10 s or less; 8 s dives and 5 s connectors are the sweet spot.

**Chain totals.** Dive or leg length `d`, connector length `c`:

- Architecture B: `N` dives + `N-1` connectors. N=5 at 720p, 8 s and 5 s: 5×24 + 4×15 = 180 credits (at 360p: 5×8 + 4×5 = 60).
- Architecture A: `N` legs. N=5 at 720p, 8 s: 120 credits (360p: 40).
- A native mobile chain doubles the video total.
- Add about 15% for re-rolls. Stills are free.
- `flow_generate` skips any scene whose quote is above `max_credits` (default **25**): 24 passes, 30 does not. Pass a `max_credits` that matches what you approved.

## Quote before you spend

`flow_generate` with `max_credits: 0` on a VIDEO scene generates nothing and fails with Flow's own quote in the error (an image quotes 0, so it is generated) ("Flow quotes N credits for this scene..."). Probe once per distinct combination of model, resolution and duration, with the same settings you will render:

```json
{ "project": "<Brand>-quote",
  "max_credits": 0,
  "scenes": [{ "type": "video", "model": "Omni 1.2 Flash", "resolution": "720p", "duration": 8, "aspect_ratio": "16:9",
               "prompt": "quote probe" }] }
```

Read the quote from the failed job's `error`, put the real total in front of the user, and only then queue paid work. Each probe still takes a queue slot, so the next job waits out the usual 25 to 70 s pause.

## Phase 0: session and project

- `flow_status` `{ "detailed": true }`: signed in, project open, plan, credits left. If it returns a `hint`, relay it and stop (the user must run `npm run login` inside flow-mcp, sign in to Google by hand, and open a Flow project).
- Optional `flow_new_project` `{ "title": "<Brand> Meander" }`: a fresh project keeps the grid small, so listing and downloading stays fast. Characters belong to a project.
- `flow_techniques` lists 39 prompt presets. Meander's templates carry their own camera move, so do not add a `technique`.

## Phase 1: stills (0 credits)

Pick one path for all N stills, because the two renderers have slightly different character.

**Exact prompts, one at a time** (`flow_generate`, `type: "image"`, leave `model` out to get the newest Nano Banana):

```json
{ "project": "<Brand>-stills", "max_credits": 0,
  "scenes": [{ "type": "image", "aspect_ratio": "16:9", "download_quality": "upscaled", "prompt": "<preamble + subject>" }, "..."] }
```

**Fast parallel batch** (`flow_agent_images`, up to 50 scenes, finished in minutes, one ZIP of originals): the agent rewords each prompt, so the preamble matters less to it and cohesion is looser. Use it for a first pass. Do not attach style `references` for solid-background scenes: the agent copies the reference's background and props.

After either path, open a contact view of the stills with `read_file` (look at each) and check they share angle, palette and light. Re-roll any off-style one with a new `flow_generate` for that scene (`flow_retry` only re-queues jobs that failed). A still whose centre is cluttered or whose island touches the frame edge will make a poor first frame.

Optional float effect: `python3 scripts/knockout.py knockout <stills>` makes the border-connected background transparent. Keep the solid-background PNGs: they are the clip start frames and the posters' fallback.

## Phase 2A: architecture A legs (sequential)

Leg 0 starts on still 0; each later leg starts on the previous leg's real last frame, with **no** `last_frame`.

```json
{ "project": "<Brand>-legs", "max_credits": 25,
  "scenes": [{ "type": "video", "model": "Omni 1.2 Flash", "resolution": "720p", "duration": 8, "aspect_ratio": "16:9",
               "first_frame": "/abs/stills/scene-01.jpeg", "prompt": "<leg prompt>" }] }
```

Generate **one leg per call**, then `flow_wait`. After each leg: `node scripts/prepare-assets.mjs extract-seams` and `motion-strip`, open both with `read_file`, and only then start the next leg, passing either the extracted `last_<name>.png` or the clip's own path as `first_frame` (a `.mp4` first frame means "start on its last frame"; `first_frame_at` picks another second). A bad handoff frame poisons everything after it. Inside one `flow_generate` call, `chain_previous: true` does the same without a pause for review: use it only for 360p drafts.

`flow_extend` (lengthens a clip 3 to 10 s per hop at 3 credits a second) is cheaper than a 15 s Omni clip, but it grows one tile into a long clip. A scrubbed page wants short separate clips, so use separate legs.

## Phase 2B and 3: architecture B dives and connectors

1. All dives can be queued in one call (they only depend on stills): `first_frame` = the still, `duration` 8, 720p.
2. When they finish, `extract-seams --clips dive1.mp4,... --names a,b,...` writes `first_<name>.png` and `last_<name>.png` from the rendered clips.
3. Connector `i` starts on `last_<dive i>` and ends on `first_<dive i+1>`:

```json
{ "project": "<Brand>-conn", "max_credits": 25,
  "scenes": [{ "type": "video", "model": "Omni 1.2 Flash", "resolution": "720p", "duration": 5, "aspect_ratio": "16:9",
               "first_frame": "/abs/seams/last_a.png", "last_frame": "/abs/seams/first_b.png", "prompt": "<connector prompt>" }] }
```

Why: every render differs a little, so a connector that ends on the diorama still will not match the next dive's own first frame, and the seam pops. Passing a rendered clip's `.mp4` path as `last_frame` also works (flow-mcp swaps in that clip's first frame). Veo 3.1 - Lite connectors use 4 or 6 s.

Flow lands near, not exactly on, an end frame. The engine's short seam crossfade covers the difference; a different composition cannot be hidden by it.

## Phase 4: the native 9:16 mobile chain

Only after the user opted in with the credit cost shown. It is a complete parallel chain, frame-locked against its own 9:16 renders.

- **Diorama (solid background):** `python3 scripts/knockout.py portrait-canvas <stills> --bg <BG_HEX>` makes 1080x1920 start canvases from the same scenes. Use them as `first_frame`.
- **Photoreal or full-bleed:** generate native `9:16` stills with `aspect_ratio: "9:16"`.
- Every clip uses `aspect_ratio: "9:16"`. Extract seam frames from the 9:16 renders and build connectors between them. A 9:16 scene next to a cropped 16:9 neighbour pops at both seams.
- Encode with `encode-mobile` and make each poster with `--poster-out`.

## Pacing and project folders

flow-mcp runs one generation at a time with a random 25 to 70 s pause between them. Nine clips therefore take far longer than nine renders. Say so, run `flow_wait` in a loop, and keep the user informed with progress.

Files land in `~/flow-mcp-out/<project>/scene-NN.<ext>`, numbered per folder from the highest number already there, and images and videos share the counter. Use one folder per phase (`<Brand>-stills`, `<Brand>-dives`, `<Brand>-conn`, `<Brand>-mobile`) so file numbers match scene order.

## Recovery and anti-double-spend

| Situation | Do this |
|---|---|
| Reply has `still_working` and `task_id` | `flow_wait` with `job_ids: ["task-..."]`. Never call the same tool again |
| `flow_wait` or the queue shows nothing, but a paid clip was running | An empty queue proves nothing. Look at `flow_assets` first; the clip may be finished in Flow |
| Clip finished in Flow, no file on disk | `flow_assets` `{ "kind": "video" }` then `flow_download` `{ "project", "assets": ["<title>"] }`. Free. Never regenerate |
| `download_quality: "upscaled"` never arrives (it can take minutes or never) | Download `original` and run `encode-desktop --upscale-1080` if a 1080 master is wanted |
| Job failed | Flow already retries a failed tile once. `flow_retry` re-queues the rest; failed tiles are not charged |
| Policy refusal in the error text | It is refunded and retrying cannot help. Reword (drop likenesses and trigger words, add "empty, unoccupied, architectural"), or render just that clip on the other model (`Veo 3.1 - Lite`) and check its seam by eye. Last resort: set `connectors[i]` to `null` so the engine dissolves directly |
| `reference_images` together with `first_frame` / `last_frame` | Flow takes frames or ingredients, never both. The references are dropped and the job notes it. Do not pass them together |
| Need a start frame AND a character | `flow_continue` uses agent mode, but `mode: "exact"` ignores the character and `"likeness"` only approximates the opening frame, so it cannot make a seamless seam. Prefer a frame-exact continuation |
| Mid-clip morph or burned-in text found at QA | Re-roll that clip only, then re-extract its seam frames and redo any connector that touches it |
