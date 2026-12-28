#!/usr/bin/env node
// Asset helpers for Meander: WebP stills, seam frames, scrub-friendly encodes, QA contact sheets.
// Pure Node + ffmpeg/ffprobe (+ optional cwebp / Pillow). No shell, so it behaves the same on Linux, macOS and Windows.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";

const ROOT_HELP = `Usage: node prepare-assets.mjs <command> [options]

Commands:
  still-to-webp       Convert PNG/JPEG stills to WebP (cwebp, else ffmpeg, else Pillow).
  extract-seams       Save the first and last frame of each rendered clip (the seam handoff frames).
  encode-desktop      Encode a clip for scroll scrubbing (no audio, short GOP, faststart).
  encode-mobile       Encode a native 9:16 clip for phones, plus its matching poster.
  encode-loop         Encode a looping background hero video (optional crossfade loop + poster).
  encode-scrub-film   Encode a clip for WebCodecs scrub.js (optional mobile copy + poster).
  seam-contact-sheet  Stack seam pairs side by side into one PNG for visual QA.
  motion-strip        Sample frames across one clip into a grid PNG to spot mid-clip morphs.

Run \`node prepare-assets.mjs <command> --help\` for a command's options.`;

const fail = (m) => {
  console.error(`error: ${m}`);
  process.exit(1);
};
const sh = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.error) fail(r.error.code === "ENOENT" ? `${cmd} not found on PATH` : r.error.message);
  if (r.status !== 0) fail(`${cmd} failed: ${(r.stderr || "").trim().split("\n").slice(-4).join(" | ")}`);
  return r.stdout;
};
const ok = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "ignore" });
  return !r.error && r.status === 0;
};
const mb = (file) => `${(statSync(file).size / 1048576).toFixed(2)} MB`;
const needFile = (p, what) => {
  if (!p) fail(`${what} is required`);
  if (!existsSync(p)) fail(`${what} not found: ${p}`);
  return resolve(p);
};
const num = (o, k, d) => {
  if (o[k] === undefined) return d;
  const n = Number(o[k]);
  if (!Number.isFinite(n)) fail(`--${k} must be a number`);
  return n;
};

function parseArgs(argv, booleans = []) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") o.help = true;
    else if (a.startsWith("--")) {
      const k = a.slice(2);
      if (booleans.includes(k)) o[k] = true;
      else {
        const v = argv[++i];
        if (v === undefined) fail(`--${k} needs a value`);
        o[k] = v;
      }
    } else o._.push(a);
  }
  return o;
}

function probe(file) {
  const out = sh("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_frames:format=duration", "-of", "json", file]);
  const j = JSON.parse(out);
  const s = (j.streams || [])[0];
  if (!s) fail(`no video stream in ${file}`);
  return { width: s.width, height: s.height, nbFrames: Number(s.nb_frames || 0), duration: Number(j.format?.duration || 0) };
}

const encoders = () => spawnSync("ffmpeg", ["-hide_banner", "-encoders"], { encoding: "utf8" }).stdout || "";

function h264Args(gop, crf, mobile) {
  const enc = encoders();
  if (/libx264/.test(enc)) {
    return {
      name: "libx264",
      args: ["-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-pix_fmt", "yuv420p", "-g", gop, "-keyint_min", gop, "-sc_threshold", "0"],
    };
  }
  if (/libopenh264/.test(enc)) {
    return {
      name: "libopenh264",
      args: ["-c:v", "libopenh264", "-profile", "high", "-coder", "cabac", "-rc_mode", "quality", "-b:v", mobile ? "3M" : "8M", "-pix_fmt", "yuv420p", "-g", gop],
    };
  }
  return fail("ffmpeg has neither libx264 nor libopenh264; install an ffmpeg build with H.264 encoding.");
}

const PIL_WEBP = `import sys
from PIL import Image
src, dst, mw, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = Image.open(src)
if im.mode not in ("RGB", "RGBA"):
    im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
if im.width > mw:
    im = im.resize((mw, round(im.height * mw / im.width)), Image.LANCZOS)
im.save(dst, "WEBP", quality=q, method=6)
`;

