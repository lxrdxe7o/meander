---
trigger: model_decision
description: Guardrails for building scroll-scrubbed worlds with Google Flow via flow-mcp (prevents double-spend, seam pops, and Flow UI/pricing traps).
---

# Meander + Flow guardrails

Apply these whenever you drive `flow-mcp` tools (`flow_*`) in any Meander mode (Fly-Through World, Cinematic Scroll, Walk-In, or Web Builder).

- Call `flow_status` first. Never queue paid video before you have a live quote (a `flow_generate` probe with `max_credits: 0` spends nothing and returns Flow's own price) and the user has approved the total.
- A tool reply with `still_working` and a `task_id` means Flow is still busy, not that it failed. Poll with `flow_wait` and never call the same tool again; a repeat can pay twice.
- If a paid clip finished in Flow but no file arrived, call `flow_assets` then `flow_download` (0 credits). Never regenerate it.
- Architecture B connectors start and end on frames extracted from the RENDERED neighbouring clips (`last_i` and `first_{i+1}`), never on the original scene stills. Render the dives first.
- Keep Omni 1.2 Flash clips at 10 s or less: past 10 s the 720p price doubles (6 credits a second) and the free 1080p upscale stops.
- Never send `reference_images` together with `first_frame` or `last_frame`. Flow's composer takes frames or ingredients, never both, and drops the references.
- Never ship a 16:9 centre-crop as the mobile version. Mobile is a native 9:16 chain the user opted into after seeing its extra credit cost.
- Do not name an unwanted object in a video prompt ("no phone", "no people"); naming it can draw it. Describe the camera and what is in frame.
