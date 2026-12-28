---
trigger: model_decision
description: Gallery-grade web design craft and anti-slop guardrails for building, redesigning, or reviewing websites, landing pages, heroes, portfolios, and scroll-driven experiences with Meander.
---

# Meander web craft guardrails

Apply these whenever building, redesigning, or polishing a website, landing page, hero, portfolio, scroll story, or walk-in site.

- Start from ONE strong reference design (`search_designs` / `get_design`, `designs/INDEX.md`, or a custom Stitch `stitch_StitchMCP` layout), not a vague blank-page guess. Keep its structure and signature; replace all copy, brand tokens, and media for the user.
- Pick **one signature technique** and **2–4 quiet supporting techniques**, with at most **one heavy** runtime technique (WebGL, large frame cache, multi-video, SVG bitmap filter) per page. Never stack five competing effects in one viewport.
- First CSS rule sets `html, body { background: var(--bg); }` matching the hero media's edge color to prevent white/black load flashes.
- Use real media (user assets, approved generated media, verified `media/MEDIA.md` shelf URLs, or MIT walk-in stand-ins) or an intentional type/WebGL hero. Never invent URLs, leave grey placeholder boxes, use lorem-picsum, or use emoji as icons (use inline SVG).
- Restraint over slop: 1 bg, 1 fg, 1–2 greys, ≤1 accent (≤3 element types), ≤2 font families (+ optional mono). No unrequested purple/indigo gradients, glowing blobs, or flat 50% black washes over video.
- Never scrub raw `<video>.currentTime` on unencoded AI video (typically 1 keyframe). Use `assets/scrub.js` (WebCodecs frame cache) for 1–5 clips (≤15 MB) or `assets/meander-engine.js` (Blob object URL + short GOP) for larger chains.
- Always ship `prefers-reduced-motion: reduce`, `100vh`/`100dvh`, `overflow-x: clip`, visible `:focus-visible`, `inert` on hidden scroll overlays, `≥44px` tap targets, and JS-failure-safe visible rest states.
- Never fabricate real business facts (mark invented values in `[square brackets]`) or fake booking/form confirmations.
- Visually verify the built page with `scripts/shoot.py` (or `meander-qa`) and fix blocking issues plus the two weakest rubric criteria before claiming it is done.
