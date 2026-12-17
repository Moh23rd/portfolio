/* Moh23rd — Portfolio
   Standalone maker page: peel intro, grain wash, photo card, scroll effects
   and reveal. */

(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
  const lowPowerDevice =
    (typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency > 0 &&
      navigator.hardwareConcurrency <= 2) ||
    (typeof navigator.deviceMemory === 'number' &&
      navigator.deviceMemory > 0 &&
      navigator.deviceMemory <= 2);
  if (lowPowerDevice) root.classList.add('low-fx');

  const HOLD_MS = 30000;
  const FADE_MS = 1400;
  const READY_AT = 0.88;
  const SPRING_MS = 260;
  const WASH_MS = 1100;
  const GHOST_MS = 680;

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
  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function inkRgb() {
    return getComputedStyle(root).getPropertyValue('--ink-rgb').trim() || '0, 0, 0';
  }

  function buzz(pattern, requireGesture = false) {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return false;
    }
    // Browsers block vibration until the page has had a real user gesture.
    // The open tap can come from a plain script call, so skip it in that case
    // instead of logging a blocked-call error. Pull ticks stay active because
    // pointer moves can arrive before the browser records the gesture.
    if (
      requireGesture &&
      navigator.userActivation &&
      !navigator.userActivation.hasBeenActive
    ) {
      return false;
    }
    try {
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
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
  let usingRemotePhotos = false;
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
      if (usingRemotePhotos && !navigator.onLine) {
        usingRemotePhotos = false;
        photos = BUNDLED_PHOTOS.slice();
        photoIndex = 0;
        showPhoto(photos[0]);
        preloadNextPhoto();
        startRotation();
        return;
      }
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
      img.addEventListener('load', () => resolve(true), { once: true });
      img.addEventListener('error', () => resolve(false), { once: true });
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
      // to an empty sheet while the new list takes over. If the first photo
      // cannot load (for example offline), keep the bundled local photos.
      const firstReady = await preloadImage(fresh[0]);
      if (!firstReady) return;
      photos = fresh;
      usingRemotePhotos = true;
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
    // Leave a small gap before the arrow so the text can use the full row.
    const lane = inner - arrow.offsetWidth - 12;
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

  let revealObserver = null;

  function setupReveals() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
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
    revealObserver = observer;
    items.forEach((item) => observer.observe(item));
  }

  function resetReveals() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    document.querySelectorAll('.reveal').forEach((item) => {
      item.classList.remove('is-visible');
    });
  }

  /* ---------- Grain wash ---------- */

  const wash = document.getElementById('wash');
  const veil = document.getElementById('wash-veil');
  const glow = document.getElementById('wash-glow');
  const ghost = document.getElementById('wash-ghost');
  const washCanvas = document.getElementById('wash-canvas');

  let washBuffer = null;
  let releaseRaf = 0;
  let washMode = null;
  let releaseStart = 0;
  let ghostFrom = 0;
  let lastWashFrame = 0;
  let washFrameTimes = [];

  function ensureWashBuffer() {
    if (!washCanvas) return null;
    const ctx = washCanvas.getContext('2d');
    if (!ctx) return null;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const rgb = inkRgb();
    const key = `${width}x${height}|${rgb}`;
    if (washBuffer && washBuffer.key === key) return washBuffer;

    // The wash is a soft, short veil, so 1x gives the same look for far less
    // fill work on high-density phone screens.
    washCanvas.width = width;
    washCanvas.height = height;

    // The grain seeds never change, so build them once, not every frame.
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
      const soft = speckCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      soft.addColorStop(0, `rgba(${rgb}, 1)`);
      soft.addColorStop(0.45, `rgba(${rgb}, 0.55)`);
      soft.addColorStop(1, `rgba(${rgb}, 0)`);
      speckCtx.fillStyle = soft;
      speckCtx.fillRect(0, 0, 64, 64);
    }

    washBuffer = {
      key,
      ctx,
      width,
      height,
      specks,
      count,
      grains,
      inkSteps,
      speckSprite,
    };
    return washBuffer;
  }

  function drawWash(intensity, ghostValue, time) {
    if (!wash || !veil || !glow || !washCanvas) return;
    const buffer = ensureWashBuffer();
    if (!buffer) return;

    const raw = clamp(intensity, 0, 1);
    const pull = easeOutCubic(raw);
    const veilAlpha = Math.pow(pull, 1.5);
    veil.style.opacity = veilAlpha.toFixed(4);
    glow.style.opacity = pull.toFixed(4);

    if (ghost) {
      const gv = clamp(ghostValue, 0, 1);
      const dark = darkMode.matches;
      ghost.style.opacity = (gv * (dark ? 0.36 : 0.55)).toFixed(4);
      ghost.style.transform = `translateY(${(26 * (1 - gv)).toFixed(2)}px)`;
    }

    const { ctx, width, height, specks, count, grains, inkSteps, speckSprite } =
      buffer;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    if (pull <= 0.001) return;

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

  function clearWashCanvas() {
    if (!washCanvas) return;
    const ctx = washCanvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, washCanvas.width, washCanvas.height);
  }

  function showWash() {
    if (wash) wash.classList.add('is-live');
  }

  function hideWash() {
    if (wash) wash.classList.remove('is-live');
    if (veil) veil.style.opacity = '0';
    if (glow) glow.style.opacity = '0';
    if (ghost) {
      ghost.style.opacity = '0';
      ghost.style.transform = 'translateY(26px)';
    }
    clearWashCanvas();
    lastWashFrame = 0;
    washFrameTimes = [];
  }

  function noteWashFrame(now) {
    if (lastWashFrame) {
      washFrameTimes.push(now - lastWashFrame);
      if (washFrameTimes.length > 6) washFrameTimes.shift();
      if (washFrameTimes.length >= 4) {
        const recent = washFrameTimes.slice(-4);
        const avg =
          recent.reduce((sum, value) => sum + value, 0) / recent.length;
        if (avg > 45) root.classList.add('low-fx');
      }
    }
    lastWashFrame = now;
  }

  function stopReleaseWash() {
    if (releaseRaf) {
      cancelAnimationFrame(releaseRaf);
      releaseRaf = 0;
    }
    if (washMode === 'release') washMode = null;
  }

  function startReleaseWash(from) {
    stopReleaseWash();
    if (pullRaf) {
      cancelAnimationFrame(pullRaf);
      pullRaf = 0;
    }
    washMode = 'release';
    ghostFrom = clamp(from, 0, 1);
    releaseStart = performance.now();
    showWash();
    releaseRaf = requestAnimationFrame(releaseFrame);
  }

  function releaseFrame(now) {
    if (washMode !== 'release') return;
    const elapsed = clamp(now - releaseStart, 0, WASH_MS);
    const left = 1 - elapsed / WASH_MS;
    const intensity = left * left;
    const fade = easeInOutCubic(clamp(elapsed / GHOST_MS, 0, 1));
    const ghostValue = ghostFrom * (1 - fade);
    noteWashFrame(now);
    drawWash(intensity, ghostValue, ((now - releaseStart) / 1000) * 2.4);
    if (elapsed < WASH_MS) {
      releaseRaf = requestAnimationFrame(releaseFrame);
    } else {
      releaseRaf = 0;
      washMode = null;
      hideWash();
    }
  }

  /* ---------- Peel intro ---------- */

  const intro = document.getElementById('intro');
  const hint = document.getElementById('intro-hint');
  const pill = document.getElementById('explore-pill');
  const backButton = document.getElementById('back-button');
  const mainEl = document.getElementById('main');
  const topBar = document.getElementById('top-bar');

  let drag = null;
  let suppressClick = false;
  let opening = false;
  let introHideTimer = 0;
  let topResetTimer = 0;
  let pendingHash = window.location.hash;
  let lastNotch = 0;
  let pullValue = 0;
  let springFrom = 0;
  let springStart = 0;
  let pullRaf = 0;
  let pullClockStart = 0;

  function reachPx() {
    return Math.min(140, Math.max(96, window.innerHeight * 0.14));
  }

  function setPull(value) {
    pullValue = clamp(value, 0, 1);
    if (intro) intro.style.setProperty('--pull', pullValue.toFixed(4));
    if (hint) {
      if (pullValue >= READY_AT) {
        hint.textContent = 'LET GO';
      } else if (pullValue > 0.04) {
        hint.textContent = 'KEEP PULLING';
      } else {
        hint.textContent = 'PULL UP OR TAP';
      }
    }
    if (intro) intro.classList.toggle('is-ready', pullValue >= READY_AT);
    const notch = Math.min(3, Math.floor(pullValue * 3 + 1e-6));
    if (notch > lastNotch && pullValue > 0.02 && pullValue < 0.995) {
      buzz(10);
    }
    lastNotch = notch;
  }

  function startPullLoop() {
    if (pullRaf) return;
    pullRaf = requestAnimationFrame(pullLoop);
  }

  function pullLoop(now) {
    pullRaf = 0;

    if (!drag && springStart) {
      const t = clamp((now - springStart) / SPRING_MS, 0, 1);
      setPull(springFrom * (1 - easeOutCubic(t)));
      if (t >= 1) {
        springStart = 0;
        setPull(0);
      }
    }

    if (pullValue <= 0.0005) {
      if (springStart) {
        pullRaf = requestAnimationFrame(pullLoop);
        return;
      }
      if (washMode === 'pull') washMode = null;
      hideWash();
      return;
    }

    if (washMode !== 'pull') {
      washMode = 'pull';
      showWash();
      pullClockStart = now;
    }
    noteWashFrame(now);
    drawWash(
      pullValue,
      pullValue,
      ((now - pullClockStart) / 1000) * 2.4,
    );
    pullRaf = requestAnimationFrame(pullLoop);
  }

  function finishPullReset() {
    springStart = 0;
    setPull(0);
    if (pullRaf) {
      cancelAnimationFrame(pullRaf);
      pullRaf = 0;
    }
    if (washMode === 'pull') washMode = null;
    hideWash();
  }

  function isIntroActive() {
    return (
      !!intro &&
      !intro.hidden &&
      !opening &&
      !root.classList.contains('is-open')
    );
  }

  function setPageInert(inert) {
    [mainEl, topBar].forEach((el) => {
      if (!el) return;
      if (inert) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    });
  }

  function jumpToTop() {
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
    root.style.scrollBehavior = previous;
  }

  function scrollToHashTarget() {
    if (!pendingHash || pendingHash.length < 2) return;
    let id = pendingHash.slice(1);
    pendingHash = '';
    try {
      id = decodeURIComponent(id);
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target || target === intro || target === mainEl) return;
    // A reveal starts 26px lower until it becomes visible. Show it first
    // with no transition, so the hash lands at its final position and not
    // under the fixed top bar.
    const wasReveal = target.classList.contains('reveal');
    const previousTransition = target.style.transition;
    if (wasReveal && !target.classList.contains('is-visible')) {
      target.style.transition = 'none';
      target.classList.add('is-visible');
      void target.offsetWidth;
    }
    const offset = topBar ? topBar.getBoundingClientRect().height + 12 : 0;
    const top = Math.max(
      0,
      target.getBoundingClientRect().top + window.scrollY - offset,
    );
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    try {
      window.scrollTo({ top, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, top);
    }
    root.style.scrollBehavior = previous;
    if (wasReveal) {
      requestAnimationFrame(() => {
        target.style.transition = previousTransition;
      });
    }
    updateScroll();
  }

  function keepIntroAtTop() {
    jumpToTop();
    // A smooth scroll that was already running can move one more frame
    // after the scroll lock. Reset once more after that frame and after
    // the lock has settled, so the peel always starts at the top.
    requestAnimationFrame(() => {
      if (root.classList.contains('intro-open')) jumpToTop();
    });
    if (topResetTimer) window.clearTimeout(topResetTimer);
    topResetTimer = window.setTimeout(() => {
      topResetTimer = 0;
      if (root.classList.contains('intro-open')) jumpToTop();
    }, 90);
  }

  function openSite() {
    if (opening || root.classList.contains('is-open')) return;
    opening = true;
    hideToyBubble();
    stopIntroToys();
    if (topResetTimer) {
      window.clearTimeout(topResetTimer);
      topResetTimer = 0;
    }
    drag = null;
    springStart = 0;

    buzz(24, true);
    if (intro) intro.classList.remove('is-ready');
    setPageInert(false);
    root.classList.remove('intro-open');
    root.classList.add('is-open');
    jumpToTop();
    setupReveals();
    updateScroll();

    if (reduceMotion.matches) {
      if (introHideTimer) {
        window.clearTimeout(introHideTimer);
        introHideTimer = 0;
      }
      stopReleaseWash();
      if (pullRaf) {
        cancelAnimationFrame(pullRaf);
        pullRaf = 0;
      }
      washMode = null;
      hideWash();
      if (intro) {
        intro.hidden = true;
        intro.classList.remove('is-leaving');
      }
      opening = false;
      scrollToHashTarget();
    } else {
      if (intro) intro.classList.add('is-leaving');
      startReleaseWash(1);
      introHideTimer = window.setTimeout(() => {
        introHideTimer = 0;
        if (intro) {
          intro.hidden = true;
          intro.classList.remove('is-leaving');
        }
        opening = false;
        scrollToHashTarget();
      }, 710);
    }

    if (mainEl) {
      mainEl.setAttribute('tabindex', '-1');
      mainEl.focus({ preventScroll: true });
    }
  }

  function returnToIntro() {
    if (!root.classList.contains('is-open')) return;
    if (introHideTimer) {
      window.clearTimeout(introHideTimer);
      introHideTimer = 0;
    }
    opening = false;
    drag = null;
    springStart = 0;
    stopReleaseWash();
    if (pullRaf) {
      cancelAnimationFrame(pullRaf);
      pullRaf = 0;
    }
    washMode = null;
    hideWash();

    root.classList.remove('is-open');
    if (intro) {
      intro.hidden = false;
      intro.classList.remove('is-leaving', 'is-ready');
    }
    root.classList.add('intro-open');

    lastNotch = 0;
    pullClockStart = 0;
    pendingHash = '';
    if (window.location.hash) {
      try {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search,
        );
      } catch {
        // History updates are optional.
      }
    }
    setPull(0);
    if (hint) hint.textContent = 'PULL UP OR TAP';

    resetReveals();

    hideToyBubble();
    layoutIntroToys();
    startIntroToys();
    if (pill) pill.focus({ preventScroll: true });
    setPageInert(true);
    // Jump after the scroll lock, so a smooth scroll from the open page
    // cannot move the intro away from the top.
    keepIntroAtTop();
    updateScroll();
  }

  function pointerDown(e) {
    if (!isIntroActive()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (drag) return;
    const target = e.target instanceof Element ? e.target : null;
    if (
      target &&
      !target.closest('.intro-toy') &&
      !target.closest('#explore-pill')
    ) {
      hideToyBubble();
    }
    suppressClick = false;
    springStart = 0;
    drag = {
      id: e.pointerId,
      startY: e.clientY,
      startPull: pullValue,
      moved: false,
      captured: false,
    };
    lastNotch = Math.min(3, Math.floor(pullValue * 3 + 1e-6));
  }

  function pointerMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = drag.startY - e.clientY;
    if (!drag.moved && Math.abs(dy) > 4) {
      drag.moved = true;
      suppressClick = true;
      hideToyBubble();
      if (intro) {
        try {
          intro.setPointerCapture(e.pointerId);
          drag.captured = true;
        } catch {
          // Pointer capture is optional; window listeners still track the drag.
        }
      }
    }
    if (!drag.moved) return;
    if (e.cancelable) e.preventDefault();
    const next = clamp(drag.startPull + dy / reachPx(), 0, 1);
    setPull(next);
    if (pullValue > 0.0005 && !pullRaf) {
      pullClockStart = performance.now();
      startPullLoop();
    }
  }

  function pointerUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const info = drag;
    drag = null;
    if (info.captured && intro) {
      try {
        intro.releasePointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone.
      }
    }
    if (!info.moved) {
      setPull(0);
      if (washMode === 'pull' && !pullRaf) {
        washMode = null;
        hideWash();
      }
      return;
    }
    window.setTimeout(() => {
      suppressClick = false;
    }, 0);

    if (pullValue >= READY_AT) {
      openSite();
      return;
    }
    if (pullValue > 0.12) buzz(14);
    if (reduceMotion.matches || pullValue <= 0.0005) {
      finishPullReset();
      return;
    }
    springFrom = pullValue;
    springStart = performance.now();
    startPullLoop();
  }

  function pointerCancel(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const info = drag;
    drag = null;
    if (info.captured && intro) {
      try {
        intro.releasePointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone.
      }
    }
    if (pullValue > 0.0005 && !reduceMotion.matches) {
      springFrom = pullValue;
      springStart = performance.now();
      startPullLoop();
    } else {
      finishPullReset();
    }
  }

  function onIntroClick(e) {
    if (suppressClick) {
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.closest('#explore-pill')) return;
    if (!isIntroActive()) return;
    e.preventDefault();
    openSite();
  }

  function onPillKeyDown(e) {
    if (e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (isIntroActive()) openSite();
  }

  function onBackClick(e) {
    if (!root.classList.contains('is-open')) return;
    e.preventDefault();
    returnToIntro();
  }

  if (intro) {
    intro.addEventListener('pointerdown', pointerDown);
    intro.addEventListener('click', onIntroClick, true);
    window.addEventListener('pointermove', pointerMove, { passive: false });
    window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointercancel', pointerCancel);
  }
  if (pill) pill.addEventListener('keydown', onPillKeyDown);
  if (backButton) backButton.addEventListener('click', onBackClick);

  /* ---------- Intro toy physics ---------- */

  const toyLayer = document.getElementById('intro-toys');
  const toyEls = toyLayer
    ? Array.from(toyLayer.querySelectorAll('.intro-toy'))
    : [];
  const toyBubble = document.getElementById('intro-toy-bubble');
  const toyPointer = { x: -9999, y: -9999, active: false };
  let toyState = [];
  let activeToy = null;
  let toyBubbleLast = null;
  let toyRaf = 0;
  let toyRunning = false;
  let toyLast = 0;
  let toyClock = 0;
  let toyViewW = 0;
  let toyViewH = 0;

  const TOY_SPRING = 6.4;
  const TOY_DAMP = 2.8;
  const TOY_ROT_SPRING = 5.2;
  const TOY_ROT_DAMP = 2.6;

  /* Phone scatter spots. The first table follows the requested portrait
     layout: three loose rows of two icons (soccer and camera, goal and
     headphones, books and laptop). Books and laptop sit lower toward the
     pill, and the middle pair is spaced between the top and bottom rows.
     The game controller is hidden on portrait phones in CSS, so it has no
     anchor here. The second table spreads all seven toys across the wider
     landscape band. */
  const TOY_MOBILE_SCATTER = {
    'intro-toy--soccer': [0.02, 0.24],
    'intro-toy--camera': [0.93, 0.26],
    'intro-toy--goal': [0.26, 0.65],
    'intro-toy--headphone': [0.77, 0.60],
    'intro-toy--books': [0.0, 1.0],
    'intro-toy--laptop': [1.0, 0.98],
  };
  const TOY_LANDSCAPE_SCATTER = {
    'intro-toy--soccer': [0.04, 0.33],
    'intro-toy--camera': [0.94, 0.52],
    'intro-toy--goal': [0.29, 0.95],
    'intro-toy--headphone': [0.18, 0.2],
    'intro-toy--books': [0.58, 0.025],
    'intro-toy--laptop': [0.76, 0.55],
    'intro-toy--game': [0.44, 0],
  };

  function portraitBubbleReserve(tiny) {
    // Measure the longest toy message with the live bubble style so the
    // bottom row stays low without its bubble touching the hint.
    const probe = document.createElement('div');
    probe.className = 'intro-toy-bubble';
    probe.setAttribute('aria-hidden', 'true');
    probe.style.visibility = 'hidden';
    probe.style.left = '-9999px';
    probe.textContent =
      'I love The Mortal Instruments series by Cassandra Clare.';
    document.body.appendChild(probe);
    const height = probe.offsetHeight;
    probe.remove();
    return tiny ? Math.max(42, height + 11) : Math.max(72, height + 17);
  }

  function mobileScatterCenters(portrait) {
    const padTop = intro
      ? parseFloat(getComputedStyle(intro).paddingTop) || 24
      : 24;
    const hintRect = hint ? hint.getBoundingClientRect() : null;
    const hintTop =
      hintRect && hintRect.height > 0 ? hintRect.top : toyViewH * 0.72;
    const halves = toyEls.map((el) => el.offsetWidth * 0.64);
    const maxHalf = Math.max(1, ...halves);
    // Very small portrait phones and short landscape phones need tighter
    // rows and less drift so bubbles can sit close to their icons.
    const tinyPortrait = portrait && toyViewW <= 340;
    const shortPortrait = portrait && toyViewH < toyViewW * 2.08;
    const shortLandscape = !portrait && toyViewH <= 480;
    const driftFactor = tinyPortrait
      ? 0.35
      : shortPortrait
        ? 0.3
        : shortLandscape
          ? 0.12
          : 0.62;
    const maxDrift = 18 * driftFactor;
    const xMin = 8 + maxHalf;
    const xMax = Math.max(xMin, toyViewW - 8 - maxHalf);
    const yMin = padTop + 8 + maxHalf + maxDrift;
    // Portrait reserve leaves room for the open books bubble when that
    // icon sits at the bottom edge of its range, close to the hint.
    // Short portrait phones use the compact bubble style too, so use the
    // smaller reserve there and keep the three rows spread enough for the
    // camera message to stay directly under the camera icon.
    const tinyBubble =
      tinyPortrait ||
      (portrait && toyViewW <= 640 && toyViewH <= 590);
    const reserve = portrait ? portraitBubbleReserve(tinyBubble) : 8;
    const yMax = Math.max(yMin, hintTop - maxHalf - maxDrift - reserve);
    const table = portrait ? TOY_MOBILE_SCATTER : TOY_LANDSCAPE_SCATTER;
    const points = toyEls.map((el, i) => {
      const active = el.offsetWidth > 0;
      let anchor = [0.5, 0.5];
      for (const key of Object.keys(table)) {
        if (el.classList.contains(key)) {
          anchor = table[key];
          break;
        }
      }
      // Short landscape phones use a dedicated layout: the wide-bubble
      // objects sit at the top, the goal net sits low on wider screens so
      // it does not block the middle bubbles, and the controller sits just
      // below its neighbours.
      if (shortLandscape) {
        const roomy = toyViewW >= 640;
        const veryShort = toyViewH <= 340;
        const lowerTop = roomy && toyViewH <= 390;
        if (el.classList.contains('intro-toy--soccer')) anchor = [0.04, 0.33];
        else if (el.classList.contains('intro-toy--headphone')) {
          // On roomy short screens, shift the headphones right so the
          // wide message bubble clears the soccer icon without a big gap.
          anchor = [roomy && !veryShort ? 0.26 : 0.18, roomy ? 0.2 : 0.38];
        } else if (el.classList.contains('intro-toy--goal')) {
          anchor = [0.29, roomy ? 0.98 : 0];
        } else if (el.classList.contains('intro-toy--books')) {
          anchor = [0.58, 0];
        } else if (el.classList.contains('intro-toy--laptop')) {
          anchor = [0.76, 0];
        } else if (el.classList.contains('intro-toy--camera')) {
          anchor = [0.94, lowerTop ? 0.1 : 0];
        } else if (el.classList.contains('intro-toy--game')) {
          anchor = [0.44, lowerTop ? 0.1 : 0];
        }
        // On very short landscape screens, keep all icons in one top
        // row so every bubble can open right below its icon.
        if (veryShort) anchor = [anchor[0], 0];
      }
      let yAnchor = anchor[1];
      if (shortPortrait && !tinyPortrait) {
        if (el.classList.contains('intro-toy--soccer')) anchor = [anchor[0], 0.0];
        else if (el.classList.contains('intro-toy--camera')) anchor = [anchor[0], 0.0];
        else if (el.classList.contains('intro-toy--goal')) anchor = [anchor[0], 0.55];
        else if (el.classList.contains('intro-toy--headphone')) anchor = [anchor[0], 0.52];
        else if (el.classList.contains('intro-toy--books')) anchor = [anchor[0], 1.0];
        else if (el.classList.contains('intro-toy--laptop')) anchor = [anchor[0], 0.98];
        yAnchor = anchor[1];
      }
      if (tinyPortrait) {
        if (el.classList.contains('intro-toy--soccer')) anchor = [0.02, 0.0];
        else if (el.classList.contains('intro-toy--camera')) anchor = [0.93, 0.0];
        else if (el.classList.contains('intro-toy--goal')) anchor = [0.21, 0.56];
        else if (el.classList.contains('intro-toy--headphone')) anchor = [0.77, 0.51];
        else if (el.classList.contains('intro-toy--books')) anchor = [0.0, 1.0];
        else if (el.classList.contains('intro-toy--laptop')) anchor = [1.0, 0.98];
        yAnchor = anchor[1];
      }
      return {
        x: xMin + anchor[0] * (xMax - xMin),
        y: yMin + yAnchor * (yMax - yMin),
        half: halves[i],
        active,
      };
    });
    for (let pass = 0; pass < 60; pass++) {
      let moved = false;
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const a = points[i];
          const b = points[j];
          if (!a.active || !b.active) continue;
          const gap = a.half + b.half + 8;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const overlapX = gap - Math.abs(dx);
          const overlapY = gap - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            moved = true;
            if (overlapX <= overlapY) {
              const dir = dx >= 0 ? 1 : -1;
              a.x -= (overlapX / 2) * dir;
              b.x += (overlapX / 2) * dir;
            } else {
              const dir = dy >= 0 ? 1 : -1;
              a.y -= (overlapY / 2) * dir;
              b.y += (overlapY / 2) * dir;
            }
          }
        }
      }
      for (const p of points) {
        if (!p.active) continue;
        p.x = clamp(p.x, xMin, xMax);
        p.y = clamp(p.y, yMin, yMax);
      }
      if (!moved) break;
    }
    return points;
  }

  function hideToyBubble() {
    if (!toyBubble) return;
    activeToy = null;
    toyBubbleLast = null;
    toyBubble.hidden = true;
    toyBubble.classList.remove('is-visible');
    toyBubble.textContent = '';
    toyBubble.style.removeProperty('--tail-x');
    toyEls.forEach((el) => el.classList.remove('is-speaking'));
  }

  function nearestFreeLeft(lo, hi, blocked, ideal) {
    const target = clamp(ideal, lo, hi);
    const candidates = [lo, hi, target];
    for (const [a, b] of blocked) {
      if (a >= lo - 0.001 && a <= hi + 0.001) candidates.push(clamp(a, lo, hi));
      if (b >= lo - 0.001 && b <= hi + 0.001) candidates.push(clamp(b, lo, hi));
    }
    const isFree = (x) =>
      !blocked.some(([a, b]) => x > a + 1e-4 && x < b - 1e-4);
    let best = null;
    let bestDist = Infinity;
    for (const x of candidates) {
      if (!isFree(x)) continue;
      const dist = Math.abs(x - target);
      if (dist < bestDist - 1e-6) {
        best = x;
        bestDist = dist;
      }
    }
    return best;
  }

  function positionToyBubble() {
    if (!toyBubble || toyBubble.hidden || !activeToy) return;
    const rect = activeToy.getBoundingClientRect();
    const bw = toyBubble.offsetWidth;
    const bh = toyBubble.offsetHeight;
    if (!bw || !bh) return;
    const margin = toyViewW <= 640 ? 4 : 6;
    const prefGap = toyViewW <= 640 ? 7 : 10;
    const minGap = 4;
    const center = rect.left + rect.width / 2;
    const maxTop = toyViewH - margin - bh;
    const minTop = rect.bottom + minGap;
    const maxLeftViewport = Math.max(margin, toyViewW - margin - bw);
    // Keep the tail and the icon's center inside the bubble width so the
    // bubble stays under its own icon even when it must slide sideways.
    let leftLo = Math.max(margin, center - (bw - 16));
    let leftHi = Math.min(maxLeftViewport, center - 16);
    if (leftLo > leftHi) {
      leftLo = margin;
      leftHi = maxLeftViewport;
    }
    const idealLeft = clamp(center - bw / 2, leftLo, leftHi);
    const obstacles = [];
    toyEls.forEach((el) => {
      if (el === activeToy || el.offsetWidth <= 0) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        obstacles.push({
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          padX: 3,
          padY: 3,
        });
      }
    });
    if (hint) {
      const r = hint.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        obstacles.push({
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          padX: 4,
          padY: 4,
        });
      }
    }
    if (pill) {
      const r = pill.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        obstacles.push({
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          padX: 4,
          padY: 4,
        });
      }
    }
    const tops = [];
    const addTop = (t) => {
      if (t < minTop - 0.001 || t > maxTop + 0.001) return;
      const v = clamp(t, minTop, Math.max(minTop, maxTop));
      if (!tops.some((x) => Math.abs(x - v) < 1e-6)) tops.push(v);
    };
    if (maxTop >= minTop) {
      addTop(rect.bottom + prefGap);
      addTop(minTop);
      addTop(maxTop);
      for (const o of obstacles) {
        addTop(o.bottom + o.padY);
        addTop(o.top - o.padY - bh);
      }
    }
    const evaluateTop = (top, lo, hi, ideal) => {
      const blocked = [];
      for (const o of obstacles) {
        const eTop = o.top - o.padY;
        const eBottom = o.bottom + o.padY;
        if (top < eBottom - 1e-5 && top + bh > eTop + 1e-5) {
          blocked.push([o.left - o.padX - bw, o.right + o.padX]);
        }
      }
      const left = nearestFreeLeft(lo, hi, blocked, ideal);
      if (left === null) return null;
      const gap = top - rect.bottom;
      let cost = Math.abs(left - ideal) + Math.abs(gap - prefGap) * 1.1;
      if (toyBubbleLast) {
        // Keep small movements steady, but cap the bonus so the bubble is
        // not trapped in a far placement after icons drift.
        cost +=
          Math.min(
            4,
            Math.abs(left - toyBubbleLast.left) +
              Math.abs(top - toyBubbleLast.top),
          ) * 2.5;
      }
      return { left, top, cost, gap };
    };
    let best = null;
    const pick = (cand) => {
      if (!cand) return;
      if (
        !best ||
        cand.cost < best.cost - 0.001 ||
        (Math.abs(cand.cost - best.cost) <= 0.001 &&
          Math.abs(cand.gap - prefGap) < Math.abs(best.gap - prefGap))
      ) {
        best = cand;
      }
    };
    for (const top of tops) pick(evaluateTop(top, leftLo, leftHi, idealLeft));
    // If the edge candidates miss a narrow slot, scan the full under-icon
    // range before giving up.
    if (!best && maxTop >= minTop) {
      for (let top = minTop; top <= maxTop + 0.001; top += 2) {
        pick(evaluateTop(top, leftLo, leftHi, idealLeft));
      }
    }
    // Last resort: allow the bubble to slide anywhere in the viewport so it
    // never covers another icon, the hint, or the pill.
    if (!best && maxTop >= minTop) {
      const fullIdeal = clamp(center - bw / 2, margin, maxLeftViewport);
      for (let top = minTop; top <= maxTop + 0.001; top += 2) {
        pick(evaluateTop(top, margin, maxLeftViewport, fullIdeal));
      }
    }
    if (!best) {
      // No free spot exists below the icon. Pick the placement with the
      // smallest overlap instead of an arbitrary fixed position.
      let fallback = null;
      const startTop = Math.max(margin, Math.min(minTop, maxTop));
      for (let top = startTop; top <= maxTop + 0.001; top += 4) {
        for (let left = margin; left <= maxLeftViewport + 0.001; left += 4) {
          let overlap = 0;
          for (const o of obstacles) {
            const ox =
              Math.min(left + bw, o.right + o.padX) -
              Math.max(left, o.left - o.padX);
            const oy =
              Math.min(top + bh, o.bottom + o.padY) -
              Math.max(top, o.top - o.padY);
            if (ox > 0 && oy > 0) overlap += ox * oy;
          }
          const cost =
            overlap * 100 +
            Math.abs(left - idealLeft) +
            Math.abs(top - rect.bottom - prefGap) * 1.1;
          if (!fallback || cost < fallback.cost) {
            fallback = { left, top, cost, gap: top - rect.bottom };
          }
        }
      }
      best = fallback || {
        left: idealLeft,
        top: maxTop >= minTop
          ? clamp(rect.bottom + prefGap, minTop, maxTop)
          : Math.max(margin, maxTop),
      };
    }
    toyBubbleLast = { left: best.left, top: best.top };
    toyBubble.style.left = `${best.left.toFixed(2)}px`;
    toyBubble.style.top = `${best.top.toFixed(2)}px`;
    const tail = clamp(center - best.left, 16, Math.max(16, bw - 16));
    toyBubble.style.setProperty('--tail-x', `${tail.toFixed(2)}px`);
  }

  function showToyBubble(el) {
    if (!toyBubble || !isIntroActive() || reduceMotion.matches) return;
    const text = el.dataset.message || '';
    if (!text) return;
    activeToy = el;
    toyBubbleLast = null;
    toyEls.forEach((toy) => toy.classList.toggle('is-speaking', toy === el));
    toyBubble.textContent = text;
    toyBubble.hidden = false;
    toyBubble.classList.remove('is-visible');
    positionToyBubble();
    void toyBubble.offsetWidth;
    toyBubble.classList.add('is-visible');
  }

  function renderToy(t) {
    const x = t.x - t.size / 2;
    const y = t.y - t.size / 2;
    t.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${t.rot.toFixed(2)}deg)`;
  }

  function layoutIntroToys() {
    if (!toyLayer || !toyEls.length) return;
    toyViewW = window.innerWidth;
    toyViewH = window.innerHeight;
    const narrow = toyViewW <= 640;
    const portraitScatter = narrow && toyViewH >= toyViewW;
    const landscapeScatter =
      !portraitScatter &&
      toyViewH < toyViewW &&
      (narrow || (toyViewW <= 1000 && toyViewH <= 480));
    const scatter = portraitScatter || landscapeScatter;
    const scatterCenters = scatter
      ? mobileScatterCenters(portraitScatter)
      : null;
    const margin = narrow ? 10 : 22;
    const pillRect = pill ? pill.getBoundingClientRect() : null;
    toyEls.forEach((el, i) => {
      const size = el.offsetWidth;
      const visible = size > 0;
      let nx = parseFloat(el.dataset.x) || 0.5;
      let ny = parseFloat(el.dataset.y) || 0.5;
      let hyOverride = null;
      // Keep the desktop game bubble clear of the books bubble, and keep
      // tablet portrait icons clear of the pill and hint. On portrait
      // tablets the game controller sits beside the lower edge of the pill,
      // so its bubble opens just below the pill instead of far down.
      const wideDesktop = !scatter && toyViewW >= 1000;
      const tabletPortrait =
        !scatter &&
        toyViewW <= 1120 &&
        toyViewH > toyViewW &&
        toyViewW > 640;
      if (el.classList.contains('intro-toy--game')) {
        if (tabletPortrait) {
          nx = 0.08;
          if (pillRect && pillRect.height > 0) {
            hyOverride = pillRect.bottom + 12 - size / 2;
          }
        } else if (wideDesktop) {
          ny = 0.8;
        }
      }
      if (
        !scatter &&
        toyViewH < toyViewW &&
        toyViewW <= 1366 &&
        el.classList.contains('intro-toy--headphone')
      ) {
        nx = 0.66;
      }
      // On shorter desktops, lift the books so their bubble keeps a steady
      // gap above the game controller while both icons float.
      if (
        wideDesktop &&
        toyViewH <= 820 &&
        el.classList.contains('intro-toy--books')
      ) {
        ny = 0.45;
      }
      const baseRot = parseFloat(el.dataset.rot) || 0;
      const float = parseFloat(el.dataset.float) || 14;
      const tinyPortrait =
        narrow && toyViewW <= 340 && toyViewH >= toyViewW;
      const shortPortraitScatter =
        portraitScatter && toyViewH < toyViewW * 2.08;
      const shortLandscapeScatter =
        scatter && !portraitScatter && toyViewH <= 480;
      const drift =
        float *
        (tinyPortrait
          ? 0.35
          : shortPortraitScatter
            ? 0.3
            : shortLandscapeScatter
              ? 0.12
              : narrow || scatter
                ? 0.62
                : 1);
      const hx = scatterCenters
        ? scatterCenters[i].x
        : clamp(
            nx * toyViewW,
            size / 2 + margin,
            toyViewW - size / 2 - margin,
          );
      const hy = scatterCenters
        ? scatterCenters[i].y
        : clamp(
            hyOverride !== null ? hyOverride : ny * toyViewH,
            size / 2 + margin,
            toyViewH - size / 2 - margin,
          );
      // Keep the short-landscape top row evenly aligned so its bubble lanes
      // stay steady.
      const seed =
        shortLandscapeScatter && toyViewW >= 640
          ? 0
          : scatter
            ? 6
            : narrow
              ? 20
              : 34;
      let state = toyState[i];
      if (!state) {
        state = {
          el,
          phase: makerHash(i * 9 + 17) * Math.PI * 2,
          speed: 0.42 + makerHash(i * 9 + 18) * 0.34,
          rotDrift: 3.5 + makerHash(i * 9 + 19) * 3.5,
          drift,
          baseRot,
          hx,
          hy,
          size,
          visible,
          x: hx + (makerHash(i * 9 + 20) - 0.5) * seed,
          y:
            hy +
            (makerHash(i * 9 + 21) - 0.5) *
              (scatter ? seed * 0.8 : narrow ? 16 : 28),
          vx: (makerHash(i * 9 + 22) - 0.5) * 18,
          vy: (makerHash(i * 9 + 23) - 0.5) * 18,
          rot: baseRot + (makerHash(i * 9 + 24) - 0.5) * 12,
          vrot: 0,
        };
        toyState[i] = state;
      } else {
        state.hx = hx;
        state.hy = hy;
        state.size = size;
        state.visible = visible;
        state.baseRot = baseRot;
        state.drift = drift;
        if (!visible) {
          state.x = hx;
          state.y = hy;
          state.vx = 0;
          state.vy = 0;
        }
      }
      if (state.visible) renderToy(state);
    });
    positionToyBubble();
  }

  function stepIntroToys(dt) {
    const pull = pullValue;
    const halfW = Math.max(1, toyViewW / 2);
    const halfH = Math.max(1, toyViewH / 2);
    for (const t of toyState) {
      if (!t.visible) continue;
      const dirX = (t.hx - toyViewW / 2) / halfW;
      const dirY = (t.hy - toyViewH / 2) / halfH;
      const phase = toyClock * t.speed + t.phase;
      const targetX =
        t.hx +
        Math.sin(phase) * t.drift +
        dirX * pull * t.drift * 1.6;
      const targetY =
        t.hy +
        Math.cos(phase * 0.82 + 0.7) * t.drift * 0.72 -
        pull * t.drift * 2.2 +
        dirY * pull * t.drift * 0.6;
      let ax = (targetX - t.x) * TOY_SPRING - t.vx * TOY_DAMP;
      let ay = (targetY - t.y) * TOY_SPRING - t.vy * TOY_DAMP;
      let rotTarget =
        t.baseRot +
        Math.sin(phase * 0.9 + 0.4) * t.rotDrift -
        dirX * pull * 9;

      if (toyPointer.active) {
        const dx = t.x - toyPointer.x;
        const dy = t.y - toyPointer.y;
        const dist2 = dx * dx + dy * dy;
        const radius = 150 + t.size * 0.55;
        if (dist2 < radius * radius && dist2 > 1) {
          const dist = Math.sqrt(dist2);
          const push = (1 - dist / radius) * 260;
          ax += (dx / dist) * push;
          ay += (dy / dist) * push;
          rotTarget += (dx / dist) * (1 - dist / radius) * 14;
        }
      }

      t.vx += ax * dt;
      t.vy += ay * dt;
      const drag = Math.max(0, 1 - 0.6 * dt);
      t.vx *= drag;
      t.vy *= drag;
      t.x += t.vx * dt;
      t.y += t.vy * dt;

      const minX = t.size / 2 + 8;
      const maxX = toyViewW - t.size / 2 - 8;
      const minY = t.size / 2 + 8;
      const maxY = toyViewH - t.size / 2 - 8;
      if (t.x < minX) {
        t.x = minX;
        if (t.vx < 0) t.vx *= -0.35;
      }
      if (t.x > maxX) {
        t.x = maxX;
        if (t.vx > 0) t.vx *= -0.35;
      }
      if (t.y < minY) {
        t.y = minY;
        if (t.vy < 0) t.vy *= -0.35;
      }
      if (t.y > maxY) {
        t.y = maxY;
        if (t.vy > 0) t.vy *= -0.35;
      }

      t.vrot +=
        (rotTarget - t.rot) * TOY_ROT_SPRING * dt -
        t.vrot * TOY_ROT_DAMP * dt;
      t.rot += t.vrot * dt;
      renderToy(t);
    }
    if (activeToy) positionToyBubble();
  }

  function toyFrame(now) {
    toyRaf = 0;
    if (!toyRunning) return;
    const dt = toyLast
      ? clamp((now - toyLast) / 1000, 0.001, 0.033)
      : 0.016;
    toyLast = now;
    toyClock += dt;
    stepIntroToys(dt);
    if (toyRunning) toyRaf = requestAnimationFrame(toyFrame);
  }

  function startIntroToys() {
    if (!toyEls.length || reduceMotion.matches || document.hidden) return;
    if (!isIntroActive()) return;
    if (!toyViewW || !toyViewH) layoutIntroToys();
    if (toyRunning) return;
    toyRunning = true;
    toyLast = performance.now();
    toyRaf = requestAnimationFrame(toyFrame);
  }

  function stopIntroToys() {
    toyRunning = false;
    if (toyRaf) {
      cancelAnimationFrame(toyRaf);
      toyRaf = 0;
    }
    toyLast = 0;
  }

  function onToyPointerMove(e) {
    if (!toyPointer.active) return;
    toyPointer.x = e.clientX;
    toyPointer.y = e.clientY;
  }

  function onToyPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    toyPointer.x = e.clientX;
    toyPointer.y = e.clientY;
    toyPointer.active = true;
  }

  function onToyPointerRelease() {
    toyPointer.active = false;
  }

  function initIntroToys() {
    if (!toyLayer || !toyEls.length) return;
    layoutIntroToys();
    toyEls.forEach((el) => {
      el.addEventListener('click', () => showToyBubble(el));
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideToyBubble();
    });
    requestAnimationFrame(() => {
      if (toyLayer) toyLayer.classList.add('is-ready');
    });
    if (document.fonts) {
      document.fonts.ready.then(layoutIntroToys);
      document.fonts.addEventListener('loadingdone', layoutIntroToys);
    }
    intro.addEventListener('pointermove', onToyPointerMove, { passive: true });
    intro.addEventListener('pointerdown', onToyPointerDown, { passive: true });
    intro.addEventListener('pointerleave', () => {
      toyPointer.active = false;
    });
    window.addEventListener('pointerup', onToyPointerRelease, { passive: true });
    window.addEventListener('pointercancel', onToyPointerRelease, {
      passive: true,
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopIntroToys();
      else if (isIntroActive()) startIntroToys();
    });
    reduceMotion.addEventListener?.('change', () => {
      if (reduceMotion.matches) {
        hideToyBubble();
        stopIntroToys();
      } else {
        layoutIntroToys();
        startIntroToys();
      }
    });
    startIntroToys();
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
      layoutIntroToys();
      updateScroll();
    });
  }

  function onThemeChange() {
    paintPageDots();
    paintMonogramDots();
    // Rebuild the grain colours on the next draw.
    washBuffer = null;
  }

  /* ---------- Service worker and updates ---------- */

  function setupServiceWorker() {
    if (!('serviceWorker' in navigator) || window.location.protocol === 'file:') {
      return;
    }
    const toast = document.getElementById('update-toast');
    const refreshButton = document.getElementById('update-refresh');
    const dismissButton = document.getElementById('update-dismiss');
    let waitingWorker = null;
    let reloading = false;
    let lastUpdateCheck = 0;

    const hideToast = () => {
      if (toast) toast.hidden = true;
    };
    const showToast = (worker) => {
      waitingWorker = worker;
      if (toast) toast.hidden = false;
    };
    const reloadPage = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    if (dismissButton) {
      dismissButton.addEventListener('click', hideToast);
    }
    if (refreshButton) {
      refreshButton.addEventListener('click', () => {
        if (!waitingWorker) {
          reloadPage();
          return;
        }
        navigator.serviceWorker.addEventListener('controllerchange', reloadPage, {
          once: true,
        });
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        window.setTimeout(reloadPage, 2000);
      });
    }

    const register = () => {
      navigator.serviceWorker
        .register('sw.js', { updateViaCache: 'none' })
        .then((registration) => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            showToast(registration.waiting);
          }
          registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            if (!worker) return;
            worker.addEventListener('statechange', () => {
              if (
                worker.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                showToast(worker);
              }
            });
          });
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'visible') return;
            const now = Date.now();
            if (now - lastUpdateCheck < 60000) return;
            lastUpdateCheck = now;
            registration.update().catch(() => {});
          });
        })
        .catch(() => {
          // The site still works when service workers are blocked.
        });
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }

  /* ---------- Start ---------- */

  paintPageDots();
  fitEmailText();
  measurePortrait();
  watchInitialPhoto();
  preloadNextPhoto();
  startRotation();
  if (intro) {
    intro.hidden = false;
    intro.classList.remove('is-leaving', 'is-ready');
  }
  root.classList.add('intro-open');
  lastNotch = 0;
  setPull(0);
  if (hint) hint.textContent = 'PULL UP OR TAP';
  setPageInert(true);
  jumpToTop();
  updateScroll();
  initIntroToys();
  loadPhotoList();
  window.addEventListener('online', loadPhotoList);
  setupServiceWorker();

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  darkMode.addEventListener?.('change', onThemeChange);
  if (document.fonts) {
    document.fonts.ready.then(fitEmailText);
    document.fonts.addEventListener('loadingdone', fitEmailText);
  }
})();
