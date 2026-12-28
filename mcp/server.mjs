#!/usr/bin/env node
/**
 * Meander Design System — zero-dependency local stdio MCP server.
 *
 * Exposes progressive-disclosure retrieval over all bundled Meander assets:
 *   - 36 designs (web-builder, cinematic-scroll, walk-in, showcase)
 *   - 58 tested technique recipes (single-recipe slicing!)
 *   - 166 public media shelf entries (with verified contact-sheet paths)
 *   - Design tokens, rubrics, spec template, builder adapters, Flow guides
 *
 * Protocol: newline-delimited JSON-RPC 2.0 over stdin/stdout.
 * NEVER write non-JSON to stdout; diagnostics go to stderr only.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_ROOT = join(PLUGIN_ROOT, 'skills', 'meander');
const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const COST_RANK = { light: 1, medium: 2, heavy: 3 };

// Lazy in-memory caches
let _designs = null;
let _techniques = null;
let _media = null;

function readRel(relPath) {
  const full = join(SKILL_ROOT, relPath);
  if (!existsSync(full)) return null;
  return readFileSync(full, 'utf8');
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function scoreMatch(haystack, query) {
  if (!query || !query.trim()) return 1;
  const q = query.trim().toLowerCase();
  const h = String(haystack || '').toLowerCase();
  let score = 0;
  if (h.includes(q)) score += 10;
  const tokens = tokenize(q);
  for (const tok of tokens) {
    if (h.includes(tok)) score += 3;
  }
  return score;
}

function sliceByHeading(markdown, headingQuery) {
  const lines = markdown.split(/\r?\n/);
  const headings = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,4})\s+(.+?)\s*$/.exec(line);
    if (m) headings.push({ line: i, level: m[1].length, text: m[2] });
  }
  if (headingQuery === '__OUTLINE__') {
    return headings.map((h, idx) => {
      let end = lines.length;
      for (let j = idx + 1; j < headings.length; j++) {
        if (headings[j].level <= h.level) {
          end = headings[j].line;
          break;
        }
      }
      return `${'  '.repeat(h.level - 1)}- ${'#'.repeat(h.level)} ${h.text} (L${h.line + 1}-L${end})`;
    }).join('\n');
  }
  const q = String(headingQuery || '').trim().toLowerCase();
  const matches = headings
    .map((h, idx) => ({ h, idx }))
    .filter(({ h }) => h.text.toLowerCase().includes(q));
  if (!matches.length) return null;
  const parts = [];
  for (const { h, idx } of matches) {
    let end = lines.length;
    for (let j = idx + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) {
        end = headings[j].line;
        break;
      }
    }
    parts.push(lines.slice(h.line, end).join('\n').trim());
  }
  return parts.join('\n\n---\n\n');
}

// ---------------------------------------------------------------------------
// Loaders
// ---------------------------------------------------------------------------

function loadDesigns() {
  if (_designs) return _designs;
  const text = readRel('designs/INDEX.md') || '';
  const items = [];
  let currentMode = '';
  for (const line of text.split(/\r?\n/)) {
    const hm = /^##\s+(.+?)(?:\s*\(\d+\))?\s*$/.exec(line);
    if (hm) {
      const label = hm[1].toLowerCase();
      if (label.includes('web builder')) currentMode = 'web-builder';
      else if (label.includes('cinematic scroll')) currentMode = 'cinematic-scroll';
      else if (label.includes('walk-in')) currentMode = 'walk-in';
      else if (label.includes('showcase')) currentMode = 'showcase';
      continue;
    }
    if (!line.startsWith('|') || line.startsWith('| ID ') || line.startsWith('|---')) continue;
    const cols = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 5) continue;
    const [id, title, traitsRaw, summary, source] = cols;
    const [modePart, slug] = id.includes('/') ? id.split('/', 2) : [currentMode, id];
    const relPath = `designs/${modePart}/${slug}.md`;
    const fullPath = join(SKILL_ROOT, relPath);
    const exists = existsSync(fullPath);
    const chars = exists ? statSync(fullPath).size : 0;
    items.push({
      id: `${modePart}/${slug}`,
      slug,
      mode: modePart,
      title,
      traits: traitsRaw.split(',').map((t) => t.trim()).filter(Boolean),
      summary,
      source,
      path: `skills/meander/${relPath}`,
      relPath,
      chars,
      exists,
    });
  }
  _designs = items;
  return _designs;
}

function parseTechniqueFile(fileName) {
  const stem = fileName.replace(/\.md$/, '');
  const content = readRel(`references/techniques/${fileName}`) || '';
  const lines = content.split(/\r?\n/);
  const sections = [];
  let firstH2 = lines.length;
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^##\s+(\d+)\.\s+(.+?)\s*$/.exec(line);
    if (m) {
      if (sections.length === 0) firstH2 = i;
      sections.push({ num: Number(m[1]), title: m[2].trim(), start: i });
    }
  }
  const preamble = lines.slice(0, firstH2).join('\n').trim();
  const parsed = sections.map((sec, idx) => {
    const end = idx + 1 < sections.length ? sections[idx + 1].start : lines.length;
    return {
      id: `${stem}#${sec.num}`,
      category: stem,
      file: fileName,
      num: sec.num,
      title: sec.title,
      body: lines.slice(sec.start, end).join('\n').trim(),
    };
  });
  return { preamble, sections: parsed };
}

function loadTechniques() {
  if (_techniques) return _techniques;
  const indexText = readRel('references/techniques/INDEX.md') || '';
  const indexRows = [];
  for (const line of indexText.split(/\r?\n/)) {
    if (!line.startsWith('|') || line.startsWith('| Technique ') || line.startsWith('|---')) continue;
    const cols = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 4) continue;
    const [title, file, useWhen, cost] = cols;
    indexRows.push({
      indexTitle: title,
      file,
      category: file.replace(/\.md$/, ''),
      useWhen,
      cost: cost.toLowerCase(),
    });
  }

  const byFile = new Map();
  const fileRowsCounter = new Map();
  const recipes = [];

  for (const row of indexRows) {
    if (!byFile.has(row.file)) {
      byFile.set(row.file, parseTechniqueFile(row.file));
    }
    const parsedFile = byFile.get(row.file);
    const seq = (fileRowsCounter.get(row.file) || 0) + 1;
    fileRowsCounter.set(row.file, seq);
    const section = parsedFile.sections.find((s) => s.num === seq) || parsedFile.sections[seq - 1] || null;
    const id = section ? section.id : `${row.category}#${seq}`;
    recipes.push({
      id,
      num: section ? section.num : seq,
      category: row.category,
      file: row.file,
      title: section ? section.title : row.indexTitle,
      indexTitle: row.indexTitle,
      useWhen: row.useWhen,
      cost: COST_RANK[row.cost] ? row.cost : 'medium',
      preamble: parsedFile.preamble,
      body: section ? section.body : '',
    });
  }

  _techniques = recipes;
  return _techniques;
}

function loadMedia() {
  if (_media) return _media;
  const text = readRel('media/MEDIA.md') || '';
  const items = [];
  let visualIdx = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!/^\| \d+ \|/.test(line)) continue;
    const cols = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 6) continue;
    const [numStr, type, size, from, description, url] = cols;
    const num = Number(numStr);
    const isModel = type.toLowerCase().includes('3d model');
    let sheet = null;
    if (!isModel) {
      visualIdx += 1;
      const sheetNum = Math.ceil(visualIdx / 24);
      sheet = `skills/meander/media/sheet-${sheetNum}.jpg`;
    }
    items.push({ num, type, size, from, description, url, sheet });
  }
  _media = items;
  return _media;
}

// ---------------------------------------------------------------------------
// Token & Guide Topics
// ---------------------------------------------------------------------------

const TOKEN_TOPICS = {
  composition: () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Composition'),
  typography: () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Typography'),
  colour: () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Colour'),
  surfaces: () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Surfaces and components'),
  motion: () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Motion'),
  copy: () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Copy'),
  'failure-modes': () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Failure modes'),
  'extra-values': () => sliceByHeading(readRel('references/design-system/craft.md') || '', 'Extra craft details'),
  'review-rubric': () => readRel('references/design-system/review.md'),
  'spec-template': () => readRel('references/design-system/spec-template.md'),
  builders: () => readRel('references/design-system/builders.md'),
  'flow-prompts': () => readRel('references/prompts.md'),
  'flow-pricing': () => {
    const fp = readRel('references/flow-pipeline.md') || '';
    const credits = sliceByHeading(fp, 'Credits and plans');
    const quote = sliceByHeading(fp, 'Quote before you spend');
    const recovery = sliceByHeading(fp, 'Recovery and anti-double-spend');
    return [credits, quote, recovery].filter(Boolean).join('\n\n---\n\n');
  },
  'scrub-engine': () => {
    const eq = readRel('references/encoding-and-qa.md') || '';
    const matrix = sliceByHeading(eq, 'Engine selection matrix');
    const why = sliceByHeading(eq, 'Why encoding matters');
    const scrubNotes = sliceByHeading(readRel('references/modes/walk-in.md') || '', 'scrub-engine gotchas');
    return [matrix, why, scrubNotes].filter(Boolean).join('\n\n---\n\n');
  },
  'mcp-ecosystem': () => readRel('references/mcp-ecosystem.md'),
  'all-topics': () =>
    [
      'Available topics for `get_design_tokens`:',
      '- `composition` — First-screen composition, anchor archetypes, negative space, depth layering',
      '- `typography` — Pairing archetypes, fluid size/leading/tracking/weight scale, wordmarks',
      '- `colour` — Palette discipline, opacity ladder, dark/light tokens, banned defaults',
      '- `surfaces` — Glass/frosted surfaces, pill buttons, radii, micro-components, grain',
      '- `motion` — Entrance choreography, easings, headline reveals, reduced-motion contract',
      '- `copy` — Headline/sub/nav/CTA rules and microcopy texture',
      '- `failure-modes` — Common visual/runtime failure modes and guards',
      '- `extra-values` — Gallery-grade exact tracking, shadows, nav variants, stagger/lerp numbers',
      '- `review-rubric` — Blocking checks + 10-criterion visual scoring rubric',
      '- `spec-template` — Full build spec skeleton + 6 add-on modules',
      '- `builders` — Prompt adaptations for Lovable, Bolt, v0, Cursor, Manus, AI Studio, Kimi',
      '- `flow-prompts` — Google Flow intake, style preambles, Architecture A/B templates',
      '- `flow-pricing` — Omni/Veo credit table, 10 s cliff, max_credits: 0 probe, recovery',
      '- `scrub-engine` — scrub.js vs meander-engine.js selection matrix and Worker gotchas',
      '- `mcp-ecosystem` — Orchestrating local meander MCP with Stitch, Blender, Flow, and Cloudflare',
    ].join('\n'),
};

// ---------------------------------------------------------------------------
// MCP Tool Definitions
// ---------------------------------------------------------------------------

const TOOLS = [
  {
    name: 'search_designs',
    description:
      'Search and filter the 36 bundled Meander/MotionSites reference designs across web-builder (16), cinematic-scroll (10), walk-in (6), and showcase (4). Returns compact metadata cards so you pick ONE before calling get_design.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords (industry, mood, style, effect, e.g. "saas dark", "portfolio 3d", "barbershop").' },
        mode: {
          type: 'string',
          enum: ['web-builder', 'cinematic-scroll', 'walk-in', 'showcase'],
          description: 'Optional filter by library mode.',
        },
        trait: { type: 'string', description: 'Optional trait filter (e.g. "video", "3d", "webgl2", "scroll-film", "react", "shop").' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Max results (default 12, or all when no query/filter).' },
      },
    },
  },
  {
    name: 'get_design',
    description:
      'Fetch a bundled design prompt by qualified ID ("mode/slug") or bare slug. Disambiguates collisions (e.g. "moss-island"). Supports outline_only or heading section slicing for token efficiency.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Design ID such as "web-builder/vasari-vhs-hero", "walk-in/barbershop-walk-in", or bare "axon".' },
        section: { type: 'string', description: 'Optional heading substring to return only matching section(s).' },
        outline_only: { type: 'boolean', description: 'If true, return only markdown headings with line numbers.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'search_techniques',
    description:
      'Search the 58 tested web motion, surface, typography, scroll, interaction, WebGL, and UI layout recipes. Returns compact IDs ("<category>#<num>") for fetching individual recipes via get_technique.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords (e.g. "liquid glass", "marquee", "blur", "spotlight", "three").' },
        category: {
          type: 'string',
          enum: [
            'video-and-media',
            'surfaces-and-buttons',
            'type-and-text-motion',
            'scroll',
            'depth-and-interaction',
            '3d-and-webgl',
            'layout-and-ui',
          ],
          description: 'Optional category file filter.',
        },
        max_cost: {
          type: 'string',
          enum: ['light', 'medium', 'heavy'],
          description: 'Filter recipes at or below this mobile runtime cost.',
        },
        limit: { type: 'integer', minimum: 1, maximum: 60, description: 'Max results (default 15, or all when no query/filter).' },
      },
    },
  },
  {
    name: 'get_technique',
    description:
      'Return a single tested technique recipe (plus its file\'s short shared conventions/easing preamble) instead of loading a 35-55 KB file. Accepts "<category>#<num>" (e.g. "surfaces-and-buttons#1") or a title query.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Recipe ID like "video-and-media#2" or fuzzy title like "liquid glass".' },
      },
      required: ['id'],
    },
  },
  {
    name: 'search_media',
    description:
      'Search the 166 curated public media shelf entries (76 free looping hero videos, transparent cut-outs, images, 3D model, site previews) and get the exact URL + contact-sheet path ("skills/meander/media/sheet-N.jpg") to inspect with read_file.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords (mood, color, subject, industry, e.g. "dark abstract", "coffee", "architecture").' },
        type: {
          type: 'string',
          description: 'Filter by type substring: "background video", "video", "image (alpha)" / "cut-out", "image", "3d model", "site preview".',
        },
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'Max results (default 15, or all when unfiltered).' },
      },
    },
  },
  {
    name: 'get_design_tokens',
    description:
      'Retrieve a targeted section of the Meander design system, visual QA rubric, build spec template, external builder adapter, Flow prompt/pricing rules, or scroll-engine comparison.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: Object.keys(TOKEN_TOPICS),
          description: 'Exact design-system topic to retrieve (use "all-topics" to list descriptions).',
        },
      },
      required: ['topic'],
    },
  },
];

// ---------------------------------------------------------------------------
// MCP Resources
// ---------------------------------------------------------------------------

const RESOURCES = [
  { uri: 'meander://designs/index', name: 'Master Design Catalog (36)', mimeType: 'text/markdown', file: 'designs/INDEX.md' },
  { uri: 'meander://techniques/index', name: 'Technique Library Index (58)', mimeType: 'text/markdown', file: 'references/techniques/INDEX.md' },
  { uri: 'meander://media/index', name: 'Curated Media Shelf (166)', mimeType: 'text/markdown', file: 'media/MEDIA.md' },
  { uri: 'meander://craft/rules', name: 'Gallery-Grade Craft Rules', mimeType: 'text/markdown', file: 'references/design-system/craft.md' },
  { uri: 'meander://review/rubric', name: 'Look-and-Fix Visual Review Rubric', mimeType: 'text/markdown', file: 'references/design-system/review.md' },
  { uri: 'meander://mcp/ecosystem', name: 'Existing MCP Ecosystem Playbook (Stitch, Blender, Flow, Cloudflare)', mimeType: 'text/markdown', file: 'references/mcp-ecosystem.md' },
];

// ---------------------------------------------------------------------------
// Tool handlers
// ---------------------------------------------------------------------------

function textResult(text, isError = false) {
  return { content: [{ type: 'text', text }], isError };
}

function handleToolCall(name, args = {}) {
  switch (name) {
    case 'search_designs': {
      const all = loadDesigns();
      let rows = all;
      if (args.mode) rows = rows.filter((d) => d.mode === args.mode);
      if (args.trait) {
        const t = args.trait.toLowerCase();
        rows = rows.filter((d) => d.traits.some((x) => x.toLowerCase().includes(t)));
      }
      if (args.query && args.query.trim()) {
        rows = rows
          .map((d) => ({
            d,
            s: scoreMatch(`${d.id} ${d.title} ${d.traits.join(' ')} ${d.summary}`, args.query),
          }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .map((x) => x.d);
      }
      const unfiltered = !args.query && !args.mode && !args.trait;
      const limit = args.limit || (unfiltered ? all.length : 12);
      const sliced = rows.slice(0, limit).map(({ id, title, mode, traits, summary, source, chars }) => ({
        id, title, mode, traits, summary, source, chars,
      }));
      return textResult(JSON.stringify({ totalMatched: rows.length, returned: sliced.length, totalLibrary: all.length, designs: sliced }, null, 2));
    }

    case 'get_design': {
      const rawId = String(args.id || '').trim().toLowerCase();
      if (!rawId) return textResult('error: "id" is required.', true);
      const all = loadDesigns();
      let match = all.find((d) => d.id.toLowerCase() === rawId);
      if (!match) {
        const bySlug = all.filter((d) => d.slug.toLowerCase() === rawId);
        if (bySlug.length > 1) {
          return textResult(
            `Ambiguous design id "${args.id}". Specify one of:\n` +
              bySlug.map((d) => `- \`${d.id}\` — ${d.title}: ${d.summary}`).join('\n'),
          );
        }
        if (bySlug.length === 1) match = bySlug[0];
      }
      if (!match) {
        const suggestions = all
          .map((d) => ({ d, s: scoreMatch(`${d.id} ${d.title} ${d.summary}`, rawId) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, 5)
          .map((x) => `- \`${x.d.id}\` (${x.d.title})`);
        return textResult(
          `Design "${args.id}" not found.` + (suggestions.length ? ` Did you mean:\n${suggestions.join('\n')}` : ''),
          true,
        );
      }
      const content = readRel(match.relPath);
      if (content === null) return textResult(`Design file missing on disk: ${match.path}`, true);
      if (args.outline_only) {
        return textResult(`# Outline: ${match.id} (${match.path}, ${content.length} chars)\n\n${sliceByHeading(content, '__OUTLINE__')}`);
      }
      if (args.section) {
        const sliced = sliceByHeading(content, args.section);
        if (!sliced) {
          return textResult(
            `Section "${args.section}" not found in ${match.id}. Available headings:\n\n${sliceByHeading(content, '__OUTLINE__')}`,
            true,
          );
        }
        return textResult(`<!-- ${match.id} · section: ${args.section} -->\n\n${sliced}`);
      }
      return textResult(`<!-- ${match.id} · ${match.path} · source: ${match.source} -->\n\n${content}`);
    }

    case 'search_techniques': {
      const all = loadTechniques();
      let rows = all;
      if (args.category) rows = rows.filter((r) => r.category === args.category);
      if (args.max_cost && COST_RANK[args.max_cost]) {
        const cap = COST_RANK[args.max_cost];
        rows = rows.filter((r) => (COST_RANK[r.cost] || 2) <= cap);
      }
      if (args.query && args.query.trim()) {
        rows = rows
          .map((r) => ({
            r,
            s: scoreMatch(`${r.id} ${r.title} ${r.indexTitle} ${r.useWhen} ${r.category}`, args.query),
          }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .map((x) => x.r);
      }
      const unfiltered = !args.query && !args.category && !args.max_cost;
      const limit = args.limit || (unfiltered ? all.length : 15);
      const sliced = rows.slice(0, limit).map(({ id, title, category, cost, useWhen }) => ({
        id, title, category, cost, use_when: useWhen,
      }));
      return textResult(JSON.stringify({ totalMatched: rows.length, returned: sliced.length, totalLibrary: all.length, techniques: sliced }, null, 2));
    }

    case 'get_technique': {
      const q = String(args.id || '').trim();
      if (!q) return textResult('error: "id" is required.', true);
      const all = loadTechniques();
      let recipe = all.find((r) => r.id.toLowerCase() === q.toLowerCase());
      if (!recipe) {
        const ranked = all
          .map((r) => ({ r, s: scoreMatch(`${r.id} ${r.title} ${r.indexTitle} ${r.useWhen}`, q) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s);
        if (!ranked.length) return textResult(`Technique "${q}" not found.`, true);
        recipe = ranked[0].r;
      }
      const header = `<!-- ${recipe.id} · cost: ${recipe.cost} · file: skills/meander/references/techniques/${recipe.file} -->`;
      const parts = [header];
      if (recipe.preamble) parts.push(recipe.preamble);
      parts.push('---', recipe.body || `(${recipe.title})`);
      return textResult(parts.join('\n\n'));
    }

    case 'search_media': {
      const all = loadMedia();
      let rows = all;
      if (args.type && args.type.trim()) {
        let t = args.type.trim().toLowerCase();
        if (t === 'cut-out' || t === 'cutout' || t === 'alpha') t = 'alpha';
        rows = rows.filter((m) => m.type.toLowerCase().includes(t));
      }
      if (args.query && args.query.trim()) {
        rows = rows
          .map((m) => ({
            m,
            s: scoreMatch(`${m.num} ${m.type} ${m.from} ${m.description}`, args.query),
          }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .map((x) => x.m);
      }
      const unfiltered = !args.query && !args.type;
      const limit = args.limit || (unfiltered ? all.length : 15);
      const sliced = rows.slice(0, limit);
      return textResult(JSON.stringify({ totalMatched: rows.length, returned: sliced.length, totalLibrary: all.length, media: sliced }, null, 2));
    }

    case 'get_design_tokens': {
      const topic = String(args.topic || '').trim();
      const fn = TOKEN_TOPICS[topic];
      if (!fn) {
        return textResult(`Unknown topic "${topic}". Valid topics: ${Object.keys(TOKEN_TOPICS).join(', ')}`, true);
      }
      const result = fn();
      if (!result) return textResult(`Could not extract content for topic "${topic}".`, true);
      return textResult(result);
    }

    default:
      return textResult(`Unknown tool: ${name}`, true);
  }
}

// ---------------------------------------------------------------------------
// JSON-RPC 2.0 Transport
// ---------------------------------------------------------------------------

function send(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

function handleRequest(msg) {
  const { id, method, params } = msg;
  // Ignore notifications
  if (id === undefined || id === null) return;

  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : '2025-03-26';
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'meander-design-system', version: '2.0.0' },
        },
      });
    }

    case 'ping':
      return send({ jsonrpc: '2.0', id, result: {} });

    case 'tools/list':
      return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });

    case 'tools/call': {
      const toolName = params?.name;
      if (!TOOLS.some((t) => t.name === toolName)) {
        return send({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown tool: ${toolName}` },
        });
      }
      try {
        const result = handleToolCall(toolName, params?.arguments || {});
        return send({ jsonrpc: '2.0', id, result });
      } catch (err) {
        return send({
          jsonrpc: '2.0',
          id,
          result: textResult(`Internal error: ${err?.message || String(err)}`, true),
        });
      }
    }

    case 'resources/list':
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          resources: RESOURCES.map(({ uri, name, mimeType }) => ({ uri, name, mimeType })),
        },
      });

    case 'resources/read': {
      const uri = params?.uri;
      const res = RESOURCES.find((r) => r.uri === uri);
      if (!res) {
        return send({
          jsonrpc: '2.0',
          id,
          error: { code: -32002, message: `Resource not found: ${uri}` },
        });
      }
      const text = readRel(res.file);
      if (text === null) {
        return send({
          jsonrpc: '2.0',
          id,
          error: { code: -32002, message: `Resource file missing: ${res.file}` },
        });
      }
      return send({
        jsonrpc: '2.0',
        id,
        result: { contents: [{ uri: res.uri, mimeType: res.mimeType, text }] },
      });
    }

    default:
      return send({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      });
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch (err) {
    console.error(`[meander-mcp] invalid JSON line: ${err?.message || err}`);
    return;
  }
  if (!msg || typeof msg !== 'object') return;
  try {
    handleRequest(msg);
  } catch (err) {
    console.error(`[meander-mcp] unhandled error: ${err?.message || err}`);
    if (msg.id !== undefined && msg.id !== null) {
      send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: err?.message || String(err) } });
    }
  }
});

process.stdin.on('end', () => process.exit(0));
