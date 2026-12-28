#!/usr/bin/env node
// Meander preflight: read-only readiness check for Web Design / MotionSites mode and Google Flow mode.
// Changes nothing: only runs version/syntax probes and reads config files.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HELP = `Usage: node preflight.mjs [--mode all|web|flow] [--json] [--flow-mcp-dir <path>] [--help]

Read-only readiness check for Meander (Web Design / local catalog MCP + companion MCPs + Google Flow via flow-mcp).

Options:
  --mode <all|web|flow>  Which capabilities must pass for exit code 0 (default: all).
                         web  -> requires Node >= 22 and local meander MCP server.
                         flow -> requires Node >= 22, ffmpeg/ffprobe/H.264, Chrome, and flow-mcp.
                         all  -> requires both (default, backward-compatible).
  --json                 Print a machine-readable report instead of a checklist.
  --flow-mcp-dir <path>  Where your flow-mcp checkout lives. If omitted, looks at $FLOW_MCP_DIR,
                         ../flow-mcp, ./flow-mcp and ~/flow-mcp.
  -h, --help             Show this help.

Exit code: 0 when every required check for the selected mode passes, 1 otherwise.`;

const args = process.argv.slice(2);
if (args.includes("-h") || args.includes("--help")) {
  console.log(HELP);
  process.exit(0);
}
const asJson = args.includes("--json");
const dirFlag = args.indexOf("--flow-mcp-dir");
const dirArg = dirFlag >= 0 ? args[dirFlag + 1] : undefined;
if (dirFlag >= 0 && !dirArg) {
  console.error("error: --flow-mcp-dir needs a path");
  process.exit(1);
}
const modeFlag = args.indexOf("--mode");
const mode = modeFlag >= 0 ? args[modeFlag + 1] : "all";
if (!["all", "web", "flow"].includes(mode)) {
  console.error('error: --mode must be "all", "web", or "flow"');
  process.exit(1);
}

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(SCRIPT_DIR, "..", "..", "..");
const IS_WIN = process.platform === "win32";
const IS_MAC = process.platform === "darwin";
const checks = [];
const add = (id, group, label, ok, level, detail, fix) => checks.push({ id, group, label, ok, level, detail, fix });

const probe = (cmd, a) => {
  const r = spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 24 });
  if (r.error || r.status !== 0) return null;
  return `${r.stdout || ""}${r.stderr || ""}`;
};

// Core / Node
const nodeMajor = Number(process.versions.node.split(".")[0]);
add("node", "core", "Node.js >= 22", nodeMajor >= 22, "required", `found ${process.versions.node}`, "Install Node 22 or newer: https://nodejs.org");

// Web / MotionSites mode
const meanderMcpPath = join(PLUGIN_ROOT, "mcp", "server.mjs");
const meanderMcpExists = existsSync(meanderMcpPath);
const meanderMcpSyntaxOk =
  meanderMcpExists && spawnSync(process.execPath, ["--check", meanderMcpPath], { stdio: "ignore" }).status === 0;
add(
  "meander-mcp",
  "web",
  "Bundled local meander MCP (mcp/server.mjs)",
  meanderMcpSyntaxOk,
  mode === "flow" ? "optional" : "required",
  meanderMcpSyntaxOk ? meanderMcpPath : meanderMcpExists ? "syntax check failed" : `missing at ${meanderMcpPath}`,
  "Ensure mcp/server.mjs exists and passes `node --check mcp/server.mjs`.",
);

const home = homedir();
const pluginMcpFile = join(PLUGIN_ROOT, "mcp_config.json");
const globalMcpFile = join(home, ".gemini", "config", "mcp_config.json");
const wsMcpFile = join(process.cwd(), ".agents", "mcp_config.json");
const pluginsDir = join(home, ".gemini", "config", "plugins");
const configFiles = [pluginMcpFile, globalMcpFile, wsMcpFile];
if (existsSync(pluginsDir)) {
  try {
    for (const d of readdirSync(pluginsDir)) {
      const f = join(pluginsDir, d, "mcp_config.json");
      if (existsSync(f)) configFiles.push(f);
    }
  } catch {
    // ignore unreadable plugin dirs
  }
}

let registeredFlow;
const companions = { stitch: null, blender: null, cloudflare: null };
for (const file of configFiles) {
  if (!existsSync(file)) continue;
  let cfg;
  try {
    cfg = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    continue;
  }
  for (const [name, srv] of Object.entries(cfg.mcpServers || {})) {
    const argText = [name, srv.command, ...(srv.args || []), srv.url || "", srv.serverUrl || ""].join(" ").toLowerCase();
    if (name === "flow" || /flow-mcp/.test(argText)) {
      const eager = Object.entries(srv.tools || {}).filter(([, t]) => t && t.eager).map(([k]) => k);
      if (!registeredFlow || file === globalMcpFile || file === wsMcpFile) {
        registeredFlow = { file, name, timeoutSeconds: srv.timeoutSeconds, eager, disabled: !!srv.disabled, args: srv.args || [] };
      }
    }
    if (!companions.stitch && /stitch/.test(argText) && !srv.disabled) companions.stitch = `${name} (${file})`;
    if (!companions.blender && /blender/.test(argText) && !srv.disabled) companions.blender = `${name} (${file})`;
    if (!companions.cloudflare && /cloudflare/.test(argText) && !srv.disabled) companions.cloudflare = `${name} (${file})`;
  }
}

add("stitch-mcp", "web", "Companion MCP: Stitch (optional)", !!companions.stitch, "optional", companions.stitch || "not detected", "Optional: install/enable Stitch plugin for custom layout exploration & DESIGN.md.");
add("blender-mcp", "web", "Companion MCP: Blender (optional)", !!companions.blender, "optional", companions.blender || "not detected", "Optional: configure Blender MCP for CC0/generated .glb assets & camera-exact video.");
add("cloudflare-mcp", "web", "Companion MCP: Cloudflare (optional)", !!companions.cloudflare, "optional", companions.cloudflare || "not detected", "Optional: install/enable Cloudflare plugin for deployment & R2 CORS/Range media hosting.");

// Python + Pillow + Playwright
const pyBin = IS_WIN ? "python" : "python3";
const py = probe(pyBin, ["--version"]);
add("python", "web", "python3", !!py, "optional", py ? py.trim() : "not found (needed for shoot.py and knockout.py)", "Install Python 3: https://www.python.org");
const pw = py ? probe(pyBin, ["-c", "import playwright; print('installed')"]) : null;
add(
  "playwright",
  "web",
  "Playwright (for shoot.py visual/DOM QA)",
  !!pw,
  "optional",
  pw ? "installed" : "not found (shoot.py falls back to headless Chrome screenshots only)",
  "pip install playwright && python3 -m playwright install chromium",
);
const pil = py ? probe(pyBin, ["-c", "import PIL; print(PIL.__version__)"]) : null;
add("pillow", "flow", "Pillow (PIL, for knockout.py / WebP fallback)", !!pil, "optional", pil ? `version ${pil.trim()}` : "not found", "pip install Pillow");

// Flow / video checks
const flowLevel = mode === "web" ? "optional" : "required";
const ffVersion = probe("ffmpeg", ["-version"]);
add("ffmpeg", "flow", "ffmpeg on PATH", !!ffVersion, flowLevel, ffVersion ? ffVersion.split("\n")[0] : "not found", IS_MAC ? "brew install ffmpeg" : IS_WIN ? "winget install Gyan.FFmpeg" : "sudo apt install ffmpeg");
const fpVersion = probe("ffprobe", ["-version"]);
add("ffprobe", "flow", "ffprobe on PATH", !!fpVersion, flowLevel, fpVersion ? fpVersion.split("\n")[0] : "not found", "ffprobe ships with ffmpeg; install ffmpeg fully.");
const encoders = ffVersion ? probe("ffmpeg", ["-hide_banner", "-encoders"]) || "" : "";
const hasX264 = /libx264/.test(encoders);
const hasOpenH264 = /libopenh264/.test(encoders);
add(
  "h264",
  "flow",
  "ffmpeg H.264 encoder",
  hasX264 || hasOpenH264,
  flowLevel,
  hasX264 ? "libx264" : hasOpenH264 ? "libopenh264 (fallback; libx264 gives tighter CRF encodes)" : "missing",
  "Install an ffmpeg build with libx264 (or libopenh264).",
);
add("libwebp", "flow", "ffmpeg libwebp encoder", /libwebp/.test(encoders), "optional", /libwebp/.test(encoders) ? "present" : "missing (falls back to cwebp or Pillow)", "Optional: install ffmpeg with libwebp, cwebp, or Pillow.");

const cwebp = probe("cwebp", ["-version"]);
add("cwebp", "flow", "cwebp on PATH", !!cwebp, "optional", cwebp ? `version ${cwebp.trim().split("\n")[0]}` : "not found (falls back to ffmpeg or Pillow)", IS_MAC ? "brew install webp" : IS_WIN ? "winget install Google.Libwebp" : "sudo apt install webp");

const chromeCandidates = [
  process.env.FLOW_MCP_CHROME,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe` : undefined,
].filter(Boolean);
const chrome = chromeCandidates.find((p) => existsSync(p));
add("chrome", "flow", "Google Chrome", !!chrome, flowLevel, chrome || "not found", "Install Google Chrome, or set FLOW_MCP_CHROME to its executable path.");

