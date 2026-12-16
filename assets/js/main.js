/* Moh23rd — Portfolio
   Standalone maker page: grain wash, photo card, scroll effects and reveal. */

(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const darkMode = window.matchMedia('(prefers-color-scheme: dark)');

  const HOLD_MS = 30000;
  const FADE_MS = 1400;

  const BUNDLED_PHOTOS = [
    'assets/portraits/shot-1.jpg',
    'assets/portraits/shot-2.jpg',
    'assets/portraits/shot-3.jpg',
    'assets/portraits/shot-4.jpg',
    'assets/portraits/shot-5.jpg',
    'assets/portraits/shot-6.jpg',
  ];

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  function inkRgb() {
    return getComputedStyle(root).getPropertyValue('--ink-rgb').trim() || '0, 0, 0';
  }

  /* ---------- Deterministic dots and grain ---------- */

  function makerHash(n) {
    let x = Math.imul(n + 1, 0x27d4eb2d) | 0;
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) | 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) | 0;
    x = (x ^ (x >>> 16)) | 0;
    return (x & 0x7fffffff) / 0x7fffffff;
  }

  function drawDots(canvas, { rgb, alpha, count, seed, maxRadius }) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < count; i++) {
      const x = makerHash(i * 3 + seed) * width;
      const y = makerHash(i * 3 + seed + 1) * height;
      const shade = 0.25 + makerHash(i * 3 + seed + 2) * 0.75;
      const radius = 0.3 + makerHash(i * 3 + seed + 3) * maxRadius;
      ctx.fillStyle = `rgba(${rgb}, ${alpha * shade})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------- Static page dot field ---------- */

  const dotCanvas = document.getElementById('dot-field');

  function paintPageDots() {
    drawDots(dotCanvas, {
      rgb: inkRgb(),
      alpha: 0.02,
      count: 700,
      seed: 11,
      maxRadius: 0.8,
    });
  }

  /* ---------- Portrait card ---------- */

  const portrait = document.getElementById('portrait');
  const photoStack = document.getElementById('portrait-photos');
  const monogram = document.getElementById('monogram');
  const monogramCanvas = document.getElementById('monogram-dots');

  let photos = BUNDLED_PHOTOS.slice();
  let photoIndex = 0;
  let photoRequest = 0;
  let rotationTimer = null;

  function paintMonogramDots() {
    if (!monogram || monogram.hidden) return;
    drawDots(monogramCanvas, {
      rgb: inkRgb(),
      alpha: 0.05,
      count: 420,
      seed: 1,
      maxRadius: 1.1,
    });
  }

  function showMonogram(show) {
    if (!monogram) return;
    monogram.hidden = !show;
    if (show) paintMonogramDots();
  }

  function fadeOutOtherPhotos(keep) {
    if (!photoStack) return;
    photoStack.querySelectorAll('.portrait-photo').forEach((el) => {
      if (el === keep) return;
      el.classList.remove('is-active');
      window.setTimeout(() => el.remove(), FADE_MS + 80);
    });
  }

  function showPhoto(src) {
    if (!photoStack) return;
    const token = ++photoRequest;
    const layer = new Image();
    layer.className = 'portrait-photo';
    layer.alt = 'Portrait of Moh23rd';
    layer.decoding = 'async';
    layer.draggable = false;

    const onLoad = () => {
      if (token !== photoRequest) return;
      showMonogram(false);
      fadeOutOtherPhotos(layer);
      photoStack.appendChild(layer);
      // Flush the off state first, so the fade and scale always start clean.
      void layer.offsetWidth;
      layer.classList.add('is-active');
    };

    const onError = () => {
      if (token !== photoRequest) return;
      fadeOutOtherPhotos(null);
      showMonogram(true);
    };

    layer.addEventListener('load', onLoad, { once: true });
    layer.addEventListener('error', onError, { once: true });
    layer.src = src;
  }

  function preloadNextPhoto() {
    if (!photos.length) return;
    const next = photos[(photoIndex + 1) % photos.length];
    const img = new Image();
    img.src = next;
  }

  function advancePhoto() {
    if (!photos.length) return;
    photoIndex = (photoIndex + 1) % photos.length;
    showPhoto(photos[photoIndex]);
    preloadNextPhoto();
  }

  function startRotation() {
    if (rotationTimer) window.clearInterval(rotationTimer);
    rotationTimer = window.setInterval(advancePhoto, HOLD_MS);
  }

  function isPhotoUrl(text) {
    try {
      const url = new URL(text);
      return (
        url.protocol === 'https:' &&
        url.hostname.length > 0 &&
        /\.(jpe?g|png|webp)$/i.test(url.pathname)
      );
    } catch {
      return false;
    }
  }

  function preloadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
      img.src = src;
    });
  }

  async function loadPhotoList() {
    // A local file cannot fetch JSON in most browsers. Keep the local photos.
    if (window.location.protocol === 'file:') return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch('data/photos.json', {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) return;
      const data = await response.json();
      const raw = Array.isArray(data) ? data : data?.photos;
      if (!Array.isArray(raw)) return;
      const fresh = raw
        .filter((item) => typeof item === 'string' && isPhotoUrl(item.trim()))
        .map((item) => item.trim());
      if (!fresh.length) return;
      const same =
        fresh.length === photos.length &&
        fresh.every((item, index) => item === photos[index]);
      if (same) return;

      // Load the first new photo before the switch, so the card never drops
      // to an empty sheet while the new list takes over.
      await preloadImage(fresh[0]);
      photos = fresh;
      photoIndex = 0;
      showPhoto(photos[0]);
      preloadNextPhoto();
      startRotation();
    } catch {
      // Keep the bundled photos when the list cannot be read.
    } finally {
      window.clearTimeout(timer);
    }
  }

  function watchInitialPhoto() {
    if (!photoStack) return;
    const first = photoStack.querySelector('.portrait-photo');
    if (!first) return;
    const fail = () => {
      if (photoRequest !== 0) return;
      fadeOutOtherPhotos(null);
      showMonogram(true);
    };
    if (first.complete && first.naturalWidth === 0) {
      fail();
    } else {
      first.addEventListener('error', fail, { once: true });
    }
  }

  /* ---------- Email button ---------- */

  function fitEmailText() {
    const button = document.querySelector('.email-button');
    const fit = button && button.querySelector('.email-text-fit');
    const text = fit && fit.querySelector('.email-text');
    const arrow = button && button.querySelector('.email-arrow');
    if (!button || !fit || !text || !arrow) return;
    text.style.transform = 'none';
    const natural = text.getBoundingClientRect().width;
    const style = getComputedStyle(button);
    const inner =
      button.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
    const lane = (inner - arrow.offsetWidth) / 2;
    if (lane > 0 && natural > lane) {
      text.style.transform = `scale(${(lane / natural).toFixed(5)})`;
    }
  }

  /* ---------- Top bar and parallax ---------- */

  const parallax = document.getElementById('portrait-parallax');
  const topBarBg = document.getElementById('top-bar-bg');
  const topBarTitle = document.getElementById('top-bar-title');
  let scrollTicking = false;
  let portraitReach = 0;

  function measurePortrait() {
    portraitReach = portrait ? portrait.getBoundingClientRect().height * 0.07 : 0;
  }

  function updateScroll() {
    scrollTicking = false;
    const y = window.scrollY;

    if (topBarBg) {
      topBarBg.style.opacity = clamp(y / 36, 0, 1).toFixed(3);
    }

    if (topBarTitle) {
      const title = clamp((y - 250) / 90, 0, 1);
      topBarTitle.style.opacity = title.toFixed(3);
      topBarTitle.style.transform = `translateY(${(9 * (1 - title)).toFixed(2)}px)`;
    }

    if (parallax && portrait) {
      if (reduceMotion.matches) {
        parallax.style.transform = 'translateY(0px)';
      } else {
        const shift = clamp(y * 0.12, 0, portraitReach);
        parallax.style.transform = `translateY(${(-shift).toFixed(2)}px)`;
      }
    }
  }

  function requestScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(updateScroll);
  }

  /* ---------- Section reveal ---------- */

  function setupReveals() {
    const items = Array.from(document.querySelectorAll('.reveal'));
    if (!items.length) return;
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0 },
    );
    items.forEach((item) => observer.observe(item));
  }

  /* ---------- Entrance grain wash ---------- */

  function runWash() {
    const wash = document.getElementById('wash');
    const veil = document.getElementById('wash-veil');
    const glow = document.getElementById('wash-glow');
    const canvas = document.getElementById('wash-canvas');
    if (!wash || !veil || !glow || !canvas) return;
    if (reduceMotion.matches) {
      wash.classList.add('is-done');
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      wash.classList.add('is-done');
      return;
    }

    const duration = 1100;
    const width = window.innerWidth;
    const height = window.innerHeight;
    // The wash is a soft, short veil, so 1x gives the same look for far less
    // fill work on high-density phone screens.
    canvas.width = width;
    canvas.height = height;

    // The grain seeds never change, so build them once, not every frame.
    const rgb = inkRgb();
    const specks = Array.from({ length: 64 }, (_, i) => ({
      a: makerHash(i * 5 + 11),
      b: makerHash(i * 5 + 12),
      c: makerHash(i * 5 + 13),
    }));
    const count = Math.round(clamp((width * height) / 420, 240, 2200));
    const grains = new Float32Array(count * 5);
    for (let i = 0; i < count; i++) {
      const o = i * 5;
      grains[o] = makerHash(i * 7 + 1);
      grains[o + 1] = makerHash(i * 7 + 2);
      grains[o + 2] = makerHash(i * 7 + 3);
      grains[o + 3] = makerHash(i * 7 + 4);
      grains[o + 4] = makerHash(i * 7 + 5);
    }
    // 64 alpha steps avoid building thousands of colour strings each frame.
    const inkSteps = Array.from({ length: 65 }, (_, i) =>
      `rgba(${rgb}, ${(i / 64).toFixed(4)})`,
    );
    // One soft speck sprite replaces a canvas blur on every speck every frame.
    const speckSprite = document.createElement('canvas');
    speckSprite.width = 64;
    speckSprite.height = 64;
    const speckCtx = speckSprite.getContext('2d');
    if (speckCtx) {
      const glow = speckCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, `rgba(${rgb}, 1)`);
      glow.addColorStop(0.45, `rgba(${rgb}, 0.55)`);
      glow.addColorStop(1, `rgba(${rgb}, 0)`);
      speckCtx.fillStyle = glow;
      speckCtx.fillRect(0, 0, 64, 64);
    }

    const started = performance.now();

    function frame(now) {
      const elapsed = clamp(now - started, 0, duration);
      const t = elapsed / duration;
      const left = 1 - t;
      const pull = easeOutCubic(left * left);
      const veilAlpha = Math.pow(pull, 1.5);
      veil.style.opacity = veilAlpha.toFixed(4);
      glow.style.opacity = pull.toFixed(4);

      ctx.clearRect(0, 0, width, height);
      if (pull > 0.001) {
        const time = (elapsed / 1000) * 2.4;

        // A dust of soft specks under the fine grain.
        for (const s of specks) {
          const rise = (s.c + time * 0.0035) % 1.2;
          const alpha = clamp(
            pull * (0.02 + s.c * 0.05) * (1 - rise / 1.2),
            0,
            1,
          );
          if (alpha < 0.004) continue;
          const size = (3 + s.b * 9 + 5) * 2;
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            speckSprite,
            s.a * width - size / 2,
            height * (1.12 - rise) - size / 2,
            size,
            size,
          );
        }
        ctx.globalAlpha = 1;

        // The fine grain, rising up the screen.
        for (let i = 0; i < count; i++) {
          const o = i * 5;
          const a = grains[o];
          const b = grains[o + 1];
          const c = grains[o + 2];
          const d = grains[o + 3];
          const e = grains[o + 4];
          const speed = 0.35 + b * 1.1;
          const span = 1.35;
          const flow = (c + time * 0.0055 * (0.5 + speed)) % span;
          const x = a * width + Math.sin(time * 0.03 + d * 6.283) * 6;
          const y = height * (1.06 - flow);
          const fade = clamp((span - flow) / span, 0, 1);
          const alpha = clamp(
            pull * (0.05 + e * 0.3) * Math.pow(fade, 1.2),
            0,
            1,
          );
          if (alpha < 0.004) continue;
          ctx.fillStyle = inkSteps[Math.min(64, Math.round(alpha * 64))];
          ctx.fillRect(x, y, 0.6 + d * 1.4, 0.9 + e * 2.6);
        }
      }

      if (elapsed < duration) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        veil.style.opacity = '0';
        glow.style.opacity = '0';
        wash.classList.add('is-done');
      }
    }

    requestAnimationFrame(frame);
  }

  /* ---------- Resize and theme changes ---------- */

  let resizeQueued = false;
  function onResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      paintPageDots();
      paintMonogramDots();
      fitEmailText();
      measurePortrait();
      updateScroll();
    });
  }

  function onThemeChange() {
    paintPageDots();
    paintMonogramDots();
  }

  /* ---------- Start ---------- */

  paintPageDots();
  fitEmailText();
  measurePortrait();
  watchInitialPhoto();
  preloadNextPhoto();
  startRotation();
  updateScroll();
  setupReveals();
  runWash();
  loadPhotoList();

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  darkMode.addEventListener?.('change', onThemeChange);
  if (document.fonts) {
    document.fonts.ready.then(fitEmailText);
    document.fonts.addEventListener('loadingdone', fitEmailText);
  }
})();
