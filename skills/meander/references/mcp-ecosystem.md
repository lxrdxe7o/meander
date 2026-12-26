# Existing MCP Ecosystem Playbook

Meander runs **offline-first** with zero cloud design subscription. It bundles one local zero-dependency catalog MCP (`meander`) and orchestrates the MCP servers you already have installed: **Stitch**, **Blender**, **Google Flow**, and **Cloudflare**.

## Server Roles at a Glance

| MCP Server | Role in Meander | Auth / Cost |
|---|---|---|
| **`meander`** (bundled local) | Instant progressive lookup across 36 reference designs, 58 technique recipes, 166 media entries, and craft tokens | None / free / offline |
| **`stitch_StitchMCP`** | Bespoke visual layout exploration, side-by-side variants, inline previews, and `DESIGN.md` token systems | Existing Stitch config |
| **`blender` + `blender_blender`** | Free CC0 HDRIs/PBR/models, bespoke `.glb` 3D hero exports for Three.js, Gaussian worlds, camera-exact 3D-to-video | Free for `search_assets`; confirm paid credits before `generate_3d` / `generate_gaussian_world` / `generate_video` |
| **`flow`** (`flow-mcp`) | Free Nano Banana stills + frame-locked Omni 1.2 Flash / Veo video chains across all 4 modes | Confirm `max_credits: 0` live quote before paid video |
| **`cloudflare_cloudflare`** | Optional deployment of static/Workers sites and CORS + byte-range R2 media hosting | Existing Cloudflare config |

---

## 1. Local Offline Catalog (`meander`)

Always query `meander` first before opening bulky files:
- `search_designs({ query, mode, trait })` → pick ONE archetype, then `get_design({ id, section?, outline_only? })`.
- `search_techniques({ query, category, max_cost })` → `get_technique({ id })` (returns only one recipe + preamble).
- `search_media({ query, type })` → returns exact URL + `skills/meander/media/sheet-N.jpg` to inspect with `read_file`.
- `get_design_tokens({ topic })` → targeted slices (`composition`, `typography`, `colour`, `surfaces`, `motion`, `copy`, `review-rubric`, `spec-template`, `builders`, `flow-prompts`, `flow-pricing`, `scrub-engine`, `mcp-ecosystem`).

---

## 2. Visual Exploration & Design Systems (`stitch_StitchMCP`)

Use Stitch whenever a brief needs custom visual directions beyond the 36 local archetypes, side-by-side layout comparisons before coding, or a shared `DESIGN.md` token contract:

1. **Explore directions:** create/open a project (`project_create` / `project_list`), place/render variants (`canvas_add`, `canvas_render`), and show options inline in chat with `project_preview`.
2. **Design tokens (`DESIGN.md`):** inspect or persist design systems via `list_design_systems`, `file_get`, and `file_save`.
3. **Pair with Stitch workflow skills when relevant:** `explore-designs`, `design-md`, `code-to-design`, `design-critique`, `design-to-code`.
4. **Upgrade with Meander:** after picking a Stitch layout or extracting `DESIGN.md`, layer Meander's signature motion/WebGL/scroll recipe (`get_technique`), real media (`media-pipeline.md`), and visual QA (`shoot.py` + `review.md`).

---

## 3. 3D Assets, `.glb` Heroes & Camera-Exact Video (`blender` + `blender_blender`)

Use Blender whenever a page calls for a real 3D hero object (`3d-and-webgl.md`, `web-builder/honey-bee`, `web-builder/folio-books-hero`, `cinematic-scroll/protein-bars`, `showcase/pregap-cd-shop`, `walk-in/ghost-gallery`), PBR/HDRI lighting, a Gaussian splat world, or deterministic 3D camera blocking:

### A. Free CC0 / existing 3D assets
1. Call `search_assets` with `previews: 4` before importing:
   - `source: "polyhaven"` — CC0 HDRIs, PBR textures, realistic models (`min_size_m: 2` for floors/walls).
   - `source: "polypizza"` — CC0 / CC-BY stylised low-poly models (credit CC-BY creators).
   - `source: "sketchfab"` — specific catalogue models (verify licence & poly count).
2. `import_asset` into Blender, inspect with `look` / `get_objects_summary` (`blender_blender`).
3. Keep poly count and texture sizes web-friendly, center origin cleanly, and export `.glb` via `execute_blender_code`:
   ```python
   import bpy
   bpy.ops.export_scene.gltf(
       filepath="/abs/path/to/assets/hero.glb",
       export_format="GLB",
       use_selection=True,
       export_draco_mesh_compression_enable=True,
   )
   ```

### B. Bespoke 3D hero object (`generate_3d`)
- Generates one textured 3D mesh from a prompt or Nano Banana image path.
- **Cost gate:** each call can spend paid/Premium credits — ask the user first before calling. Duplicate generated objects for repeats.
- Inspect with `look`, then export `.glb` for Three.js (`GLTFLoader` + optional `DRACOLoader`).

### C. Gaussian splat world (`generate_gaussian_world`)
- Use sparingly and **only when explicitly requested** for a splat/generated 3D environment (`standard` ~3 min vs `high` 20–40 min). Ask cost approval first.

### D. Camera-exact 3D-to-video (`generate_video`, MiniMax H3 Max)
Follow Blender's required 4-step approval gate in order:
1. Block out geometry, camera move, and animation in Blender; show via `look(mode="frames", view="camera")`.
2. Style reference: `generate_image(prompt="<look>", images=["camera"])` → get user approval.
3. Keyframes: `generate_image(prompt="...", images=["camera", "<style_img>"], frame=N)` at start/end/turns → get user approval.
4. Confirm resolution (`480p`, `768p`, or `1080p` — state exact cost) → call `generate_video`.
5. Feed the resulting MP4 into `prepare-assets.mjs encode-scrub-film` (`scrub.js`) or `encode-desktop` (`meander-engine.js`).

---

## 4. Stills & Frame-Locked Video (`flow` / `flow-mcp`)

Primary engine for free Nano Banana stills (`flow_generate type:"image"`, `flow_agent_images`) and frame-locked Omni 1.2 Flash / Veo video chains across all 4 modes. Always enforce:
- `flow_status` first and `max_credits: 0` live quote probe + user approval before paid video.
- Clips ≤ 10 s (price cliff), never mix `reference_images` with `first_frame`/`last_frame`.
- Extract seams from **rendered** clips (`extract-seams`), never from original stills.
- Poll `flow_wait` on `still_working`; recover missing local files via `flow_assets` + `flow_download`.

Full recipes: `references/flow-pipeline.md` and `references/prompts.md`.

---

## 5. Deployment & CORS/Range Media Hosting (`cloudflare_cloudflare`)

Use Cloudflare when the user wants to publish a finished Meander site or host heavy video/GLB assets externally:
- Use `docs` / `search` / `execute` / `workers_diagram` (or `wrangler` / `cf` CLI) following Cloudflare's current docs (load the `cloudflare` / `frameworks-on-cloudflare` skills when deploying).
- **Critical for scroll-scrubbed film:** remote MP4s fetched by `scrub.js` Web Workers or `meander-engine.js` Blob loaders **must** return:
  - `Access-Control-Allow-Origin: *` (or the site's exact origin)
  - `Accept-Ranges: bytes` (for progressive video playback)
  - Proper `Content-Type` (`video/mp4`, `model/gltf-binary`, `image/webp`)
- **Cloudflare R2** behind a custom domain or Worker CORS header configuration handles both cleanly with zero egress fees.
