// Motion choice shared by the page, the CSS and the service-worker update flow.
// The visitor can turn big motion off; the system setting is the default.

export const MOTION_STORAGE_KEY = 'moh23rd-reduce-motion';

export function systemReducesMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function storedReducedMotion() {
  try {
    const value = window.localStorage.getItem(MOTION_STORAGE_KEY);
    return value === '1' ? true : value === '0' ? false : null;
  } catch {
    // Storage can be blocked.
    return null;
  }
}

export function initialReducedMotion() {
  const saved = storedReducedMotion();
  return saved === null ? systemReducesMotion() : saved;
}

export function applyReducedMotion(reduced) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('reduce-motion', Boolean(reduced));
  }
}

export function saveReducedMotion(reduced) {
  try {
    window.localStorage.setItem(MOTION_STORAGE_KEY, reduced ? '1' : '0');
  } catch {
    // Storage can be blocked.
  }
  applyReducedMotion(reduced);
}

export function motionIsReduced() {
  if (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('reduce-motion')
  ) {
    return true;
  }
  return initialReducedMotion();
}
