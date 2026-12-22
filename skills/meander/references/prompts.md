# Prompts and intake

## Contents
- Intake checklist
- Style preamble (and alternates)
- Writing prompts that Flow renders well
- Scene still prompt
- Architecture A: leg prompt, mid-leg moves, locked-iso clause
- Architecture B: dive prompt, connector prompt
- Copy per section

## Intake checklist

Collect and write down before anything generates:

- `SUBJECT`: the business and a one-line pitch, in the user's words.
- `BRAND_NAME`: display name.
- `PALETTE`: 4 to 6 named hexes, for example `taro #9B7EBD, cream #F5EDE0, caramel #C88A5A, matcha #8FB98A, plum #3A2E48`. Pick one (usually the lightest) as the scene background colour `BG_HEX` and one as the primary accent.
- `TONE`: a word or two (cozy and premium, playful, industrial).
- `STYLE`: the art direction (default below).
- `SECTIONS[]`: ordered. Each has `id`, `label`, `subject` (what is IN the scene), `eyebrow`, `title`, `body` (one sentence), `tags[]` (0 to 3). The last section is the hero product plus the call to action. 5 to 7 sections works well.
- `CAMERA`: fly-through (architecture B), walkthrough (architecture A), or locked-iso (architecture A plus the locked-iso clause). Always asked.
- `MOBILE`: yes or no. Always asked, with the extra credit cost stated.
- `VIDEO_TIER`: draft (Omni 1.2 Flash 360p) or final (Omni 1.2 Flash 720p). Chosen by cost with the estimate stated.

## Style preamble

Reuse byte for byte in every scene still prompt. The identical text is what makes the world read as one place. Swap the bracketed parts only.

```
Isometric low-poly 3D diorama floating as a small rounded island on a plain solid
[BG_HEX] background with a soft contact shadow beneath it. Soft matte clay 3D render,
rounded toy-model shapes, gentle warm studio lighting, soft long shadows, tilt-shift
miniature look. Cohesive colour palette of [PALETTE]. Highly detailed, centred
composition, with no text, no letters, no numbers and no logos anywhere.
```

Alternates (replace the first two sentences, keep the palette and no-text tail):

- Flat papercraft: "Isometric layered paper-craft diorama, matte cardstock, clean die-cut edges, subtle drop shadows between layers."
- Glossy toy: "Isometric glossy vinyl-toy diorama, smooth plastic shading, soft rim light, collectible figurine look."
- Claymation: "Isometric stop-motion clay set, visible thumbprints, handmade plasticine texture, soft studio softbox light."
- Neon night: "Isometric miniature at night, warm interior glow and neon signage, moody rim light, wet reflective ground."
- Photoreal architectural (real estate, hospitality, luxury): "Ultra-photorealistic architectural photography of a single cohesive [subject], cinematic wide-angle, warm golden-hour light, natural materials, restrained designer furnishings, a breathtaking view, editorial magazine quality, shallow depth of field, empty and unoccupied." For photoreal, skip the floating-island framing and the knockout: scenes are full-bleed, a dark page background reads premium, the camera glides through doorways and glass instead of opening a roof, and cohesion comes only from the identical preamble.

## Writing prompts that Flow renders well

These come from what flow-mcp's own playbook learned the hard way. Each line says what to write.

- **Order:** subject and action, then shot size and camera move, then location, then visual style, then lighting.
- **One shot, one camera move, one action with a beginning and an end** per clip. A continuous activity ("wandering", "working a knot") makes the model loop aimless motion for the whole clip.
- **Describe what is in frame instead of naming what is absent.** Write "an empty sunlit studio" instead of "no people"; naming an unwanted object can draw it.
- **Name the destination space from the first words of the prompt, with no time attached.** "The camera glides into the warm roasting hall" grows in smoothly. "At 6 seconds it opens into a plaza" comes back as a hard cut.
- **Keep products oriented.** If a bottle, can or cup must appear, say its lid stays at the top in every frame. Flipping or rotating it end over end swaps its ends mid-clip.
- **Keep to motion Omni renders cleanly:** gliding, descending, rising, orbiting, parallax. Scattered confetti, sparks, splashes, flying debris, crowds, thrown objects and vehicles turning in a tracking shot fall apart.
- **Leave `on_screen_text` unset.** flow-mcp opens and closes every video prompt with a no-subtitles, no-text clause, because Omni otherwise burns garbled captions into the picture.
- **Do not combine a `technique` id with your own camera instruction.** Two camera instructions fight; the templates below already carry the camera move.
- **Make each still in the clip's own shape** (`16:9` for the desktop chain, `9:16` for the mobile chain), so the first frame of the clip is the still with no crop or letterbox.
- **Prefer drawn scenes to photographs of real people.** A character made from a real-looking photo can be refused for video as a possible prominent person, and retrying never changes that.