const agy = probe("agy", ["--version"]);
add("agy", "core", "Antigravity CLI (agy)", !!agy, "optional", agy ? agy.trim().split("\n")[0] : "not found (fine inside IDE/App)", "Install the Antigravity CLI: https://antigravity.google");

const dirCandidates = [dirArg, process.env.FLOW_MCP_DIR, resolve(process.cwd(), "../flow-mcp"), resolve(process.cwd(), "flow-mcp"), join(home, "flow-mcp")]
  .filter(Boolean)
  .map((p) => resolve(p));
const flowDir = dirCandidates.find((p) => existsSync(join(p, "package.json")));
const builtEntry = flowDir ? join(flowDir, "dist", "index.js") : undefined;
add(
  "flow-mcp-checkout",
  "flow",
  "flow-mcp checkout found",
  !!flowDir,
  flowLevel,
  flowDir || `looked in: ${dirCandidates.join(", ")}`,
  "git clone https://github.com/GTAI-1/flow-mcp.git ~/flow-mcp  (or pass --flow-mcp-dir)",
);
add(
  "flow-mcp-built",
  "flow",
  "flow-mcp built (dist/index.js)",
  !!builtEntry && existsSync(builtEntry),
  flowLevel,
  builtEntry && existsSync(builtEntry) ? builtEntry : "dist/index.js missing",
  flowDir ? `cd ${flowDir} && npm install && npm run build` : "Clone flow-mcp first, then npm install && npm run build.",
);
add(
  "flow-mcp-registered",
  "flow",
  "flow-mcp registered in an Antigravity mcp_config.json",
  !!registeredFlow && !registeredFlow.disabled,
  flowLevel,
  registeredFlow ? `${registeredFlow.name} in ${registeredFlow.file}${registeredFlow.disabled ? " (disabled)" : ""}` : "not found in global or workspace mcp_config.json",
  flowDir ? `node <meander>/skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir ${flowDir}` : "Run setup-flow-mcp.mjs once flow-mcp is built.",
);
if (registeredFlow) {
  add("flow-mcp-timeout", "flow", "Flow MCP timeoutSeconds >= 120", (registeredFlow.timeoutSeconds || 0) >= 120, "optional", `timeoutSeconds = ${registeredFlow.timeoutSeconds ?? "default"}`, "Set timeoutSeconds to 120 so slow Flow calls are not cut off.");
  add("flow-mcp-eager", "flow", "Hot Flow tools loaded eagerly", registeredFlow.eager.length >= 3, "optional", registeredFlow.eager.length ? registeredFlow.eager.join(", ") : "all lazy (works, one extra schema read per tool)", 'Optional: mark flow_status, flow_generate, flow_wait as "eager": true.');
}
const flowHome = process.env.FLOW_MCP_HOME || join(home, ".flow-mcp");
add("flow-login", "flow", "Flow Chrome profile exists (signed in once)", existsSync(join(flowHome, "chrome-profile")), "optional", join(flowHome, "chrome-profile"), flowDir ? `cd ${flowDir} && npm run login` : "Run npm run login inside flow-mcp and sign in to Google.");

