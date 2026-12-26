<!-- Infinity Zoom (AERIS Sky Homes) · WebGL2 Infinite Zoom Ring · MotionSites showcase -->
<!-- Source: https://github.com/Motionsites-AI/infinity-zoom -->

# Infinity Zoom (AERIS Sky Homes) — WebGL 2 Architectural Spec

Build a single-file, zero-dependency, full-viewport WebGL 2 **infinite exponential-zoom experience** for **AERIS — Sky Homes** (or swap in any ring of N square nested photographs where the center 50% of image `k` matches image `k+1`, looping seamlessly from `N-1` back to `0`).

---

## 1. Core Concept & Math

- **Continuous ring position `T`:** real number over `N` square frames (`33` in AERIS across 4 chapters: Tower `0..16`, Hills `17..20`, Villa `21..27`, Shore `28..32`). `wrap(k) = ((k % N) + N) % N`.
- **Decompose:** `k = Math.floor(T)`, `f = T - k` in `[0, 1)`.
- **3-layer stack:** draw frame `k` scaled by `2^f`, frame `k+1` at half size (`uv1 = q * 2.0 + 0.5`), and frame `k+2` at a quarter size (`uv2 = q * 4.0 + 0.5`). When `k` increments by 1, the stack shifts one frame forward with zero visual change.
- **Aspect handling (`uView`):** `side = max(cw, ch)`, `uView = (cw / side * 0.5, ch / side * 0.5)`. In the vertex shader `vQ = (a * 2 - 1) * uView`; in the fragment shader `q = vec2(vQ.x, -vQ.y) / uScale`.

---

## 2. Fragment Shader (Single-Pass GLSL ES 3.00)

```glsl
#version 300 es
precision highp float;
uniform sampler2D uA0,uB0,uA1,uB1,uA2,uB2;
uniform vec3 uOn,uMix,uLod,uLodA,uTexel,uCrisp;
uniform vec2 uFeather;
uniform float uScale,uTime;
uniform vec4 uW0,uW1,uW2;
in vec2 vQ; out vec4 o;
```

Key effects (all computed in one pass so cost stays constant regardless of `N`):
- **Feathered nested handoff:** compute edge distance `e1 = min(min(uv1.x, 1.-uv1.x), min(uv1.y, 1.-uv1.y))` and `e2` similarly. Blend with `smoothstep(0., uFeather.x, e1)`. Close `uFeather.x` as `f -> 1` via `FEATHER * (1.0 - smoothstep(0.72, 1.0, f))` (`FEATHER = 0.03`) so the seam handover is exact.
- **Progressive sharpness & crossfade:** `uA*` holds the previous tier, `uB*` holds the newly arrived tier; crossfade over `0.45 s` with `mix(..., uMix)`. Use explicit `textureLod` where `lod = max(0, log2(px / screenSpan) - 0.5)`.
- **Unsharp clamp:** when a texture is magnified past native (`crisp = clamp((s/px - 0.7) * 1.5, 0, 1.4)`), add `crisp * (center - avg4)` clamped to `[min5, max5]` so edges sharpen without ringing.
- **Optional water shimmer (`uW` = `[horizonY, halfWidthTop, slope, amp]`):** procedural value noise perturbs UV only inside that frame's own ring (`smoothstep(.53,.62,rho) * (1.-smoothstep(.82,.95,rho))`). Disabled when `prefers-reduced-motion: reduce`.

---

## 3. Progressive 4-Tier Mipmap Loader

- **Tiers:** `lo: 512 (q=72)`, `md: 1024 (q=80)`, `hi: 2048 (q=78)`, `xl: 4096 (q=74)`.
- **Tier selection (`setTier`):** `xl` when `max(cw,ch) > 1100`, `MAX_TEXTURE_SIZE >= 4096`, and not a small touch screen; `hi` when `> 560`; else `md`.
- **Budgeted texture upload (`pump`):** upload large bitmaps in horizontal strips within a per-frame millisecond budget (`1` unit at 120 Hz, `2` at 60 Hz) and pool/recycle GPU textures by dimension so diving never hitches.
- **Eviction & fast-scroll gating (`want`):** keep `hi`/`xl` only within `near` frames (`3` for `xl`, `6` for `hi`) and skip starting `hi` downloads while `|rate| >= FAST (1.4)`; keep `md` within `13` frames.

