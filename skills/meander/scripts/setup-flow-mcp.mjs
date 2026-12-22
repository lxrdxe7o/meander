#!/usr/bin/env node
// Registers a built flow-mcp checkout in an Antigravity mcp_config.json without touching any other server.
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const HELP = `Usage: node setup-flow-mcp.mjs --flow-mcp-dir <path> [options]

Adds (or updates) a flow-mcp entry in an Antigravity mcp_config.json. Every other server in the file is kept.

Options:
  --flow-mcp-dir <path>  Your built flow-mcp checkout (must contain dist/index.js). Required.
  --scope global|workspace
                         global    -> ~/.gemini/config/mcp_config.json  (default)
                         workspace -> <cwd>/.agents/mcp_config.json
  --config <file>        Write to this exact file instead of the scope default.
  --server-name <name>   Key under mcpServers (default: flow).
  --timeout <seconds>    timeoutSeconds for slow Flow calls (default: 120).
  --no-eager             Leave all tools lazy-loaded (default marks the 6 hot tools eager).
  --dry-run              Print what would be written and change nothing.
  -h, --help             Show this help.

An existing file is backed up to <file>.meander-backup before it is rewritten.`;

const argv = process.argv.slice(2);
const fail = (m) => {
  console.error(`error: ${m}`);
  process.exit(1);
};
const flags = new Set(["no-eager", "dry-run"]);
const o = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "-h" || a === "--help") {
    console.log(HELP);
    process.exit(0);
  }
  if (!a.startsWith("--")) fail(`unexpected argument "${a}". Run with --help.`);
  const k = a.slice(2);
  if (flags.has(k)) o[k] = true;
  else if (["flow-mcp-dir", "scope", "config", "server-name", "timeout"].includes(k)) {
    const v = argv[++i];
    if (v === undefined) fail(`--${k} needs a value`);
    o[k] = v;
  } else fail(`unknown option --${k}. Run with --help.`);
}

if (!o["flow-mcp-dir"]) fail("--flow-mcp-dir is required. Run with --help.");
const dir = resolve(o["flow-mcp-dir"]);
const entry = join(dir, "dist", "index.js");
if (!existsSync(entry)) {
  console.error(`error: ${entry} does not exist.`);
  console.error(`Build flow-mcp first:  cd ${dir} && npm install && npm run build`);
  process.exit(1);
}
const scope = o.scope || "global";
if (!["global", "workspace"].includes(scope)) fail('--scope must be "global" or "workspace"');
const timeout = Number(o.timeout ?? 120);
if (!Number.isFinite(timeout) || timeout < 10) fail("--timeout must be a number of seconds, 10 or more");
const name = o["server-name"] || "flow";
const target = o.config ? resolve(o.config) : scope === "global" ? join(homedir(), ".gemini", "config", "mcp_config.json") : join(process.cwd(), ".agents", "mcp_config.json");

let cfg = {};
if (existsSync(target)) {
  try {
    cfg = JSON.parse(readFileSync(target, "utf8"));
  } catch (e) {
    fail(`${target} is not valid JSON (${e.message}). Fix it by hand first; nothing was changed.`);
  }
}
cfg.mcpServers = cfg.mcpServers || {};
const prev = cfg.mcpServers[name] || {};
const hot = ["flow_status", "flow_generate", "flow_wait", "flow_agent_images", "flow_assets", "flow_download"];
const tools = { ...(prev.tools || {}) };
if (!o["no-eager"]) for (const t of hot) tools[t] = { ...(tools[t] || {}), eager: true };
const next = { ...prev, command: "node", args: [entry], timeoutSeconds: timeout };
if (Object.keys(tools).length) next.tools = tools;
cfg.mcpServers[name] = next;

const replacing = Object.keys(prev).length > 0;
console.log(`${o["dry-run"] ? "[dry-run] would write" : "writing"} ${target}`);
console.log(`${replacing ? "updating existing" : "adding new"} server "${name}":`);
console.log(JSON.stringify({ [name]: next }, null, 2));
console.log(`other servers kept: ${Object.keys(cfg.mcpServers).filter((k) => k !== name).join(", ") || "(none)"}`);

if (!o["dry-run"]) {
  mkdirSync(dirname(target), { recursive: true });
  if (existsSync(target)) copyFileSync(target, `${target}.meander-backup`);
  writeFileSync(target, `${JSON.stringify(cfg, null, 2)}\n`);
  console.log("done.");
}
console.log(`
Next steps:
  1. Sign in to Flow once:  cd ${dir} && npm run login   (sign in to Google by hand, open a Flow project, leave the window open)
  2. Reload MCP servers: in the Antigravity CLI run /mcp, in the IDE open "..." > MCP Servers, in the App open Plugins > Installed > MCP Servers.
  3. Ask the agent: "check my Flow session".`);
