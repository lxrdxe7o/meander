# Third-Party Licenses & Attribution

Meander v2.0.0 combines original Meander tooling with open-source and usage-licensed materials from [MotionSites](https://motionsites.ai) (`https://github.com/Motionsites-AI`).

## 1. Original Meander Code & Docs — MIT License
- `plugin.json`, `mcp_config.json`, `mcp/server.mjs`, `assets/logo.svg`, `README.md`
- `rules/meander-flow-guardrails.md`, `rules/meander-web-craft.md`, `agents/meander-qa.md`
- `skills/meander/SKILL.md`, `skills/meander/references/modes/*`, `skills/meander/references/media-pipeline.md`, `skills/meander/references/prompts.md`, `skills/meander/references/flow-pipeline.md`, `skills/meander/references/encoding-and-qa.md`, `skills/meander/references/antigravity-setup.md`
- `skills/meander/assets/meander-engine.js`, `skills/meander/assets/index-template.html`, `skills/meander/assets/scroll-story-template.html`, `skills/meander/assets/mcp_config.example.json`
- `skills/meander/scripts/preflight.mjs`, `skills/meander/scripts/prepare-assets.mjs`, `skills/meander/scripts/setup-flow-mcp.mjs`, `skills/meander/scripts/knockout.py`

Released under the MIT License — see [LICENSE](LICENSE).

## 2. MotionSites MIT-Licensed Components
Copyright (c) 2026 MotionSites (MIT License):
- Technique recipes: `skills/meander/references/techniques/*.md` (58 recipes from `Motionsites-AI/claude-skill`)
- Craft & workflow references: `skills/meander/references/design-system/{craft,review,spec-template,builders}.md`
- Engines & scripts: `skills/meander/assets/scrub.js`, `skills/meander/scripts/shoot.py` (extended with local HTTP auto-serve, `--scroll-stops`, and `--reduced-motion`)
- Cinematic Scroll prompts (10): `skills/meander/designs/cinematic-scroll/*.md` (from `Motionsites-AI/cinematic-scroll`)
- Walk-In prompts (6): `skills/meander/designs/walk-in/*.md` (from `Motionsites-AI/walk-in-skill` and the six individual walk-in repositories)
- Standalone showcases (4):
  - `skills/meander/designs/showcase/pregap-cd-shop.md` (`Motionsites-AI/pregap-cd-shop`, MIT)
  - `skills/meander/designs/showcase/liquid-ripple-agency.md` (`Motionsites-AI/liquid-ripple-agency`, MIT)
  - `skills/meander/designs/showcase/street-drop.md` (`Motionsites-AI/street-drop`, MIT)
  - `skills/meander/designs/showcase/infinity-zoom.md` (architectural summary of `Motionsites-AI/infinity-zoom`, MIT)

## 3. MotionSites © Proprietary Usage-Licensed Components
The following directories come from `Motionsites-AI/claude-skill` (`examples/` and `media/`):
- `skills/meander/designs/web-builder/*.md` (16 example design prompts)
- `skills/meander/media/MEDIA.md` and `skills/meander/media/sheet-1.jpg`..`sheet-7.jpg` (and the external media URLs they reference)

Per the upstream `Motionsites-AI/claude-skill` license:
> © MotionSites, https://motionsites.ai. You may use them to build websites, including for clients, with this skill. You may not resell or redistribute them as a prompt or media collection.