const webReady = nodeMajor >= 22 && meanderMcpSyntaxOk;
const flowReady =
  nodeMajor >= 22 &&
  !!ffVersion &&
  !!fpVersion &&
  (hasX264 || hasOpenH264) &&
  !!chrome &&
  !!flowDir &&
  !!builtEntry &&
  existsSync(builtEntry) &&
  !!registeredFlow &&
  !registeredFlow.disabled;
const blockers = checks.filter((c) => !c.ok && c.level === "required");
const report = { ok: blockers.length === 0, mode, webReady, flowReady, platform: process.platform, checks };

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const c of checks) {
    const mark = c.ok ? "ok  " : c.level === "required" ? "FAIL" : "warn";
    console.log(`[${mark}] [${c.group}] ${c.label}: ${c.detail}`);
    if (!c.ok) console.log(`       fix: ${c.fix}`);
  }
  console.log(`\nCapabilities:`);
  console.log(`  Web Design / local MCP mode: ${webReady ? "READY" : "NOT READY"}`);
  console.log(`  Google Flow video mode:        ${flowReady ? "READY" : "NOT READY"}`);
  console.log(report.ok ? `\nReady for --mode ${mode}.` : `\nNot ready for --mode ${mode}: ${blockers.length} required check(s) failed.`);
}
process.exit(report.ok ? 0 : 1);