## Scene still prompt

`flow_generate` with `type: "image"` (newest Nano Banana, 0 credits) or `flow_agent_images`.

```
[STYLE PREAMBLE]
Subject: [SECTION.subject: the building or space, a few figures doing the work, and the props
that mark this stage of the business].
```

- Name concrete props (tanks, cauldrons, conveyor, crates, awning, string lights, benches, scooters, map pins); they anchor the scene.
- The final hero section drops the island framing: one oversized product centrepiece floating on the same background with a few small orbiting props.
- Compose for the centre. Every clip renders `object-fit: cover`, so keep the focal subject horizontally centred with a little headroom and nothing essential at the far edges.
- Ask for `aspect_ratio: "16:9"`.

## Architecture A: one continuous forward take

The first leg starts on scene 0's still. Every later leg starts on the previous leg's ACTUAL last frame and has no end frame (an end frame of a wide establishing shot forces the camera to pull back, the main cause of stutter). Keep the bold clauses verbatim: they are the motion handoff contract.

```
Single continuous cinematic shot, no cuts. **Continue the same slow, steady forward glide.**
[MID-LEG MOVE, optional, from the library below.] The camera moves into [SCENE i] toward
[FOCAL POINT]. **In the final second, settle back into a slow, steady forward glide toward
[the doorway / opening / direction of the next scene].** [STYLE tail + PALETTE]. Smooth,
graceful, slow motion, subtle parallax.
```

Mid-leg move library (a reversal is safe inside one clip; only a seam may never reverse):

- Half-orbit (product, luxury): "sweeping in a slow half-orbit around [the hero object], keeping it centred, then continuing past it"
- Crane-up reveal (atriums, campuses): "rising smoothly as the full scale of [the space] reveals below"
- Low lateral track (production lines, counters): "tracking low and level alongside [the line], foreground objects sliding past in parallax"
- Push-in and ease back (craft, detail): "pushing in close to [the craft moment] until it nearly fills the frame, then easing gently back out"
- Rise and swoop (travel, outdoors): "climbing in a gentle arc over [the terrain], then swooping down toward [the next focal point]"

Locked-iso clause (`CAMERA` = locked isometric glide): skip the library and put this in the mid-leg slot of every leg, verbatim:

```
The camera keeps exactly the same high isometric angle throughout, with no rotation, no orbit and no tilt.
It only travels straight and level, the world sliding past beneath the same view.
```

Look at each leg's last frame before generating the next. It should read as a frame from a calm forward glide. A leg that ends mid-orbit, or in a rotated view, poisons every leg after it: re-roll it first.

## Architecture B: dives and connectors

Dive clip (first frame = the scene still, 16:9):

```
Single continuous cinematic shot, no cuts. The camera begins high and far, looking down at the
whole [SECTION.subject] from outside like a tiny model, then glides forward and descends toward
it, sweeping in toward [FOCAL POINT] as if flying inside. As the camera pushes in, the roof and
upper structure gently lift away to reveal the warm interior. [STYLE tail, PALETTE]. Smooth,
graceful, slow motion, subtle parallax.
```

For a scene with no building to open (a field, a plaza, a road), replace the roof sentence with "The camera flies low across [the scene] toward [focal point]."

Connector clip (first frame = the extracted LAST frame of dive i, last frame = the extracted FIRST frame of dive i+1, both from the rendered clips):

```
Single continuous cinematic shot, no cuts. The camera smoothly pulls up and back out of [SCENE i],
rising into the sky, then glides forward across the connected miniature world and arrives above
[SCENE i+1], beginning to descend toward it. One connected miniature world, seamless flowing aerial
transition. [STYLE tail, PALETTE]. Smooth, graceful slow motion.
```

The final connector into a hero-product finale: "...glides forward and the world dissolves toward a single giant [PRODUCT] floating in soft [BG] space, arriving in front of it."

Architecture B reverses the camera direction at every seam (forward dive, then pull-out). That reads as an intentional "zoom out to the map" in a miniature world and as a rewind stutter in a grounded one.

## Copy per section

- `eyebrow`: 2 to 4 words, a value-prop label.
- `title`: 3 to 6 words, the beat's headline. The first section carries the site's hero line; the last carries the payoff and the call to action.
- `body`: one plain sentence from the visitor's side.
- `tags`: 0 to 3 short proof chips.
