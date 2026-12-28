# Mode 1: Web Builder

Build gallery-grade landing pages, heroes, portfolios, SaaS screens, redesigns, and external builder prompts (Lovable, Bolt, v0, Cursor, Manus, AI Studio, Kimi).

## Workflow

### 1. Read the brief (decide, don't interrogate)
Settle quickly without a round of questions:
- **What and who:** the product or person, and the visitor the page must win over.
- **Mood in three words** (e.g. "calm, expensive, nocturnal").
- **Output:**
  - Inside an existing project (`package.json`, framework, components folder): build **inside it** in its stack and conventions.
  - Otherwise: one self-contained `index.html` (inline CSS/JS, pinned CDN libraries) that opens anywhere.
  - Prompt-only request: format a precise spec for the target builder (`references/design-system/spec-template.md` + `references/design-system/builders.md`).
- **Scope:** a hero by default; a full landing page only when asked.

Ask only when truly blocked (e.g. missing real company name). Otherwise choose and state your choices in one line.

### 2. Pick ONE reference design (or explore in Stitch)
Reference selection order:
1. **Bundled local `meander` MCP (offline):** call `search_designs` (mode `web-builder` or `showcase`), then `get_design` on your pick.
2. **Google Stitch (`stitch_StitchMCP`):** when the user wants custom visual exploration beyond the 36 local archetypes, side-by-side layout variants before coding, or to extract/apply a `DESIGN.md` token system (`project_preview`, `list_design_systems`, `file_get`, `file_save`). See `references/mcp-ecosystem.md`.
3. **Direct file fallback:** open `designs/INDEX.md`, pick the one closest in feel and structure (optionally a second only to borrow one detail), and read it in full.

Tell the user in one line which design or Stitch direction you are building from and why. Keep going; do not wait for a reply (unless presenting Stitch variants for the user to choose).

### 3. Make it theirs
Keep the reference's proven structure, layout rhythm, motion, and level of precision. Replace everything that identifies another brand:
- **Copy:** original headline, subline, nav, CTA, and stats — sharp, short, specific, with a point of view.
- **Palette & type:** adapt tokens to the brand's mood (1 bg, 1 fg, 1–2 greys, ≤1 accent used on ≤3 element types; ≤2 font families + optional mono).
- **Media:** follow `references/media-pipeline.md` (user assets → generated via `flow` / `blender` `.glb` & HDRIs → `search_media` + `media/sheet-1..7.jpg` → code/type-led). Never invent URLs; skip recognisable IP/brands/celebrities.
- **Signature:** preserve the reference's ONE memorable moment and tune it to the brand. Add at most **2–4 quiet supporting techniques** from `references/techniques/` (max **1 heavy** effect per page; fetch single recipes with `get_technique`).

### 4. Build
- First CSS rule sets background on `html, body` matching the media edge color (no white flash).
- Semantic HTML, real `<title>`, alt text (`alt=""` for decorative media), visible `:focus-visible`, `100vh`/`100dvh`, `overflow-x: clip`, `prefers-reduced-motion` branch, rest state visible if JS fails.
- No lorem ipsum, no grey placeholder boxes, no emoji as icons (inline SVG), no unrequested purple/indigo blob slop.

For prompt-only requests, write the full spec using `references/design-system/spec-template.md`, adapt it per `references/design-system/builders.md`, sanity-check against `references/design-system/review.md`, and deliver.

### 5. Look once, fix what matters
Run:
```bash
python3 scripts/shoot.py index.html shots/
```
(Or delegate to `meander-qa` to keep images out of your main context.) Open `shots/desktop.png`, `shots/mobile.png`, and `shots/desktop-early.png`, read the JSON QA report, and score against `references/design-system/review.md`:
- Fix every **blocking** issue (console errors, broken media, HTTP ≥400, horizontal overflow, unreadable contrast, fallback fonts, clipped CTA).
- Fix the **two weakest** rubric scores with concrete numeric values, then shoot once more.
If screenshots cannot be run, say so plainly and review the code line by line.

### 6. Deliver
Report: file paths and how to open/run them, final desktop screenshot, two lines on the reference or Stitch direction and what changed, anything worth swapping (e.g. stand-in background video), and offer optional deployment via `cloudflare_cloudflare`.

## Special Jobs
- **Upgrade / redesign an existing page:** screenshot the current site first, choose a reference fixing its weakest points, rebuild, and show before/after.
- **Add sections below a hero:** reuse the hero's tokens and font pairing; one clear idea per section; fewer stronger sections beat many weak ones.
