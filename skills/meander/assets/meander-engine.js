/* ============================================================================
   Meander: portable scroll-scrubbed camera-flight engine
   ----------------------------------------------------------------------------
   Zero dependencies, vanilla JS. It builds its own DOM and injects its own CSS (inside a
   cascade layer, so your page's :root / .meander-root tokens always win). Works in plain HTML,
   React (useEffect), Vue (onMounted), Svelte, Astro, or any server-rendered page.

   USAGE
     const world = mountMeander(document.getElementById('world'), {
       brand: { name: 'Pearl & Co.', href: '#top' },
       cta: { label: 'Order now', href: '#finale' },      // optional top-bar button
       hint: 'scroll to fly in',
       nav: true,                                          // top section nav
       atmosphere: true,                                   // soft gradient + drifting particles
       diveScroll: 1.3,      // viewport-heights of scroll per section clip
       connScroll: 0.9,      // ...per connector clip (architecture B only)
       crossfade: 0.12,      // seam dissolve width in viewport-heights (0.08 suits architecture A)
       sections: [{
         id, label,
         still, stillMobile,           // poster images (stillMobile: opt-in native 9:16 poster)
         clip,  clipMobile,            // scrub-encoded MP4s (clipMobile: opt-in native 9:16 chain)
         accent,                       // per-section colour
         scroll: 1.6,                  // optional: more scroll distance = longer dwell
         linger: 0.45,                 // optional 0..1 (keep <= 0.6): camera settles mid-scene, seams untouched
         eyebrow, title, body, tags: [], cta: { primary: {label, href}, secondary: {label, href} }  // cta: last section
       }],
       connectors: [url, ...],         // length = sections - 1; null entries crossfade directly. [] for architecture A.
       connectorsMobile: [url, ...],   // optional, same length
     });
     world.jumpTo(2);  world.layout();  world.destroy();   // destroy() frees everything (safe in StrictMode / SPA routes)

   THEME (set on :root or .meander-root)
     --meander-bg  --meander-ink  --meander-ink-soft  --meander-accent
     --meander-font-display  --meander-font-body

   The engine loads each clip as a Blob and plays it from an object URL, so scrubbing works on any
   host, including ones that do not serve HTTP byte ranges.
   ========================================================================== */

