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
  const toyPointer = { x: -9999, y: -9999, active: false };
  let toyState = [];
  let toyRaf = 0;
  let toyRunning = false;
  let toyLast = 0;
  let toyClock = 0;
  let toyViewW = 0;
  let toyViewH = 0;
  let toyLayout = null;
  let toyLayoutSig = '';
  let toyAvoidRects = [];
  let toySlotAnchors = [];
  let toyLayoutHintTop = 0;
  let nextSwapAt = 0;
  let swapWave = 0;

  const TOY_SPRING = 7.0;
  const TOY_DAMP = 3.0;
  const TOY_ROT_SPRING = 5.2;
  const TOY_ROT_DAMP = 2.6;
  const TOY_MARGIN = 10;
  const TOY_PAD = 12;
  const TOY_FIRST_SWAP = 1.8;
  const TOY_SWAP_GAP = 0.35;

  function renderToy(t) {
    const x = t.x - t.size / 2;
    const y = t.y - t.size / 2;
    t.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${t.rot.toFixed(2)}deg)`;
  }

  function toyBox(x, y, size, extra = 0) {
    return {
      x: x - size / 2 - extra,
      y: y - size / 2 - extra,
      w: size + extra * 2,
      h: size + extra * 2,
    };
  }

  function toyBoxesHit(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function toyClearOfUi(x, y, size) {
    const box = toyBox(x, y, size);
    return toyAvoidRects.every((zone) => !toyBoxesHit(box, zone));
  }

  function measureToyUi() {
    const pillEl = document.getElementById('explore-pill');
    const hintEl = document.getElementById('intro-hint');
    if (!pillEl || !hintEl) return null;
    const p = pillEl.getBoundingClientRect();
    const h = hintEl.getBoundingClientRect();
    if (!p.width || !p.height) return null;
    const zones = [
      {
        x: p.left - TOY_PAD,
        y: p.top - TOY_PAD,
        w: p.width + TOY_PAD * 2,
        h: p.height + TOY_PAD * 2,
      },
    ];
    if (h.width && h.height) {
      zones.push({
        x: h.left - TOY_PAD,
        y: h.top - TOY_PAD,
        w: h.width + TOY_PAD * 2,
        h: h.height + TOY_PAD * 2,
      });
    }
    return { zones, hintTop: h.height ? h.top : p.top - 16 };
  }

  function toySlotPoint(slot, size) {
    if (!toyLayout) return { x: toyViewW / 2, y: toyViewH / 2 };
    const half = size / 2;
    const idx = ((slot % 8) + 8) % 8;
    if (toyLayout.mode === 'periphery') {
      const anchor = toySlotAnchors[idx] || { x: 0.5, y: 0.5 };
      return {
        x: clamp(anchor.x * toyViewW, half + 8, toyViewW - half - 8),
        y: clamp(anchor.y * toyViewH, half + 8, toyViewH - half - 8),
      };
    }
    const cols = toyLayout.cols;
    const rows = toyLayout.rows;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    let x;
    if (cols === 2) {
      const side = Math.max(TOY_MARGIN + half, toyViewW * 0.13);
      x = col === 0 ? side : toyViewW - side;
    } else {
      const left = TOY_MARGIN + half;
      const right = toyViewW - TOY_MARGIN - half;
      x = left + ((col + 0.5) / cols) * (right - left);
    }
    const top = TOY_MARGIN + half + 4;
    const bottom = Math.max(top + 12, toyLayout.hintTop - 12 - half);
    const y = top + ((row + 0.5) / rows) * (bottom - top);
    return {
      x: clamp(x, half + 8, toyViewW - half - 8),
      y: clamp(y, half + 8, toyViewH - half - 8),
    };
  }

  function chooseToyLayout(sizes) {
    const maxHalf = Math.max(...sizes) / 2;
    let peripheryOk = true;
    for (let i = 0; i < 8; i++) {
      const anchor = toySlotAnchors[i];
      if (!anchor) {
        peripheryOk = false;
        break;
      }
      const x = anchor.x * toyViewW;
      const y = anchor.y * toyViewH;
      if (
        x - maxHalf < 8 ||
        x + maxHalf > toyViewW - 8 ||
        y - maxHalf < 8 ||
        y + maxHalf > toyViewH - 8 ||
        !toyClearOfUi(x, y, maxHalf * 2)
      ) {
        peripheryOk = false;
        break;
      }
    }
    if (peripheryOk) {
      return { mode: 'periphery', cols: 2, rows: 4, hintTop: toyLayoutHintTop };
    }
    const wide = toyViewW > toyViewH * 1.15 && toyViewH < 640;
    if (wide) {
      return { mode: 'grid-wide', cols: 4, rows: 2, hintTop: toyLayoutHintTop };
    }
    return { mode: 'grid-tall', cols: 2, rows: 4, hintTop: toyLayoutHintTop };
  }

  function layoutIntroToys() {
    if (!toyLayer || !toyEls.length || !intro || intro.hidden) return;
    if (!toySlotAnchors.length) {
      toySlotAnchors = toyEls.map((el) => ({
        x: parseFloat(el.dataset.x) || 0.5,
        y: parseFloat(el.dataset.y) || 0.5,
      }));
    }
    toyViewW = window.innerWidth;
    toyViewH = window.innerHeight;
    const sizes = toyEls.map((el) => el.offsetWidth);
    if (!sizes.some((size) => size > 0)) return;
    const ui = measureToyUi();
    if (!ui) return;
    toyAvoidRects = ui.zones;
    toyLayoutHintTop = ui.hintTop;
    const layout = chooseToyLayout(sizes);
    const sig = [
      layout.mode,
      toyViewW,
      toyViewH,
      Math.round(ui.hintTop),
      sizes.map((size) => Math.round(size)).join(','),
    ].join('|');
    const changed = sig !== toyLayoutSig;
    toyLayout = layout;
    if (changed) {
      toyLayoutSig = sig;
      toyLayer.dataset.layout = layout.mode;
    }
    toyEls.forEach((el, i) => {
      const size = sizes[i];
      const visible = size > 0;
      const baseRot = parseFloat(el.dataset.rot) || 0;
      const narrow = toyViewW <= 640;
      const short = toyViewH <= 520;
      const tiny = toyViewW <= 360;
      const ampX = narrow
        ? size * (tiny ? 0.12 : 0.16)
        : size * (short ? 0.2 : 0.3);
      const ampY = narrow
        ? size * (tiny ? 0.11 : 0.14)
        : size * (short ? 0.15 : 0.22);
      let state = toyState[i];
      if (!state) {
        state = {
          el,
          slot: i,
          phase: makerHash(i * 9 + 17) * Math.PI * 2,
          speed: 0.5 + makerHash(i * 9 + 18) * 0.32,
          rotDrift: 4.0 + makerHash(i * 9 + 19) * 4.0,
          baseRot,
          ampX,
          ampY,
          size,
          visible,
          slotX: 0,
          slotY: 0,
          move: null,
          lastMoved: -1,
          placed: false,
          vx: (makerHash(i * 9 + 22) - 0.5) * 18,
          vy: (makerHash(i * 9 + 23) - 0.5) * 18,
          rot: baseRot + (makerHash(i * 9 + 24) - 0.5) * 12,
          vrot: 0,
        };
        toyState[i] = state;
      } else if (changed) {
        state.move = null;
        state.vx = 0;
        state.vy = 0;
      }
      const point = toySlotPoint(state.slot, size);
      state.el = el;
      state.baseRot = baseRot;
      state.ampX = ampX;
      state.ampY = ampY;
      state.size = size;
      state.visible = visible;
      state.slotX = point.x;
      state.slotY = point.y;
      el.dataset.slot = String(state.slot);
      if (!state.placed) {
        state.x =
          point.x + (makerHash(i * 9 + 20) - 0.5) * (narrow ? 18 : 30);
        state.y =
          point.y + (makerHash(i * 9 + 21) - 0.5) * (narrow ? 16 : 26);
        state.placed = true;
      }
      if (!state.visible) {
        state.x = point.x;
        state.y = point.y;
        state.vx = 0;
        state.vy = 0;
      }
      if (state.visible) renderToy(state);
    });
    if (changed) nextSwapAt = toyClock + TOY_FIRST_SWAP;
  }

  function getToyBase(t) {
    if (t.move) {
      const raw = (toyClock - t.move.start) / t.move.dur;
      if (raw < 1) {
        const progress = clamp(raw, 0, 1);
        const u = easeInOutCubic(progress);
        const k = 1 - u;
        return {
          x: k * k * t.move.fromX + 2 * k * u * t.move.ctrlX + u * u * t.move.toX,
          y: k * k * t.move.fromY + 2 * k * u * t.move.ctrlY + u * u * t.move.toY,
          travel: Math.sin(Math.PI * progress),
        };
      }
      t.move = null;
    }
    return { x: t.slotX, y: t.slotY, travel: 0 };
  }

  function makeToyMove(t, fromX, fromY, seed, apexY) {
    const toX = t.slotX;
    const toY = t.slotY;
    const half = t.size / 2;
    const avgY = (fromY + toY) / 2;
    let midY = apexY;
    if (toyLayout && toyLayout.hintTop) {
      midY = Math.min(midY, toyLayout.hintTop - 14 - half);
    }
    midY = clamp(midY, half + 12, toyViewH - half - 12);
    const ctrlX = clamp(
      (fromX + toX) / 2 + (makerHash(seed) - 0.5) * 28,
      half + 12,
      toyViewW - half - 12,
    );
    const ctrlY = Math.max(0, 2 * midY - avgY);
    return {
      fromX,
      fromY,
      toX,
      toY,
      ctrlX,
      ctrlY,
      start: toyClock,
      dur: 3.1 + makerHash(seed + 3) * 0.6,
    };
  }

  function startToySwap(a, b, wave) {
    const fromA = { x: a.slotX, y: a.slotY };
    const fromB = { x: b.slotX, y: b.slotY };
    const slotA = a.slot;
    const slotB = b.slot;
    a.slot = slotB;
    b.slot = slotA;
    const pa = toySlotPoint(a.slot, a.size);
    const pb = toySlotPoint(b.slot, b.size);
    a.slotX = pa.x;
    a.slotY = pa.y;
    b.slotX = pb.x;
    b.slotY = pb.y;
    a.el.dataset.slot = String(a.slot);
    b.el.dataset.slot = String(b.slot);
    const half = Math.max(a.size, b.size) / 2;
    const sep = clamp(half * 2.85, 96, 190);
    const avgY = (fromA.y + fromB.y) / 2;
    const clearY = Math.min(
      (toyLayoutHintTop || toyViewH * 0.7) - 14 - half,
      toyViewH - half - 12,
    );
    const lowY = Math.min(avgY + sep / 2, clearY);
    const highY = Math.max(half + 12, lowY - sep);
    const highFirst = wave % 2 === 0;
    a.move = makeToyMove(
      a,
      fromA.x,
      fromA.y,
      wave * 31 + 5,
      highFirst ? highY : lowY,
    );
    b.move = makeToyMove(
      b,
      fromB.x,
      fromB.y,
      wave * 31 + 11,
      highFirst ? lowY : highY,
    );
    a.lastMoved = wave;
    b.lastMoved = wave;
  }

  function toyLanes() {
    if (!toyLayout) return [];
    if (toyLayout.mode === 'periphery') {
      return [
        [0, 2],
        [1, 3],
        [4, 5],
        [6, 7],
      ];
    }
    if (toyLayout.mode === 'grid-tall') {
      return [
        [0, 1],
        [2, 3],
        [4, 5],
        [6, 7],
      ];
    }
    return [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
    ];
  }

  function scheduleToySwaps() {
    const free = toyState.filter((t) => t.visible && !t.move);
    const wave = swapWave++;
    const lanes = toyLanes();
    const laneOf = (slot) => lanes.findIndex((lane) => lane.includes(slot));
    const pick = (list, seed) =>
      list[Math.floor(makerHash(seed) * list.length) % list.length];
    let a = null;
    let b = null;

    if (wave % 3 === 2) {
      // Every third wave crosses rows, so objects can change places too.
      const left = free
        .filter((t) => toySlotPoint(t.slot, t.size).x < toyViewW / 2)
        .sort((x, y) => x.lastMoved - y.lastMoved);
      const right = free
        .filter((t) => toySlotPoint(t.slot, t.size).x >= toyViewW / 2)
        .sort((x, y) => x.lastMoved - y.lastMoved);
      if (!left.length || !right.length) {
        nextSwapAt = toyClock + 1.0;
        return;
      }
      const leftPool = left.slice(0, Math.max(1, Math.ceil(left.length / 2)));
      a = pick(leftPool, wave * 17 + 3);
      const aLane = laneOf(a.slot);
      const rightPool = right.slice(0, Math.max(1, Math.ceil(right.length / 2)));
      const otherLane = rightPool.filter(
        (t) => laneOf(t.slot) !== aLane && laneOf(t.slot) >= 0,
      );
      b = pick(otherLane.length ? otherLane : rightPool, wave * 17 + 11);
    } else {
      // Most waves swap across one row, which keeps the paths tidy.
      const rows = lanes
        .map((lane) => {
          const half = Math.ceil(lane.length / 2);
          const leftSlots = lane.slice(0, half);
          const rightSlots = lane.slice(half);
          const left = free
            .filter((t) => leftSlots.includes(t.slot))
            .sort((x, y) => x.lastMoved - y.lastMoved);
          const right = free
            .filter((t) => rightSlots.includes(t.slot))
            .sort((x, y) => x.lastMoved - y.lastMoved);
          return left.length && right.length ? { left, right } : null;
        })
        .filter(Boolean)
        .sort(
          (r1, r2) =>
            r1.left[0].lastMoved +
            r1.right[0].lastMoved -
            (r2.left[0].lastMoved + r2.right[0].lastMoved),
        );
      if (!rows.length) {
        nextSwapAt = toyClock + 0.5;
        return;
      }
      const topRows = rows.slice(0, Math.min(2, rows.length));
      const row = topRows[Math.floor(makerHash(wave * 19 + 5) * topRows.length) % topRows.length];
      const leftPool = row.left.slice(0, Math.max(1, Math.ceil(row.left.length / 2)));
      const rightPool = row.right.slice(0, Math.max(1, Math.ceil(row.right.length / 2)));
      a = pick(leftPool, wave * 17 + 3);
      b = pick(rightPool, wave * 17 + 11);
    }

    startToySwap(a, b, wave);
    nextSwapAt = toyClock + Math.max(a.move.dur, b.move.dur) + TOY_SWAP_GAP;
  }

  function stepIntroToys(dt) {
    const pull = pullValue;
    const halfW = Math.max(1, toyViewW / 2);
    const halfH = Math.max(1, toyViewH / 2);
    if (!nextSwapAt) nextSwapAt = toyClock + TOY_FIRST_SWAP;
    if (toyClock >= nextSwapAt) scheduleToySwaps();
    const pushes = toyState.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < toyState.length; i++) {
      const a = toyState[i];
      if (!a.visible) continue;
      for (let j = i + 1; j < toyState.length; j++) {
        const b = toyState[j];
        if (!b.visible) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.size + b.size) * 0.45;
        const dist2 = dx * dx + dy * dy;
        if (dist2 > 0.01 && dist2 < minDist * minDist) {
          const dist = Math.sqrt(dist2);
          const push = (1 - dist / minDist) * 320;
          const ux = dx / dist;
          const uy = dy / dist;
          pushes[i].x -= ux * push;
          pushes[i].y -= uy * push;
          pushes[j].x += ux * push;
          pushes[j].y += uy * push;
        }
      }
    }
    for (let ti = 0; ti < toyState.length; ti++) {
      const t = toyState[ti];
      if (!t.visible) continue;
      const base = getToyBase(t);
      const dirX = (base.x - toyViewW / 2) / halfW;
      const dirY = (base.y - toyViewH / 2) / halfH;
      const phase = toyClock * t.speed + t.phase;
      const wanderScale = 1 - 0.72 * base.travel;
      const wanderX =
        (Math.sin(phase * 0.82) + 0.42 * Math.sin(phase * 0.37 + t.phase * 1.7)) *
        t.ampX *
        wanderScale;
      const wanderY =
        (Math.cos(phase * 0.68 + 0.7) + 0.36 * Math.sin(phase * 0.41 + t.phase * 2.2)) *
        t.ampY *
        wanderScale;
      let targetX =
        base.x +
        wanderX +
        Math.sin(phase * 0.31 + t.phase) * t.ampX * 0.35 * wanderScale +
        dirX * pull * 30;
      let targetY =
        base.y +
        wanderY +
        Math.cos(phase * 0.29 + t.phase * 1.4) * t.ampY * 0.35 * wanderScale -
        pull * 42 +
        dirY * pull * 16;
      const half = t.size / 2;
      targetX = clamp(targetX, half + 8, toyViewW - half - 8);
      targetY = clamp(targetY, half + 8, toyViewH - half - 8);
      for (const zone of toyAvoidRects) {
        if (!toyBoxesHit(toyBox(targetX, targetY, t.size), zone)) continue;
        const exits = [
          { x: targetX, y: zone.y - half - 1, d: targetY + half - zone.y },
          { x: zone.x - half - 1, y: targetY, d: targetX + half - zone.x },
          { x: zone.x + zone.w + half + 1, y: targetY, d: zone.x + zone.w - (targetX - half) },
          { x: targetX, y: zone.y + zone.h + half + 1, d: zone.y + zone.h - (targetY - half) },
        ].sort((a, b) => a.d - b.d);
        const exit = exits.find(
          (spot) =>
            spot.x - half >= 8 &&
            spot.x + half <= toyViewW - 8 &&
            spot.y - half >= 8 &&
            spot.y + half <= toyViewH - 8 &&
            toyClearOfUi(spot.x, spot.y, t.size),
        );
        if (exit) {
          targetX = exit.x;
          targetY = exit.y;
          break;
        }
      }
      let ax =
        (targetX - t.x) * TOY_SPRING - t.vx * TOY_DAMP + pushes[ti].x;
      let ay =
        (targetY - t.y) * TOY_SPRING - t.vy * TOY_DAMP + pushes[ti].y;
      const sway = Math.sin(toyClock * 0.55 + t.phase * 1.3) * 2.5;
      let rotTarget =
        t.baseRot +
        Math.sin(phase * 0.9 + 0.4) * t.rotDrift +
        sway -
        dirX * pull * 9 +
        clamp(t.vx * 0.045, -10, 10);

      if (toyPointer.active) {
        const dx = t.x - toyPointer.x;
        const dy = t.y - toyPointer.y;
        const dist2 = dx * dx + dy * dy;
        const radius = 165 + t.size * 0.55;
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
      const drag = Math.max(0, 1 - 0.45 * dt);
      t.vx *= drag;
      t.vy *= drag;
      t.x += t.vx * dt;
      t.y += t.vy * dt;

      for (const zone of toyAvoidRects) {
        if (!toyBoxesHit(toyBox(t.x, t.y, t.size), zone)) continue;
        const exits = [
          { edge: 'top', d: t.y + half - zone.y },
          { edge: 'left', d: t.x + half - zone.x },
          { edge: 'right', d: zone.x + zone.w - (t.x - half) },
          { edge: 'bottom', d: zone.y + zone.h - (t.y - half) },
        ].sort((a, b) => a.d - b.d);
        const pick = exits[0].edge;
        if (pick === 'top') {
          t.y = zone.y - half;
          if (t.vy > 0) t.vy *= -0.25;
        } else if (pick === 'left') {
          t.x = zone.x - half;
          if (t.vx > 0) t.vx *= -0.25;
        } else if (pick === 'right') {
          t.x = zone.x + zone.w + half;
          if (t.vx < 0) t.vx *= -0.25;
        } else {
          t.y = zone.y + zone.h + half;
          if (t.vy < 0) t.vy *= -0.25;
        }
      }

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
    if (!toyLayout || !toyViewW || !toyViewH) layoutIntroToys();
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

  function onToyPointer(e) {
    toyPointer.x = e.clientX;
    toyPointer.y = e.clientY;
    toyPointer.active = true;
  }

  function onToyPointerRelease(e) {
    if (e && e.pointerType === 'mouse') return;
    toyPointer.active = false;
  }

  function initIntroToys() {
    if (!toyLayer || !toyEls.length) return;
    layoutIntroToys();
    requestAnimationFrame(() => {
      if (toyLayer) toyLayer.classList.add('is-ready');
    });
    intro.addEventListener('pointermove', onToyPointer, { passive: true });
    intro.addEventListener('pointerdown', onToyPointer, { passive: true });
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
      if (intro && !intro.hidden) layoutIntroToys();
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
