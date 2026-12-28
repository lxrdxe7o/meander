#!/usr/bin/env python3
"""Screenshot + QA a page so you can SEE what you built.

Usage:
  python3 scripts/shoot.py <path/to/index.html|url> [out_dir] [options]

Options:
  --wait <sec>          Wait time after network idle before shot (default: 2.5)
  --full                Capture full-page screenshot instead of viewport
  --scroll-stops <N>    Capture N evenly spaced desktop scroll frames (0..1)
  --reduced-motion      Also capture desktop-reduced.png with prefers-reduced-motion: reduce
  --no-serve            Open local .html files directly via file:// instead of local HTTP server
  -h, --help            Show this help

Writes desktop (1440x900), desktop-early (0.35s first paint), and mobile (390x844)
screenshots plus optional desktop-stop-XX.png and desktop-reduced.png, then prints a
JSON QA report (consoleErrors, failedRequests, horizontalOverflow, overflowingElements,
videos, brokenImages, fontsLoaded, h1, canvasCount).

Local .html files are automatically served over an ephemeral http://127.0.0.1:<port>/
server so Web Workers (scrub.js), Blob fetches (meander-engine.js), and WebGL textures work.

Needs Playwright:  pip install playwright && python3 -m playwright install chromium
Falls back to headless Chrome (screenshots only, no QA JSON) if Playwright is missing.
"""
import functools
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import threading
import urllib.parse
from pathlib import Path

VIEWS = [("desktop", 1440, 900), ("mobile", 390, 844)]