function mountMeander(container, config) {
  const SECTIONS = config.sections || [];
  const CONNECTORS = config.connectors || [];
  const CONNECTORS_M = config.connectorsMobile || [];
  const N = SECTIONS.length;
  if (!container || !N) return { destroy() {}, jumpTo() {}, layout() {} };

  const DIVE_W = config.diveScroll || 1.3;
  const CONN_W = config.connScroll || 0.9;
  const CROSSFADE = config.crossfade != null ? config.crossfade : 0.12;

  // ---- environment (reduced motion is read live, phones are detected once + live width) ----
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = reduceMQ.matches;
  const coarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const smallMQ = window.matchMedia('(max-width: 860px)');
  const isMobile = () => coarse || smallMQ.matches;

  let destroyed = false;
  let rafId = 0;
  let ticking = false;
  let userReady = false;
  const cleanups = [];
  const blobUrls = [];
  const aborters = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  injectCSS();
  container.classList.add('meander-root');
  container.classList.toggle('is-reduced', reduce);

  // ---- segment chain: dive0, conn0, dive1, ... diveN-1 ----
  const SEGMENTS = [];
  SECTIONS.forEach((s, i) => {
    const dive = { kind: 'dive', si: i, clip: s.clip, clipM: s.clipMobile, still: s.still, stillM: s.stillMobile, accent: s.accent, w: s.scroll || DIVE_W, linger: s.linger || 0 };
    SEGMENTS.push(dive);
    s._seg = dive;
    // A missing connector simply dissolves one dive into the next.
    if (i < N - 1 && CONNECTORS[i]) {
      SEGMENTS.push({ kind: 'conn', si: i, clip: CONNECTORS[i], clipM: CONNECTORS_M[i], still: SECTIONS[i + 1].still, stillM: SECTIONS[i + 1].stillMobile, accent: SECTIONS[i + 1].accent, w: CONN_W });
    }
  });
  const NSEG = SEGMENTS.length;

  // ---- DOM ----
  const mk = (tag, cls, attrs) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };
  const created = [];
  const add = (n) => {
    container.appendChild(n);
    created.push(n);
    return n;
  };

  const sky = mk('div', 'meander-sky', { 'aria-hidden': 'true' });
  if (config.atmosphere !== false) {
    sky.appendChild(mk('div', 'meander-sky__grad'));
    sky.appendChild(mk('div', 'meander-sky__glow'));
  }
  const particles = mk('div', 'meander-particles');
  sky.appendChild(particles);

  const scrollbar = mk('div', 'meander-scrollbar', { 'aria-hidden': 'true' });
  const scrollbarFill = mk('span');
  scrollbar.appendChild(scrollbarFill);

  const topbar = mk('header', 'meander-topbar');
  if (config.brand) {
    const brand = mk('a', 'meander-brand');
    brand.href = config.brand.href || '#';
    brand.appendChild(mk('span', 'meander-brand__mark', { 'aria-hidden': 'true' }));
    const nm = mk('span', 'meander-brand__name');
    nm.textContent = config.brand.name || '';
    brand.appendChild(nm);
    topbar.appendChild(brand);
  }
  const nav = mk('nav', 'meander-nav', { 'aria-label': 'Sections' });
  if (config.nav !== false) topbar.appendChild(nav);
  if (config.cta && config.cta.label) {
    const c = mk('a', 'meander-topcta');
    c.href = config.cta.href || '#';
    c.textContent = config.cta.label;
    topbar.appendChild(c);
  }

  const stage = mk('div', 'meander-stage', { 'aria-hidden': 'true' });
  const copylayer = mk('div', 'meander-copylayer');
  const route = mk('div', 'meander-route', { role: 'group', 'aria-label': 'Journey progress' });
  const hint = mk('div', 'meander-hint', { 'aria-hidden': 'true' });
  const hintText = mk('span');
  hintText.textContent = config.hint || 'scroll';
  hint.appendChild(hintText);
  hint.appendChild(mk('i'));
  const track = mk('div', 'meander-track', { 'aria-hidden': 'true' });
  [sky, scrollbar, topbar, stage, copylayer, route, hint, track].forEach(add);

  SEGMENTS.forEach((s, idx) => {
    const scene = mk('div', 'meander-scene');
    scene.style.setProperty('--meander-accent', s.accent || '');
    const img = mk('img', 'meander-scene__still', { alt: '' });
    img.decoding = 'async';
    // Only the very first poster is the LCP candidate; everything else waits its turn.
    if (idx === 0) img.setAttribute('fetchpriority', 'high');
    else img.loading = 'lazy';
    const poster = isMobile() && s.stillM ? s.stillM : s.still;
    if (poster) img.src = poster;
    scene.appendChild(img);
    stage.appendChild(scene);
    Object.assign(s, { el: scene, img, video: null, hasClip: false, loading: false, ready: false, cur: 0, target: 0, visible: false });
  });

  const copies = [];
  const ctas = [];
  const dots = [];
  const navItems = [];
  SECTIONS.forEach((s, i) => {
    const c = mk('article', 'meander-copy');
    c.style.setProperty('--meander-accent', s.accent || '');
    c.innerHTML =
      `<span class="meander-copy__num">${pad(i + 1)} / ${pad(N)}</span>` +
      (s.eyebrow ? `<span class="meander-copy__eyebrow">${esc(s.eyebrow)}</span>` : '') +
      (s.title ? `<h2 class="meander-copy__title">${esc(s.title)}</h2>` : '') +
      (s.body ? `<p class="meander-copy__body">${esc(s.body)}</p>` : '') +
      (s.tags && s.tags.length ? `<ul class="meander-copy__tags">${s.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '') +
      (s.cta ? `<div class="meander-copy__cta">${ctaBtns(s.cta)}</div>` : '');
    copylayer.appendChild(c);
    copies.push(c);
    ctas.push(c.querySelector('.meander-copy__cta'));

    const dot = mk('button', 'meander-route__dot', { type: 'button', 'aria-label': s.label || `Section ${i + 1}` });
    dot.style.setProperty('--meander-accent', s.accent || '');
    dot.innerHTML = `<span class="meander-route__label" aria-hidden="true">${esc(s.label || '')}</span><i aria-hidden="true"></i>`;
    on(dot, 'click', () => jumpTo(i));
    route.appendChild(dot);
    dots.push(dot);

    if (config.nav !== false) {
      const b = mk('button', 'meander-nav__item', { type: 'button' });
      b.textContent = s.label || '';
      on(b, 'click', () => jumpTo(i));
      nav.appendChild(b);
      navItems.push(b);
    }
  });

  // ---- math ----
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  // Monotone remap of scroll to time: the camera settles mid-scene and moves faster near the seams.
  // f(0) = 0 and f(1) = 1 for any L, so seam frames are never touched.
  const lingerEase = (x, L) => {
    L = clamp(L);
    const c = x - 0.5;
    return (1 - L) * x + L * (4 * c * c * c + 0.5);
  };
  let vh = window.innerHeight;
  let stageX = 0;
  let totalW = 0;
  let activeIndex = -1;
  let laidOutW = window.innerWidth;

  function layout() {
    if (destroyed) return;
    vh = window.innerHeight;
    laidOutW = window.innerWidth;
    stageX = window.innerWidth > 860 ? 4 : 0;
    let off = 0;
    SEGMENTS.forEach((s) => {
      s.start = off * vh;
      off += s.w;
      s.end = off * vh;
    });
    totalW = off;
    track.style.height = totalW * vh + vh + 'px'; // +1 vh so the last flight completes
    read();
  }

  function jumpTo(i) {
    const seg = SECTIONS[clamp(i, 0, N - 1)]._seg;
    window.scrollTo({ top: seg.start + (seg.end - seg.start) * 0.5, behavior: reduce ? 'auto' : 'smooth' });
  }

  function loadClip(s) {
    // With reduced motion the stills stay up and cross-dissolve; no video is fetched or decoded.
    if (destroyed || reduce || s.loading || !s.clip) return;
    s.loading = true;
    const url = isMobile() && s.clipM ? s.clipM : s.clip;
    const ac = new AbortController();
    aborters.push(ac);
    fetch(url, { signal: ac.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        if (destroyed) return;
        const v = document.createElement('video');
        v.className = 'meander-scene__video';
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.setAttribute('muted', '');
        v.setAttribute('playsinline', '');
        const obj = URL.createObjectURL(blob);
        blobUrls.push(obj);
        v.src = obj;
        v.addEventListener('loadedmetadata', () => {
          s.ready = true;
          read();
        });
        // Hide the poster only after a frame has really painted; iOS paints nothing for a never-played muted video.
        v.addEventListener('seeked', () => s.el.classList.add('has-clip'), { once: true });
        v.addEventListener('loadeddata', () => {
          try {
            v.pause();
          } catch (e) {}
          if (userReady) primeVideo(v);
        });
        s.el.appendChild(v);
        s.video = v;
        s.hasClip = true;
      })
      .catch(() => {
        s.loading = false;
      });
  }

  function read() {
    ticking = false;
    if (destroyed) return;
    const y = window.scrollY || window.pageYOffset;
    const fade = CROSSFADE * vh;
    let ci = 0;
    for (let i = 0; i < NSEG; i++) if (y >= SEGMENTS[i].start) ci = i;

    for (let i = 0; i < NSEG; i++) {
      const s = SEGMENTS[i];
      if (y > s.start - 1.6 * vh && y < s.end + 1.6 * vh) loadClip(s);
      const local = clamp((y - s.start) / (s.end - s.start), 0, 1);
      s.target = s.linger ? lingerEase(local, s.linger) : local;
      let outside = 0;
      if (y < s.start) outside = s.start - y;
      else if (y > s.end) outside = y - s.end;
      const op = smooth(1 - outside / fade);
      s.el.style.opacity = op;
      s.visible = op > 0.001;
      s.el.style.zIndex = i === ci ? '120' : String(100 + Math.round(op * 10));
      if (!s.hasClip || !s.ready || reduce) {
        const sc = reduce ? 1 : 1.03 + local * 0.14;
        s.img.style.transform = `translateX(${stageX - 2}vw) scale(${sc.toFixed(3)})`;
      }
    }

    for (let i = 0; i < N; i++) {
      const seg = SECTIONS[i]._seg;
      const pr = clamp((y - seg.start) / (seg.end - seg.start), 0, 1);
      const before = y < seg.start;
      const after = y > seg.end;
      let cop;
      if (i === 0) cop = after ? 0 : smooth(1 - pr / 0.62); // greets on landing
      else if (i === N - 1) cop = before ? 0 : smooth(pr / 0.4); // holds the CTA at the end
      else cop = before || after ? 0 : smooth(1 - Math.abs(pr - 0.5) / 0.5);
      const c = copies[i];
      c.style.opacity = cop;
      c.style.transform = reduce ? 'none' : `translateY(${(0.5 - pr) * 4}vh)`;
      c.style.pointerEvents = cop > 0.5 ? 'auto' : 'none';
      // Links in a faded-out copy block must not be reachable by keyboard.
      if (ctas[i]) ctas[i].inert = cop <= 0.5;
    }

    const cur = SEGMENTS[ci];
    const near = clamp(cur.kind === 'dive' ? cur.si : (y - cur.start) / (cur.end - cur.start) > 0.5 ? cur.si + 1 : cur.si, 0, N - 1);
    if (near !== activeIndex) {
      activeIndex = near;
      dots.forEach((d, k) => {
        d.classList.toggle('is-active', k === near);
        if (k === near) d.setAttribute('aria-current', 'step');
        else d.removeAttribute('aria-current');
      });
      navItems.forEach((n, k) => {
        n.classList.toggle('is-active', k === near);
        if (k === near) n.setAttribute('aria-current', 'step');
        else n.removeAttribute('aria-current');
      });
      container.style.setProperty('--meander-accent', SECTIONS[near].accent || '');
    }
    scrollbarFill.style.transform = `scaleX(${clamp(y / (totalW * vh))})`;
    hint.style.opacity = clamp(1 - y / (0.5 * vh));
    particles.style.transform = `translate3d(0, ${-y * 0.05}px, 0)`;
  }

  function frame() {
    if (destroyed) return;
    const eps = isMobile() ? 0.02 : 0.008; // coarser seek step on phones means fewer decodes
    for (let i = 0; i < NSEG; i++) {
      const s = SEGMENTS[i];
      if (!s.hasClip || !s.ready || !s.video) continue;
      // Never queue a seek while the decoder is still resolving the last one: a fast flick on a phone
      // would pile them up and freeze the clip. cur keeps lerping and snaps to the newest target.
      if (s.video.seeking) continue;
      if (!s.visible && Math.abs(s.cur - s.target) < 0.002) continue;
      s.cur += (s.target - s.cur) * (reduce ? 1 : 0.18);
      const dur = s.video.duration || 1;
      const t = clamp(s.cur, 0, 0.999) * dur;
      if (Math.abs(s.video.currentTime - t) > eps) {
        try {
          s.video.currentTime = t;
        } catch (e) {}
      }
    }
    rafId = requestAnimationFrame(frame);
  }

  // iOS needs a user gesture before a muted video decodes and paints reliably. On first touch every loaded clip
  // is primed (muted play, then pause); clips that load later prime themselves.
  function primeVideo(v) {
    if (!isMobile() || !v) return;
    try {
      const p = v.play();
      if (p && p.then) p.then(() => v.pause()).catch(() => {});
    } catch (e) {}
  }
  function onFirstGesture() {
    if (userReady) return;
    userReady = true;
    SEGMENTS.forEach((s) => primeVideo(s.video));
  }
  on(window, 'pointerdown', onFirstGesture, { once: true, passive: true });
  on(window, 'touchstart', onFirstGesture, { once: true, passive: true });

  // Particles cost a frame budget a phone needs for decoding; skip them there and under reduced motion.
  if (!reduce && !coarse) seedParticles(particles);

  on(window, 'scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(read);
    }
  }, { passive: true });
  // Mobile browsers fire resize whenever the URL bar slides. Re-laying out then would yank the scroll position,
  // so on touch only a width change (rotation) rebuilds the layout.
  on(window, 'resize', () => {
    if (coarse && window.innerWidth === laidOutW) return;
    layout();
  });
  on(window, 'orientationchange', layout);
  on(window, 'load', layout);
  on(reduceMQ, 'change', (e) => {
    reduce = e.matches;
    container.classList.toggle('is-reduced', reduce);
    if (!reduce && particles.childElementCount === 0 && !coarse) seedParticles(particles);
    read();
  });

  layout();
  rafId = requestAnimationFrame(frame);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    aborters.forEach((a) => a.abort());
    cleanups.forEach((fn) => fn());
    SEGMENTS.forEach((s) => {
      if (s.video) {
        try {
          s.video.pause();
        } catch (e) {}
        s.video.removeAttribute('src');
        s.video.load();
      }
    });
    blobUrls.forEach((u) => URL.revokeObjectURL(u));
    created.forEach((n) => n.remove());
    container.classList.remove('meander-root', 'is-reduced');
    container.style.removeProperty('--meander-accent');
  }

  return { destroy, jumpTo, layout };

  // ---- helpers ----
  function pad(n) {
    return String(n).padStart(2, '0');
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }
  function ctaBtns(cta) {
    let h = '';
    if (cta.primary) h += `<a class="meander-btn meander-btn--primary" href="${esc(cta.primary.href || '#')}">${esc(cta.primary.label)}</a>`;
    if (cta.secondary) h += `<a class="meander-btn meander-btn--ghost" href="${esc(cta.secondary.href || '#')}">${esc(cta.secondary.label)}</a>`;
    return h;
  }
}

function seedParticles(host) {
  const kinds = ['dot', 'dot', 'ring'];
  const seeds = [7, 23, 41, 58, 71, 88, 12, 34, 52, 66, 83, 95, 18, 29, 47, 63, 77, 91, 5, 38, 55, 69, 82, 97];
  for (let k = 0; k < 20; k++) {
    const s = document.createElement('span');
    s.className = 'meander-pt meander-pt--' + kinds[k % kinds.length];
    s.style.left = seeds[k % seeds.length] + 'vw';
    s.style.top = (seeds[(k * 3) % seeds.length] * 1.3) % 100 + 'vh';
    s.style.setProperty('--meander-sc', (0.5 + ((seeds[(k * 5) % seeds.length] % 60) / 60) * 1.1).toFixed(2));
    const dur = 14 + (seeds[(k * 7) % seeds.length] % 22);
    s.style.animationDuration = dur + 's';
    s.style.animationDelay = -(seeds[(k * 2) % seeds.length] % dur) + 's';
    host.appendChild(s);
  }
}

function injectCSS() {
  if (document.getElementById('meander-css')) return;
  const css = `
  .meander-root{--meander-bg:#F5EDE0;--meander-ink:#241d2b;--meander-ink-soft:#5f566b;--meander-accent:#8a7bb5;
    --meander-font-display:ui-rounded,"SF Pro Rounded","Segoe UI",system-ui,sans-serif;
    --meander-font-body:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,system-ui,sans-serif;
    color:var(--meander-ink);font-family:var(--meander-font-body);}
  html,body{margin:0;background:var(--meander-bg,#F5EDE0);overflow-x:hidden;}
  .meander-root :focus-visible{outline:3px solid var(--meander-accent);outline-offset:3px;border-radius:6px;}
  .meander-sky{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;background:var(--meander-bg);}
  .meander-sky__grad{position:absolute;inset:-10%;background:linear-gradient(178deg,color-mix(in srgb,var(--meander-accent) 12%,var(--meander-bg)) 0%,var(--meander-bg) 55%,color-mix(in srgb,var(--meander-accent) 6%,var(--meander-bg)) 100%);}
  .meander-sky__glow{position:absolute;inset:0;background:radial-gradient(60% 42% at 74% 16%,color-mix(in srgb,var(--meander-accent) 22%,transparent),transparent 70%),radial-gradient(46% 34% at 50% 50%,color-mix(in srgb,#fff 45%,transparent),transparent 70%);}
  .meander-particles{position:absolute;inset:-6% -2%;will-change:transform;}
  .meander-pt{position:absolute;width:13px;height:13px;transform:scale(var(--meander-sc,1));opacity:0;}
  .meander-pt::before{content:"";position:absolute;inset:0;border-radius:50%;}
  .meander-pt--dot::before{background:radial-gradient(circle at 34% 30%,color-mix(in srgb,var(--meander-accent) 60%,#000),#000 82%);}
  .meander-pt--ring::before{background:transparent;border:2px solid color-mix(in srgb,var(--meander-accent) 55%,transparent);}
  @media (prefers-reduced-motion:no-preference){
    .meander-pt{animation:meander-drift linear infinite;}
    .meander-hint i::after{animation:meander-wheel 1.7s ease-in-out infinite;}
  }
  @keyframes meander-drift{0%{opacity:0;transform:scale(var(--meander-sc)) translate(0,12vh) rotate(0)}12%{opacity:.5}88%{opacity:.45}100%{opacity:0;transform:scale(var(--meander-sc)) translate(4vw,-22vh) rotate(210deg)}}
  .meander-scrollbar{position:fixed;top:0;left:0;right:0;height:3px;z-index:60;background:color-mix(in srgb,var(--meander-accent) 14%,transparent);}
  .meander-scrollbar span{display:block;height:100%;width:100%;transform-origin:0 50%;transform:scaleX(0);background:var(--meander-accent);}
  .meander-topbar{position:fixed;top:0;left:0;right:0;z-index:50;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:clamp(14px,2.4vw,26px) clamp(18px,5vw,64px);}
  .meander-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--meander-ink);}
  .meander-brand__mark{width:24px;height:28px;border-radius:7px 7px 10px 10px;background:linear-gradient(160deg,var(--meander-accent),color-mix(in srgb,var(--meander-accent) 60%,#000));box-shadow:0 6px 14px color-mix(in srgb,var(--meander-accent) 40%,transparent);}
  .meander-brand__name{font-family:var(--meander-font-display);font-weight:700;font-size:1.1rem;}
  .meander-nav{display:flex;gap:4px;padding:5px;background:color-mix(in srgb,#fff 55%,transparent);backdrop-filter:blur(10px);border:1px solid color-mix(in srgb,var(--meander-accent) 16%,transparent);border-radius:999px;}
  .meander-nav__item{font:inherit;font-size:.82rem;color:var(--meander-ink-soft);border:0;background:transparent;cursor:pointer;padding:7px 14px;border-radius:999px;transition:color .25s,background .25s;}
  .meander-nav__item:hover{color:var(--meander-ink);} .meander-nav__item.is-active{color:#fff;background:var(--meander-accent);}
  .meander-topcta{text-decoration:none;font-weight:600;font-size:.9rem;color:#fff;background:var(--meander-ink);padding:10px 20px;border-radius:999px;white-space:nowrap;}
  .meander-stage{position:fixed;inset:0;z-index:10;pointer-events:none;}
  .meander-scene{position:absolute;inset:0;opacity:0;overflow:hidden;will-change:opacity;}
  .meander-scene__video,.meander-scene__still{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 42%;}
  .meander-scene__still{will-change:transform;} .meander-scene.has-clip .meander-scene__still{opacity:0;} .meander-scene__video{z-index:1;}
  .is-reduced .meander-scene__video{display:none;} .is-reduced .meander-scene.has-clip .meander-scene__still{opacity:1;} .is-reduced .meander-particles{display:none;}
  .meander-copylayer{position:fixed;inset:0;z-index:20;pointer-events:none;}
  .meander-copylayer::before{content:"";position:absolute;inset:0;width:min(58vw,780px);background:linear-gradient(90deg,var(--meander-bg) 0%,color-mix(in srgb,var(--meander-bg) 82%,transparent) 34%,color-mix(in srgb,var(--meander-bg) 40%,transparent) 62%,transparent 100%);}
  .meander-copy{position:absolute;left:clamp(18px,5vw,64px);top:50%;transform:translateY(-50%);width:min(42vw,460px);opacity:0;will-change:opacity,transform;}
  .meander-copy__num{font-family:ui-monospace,Menlo,monospace;font-size:.74rem;letter-spacing:.12em;color:var(--meander-ink-soft);}
  .meander-copy__eyebrow{display:block;margin-top:18px;font-family:var(--meander-font-display);font-weight:700;font-size:.8rem;letter-spacing:.16em;text-transform:uppercase;color:color-mix(in srgb,var(--meander-accent) 70%,var(--meander-ink));}
  .meander-copy__title{font-family:var(--meander-font-display);font-weight:700;color:var(--meander-ink);font-size:clamp(2rem,4.4vw,3.5rem);line-height:1.03;margin:12px 0 0;letter-spacing:-.01em;text-shadow:0 2px 20px color-mix(in srgb,var(--meander-bg) 70%,transparent);}
  .meander-copy__body{margin-top:18px;font-size:clamp(1rem,1.25vw,1.14rem);line-height:1.55;color:color-mix(in srgb,var(--meander-ink) 78%,var(--meander-ink-soft));max-width:40ch;text-shadow:0 1px 12px color-mix(in srgb,var(--meander-bg) 90%,transparent);}
  .meander-copy__tags{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:24px 0 0;padding:0;}
  .meander-copy__tags li{font-size:.82rem;font-weight:600;color:color-mix(in srgb,var(--meander-accent) 70%,#000);padding:7px 14px;border-radius:999px;background:color-mix(in srgb,var(--meander-accent) 14%,#fff);border:1px solid color-mix(in srgb,var(--meander-accent) 30%,transparent);}
  .meander-copy__cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px;pointer-events:auto;}
  .meander-btn{text-decoration:none;font-weight:600;font-size:.95rem;padding:13px 24px;border-radius:999px;transition:transform .2s;}
  .meander-btn--primary{color:#fff;background:var(--meander-ink);} .meander-btn--primary:hover{transform:translateY(-2px);}
  .meander-btn--ghost{color:var(--meander-ink);border:1.5px solid color-mix(in srgb,var(--meander-ink) 25%,transparent);} .meander-btn--ghost:hover{transform:translateY(-2px);}
  .meander-route{position:fixed;right:clamp(14px,2.4vw,30px);top:50%;z-index:40;transform:translateY(-50%);display:flex;flex-direction:column;gap:22px;padding:18px 10px;}
  .meander-route::before{content:"";position:absolute;left:50%;top:22px;bottom:22px;width:2px;transform:translateX(-50%);background:var(--meander-accent);opacity:.28;}
  .meander-route__dot{position:relative;border:0;background:transparent;cursor:pointer;width:14px;height:14px;display:grid;place-items:center;}
  .meander-route__dot i{width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--meander-accent) 40%,transparent);transition:transform .3s,background .3s,box-shadow .3s;}
  .meander-route__dot:hover i{transform:scale(1.25);background:var(--meander-accent);}
  .meander-route__dot.is-active i{background:var(--meander-accent);transform:scale(1.4);box-shadow:0 0 0 5px color-mix(in srgb,var(--meander-accent) 22%,transparent);}
  .meander-route__label{position:absolute;right:24px;top:50%;transform:translateY(-50%) translateX(6px);white-space:nowrap;font-size:.78rem;font-weight:600;color:var(--meander-ink);background:color-mix(in srgb,#fff 85%,transparent);backdrop-filter:blur(6px);padding:5px 11px;border-radius:999px;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;border:1px solid color-mix(in srgb,var(--meander-accent) 14%,transparent);}
  .meander-route__dot:hover .meander-route__label,.meander-route__dot:focus-visible .meander-route__label,.meander-route__dot.is-active .meander-route__label{opacity:1;transform:translateY(-50%) translateX(0);}
  .meander-hint{position:fixed;left:50%;bottom:26px;z-index:30;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;font-size:.76rem;letter-spacing:.14em;text-transform:uppercase;color:var(--meander-ink-soft);transition:opacity .3s;}
  .meander-hint i{width:22px;height:34px;border-radius:12px;border:2px solid color-mix(in srgb,var(--meander-ink) 28%,transparent);position:relative;}
  .meander-hint i::after{content:"";position:absolute;left:50%;top:7px;width:4px;height:7px;border-radius:2px;background:var(--meander-accent);transform:translateX(-50%);}
  @keyframes meander-wheel{0%{opacity:0;top:6px}40%{opacity:1}100%{opacity:0;top:17px}}
  .meander-track{position:relative;z-index:1;width:100%;pointer-events:none;}
  @media (max-width:860px){
    .meander-nav{display:none;}
    .meander-copylayer::before{width:100%;height:60%;top:auto;bottom:0;background:linear-gradient(0deg,var(--meander-bg) 8%,color-mix(in srgb,var(--meander-bg) 70%,transparent) 46%,transparent 100%);}
    /* Copy sits clear of the home indicator and the collapsing URL bar. dvh and env() are progressive: older browsers keep the vh line. */
    .meander-copy{left:clamp(18px,5vw,64px);right:clamp(18px,5vw,64px);top:auto;bottom:clamp(64px,14vh,120px);transform:none;width:auto;max-width:560px;}
    .meander-copy{bottom:calc(clamp(56px,12dvh,110px) + env(safe-area-inset-bottom));}
    .meander-copy__title{font-size:clamp(1.9rem,7.5vw,2.7rem);}
    .meander-copy__body{max-width:none;font-size:clamp(.98rem,3.6vw,1.1rem);}
    .meander-scene__video,.meander-scene__still{object-position:center 46%;}
    .meander-hint{bottom:calc(20px + env(safe-area-inset-bottom));}
    .meander-route{gap:16px;right:6px;} .meander-route__label{display:none;}
  }
  @media (max-width:860px) and (orientation:portrait){ .meander-scene__video,.meander-scene__still{object-position:center 44%;} }
  @media (hover:none) and (pointer:coarse){
    .meander-route{padding:14px 6px;}
    .meander-route__dot{width:28px;height:28px;}
    .meander-btn{padding:15px 26px;}
  }
  `;
  const style = document.createElement('style');
  style.id = 'meander-css';
  // A cascade layer keeps these defaults below any unlayered :root / .meander-root theme you write, so overrides never need !important.
  style.textContent = '@layer meander {\n' + css + '\n}';
  document.head.appendChild(style);
}

if (typeof module !== 'undefined' && module.exports) module.exports = { mountMeander };
if (typeof window !== 'undefined') window.mountMeander = mountMeander;