// Returns the tool that produced the file.
function toWebp(inp, out, maxWidth, quality) {
  mkdirSync(dirname(out), { recursive: true });
  const resize = probe(inp).width > maxWidth;
  if (ok("cwebp", ["-version"])) {
    const a = ["-quiet", "-q", String(quality), "-alpha_q", "95"];
    if (resize) a.push("-resize", String(maxWidth), "0");
    a.push(inp, "-o", out);
    if (spawnSync("cwebp", a).status === 0 && existsSync(out)) return "cwebp";
  }
  if (/libwebp/.test(encoders())) {
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", inp, "-vf", `scale='min(${maxWidth},iw)':-2`, "-c:v", "libwebp", "-quality", String(quality), "-compression_level", "6", out], { encoding: "utf8" });
    if (r.status === 0 && existsSync(out)) return "ffmpeg";
  }
  const py = process.platform === "win32" ? "python" : "python3";
  if (ok(py, ["-c", "import PIL"])) {
    const r = spawnSync(py, ["-c", PIL_WEBP, inp, out, String(maxWidth), String(quality)], { encoding: "utf8" });
    if (r.status === 0 && existsSync(out)) return "pillow";
  }
  return fail("no WebP encoder available: install cwebp, an ffmpeg with libwebp, or Pillow (pip install Pillow)");
}