QA_JS = """() => {
  const vw = document.documentElement.clientWidth;
  const wide = [...document.querySelectorAll('body *')].filter(e => {
    const r = e.getBoundingClientRect();
    return r.right > vw + 1 && getComputedStyle(e).position !== 'fixed';
  }).slice(0, 5).map(e => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''));
  const vids = [...document.querySelectorAll('video')].map(v => ({
    src: (v.currentSrc || v.src || '').slice(0, 90),
    ready: v.readyState,
    paused: v.paused,
    error: v.error ? v.error.code : null,
  }));
  const imgs = [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src.slice(0, 90));
  const fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
  const h1 = document.querySelector('h1');
  return {
    title: document.title,
    scrollWidth: document.documentElement.scrollWidth,
    viewport: vw,
    horizontalOverflow: document.documentElement.scrollWidth > vw + 1,
    overflowingElements: wide,
    pageHeight: document.documentElement.scrollHeight,
    canvasCount: document.querySelectorAll('canvas').length,
    videos: vids,
    brokenImages: imgs,
    fontsLoaded: [...new Set(fonts)],
    h1: h1 ? {text: h1.innerText.slice(0, 80), fontSize: getComputedStyle(h1).fontSize, font: getComputedStyle(h1).fontFamily.slice(0, 40)} : null,
  };
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class ReuseTCPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_local_server(directory: Path):
    handler = functools.partial(QuietHandler, directory=str(directory))
    server = ReuseTCPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def parse_args(argv):
    if "-h" in argv or "--help" in argv or not argv:
        print(__doc__.strip())
        sys.exit(0 if ("-h" in argv or "--help" in argv) else 1)

    positional = []
    wait = 2.5
    full = False
    scroll_stops = 0
    reduced_motion = False
    no_serve = False

    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--wait":
            i += 1
            if i >= len(argv):
                sys.exit("error: --wait requires a number")
            wait = float(argv[i])
        elif a == "--scroll-stops":
            i += 1
            if i >= len(argv):
                sys.exit("error: --scroll-stops requires an integer")
            scroll_stops = max(0, min(20, int(argv[i])))
        elif a == "--full":
            full = True
        elif a == "--reduced-motion":
            reduced_motion = True
        elif a == "--no-serve":
            no_serve = True
        elif a.startswith("--"):
            sys.exit(f"error: unknown option {a}")
        else:
            positional.append(a)
        i += 1

    if not positional:
        sys.exit("error: target path or URL is required")

    target = positional[0]
    out = Path(positional[1] if len(positional) > 1 else "shots")
    return target, out, wait, full, scroll_stops, reduced_motion, no_serve


def attach_listeners(page):
    errors, failed = [], []
    page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.on("requestfailed", lambda r: failed.append(f"{r.url[:100]} ({r.failure})"))
    page.on("response", lambda r: failed.append(f"{r.url[:100]} (HTTP {r.status})") if r.status >= 400 else None)
    return errors, failed


def wait_settled(page, wait_sec):
    try:
        page.wait_for_load_state("networkidle", timeout=15000)
    except Exception:
        pass
    page.wait_for_timeout(int(wait_sec * 1000))


def with_playwright(url, out, wait, full, scroll_stops, reduced_motion):
    from playwright.sync_api import sync_playwright

    report = {}
    with sync_playwright() as p:
        # Real Chrome decodes H.264 MP4s; Playwright's bundled Chromium may leave videos black.
        try:
            browser, engine = p.chromium.launch(channel="chrome"), "chrome"
        except Exception:
            browser, engine = p.chromium.launch(), "chromium (no H.264: MP4 videos may not play)"
        report["browser"] = engine
        report["url"] = url

        for name, w, h in VIEWS:
            ctx = browser.new_context(
                viewport={"width": w, "height": h},
                device_scale_factor=1,
                is_mobile=(name == "mobile"),
                has_touch=(name == "mobile"),
            )
            page = ctx.new_page()
            errors, failed = attach_listeners(page)
            page.goto(url, wait_until="domcontentloaded", timeout=60000)
            if name == "desktop":
                page.wait_for_timeout(350)
                page.screenshot(path=str(out / "desktop-early.png"))
            wait_settled(page, wait)
            page.screenshot(path=str(out / f"{name}.png"), full_page=full)
            qa = page.evaluate(QA_JS)
            if engine != "chrome" and any(v["error"] == 4 for v in qa["videos"]):
                qa["videoNote"] = "This browser cannot decode the MP4; judge the video area from the poster/source, not as a bug."
            qa["consoleErrors"] = errors[:10]
            qa["failedRequests"] = [f for f in failed if "ERR_ABORTED" not in f][:10]
            report[name] = qa

            if name == "desktop" and scroll_stops > 0:
                max_scroll = max(0, qa["pageHeight"] - h)
                stops = []
                for idx in range(scroll_stops):
                    frac = 0.0 if scroll_stops == 1 else idx / (scroll_stops - 1)
                    y = round(max_scroll * frac)
                    page.evaluate(f"window.scrollTo({{ top: {y}, behavior: 'instant' }})")
                    page.wait_for_timeout(450)
                    shot_name = f"desktop-stop-{idx + 1:02d}.png"
                    page.screenshot(path=str(out / shot_name))
                    stops.append({"stop": idx + 1, "fraction": round(frac, 3), "scrollY": y, "file": shot_name})
                report["scrollStops"] = stops

            ctx.close()

        if reduced_motion:
            ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                reduced_motion="reduce",
            )
            page = ctx.new_page()
            errors, failed = attach_listeners(page)
            page.goto(url, wait_until="domcontentloaded", timeout=60000)
            wait_settled(page, min(wait, 1.5))
            page.screenshot(path=str(out / "desktop-reduced.png"), full_page=full)
            qa = page.evaluate(QA_JS)
            qa["consoleErrors"] = errors[:10]
            qa["failedRequests"] = [f for f in failed if "ERR_ABORTED" not in f][:10]
            report["reducedMotion"] = qa
            ctx.close()

        browser.close()
    return report


def with_chrome(url, out, wait):
    chrome = next(
        (
            c
            for c in [
                "google-chrome",
                "chromium",
                "chromium-browser",
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            ]
            if shutil.which(c) or os.path.exists(c)
        ),
        None,
    )
    if not chrome:
        sys.exit("No Playwright and no Chrome found. Install: pip install playwright && python3 -m playwright install chromium")
    for name, w, h in VIEWS:
        subprocess.run(
            [
                chrome,
                "--headless=new",
                "--hide-scrollbars",
                f"--window-size={w},{h}",
                f"--virtual-time-budget={int(wait * 1000)}",
                f"--screenshot={out / (name + '.png')}",
                url,
            ],
            capture_output=True,
            timeout=120,
        )
    return {"note": "headless Chrome fallback: screenshots only, no QA report", "url": url}


def main():
    target, out, wait, full, scroll_stops, reduced_motion, no_serve = parse_args(sys.argv[1:])
    out.mkdir(parents=True, exist_ok=True)

    server = None
    try:
        if "://" in target:
            url = target
        else:
            p = Path(target).resolve()
            if not p.exists():
                sys.exit(f"error: target not found: {p}")
            if no_serve:
                url = p.as_uri()
            else:
                if p.is_dir():
                    serve_dir = p
                    entry = "index.html"
                else:
                    serve_dir = p.parent
                    entry = p.name
                server, port = start_local_server(serve_dir)
                url = f"http://127.0.0.1:{port}/{urllib.parse.quote(entry)}"

        try:
            import playwright  # noqa: F401
            rep = with_playwright(url, out, wait, full, scroll_stops, reduced_motion)
        except ImportError:
            rep = with_chrome(url, out, wait)
    finally:
        if server is not None:
            server.shutdown()
            server.server_close()

    print(json.dumps(rep, indent=1))
    print("\nScreenshots:", ", ".join(str(p) for p in sorted(out.glob("*.png"))))
    print("Now LOOK at them (open the PNGs) and review against references/design-system/review.md.")


if __name__ == "__main__":
    main()
