#!/usr/bin/env node
// Meander preflight: read-only check that this machine can build a scroll-scrubbed world with
// Google Flow via flow-mcp. It changes nothing: it only runs `--version` style probes and reads config files.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const HELP = `Usage: node preflight.mjs [--json] [--flow-mcp-dir <path>] [--help]

Read-only readiness check for Meander (Google Flow via flow-mcp).

Options:
  --json                 Print a machine-readable report instead of a checklist.
  --flow-mcp-dir <path>  Where your flow-mcp checkout lives. If omitted, looks at $FLOW_MCP_DIR,
                         ../flow-mcp, ./flow-mcp and ~/flow-mcp.
  -h, --help             Show this help.

Checks: Node >= 22, ffmpeg/ffprobe (+ libx264, libwebp), cwebp (optional), python3 + Pillow,
Google Chrome, the agy CLI, and whether flow-mcp is built and registered in mcp_config.json.

Exit code: 0 when every required check passes, 1 otherwise. Each failure prints its fix.`;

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

const IS_WIN = process.platform === "win32";
const IS_MAC = process.platform === "darwin";
const checks = [];
const add = (id, label, ok, level, detail, fix) => checks.push({ id, label, ok, level, detail, fix });

const probe = (cmd, a) => {
  const r = spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 24 });
  if (r.error || r.status !== 0) return null;
  return `${r.stdout || ""}${r.stderr || ""}`;
};

// Node
const nodeMajor = Number(process.versions.node.split(".")[0]);
add("node", "Node.js >= 22", nodeMajor >= 22, "required", `found ${process.versions.node}`, "Install Node 22 or newer (flow-mcp needs it): https://nodejs.org");

// ffmpeg / ffprobe
const ffVersion = probe("ffmpeg", ["-version"]);
add("ffmpeg", "ffmpeg on PATH", !!ffVersion, "required", ffVersion ? ffVersion.split("\n")[0] : "not found", IS_MAC ? "brew install ffmpeg" : IS_WIN ? "winget install Gyan.FFmpeg" : "sudo apt install ffmpeg  (or your distro's package)");
const fpVersion = probe("ffprobe", ["-version"]);
add("ffprobe", "ffprobe on PATH", !!fpVersion, "required", fpVersion ? fpVersion.split("\n")[0] : "not found", "ffprobe ships with ffmpeg; install ffmpeg fully.");
const encoders = ffVersion ? probe("ffmpeg", ["-hide_banner", "-encoders"]) || "" : "";
const hasX264 = /libx264/.test(encoders);
const hasOpenH264 = /libopenh264/.test(encoders);
add(
  "h264",
  "ffmpeg H.264 encoder",
  hasX264 || hasOpenH264,
  "required",
  hasX264 ? "libx264" : hasOpenH264 ? "libopenh264 (fallback; libx264 gives tighter CRF encodes)" : "missing (neither libx264 nor libopenh264)",
  "Install an ffmpeg build with libx264 (or libopenh264).",
);
add("libwebp", "ffmpeg libwebp encoder", /libwebp/.test(encoders), "optional", /libwebp/.test(encoders) ? "present" : "missing (falls back to cwebp or Pillow)", "Optional: use an ffmpeg build with libwebp, or install cwebp / Pillow.");

// cwebp
const cwebp = probe("cwebp", ["-version"]);
add("cwebp", "cwebp on PATH", !!cwebp, "optional", cwebp ? `version ${cwebp.trim().split("\n")[0]}` : "not found (prepare-assets.mjs falls back to ffmpeg or Pillow)", IS_MAC ? "brew install webp" : IS_WIN ? "winget install Google.Libwebp" : "sudo apt install webp");

// Python + Pillow
const py = probe(IS_WIN ? "python" : "python3", ["--version"]);
add("python", "python3", !!py, "optional", py ? py.trim() : "not found (needed for knockout.py and as a WebP fallback)", "Install Python 3: https://www.python.org");
const pil = py ? probe(IS_WIN ? "python" : "python3", ["-c", "import PIL; print(PIL.__version__)"]) : null;
add("pillow", "Pillow (PIL)", !!pil, "optional", pil ? `version ${pil.trim()}` : "not found", "pip install Pillow");

// Chrome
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
add("chrome", "Google Chrome", !!chrome, "required", chrome || "not found", "Install Google Chrome, or set FLOW_MCP_CHROME to its executable path.");

// agy CLI
const agy = probe("agy", ["--version"]);
add("agy", "Antigravity CLI (agy)", !!agy, "optional", agy ? agy.trim().split("\n")[0] : "not found (fine inside the Antigravity IDE or App)", "Install the Antigravity CLI: https://antigravity.google");

// flow-mcp checkout
const home = homedir();
const dirCandidates = [dirArg, process.env.FLOW_MCP_DIR, resolve(process.cwd(), "../flow-mcp"), resolve(process.cwd(), "flow-mcp"), join(home, "flow-mcp")]
  .filter(Boolean)
  .map((p) => resolve(p));
const flowDir = dirCandidates.find((p) => existsSync(join(p, "package.json")));
const builtEntry = flowDir ? join(flowDir, "dist", "index.js") : undefined;
add(
  "flow-mcp-checkout",
  "flow-mcp checkout found",
  !!flowDir,
  "required",
  flowDir || `looked in: ${dirCandidates.join(", ")}`,
  "git clone https://github.com/GTAI-1/flow-mcp.git ~/flow-mcp  (keep it out of Desktop/Documents/Downloads on macOS and out of OneDrive on Windows), or pass --flow-mcp-dir.",
);
add(
  "flow-mcp-built",
  "flow-mcp built (dist/index.js)",
  !!builtEntry && existsSync(builtEntry),
  "required",
  builtEntry && existsSync(builtEntry) ? builtEntry : "dist/index.js missing",
  flowDir ? `cd ${flowDir} && npm install && npm run build` : "Clone flow-mcp first, then npm install && npm run build.",
);

// MCP registration
const configFiles = [join(home, ".gemini", "config", "mcp_config.json"), join(process.cwd(), ".agents", "mcp_config.json")];
let registered;
for (const file of configFiles) {
  if (!existsSync(file)) continue;
  let cfg;
  try {
    cfg = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    continue;
  }
  for (const [name, srv] of Object.entries(cfg.mcpServers || {})) {
    const argText = [srv.command, ...(srv.args || [])].join(" ");
    if (name === "flow" || /flow-mcp/.test(argText)) {
      const eager = Object.entries(srv.tools || {}).filter(([, t]) => t && t.eager).map(([k]) => k);
      registered = { file, name, timeoutSeconds: srv.timeoutSeconds, eager, disabled: !!srv.disabled, args: srv.args || [] };
    }
  }
}
add(
  "flow-mcp-registered",
  "flow-mcp registered in an Antigravity mcp_config.json",
  !!registered && !registered.disabled,
  "required",
  registered ? `${registered.name} in ${registered.file}${registered.disabled ? " (disabled)" : ""}` : `not found in ${configFiles.join(" or ")}`,
  flowDir ? `node <meander>/skills/meander/scripts/setup-flow-mcp.mjs --flow-mcp-dir ${flowDir}   (add --dry-run to preview)` : "Run setup-flow-mcp.mjs once flow-mcp is built.",
);
if (registered) {
  add("flow-mcp-timeout", "MCP timeoutSeconds >= 120", (registered.timeoutSeconds || 0) >= 120, "optional", `timeoutSeconds = ${registered.timeoutSeconds ?? "default"}`, "Set timeoutSeconds to 120 so slow Flow calls are not cut off.");
  add("flow-mcp-eager", "Hot Flow tools loaded eagerly", registered.eager.length >= 3, "optional", registered.eager.length ? registered.eager.join(", ") : "all lazy (works, one extra schema read per tool)", "Optional: mark flow_status, flow_generate, flow_wait as \"eager\": true.");
}
const flowHome = process.env.FLOW_MCP_HOME || join(home, ".flow-mcp");
add("flow-login", "Flow Chrome profile exists (signed in once)", existsSync(join(flowHome, "chrome-profile")), "optional", join(flowHome, "chrome-profile"), flowDir ? `cd ${flowDir} && npm run login` : "Run npm run login inside flow-mcp and sign in to Google.");

const blockers = checks.filter((c) => !c.ok && c.level === "required");
const report = { ok: blockers.length === 0, platform: process.platform, checks };

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const c of checks) {
    const mark = c.ok ? "ok  " : c.level === "required" ? "FAIL" : "warn";
    console.log(`[${mark}] ${c.label}: ${c.detail}`);
    if (!c.ok) console.log(`       fix: ${c.fix}`);
  }
  console.log(report.ok ? "\nReady: every required check passed." : `\nNot ready: ${blockers.length} required check(s) failed.`);
}
process.exit(report.ok ? 0 : 1);