---

## 4. Velocity Physics & Controls

- **Background cruise:** `CRUISE = 0.085` frames/sec (`0` under `prefers-reduced-motion: reduce`). `MAX = 3.2`. `START = 4.1`.
- **Exponential damping:** `rate += (target - rate) * (1 - Math.exp(-dt * (|rate| > |target| ? 1.6 : 0.8)))`; `T += rate * dt`.
- **Inputs:**
  - `wheel` (`passive: false`): `push(clamp(deltaY * unit, -240, 240) * 0.0022)`
  - Pointer drag on `#fall`: `push((drag.y - e.clientY) * 0.008)`
  - Keyboard: `Space` toggles `resting` (pause cruise); `ArrowDown`/`PageDown` -> `push(+0.9)`; `ArrowUp`/`PageUp` -> `push(-0.9)`.
  - Next-stop card `#c1` click -> `push(1.5)`.
- **First interaction** adds `body.moved` to fade out the scroll hint.

---

## 5. UI Layer & Typography

- **Palette:** `#0d1420` deep night background (set on `html, body` and loader), `#fff` ink, `#fff` floating cards with `#121418` card ink.
- **Fonts:** `Marcellus` (400, wordmark `0.2em` tracking) + `Poppins` (400–700, UI & `clamp(44px, 6.1vw, 104px)` bold headline at `line-height: 0.98`, `-0.035em` tracking).
- **Scrim (`#shade`):** top `rgba(8,14,26,.42)` → transparent at `24%`; bottom `rgba(6,10,20,.6)` → transparent at `44%`.
- **3-column top nav:** left links / centered wordmark + tracked sublabel / right links; link underlines scale from right→left (`0.5s cubic-bezier(.16,1,.3,1)`). Collapses to centered wordmark below `760px`.
- **Chaptered headline (`#head`):** bottom-left, eyebrow rule + label (`01 · The Tower`) + two-line masked `<h1>` (`h1.out` slides up `-108%`, swaps HTML after `820ms`, `h1.pre` resets to `+108%`, animates back in). Uses hysteresis (`floor(T + 0.42)` and `floor(T + 0.58)` must agree) so chapters never flicker at boundaries.
- **Floating cards (`#cards`):** bottom-right Next-Space button (`96x74` thumbnail, label, subtitle, circular arrow chip) + Altitude card (`tabular-nums`, `0..240 m` smoothstepped between consecutive frames).
- **Altitude ruler (`#ruler`):** fixed right rail with tick marks every `10 m`, major labels every `60 m`, and glowing position bead (`#mark`). Hidden below `760px`.
- **Loader (`#loader`):** full-screen `#0d1420` overlay with progress bar; waits for all `lo` frames + first 3 sharp frames (or `4.5s` timeout), then fades out and adds `body.ready` to stagger `.in` elements (`0.15s`, `0.35s`, `0.5s`, `0.6s`).
- **Optional recording cursor (`?rec`):** custom crisp SVG pointer following `pointermove`.
- **Test/automation hook:** `window.__api = { T, rate, push, N, FRAMES, P, rest, sharp, settle }`.

---

## 6. Swapping Your Own World

1. Generate `N` square nested images (`1024–4096px`) where the center 50% of image `k` matches image `k+1` (last image's center matches image `0`).
2. Replace `FRAMES` (`n`, `c`, `card`, `sub`, `alt`, image URL/ID, optional water `w`), `CHAPS`, `AMAX`, and the `src(f, t)` resolver.
3. Verify WebGL context loss handling (`preventDefault` + reload on `webglcontextrestored`) and `prefers-reduced-motion: reduce` (sets `CRUISE = 0`, disables water shimmer, removes transitions).
