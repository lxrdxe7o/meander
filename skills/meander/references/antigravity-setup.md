# Antigravity setup

## Contents
- Install Meander
- MCP ecosystem (bundled local catalog + your existing MCPs)
- Install and connect flow-mcp (optional)
- Playwright for visual QA (`shoot.py`)
- Surface notes: CLI, IDE, App
- Operating systems
- Several sessions at once

## Install Meander

Meander v2.0 is a native Antigravity plugin (`plugin.json`, `mcp_config.json`, `mcp/`, `skills/`, `agents/`, `rules/`). It loads identically on the CLI, App, and IDE.

```bash
# Validate, then install from a local folder (works in the Antigravity CLI)
agy plugin validate --strict /path/to/meander
agy plugin install /path/to/meander
agy plugin list           # meander should show 1 skill, 1 agent, 2 rules, 1 mcpServer

# Or install straight from GitHub once published
agy plugin install https://github.com/<owner>/meander
```

Manual placement works on every surface:

| Scope | Put the folder in |
|---|---|
| This project | `<workspace>/.agents/plugins/meander/` |
| Every project | `~/.gemini/config/plugins/meander/` |
| Skill only (no MCP/rules/agent) | `~/.gemini/config/skills/meander/` or `~/.agents/skills/meander/` |

In a running CLI session run `/skills reload` (or start a new conversation); activate with `/meander` or describe any website/hero/scroll-story/walk-in/world request.

## MCP ecosystem (no external design subscription required)

Meander ships **one** bundled zero-dependency local MCP server (`meander`) and works directly with the MCP servers you already have configured:

| Server | Bundled? | Auth | Purpose in Meander |
|---|---|---|---|
| **`meander`** (`node ${PLUGIN_ROOT}/mcp/server.mjs`) | Yes (`mcp_config.json`) | None | Offline progressive lookup across 36 reference designs, 58 technique recipes, 166 media entries, and craft tokens. Node 22+, zero npm deps. |
| **`stitch_StitchMCP`** | Existing plugin | Existing | Bespoke visual layout exploration, side-by-side variants, inline `project_preview`, `DESIGN.md` extraction/application. |
| **`blender` / `blender_blender`** | Existing MCP/plugin | Existing | Free CC0 Polyhaven/PolyPizza/Sketchfab models, HDRIs & PBR textures, bespoke `.glb` exports for Three.js, Gaussian worlds, camera-exact 3D-to-video. |
| **`flow`** (`flow-mcp`) | Existing / optional | Google login in Chrome | Free Nano Banana stills + frame-locked Omni 1.2 Flash / Veo video chains across all 4 modes. |
| **`cloudflare_cloudflare`** | Existing plugin | Existing | Optional deployment of static/Workers sites and CORS + byte-range R2 media hosting. |

See `references/mcp-ecosystem.md` for orchestration recipes.

## Install and connect `flow-mcp` (if not already set up)

Only needed for generating bespoke AI stills/video (Mode 4, or bespoke footage in Modes 1–3). Clone it outside protected folders (not `~/Desktop`, `~/Documents`, or `~/Downloads` on macOS; not OneDrive on Windows):

```bash
git clone https://github.com/GTAI-1/flow-mcp.git ~/flow-mcp
cd ~/flow-mcp && npm install && npm run build   # Node 22 or newer
npm run login                                    # sign in to Google by hand in Chrome, open a Flow project, leave it open
```

Register it (preserves other servers, backs up the file, supports `--dry-run`):

```bash
node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir ~/flow-mcp --dry-run
node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir ~/flow-mcp
```

Or by hand with `agy mcp add flow -- node ~/flow-mcp/dist/index.js`, or adapt `assets/mcp_config.example.json` into `~/.gemini/config/mcp_config.json` (global) or `<workspace>/.agents/mcp_config.json` (project).

Why the extra keys: `timeoutSeconds: 120` prevents slow Flow calls from being cut off, and `"eager": true` on the six hot tools registers them directly as `mcp_flow_<tool>`.

Verify readiness:
```bash
node skills/meander/scripts/preflight.mjs --mode web   # web design + local MCP + companion MCPs
node skills/meander/scripts/preflight.mjs --mode flow  # Google Flow video pipeline
node skills/meander/scripts/preflight.mjs              # everything
```

The Flow Chrome window must stay open and the machine awake while Flow works.

## Playwright for visual QA (`shoot.py`)

`shoot.py` works best with Playwright + real Chrome (real Chrome decodes H.264 MP4s; Playwright's bundled Chromium may leave MP4 video frames black):

```bash
pip install playwright
python3 -m playwright install chromium
```

If Playwright is absent, `shoot.py` falls back to headless Chrome/Chromium for screenshots without DOM/console QA JSON.

## Surface notes

- **CLI (`agy`)**: `/mcp` opens the MCP manager; `agy mcp list` works from the shell. Use an interactive session for Flow builds (they take many minutes with approvals).
- **IDE**: **... → MCP Servers → Manage MCP Servers → View raw config** edits the same `mcp_config.json`. `/browser` is available for interactive QA.
- **App**: **Plugins → Installed → MCP Servers** manages servers; built-in browser handles live QA.

## Operating systems

- **Linux**: Chrome at `/usr/bin/google-chrome`, or set `FLOW_MCP_CHROME`. Keep display awake while Flow drives Chrome. `cwebp` is optional (`prepare-assets.mjs` falls back to `ffmpeg`/`libwebp` or Pillow). If `ffmpeg` ships `libopenh264` instead of `libx264`, `prepare-assets.mjs` falls back automatically.
- **macOS**: keep `flow-mcp` outside protected folders (`EPERM`). `brew install ffmpeg`.
- **Windows**: keep `flow-mcp` outside OneDrive; double backslashes in hand-written JSON. `winget install Gyan.FFmpeg`. Bundled scripts use no shell.

## Several Flow sessions at once

Multiple Antigravity sessions can share one `flow-mcp`: the first process owns Flow's Chrome tab and job queue on `127.0.0.1:8787`, and others forward to it. Flow Studio runs at `http://127.0.0.1:8787`. Never kill the owning process mid-build.
