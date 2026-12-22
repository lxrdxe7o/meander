#!/usr/bin/env python3
"""Image helpers for Meander (pure Pillow, no numpy).

  knockout        Remove a flat scene background so a diorama can float over the page.
  portrait-canvas Place a scene on a 9:16 canvas: the exact start frame for a native mobile (9:16) clip.

Run `python3 knockout.py <command> --help` for each command's options.
"""
import argparse
import os
import sys
from collections import deque

try:
    from PIL import Image, ImageFilter
except ImportError:
    sys.exit("error: Pillow is required (pip install Pillow)")


def corner_color(im):
    w, h = im.size
    px = im.load()
    pts = [(1, 1), (w - 2, 1), (1, h - 2), (w - 2, h - 2)]
    return tuple(sum(px[x, y][c] for x, y in pts) // 4 for c in range(3))


def knock(src, dst, tol, blur):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    px = im.load()
    cr, cg, cb = corner_color(im)
    tol2 = tol * tol

    def is_bg(x, y):
        r, g, b = px[x, y]
        return (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2 <= tol2

    bg = bytearray(w * h)
    seen = bytearray(w * h)
    dq = deque()

    def seed(x, y):
        i = y * w + x
        if not seen[i] and is_bg(x, y):
            seen[i] = 1
            bg[i] = 1
            dq.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)
    while dq:
        x, y = dq.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                i = ny * w + nx
                if not seen[i]:
                    seen[i] = 1
                    if is_bg(nx, ny):
                        bg[i] = 1
                        dq.append((nx, ny))

    # Only border-connected background becomes transparent; matching colour inside the scene (cream walls) stays.
    alpha = Image.new("L", (w, h), 255)
    ap = alpha.load()
    for y in range(h):
        base = y * w
        for x in range(w):
            if bg[base + x]:
                ap[x, y] = 0
    if blur > 0:
        alpha = alpha.filter(ImageFilter.GaussianBlur(blur))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    out.save(dst)
    print(f"knocked out {dst}")


def hex_rgb(value):
    v = value.lstrip("#")
    if len(v) != 6:
        raise argparse.ArgumentTypeError("expected a colour like #F5EDE0")
    try:
        return tuple(int(v[i : i + 2], 16) for i in (0, 2, 4))
    except ValueError:
        raise argparse.ArgumentTypeError("expected a colour like #F5EDE0")


def portrait(src, dst, bg, width, height, fill_width, center_y):
    im = Image.open(src).convert("RGBA")
    scale = (width * fill_width) / im.width
    if im.height * scale > height:
        scale = height / im.height
    nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (width, height), bg + (255,))
    x = (width - nw) // 2
    y = min(max(0, round(height * center_y - nh / 2)), height - nh)
    canvas.alpha_composite(im, (x, y))
    canvas.convert("RGB").save(dst)
    print(f"portrait canvas {dst} ({width}x{height}, scene {nw}x{nh} at y={y})")


def stem(path):
    s = os.path.splitext(os.path.basename(path))[0]
    return s[: -len(".rgba")] if s.endswith(".rgba") else s


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    k = sub.add_parser("knockout", help="make the border-connected background transparent")
    k.add_argument("images", nargs="+")
    k.add_argument("--tol", type=float, default=34, help="RGB distance counted as background (default 34)")
    k.add_argument("--blur", type=float, default=1.4, help="edge softening radius in px (default 1.4, 0 = hard edge)")
    k.add_argument("--out-dir", default=None, help="where to write <name>.rgba.png (default: next to each input)")

    c = sub.add_parser("portrait-canvas", help="place a scene on a 9:16 canvas for a native mobile clip")
    c.add_argument("images", nargs="+")
    c.add_argument("--bg", type=hex_rgb, required=True, help="canvas colour, normally the page background, e.g. #F5EDE0")
    c.add_argument("--width", type=int, default=1080)
    c.add_argument("--height", type=int, default=1920)
    c.add_argument("--fill-width", type=float, default=0.94, help="scene width as a fraction of the canvas (default 0.94)")
    c.add_argument("--center-y", type=float, default=0.45, help="scene's vertical centre as a fraction of the canvas (default 0.45)")
    c.add_argument("--out-dir", default=None, help="where to write <name>-portrait.png (default: next to each input)")

    a = p.parse_args()
    for path in a.images:
        if not os.path.isfile(path):
            sys.exit(f"error: not a file: {path}")
        out_dir = a.out_dir or os.path.dirname(os.path.abspath(path))
        os.makedirs(out_dir, exist_ok=True)
        if a.cmd == "knockout":
            knock(path, os.path.join(out_dir, stem(path) + ".rgba.png"), a.tol, a.blur)
        else:
            portrait(path, os.path.join(out_dir, stem(path) + "-portrait.png"), a.bg, a.width, a.height, a.fill_width, a.center_y)


if __name__ == "__main__":
    main()