const COMMANDS = {
  "still-to-webp": {
    booleans: [],
    help: `Usage: node prepare-assets.mjs still-to-webp --in <file|dir> --out <file|dir> [--max-width 1800] [--quality 84]

Convert PNG/JPEG stills to WebP. Never upscales. Keeps transparency, so run it on knockout.py's *.rgba.png output too.
--out ending in .webp is a single file; otherwise it is a directory and "<name>.rgba.png" becomes "<name>.webp".`,
    run(o) {
      const inp = needFile(o.in, "--in");
      if (!o.out) fail("--out is required");
      const maxW = num(o, "max-width", 1800);
      const q = num(o, "quality", 84);
      const jobs = [];
      if (statSync(inp).isDirectory()) {
        for (const f of readdirSync(inp).filter((f) => /\.(png|jpe?g)$/i.test(f))) {
          jobs.push([join(inp, f), join(resolve(o.out), `${basename(f, extname(f)).replace(/\.rgba$/, "")}.webp`)]);
        }
        if (!jobs.length) fail(`no PNG/JPEG files in ${inp}`);
      } else {
        const dest = o.out.toLowerCase().endsWith(".webp") ? resolve(o.out) : join(resolve(o.out), `${basename(inp, extname(inp)).replace(/\.rgba$/, "")}.webp`);
        jobs.push([inp, dest]);
      }
      for (const [a, b] of jobs) console.log(`${b}  (${toWebp(a, b, maxW, q)}, ${mb(b)})`);
    },
  },

  "extract-seams": {
    booleans: [],
    help: `Usage: node prepare-assets.mjs extract-seams --clips <a.mp4,b.mp4,...> --out-dir <dir> [--names <a,b,...>]

For each RENDERED clip, save frame 0 as first_<name>.png and the final frame as last_<name>.png.
These (not the original stills) are the start and end images for connectors and for chaining the next leg.
--names defaults to each file's name without extension.`,
    run(o) {
      if (!o.clips) fail("--clips is required");
      if (!o["out-dir"]) fail("--out-dir is required");
      const clips = o.clips.split(",").map((s) => needFile(s.trim(), "clip"));
      const names = o.names ? o.names.split(",").map((s) => s.trim()) : clips.map((c) => basename(c, extname(c)));
      if (names.length !== clips.length) fail("--names must have one name per clip");
      const dir = resolve(o["out-dir"]);
      mkdirSync(dir, { recursive: true });
      clips.forEach((clip, i) => {
        const first = join(dir, `first_${names[i]}.png`);
        const last = join(dir, `last_${names[i]}.png`);
        sh("ffmpeg", ["-v", "error", "-y", "-i", clip, "-frames:v", "1", first]);
        // -update 1 without -frames overwrites the file per frame, so what remains is the last decoded frame.
        sh("ffmpeg", ["-v", "error", "-y", "-sseof", "-0.3", "-i", clip, "-update", "1", last]);
        if (!existsSync(last)) fail(`could not read the last frame of ${clip}`);
        console.log(`${names[i]}: ${first}  ${last}`);
      });
    },
  },

  "encode-desktop": {
    booleans: ["upscale-1080"],
    help: `Usage: node prepare-assets.mjs encode-desktop --in <file> --out <file> [--crf 20] [--gop 8] [--sharpen 0.8] [--upscale-1080]

Scroll-scrub encode: no audio, short GOP (cheap seeks), faststart, light sharpen. Keeps the source resolution.
--upscale-1080 lanczos-scales a clip shorter than 1080 px up to 1080 high (use for a 720p download you want as a 1080p master).`,
    run(o) {
      const inp = needFile(o.in, "--in");
      if (!o.out) fail("--out is required");
      const crf = num(o, "crf", 20);
      const gop = String(num(o, "gop", 8));
      const sharpen = num(o, "sharpen", 0.8);
      const src = probe(inp);
      const vf = [];
      if (o["upscale-1080"] && src.height < 1080) vf.push("scale=-2:1080:flags=lanczos");
      else if (src.width % 2 || src.height % 2) vf.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");
      vf.push(`unsharp=5:5:${sharpen}:5:5:0.0`);
      mkdirSync(dirname(resolve(o.out)), { recursive: true });
      const codec = h264Args(gop, crf, false);
      sh("ffmpeg", ["-v", "error", "-y", "-i", inp, "-an", "-vf", vf.join(","), ...codec.args, "-movflags", "+faststart", o.out]);
      const dst = probe(o.out);
      console.log(`${o.out}: ${src.width}x${src.height} -> ${dst.width}x${dst.height}, ${dst.duration.toFixed(2)} s, ${mb(o.out)} (${codec.name})`);
    },
  },

  "encode-mobile": {
    booleans: ["crop-fallback"],
    help: `Usage: node prepare-assets.mjs encode-mobile --in <file> --out <file> [--poster-out <file.webp>] [--width 720] [--crf 23] [--gop 4] [--crop-fallback]

Phone encode of a NATIVE 9:16 clip: 720 wide, GOP 4, no audio. Refuses a landscape clip, because a centre-crop is not the
mobile version. Pass --crop-fallback only when the user knowingly accepted the stopgap (it scales to 720 high, still 16:9).
--poster-out also writes frame 0 of the encoded clip as WebP: that is the section's stillMobile.`,
    run(o) {
      const inp = needFile(o.in, "--in");
      if (!o.out) fail("--out is required");
      const width = num(o, "width", 720);
      const crf = num(o, "crf", 23);
      const gop = String(num(o, "gop", 4));
      const src = probe(inp);
      const portraitSrc = src.height > src.width;
      if (!portraitSrc && !o["crop-fallback"]) {
        fail(`${inp} is ${src.width}x${src.height} (landscape). The mobile version must be a native 9:16 render. Re-render it in 9:16, or pass --crop-fallback if the user approved the centre-crop stopgap.`);
      }
      const vf = [portraitSrc ? `scale=${width}:-2` : "scale=-2:720", "unsharp=5:5:0.6:5:5:0.0"];
      mkdirSync(dirname(resolve(o.out)), { recursive: true });
      const codec = h264Args(gop, crf, true);
      sh("ffmpeg", ["-v", "error", "-y", "-i", inp, "-an", "-vf", vf.join(","), ...codec.args, "-movflags", "+faststart", o.out]);
      const dst = probe(o.out);
      console.log(`${o.out}: ${src.width}x${src.height} -> ${dst.width}x${dst.height}, ${dst.duration.toFixed(2)} s, ${mb(o.out)} (${codec.name})${portraitSrc ? "" : "  (CROP FALLBACK: tell the user)"}`);
      if (o["poster-out"]) {
        const tmp = mkdtempSync(join(tmpdir(), "meander-"));
        try {
          const frame0 = join(tmp, "frame0.png");
          sh("ffmpeg", ["-v", "error", "-y", "-i", o.out, "-frames:v", "1", frame0]);
          console.log(`${o["poster-out"]}  (${toWebp(frame0, resolve(o["poster-out"]), width, 84)}, poster = frame 0 of the encoded clip)`);
        } finally {
          rmSync(tmp, { recursive: true, force: true });
        }
      }
    },
  },

  "encode-loop": {
    booleans: [],
    help: `Usage: node prepare-assets.mjs encode-loop --in <file> --out <file> [--width 1920] [--fps 24] [--crf 26] [--crossfade <sec>] [--poster-out <file.webp>]

Encode a looping background hero video: H.264 yuv420p, no audio, faststart.
If --crossfade is supplied, crossfades the tail into the head for a seamless loop.
If --poster-out is supplied, extracts frame 0 of the encoded clip as WebP.`,
    run(o) {
      const inp = needFile(o.in, "--in");
      if (!o.out) fail("--out is required");
      const width = num(o, "width", 1920);
      const fps = num(o, "fps", 24);
      const crf = num(o, "crf", 26);
      const xfade = o.crossfade !== undefined ? num(o, "crossfade", 0) : 0;
      const src = probe(inp);
      const enc = encoders();
      const hasX264 = /libx264/.test(enc);
      if (!hasX264 && !/libopenh264/.test(enc)) fail("ffmpeg has neither libx264 nor libopenh264");
      const codecArgs = hasX264
        ? ["-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-pix_fmt", "yuv420p"]
        : ["-c:v", "libopenh264", "-profile", "high", "-coder", "cabac", "-rc_mode", "quality", "-b:v", "6M", "-pix_fmt", "yuv420p"];
      mkdirSync(dirname(resolve(o.out)), { recursive: true });
      const ffArgs = ["-v", "error", "-y", "-i", inp];
      if (xfade > 0) {
        if (!src.duration || src.duration <= xfade * 2) {
          fail(`--crossfade ${xfade} s is too long for a ${src.duration.toFixed(2)} s clip (must be < duration/2)`);
        }
        const offset = (src.duration - xfade * 2).toFixed(3);
        const dur = src.duration.toFixed(3);
        const xd = xfade.toFixed(3);
        const graph = `[0:v]scale='min(${width},iw)':-2,fps=${fps},split[a][b];[a]trim=${xd}:${dur},setpts=PTS-STARTPTS[main];[b]trim=0:${xd},setpts=PTS-STARTPTS[head];[main][head]xfade=transition=fade:duration=${xd}:offset=${offset}[v]`;
        ffArgs.push("-filter_complex", graph, "-map", "[v]");
      } else {
        ffArgs.push("-vf", `scale='min(${width},iw)':-2,fps=${fps}`);
      }
      ffArgs.push("-an", ...codecArgs, "-movflags", "+faststart", resolve(o.out));
      sh("ffmpeg", ffArgs);
      const dst = probe(resolve(o.out));
      console.log(`${o.out}: ${src.width}x${src.height} -> ${dst.width}x${dst.height}, ${dst.duration.toFixed(2)} s, ${mb(resolve(o.out))}${xfade > 0 ? ` (crossfade ${xfade} s)` : ""}`);
      if (o["poster-out"]) {
        const tmp = mkdtempSync(join(tmpdir(), "meander-"));
        try {
          const frame0 = join(tmp, "frame0.png");
          sh("ffmpeg", ["-v", "error", "-y", "-i", resolve(o.out), "-frames:v", "1", frame0]);
          console.log(`${o["poster-out"]}  (${toWebp(frame0, resolve(o["poster-out"]), width, 82)}, poster = frame 0)`);
        } finally {
          rmSync(tmp, { recursive: true, force: true });
        }
      }
    },
  },

  "encode-scrub-film": {
    booleans: [],
    help: `Usage: node prepare-assets.mjs encode-scrub-film --in <file> --out <file> [--mobile-out <file>] [--poster-out <file.webp>] [--crf 22] [--max-width 1920]

Encode a clip for WebCodecs scrub.js: H.264 yuv420p, no audio, faststart.
Prints frame count and file size (warns if > 15 MB). Optional 1280px mobile copy and frame-0 WebP poster.`,
    run(o) {
      const inp = needFile(o.in, "--in");
      if (!o.out) fail("--out is required");
      const crf = num(o, "crf", 22);
      const maxW = num(o, "max-width", 1920);
      const src = probe(inp);
      const enc = encoders();
      const hasX264 = /libx264/.test(enc);
      if (!hasX264 && !/libopenh264/.test(enc)) fail("ffmpeg has neither libx264 nor libopenh264");
      const makeArgs = (outFile, width, q) => {
        const codec = hasX264
          ? ["-c:v", "libx264", "-preset", "slow", "-crf", String(q), "-pix_fmt", "yuv420p"]
          : ["-c:v", "libopenh264", "-profile", "high", "-coder", "cabac", "-rc_mode", "quality", "-b:v", width <= 1280 ? "4M" : "8M", "-pix_fmt", "yuv420p"];
        return ["-v", "error", "-y", "-i", inp, "-an", "-vf", `scale='min(${width},iw)':-2`, ...codec, "-movflags", "+faststart", resolve(outFile)];
      };
      mkdirSync(dirname(resolve(o.out)), { recursive: true });
      sh("ffmpeg", makeArgs(o.out, maxW, crf));
      const dst = probe(resolve(o.out));
      const sizeBytes = statSync(resolve(o.out)).size;
      console.log(`${o.out}: ${src.width}x${src.height} -> ${dst.width}x${dst.height}, ${dst.duration.toFixed(2)} s, ${dst.nbFrames || "?"} frames, ${mb(resolve(o.out))}`);
      if (sizeBytes > 15 * 1048576) {
        console.warn(`warning: ${o.out} exceeds the 15 MB desktop budget for scrub.js (raise --crf or trim duration).`);
      }
      if (o["mobile-out"]) {
        mkdirSync(dirname(resolve(o["mobile-out"])), { recursive: true });
        sh("ffmpeg", makeArgs(o["mobile-out"], 1280, Math.min(28, crf + 2)));
        const mdst = probe(resolve(o["mobile-out"]));
        console.log(`${o["mobile-out"]}: ${mdst.width}x${mdst.height}, ${mdst.duration.toFixed(2)} s, ${mdst.nbFrames || "?"} frames, ${mb(resolve(o["mobile-out"]))}`);
      }
      if (o["poster-out"]) {
        const tmp = mkdtempSync(join(tmpdir(), "meander-"));
        try {
          const frame0 = join(tmp, "frame0.png");
          sh("ffmpeg", ["-v", "error", "-y", "-i", resolve(o.out), "-frames:v", "1", frame0]);
          console.log(`${o["poster-out"]}  (${toWebp(frame0, resolve(o["poster-out"]), maxW, 84)}, poster = frame 0)`);
        } finally {
          rmSync(tmp, { recursive: true, force: true });
        }
      }
    },
  },

  "seam-contact-sheet": {
    booleans: [],
    help: `Usage: node prepare-assets.mjs seam-contact-sheet --pairs <left.png:right.png,left2.png:right2.png,...> --out <sheet.png>

One row per seam: the end of clip i (left) next to the start of clip i+1 (right), 480x270 per cell. Open the PNG and judge
composition, camera angle and props. A seam passes when both halves show the same view. Keep it to 8 pairs per sheet.`,
    run(o) {
      if (!o.pairs) fail("--pairs is required");
      if (!o.out) fail("--out is required");
      const pairs = o.pairs.split(",").map((p) => {
        const m = /^((?:[A-Za-z]:[\\/])?[^:]+):((?:[A-Za-z]:[\\/])?[^:]+)$/.exec(p.trim());
        if (!m || (/^[A-Za-z]$/.test(m[1]) && /^[\\/]/.test(m[2]))) fail(`bad pair "${p}": use left.png:right.png`);
        return [m[1], m[2]].map((f) => needFile(f, "pair image"));
      });
      if (pairs.length > 12) fail("too many pairs for one sheet (max 12); split them");
      const cell = "scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2:color=black";
      const inputs = [];
      const graph = [];
      pairs.forEach(([l, r], k) => {
        inputs.push("-i", l, "-i", r);
        graph.push(`[${2 * k}:v]${cell},pad=iw+4:ih:0:0:color=white[l${k}]`, `[${2 * k + 1}:v]${cell}[r${k}]`, `[l${k}][r${k}]hstack=inputs=2[row${k}]`);
      });
      let last = "row0";
      if (pairs.length > 1) {
        graph.push(`${pairs.map((_, k) => `[row${k}]`).join("")}vstack=inputs=${pairs.length}[sheet]`);
        last = "sheet";
      }
      mkdirSync(dirname(resolve(o.out)), { recursive: true });
      sh("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", graph.join(";"), "-map", `[${last}]`, "-frames:v", "1", o.out]);
      console.log(`${o.out}: ${pairs.length} seam(s), rows in the order given`);
    },
  },

  "motion-strip": {
    booleans: [],
    help: `Usage: node prepare-assets.mjs motion-strip --clip <file> --out <strip.png> [--frames 8]

Samples N evenly spaced frames from one clip into a grid (4 per row, 480 px wide each). Look for mid-clip morphs, burned-in
text, a cut, or a camera that turns around. First and last frames alone do not show these.`,
    run(o) {
      const clip = needFile(o.clip, "--clip");
      if (!o.out) fail("--out is required");
      const n = Math.max(2, Math.min(32, Math.round(num(o, "frames", 8))));
      const { duration } = probe(clip);
      if (!duration) fail("could not read the clip's duration");
      const cols = Math.min(4, n);
      const rows = Math.ceil(n / cols);
      mkdirSync(dirname(resolve(o.out)), { recursive: true });
      sh("ffmpeg", ["-v", "error", "-y", "-i", clip, "-vf", `fps=${(n / duration).toFixed(6)},scale=480:-2,tile=${cols}x${rows}`, "-frames:v", "1", o.out]);
      console.log(`${o.out}: ${n} frames over ${duration.toFixed(2)} s`);
    },
  },
};

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
  console.log(ROOT_HELP);
  process.exit(0);
}
const handler = COMMANDS[cmd];
if (!handler) fail(`unknown command "${cmd}". Run with --help.`);
const opts = parseArgs(rest, handler.booleans);
if (opts.help) {
  console.log(handler.help);
  process.exit(0);
}
handler.run(opts);
