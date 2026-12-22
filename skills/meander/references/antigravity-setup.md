# Antigravity setup

## Contents
- Install Meander
- Install and connect flow-mcp
- Surface notes: CLI, IDE, App
- Operating systems
- Several sessions at once

## Install Meander

Meander is a native Antigravity plugin (`plugin.json` plus `skills/`, `agents/`, `rules/`). It loads the same way on the CLI, the App and the IDE.

```bash
# Validate, then install from a local folder (works in the Antigravity CLI)
agy plugin validate --strict /path/to/meander
agy plugin install /path/to/meander
agy plugin list           # meander should show 1 skill, 1 agent, 1 rule

# Or install straight from GitHub once published
agy plugin install https://github.com/<owner>/meander
```

Manual placement works on every surface:

| Scope | Put the folder in |
|---|---|
| This project | `<workspace>/.agents/plugins/meander/` |
| Every project | `~/.gemini/config/plugins/meander/` |
| Skill only, no plugin | `~/.gemini/config/skills/meander/` or `~/.agents/skills/meander/` (copy `skills/meander`) |

In a running CLI session run `/skills reload` (or start a new conversation); the skill is then available as `/meander`. The IDE lists active skills under **Customizations** in the agent side panel. The App lists them under **Plugins > Installed**.

## Install and connect flow-mcp

`flow-mcp` is a separate local program. Clone it somewhere safe (not `~/Desktop`, `~/Documents` or `~/Downloads` on macOS, not an OneDrive folder on Windows):

```bash
git clone https://github.com/GTAI-1/flow-mcp.git ~/flow-mcp
cd ~/flow-mcp && npm install && npm run build   # Node 22 or newer
npm run login                                    # sign in to Google by hand in the Chrome window, open a Flow project, leave it open
```

Register it (the script keeps every other server in the file, backs the file up, and supports `--dry-run`):

```bash
node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir ~/flow-mcp --dry-run
node skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir ~/flow-mcp
```

or by hand with `agy mcp add flow -- node ~/flow-mcp/dist/index.js`, or by pasting `assets/mcp_config.example.json` into `~/.gemini/config/mcp_config.json` (global) or `<workspace>/.agents/mcp_config.json` (this project; a repository-level file is blocked until you trust the workspace).

Why the extra keys: `timeoutSeconds: 120` stops a slow Flow call being cut off, and `"eager": true` on the six hot tools registers them directly as `mcp_flow_<tool>` instead of making the agent read each schema first. Everything else stays lazy.

Verify: `agy mcp list` should show `flow` enabled; then ask the agent to "check my Flow session". Run `node skills/meander/scripts/preflight.mjs` for a full readiness report.

The Chrome window must stay open and the machine awake while Flow works.

## Surface notes

- **CLI (`agy`)**: `/mcp` opens the MCP manager (restart, enable or disable a server); `agy mcp list` works from the shell. A Flow build runs for many minutes with approvals in the middle, so use an interactive session rather than a one-shot `agy -p`.
- **IDE**: **... > MCP Servers > Manage MCP Servers > View raw config** edits the same `mcp_config.json`. `/browser` is available for live QA.
- **App**: **Plugins > Installed > MCP Servers** manages the server; its built-in browser can do the live QA.
- All three read `~/.gemini/config/mcp_config.json`, so register once.

## Operating systems

- **Linux**: Chrome at `/usr/bin/google-chrome`, or set `FLOW_MCP_CHROME`. The display must stay awake (Chrome is really being driven). `cwebp` is optional: `prepare-assets.mjs` falls back to ffmpeg or Pillow. If stock `ffmpeg` ships `libopenh264` instead of `libx264` (e.g., Fedora `ffmpeg-free`), `prepare-assets.mjs` falls back to `libopenh264` automatically.
- **macOS**: keep flow-mcp outside the protected folders, or Antigravity can fail to read it (`EPERM`). `brew install ffmpeg`.
- **Windows**: keep flow-mcp outside OneDrive-synced folders; in hand-written JSON double the backslashes (`C:\\Users\\you\\flow-mcp\\dist\\index.js`). `winget install Gyan.FFmpeg`. The scripts use no shell, so they run unchanged.

## Several sessions at once

Several Antigravity sessions can use flow-mcp together: the first process owns Flow's Chrome tab and the job queue on `127.0.0.1:8787`, and the others forward to it. Flow Studio, flow-mcp's control panel, is served at `http://127.0.0.1:8787` and shows progress. Never kill the owning process to load new code mid-build.
