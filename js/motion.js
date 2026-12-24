/* CINEMORA — motion engine
   Scroll reveals, pointer-reactive cards, magnetic buttons, a cursor
   spotlight, reading progress and cinematic page transitions.
   Everything degrades to nothing when reduced motion is requested. */

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER = '(pointer: fine)';
const COARSE_QUERY = '(hover: none), (pointer: coarse)';

const mqReduce = window.matchMedia(REDUCE_QUERY);
const mqFine = window.matchMedia(FINE_POINTER);
const mqCoarse = window.matchMedia(COARSE_QUERY);

/* Light motion for phones, tablets and small windows: no tilt, no cursor
   spotlight, no scroll parallax, no ripple nodes. */
const isTouch = () => (navigator.maxTouchPoints || 0) > 1 || 'ontouchstart' in window;
const isLite = () => mqCoarse.matches || isTouch() || window.innerWidth <= 900;

const state = {
  enabled: !mqReduce.matches,
  fine: mqFine.matches,
  revealed: null,
  mutations: null,
  schedule: 0,
  tilted: null,
  glowX: 0,
  glowY: 0,
  pointerRaf: 0,
  pending: null,
  scrollRaf: 0,
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function setVars(el, vars) {
  for (const [key, value] of Object.entries(vars)) el.style.setProperty(key, value);
}

/* Split a heading into words → characters so each glyph can rise in. */
function splitHeading(el) {
  if (!el || el.dataset.split === '1') return;
  let index = 0;

  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (!child.textContent.trim()) continue;
        const frag = document.createDocumentFragment();
        for (const chunk of child.textContent.split(/(\s+)/)) {
          if (!chunk) continue;
          if (/^\s+$/.test(chunk)) {
            frag.appendChild(document.createTextNode(' '));
            continue;
          }
          const word = document.createElement('span');
          word.className = 'word';
          for (const char of [...chunk]) {
            const glyph = document.createElement('span');
            glyph.className = 'ch';
            glyph.textContent = char;
            glyph.style.setProperty('--i', String(index++));
            word.appendChild(glyph);
          }
          frag.appendChild(word);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        walk(child);
      }
    }
  };

  walk(el);
  el.dataset.split = '1';
}

/* ------------------------------------------------------------------ */
/* Reveals                                                             */
/* ------------------------------------------------------------------ */

const BLOCK_SELECTORS = [
  '.shelf', '.section__head', '.page-head', '.pulse-strip', '.spotlight',
  '.page-section-title', '.detail-actions', '.prose-block', '.facts',
  '.telegram-panel', '.person-hero', '.empty-state', '.tool-card', '.banner',
  '.filter-bar', '.watch-toolbar', '.load-more-wrap', '.saved-list',
  '.detail-body-grid > *', '.cast-grid', '.season-list', '.spotlight__poster',
];

const LIST_SELECTORS = [
  '.poster-grid', '.genre-grid', '.collection-grid', '.mood-grid', '.compare-picks',
];

const TILT_SELECTOR = '.poster-card, .collection-tile, .genre-tile, .spotlight';

export function tagMotion(root = document) {
  if (!state.enabled || !root?.querySelectorAll) return;

  /* Reveals need an observer to switch them back on — never hide content
     in a browser that cannot watch for it. */
  if (state.revealed) {
    for (const selector of BLOCK_SELECTORS) {
      root.querySelectorAll(selector).forEach((el) => {
        if (el.hasAttribute('data-reveal')) return;
        if (el.closest('.hero, .detail-hero, [data-no-motion]')) return;
        if (el.closest('.skeleton')) return;
        el.setAttribute('data-reveal', 'blur');
        state.revealed.observe(el);
      });
    }

    for (const selector of LIST_SELECTORS) {
      root.querySelectorAll(selector).forEach((list) => {
        [...list.children].forEach((child, i) => {
          if (child.hasAttribute('data-reveal')) return;
          child.setAttribute('data-reveal', 'up');
          child.style.setProperty('--d', String(Math.min(i, 10)));
          state.revealed.observe(child);
        });
      });
    }
  }

  /* Pointer tilt targets (fine pointers only). */
  if (!isLite()) {
    root.querySelectorAll(TILT_SELECTOR).forEach((el) => {
      if (!el.hasAttribute('data-tilt')) el.setAttribute('data-tilt', '');
    });
  }
}

/* ------------------------------------------------------------------ */
/* Pointer interactions                                                */
/* ------------------------------------------------------------------ */

function resetTilt(el) {
  if (!el) return;
  el.classList.remove('is-tilting');
  el.style.removeProperty('--rx');
  el.style.removeProperty('--ry');
  el.style.removeProperty('--mx');
  el.style.removeProperty('--my');
  el.style.removeProperty('--shift-x');
  el.style.removeProperty('--shift-y');
}

function applyTilt(el, event) {
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
  const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);
  el.classList.add('is-tilting');
  setVars(el, {
    '--rx': `${((0.5 - py) * 8).toFixed(2)}deg`,
    '--ry': `${((px - 0.5) * 10).toFixed(2)}deg`,
    '--mx': `${(px * 100).toFixed(1)}%`,
    '--my': `${(py * 100).toFixed(1)}%`,
    '--shift-x': `${((px - 0.5) * -16).toFixed(1)}px`,
    '--shift-y': `${((py - 0.5) * -16).toFixed(1)}px`,
  });
}

function applyMagnet(el, event) {
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = (event.clientX - rect.left) / rect.width - 0.5;
  const py = (event.clientY - rect.top) / rect.height - 0.5;
  setVars(el, {
    '--mx': `${(px * 7).toFixed(2)}px`,
    '--my': `${(py * 5).toFixed(2)}px`,
  });
}

function onPointerMove(event) {
  if (!state.fine) return;
  state.pending = event;
  if (state.pointerRaf) return;
  state.pointerRaf = requestAnimationFrame(() => {
    state.pointerRaf = 0;
    const evt = state.pending;
    if (!evt) return;
    state.pending = null;

    if (state.fine) {
      state.glowX = evt.clientX;
      state.glowY = evt.clientY;
      const glow = document.getElementById('fxCursor');
      if (glow) glow.style.transform = `translate3d(${state.glowX}px, ${state.glowY}px, 0)`;
    }

    /* Tilt follows a mouse only — a finger drag should just scroll. */
    const target = state.fine ? (evt.target?.closest?.(TILT_SELECTOR) || null) : null;
    if (state.tilted && state.tilted !== target) resetTilt(state.tilted);
    if (target) applyTilt(target, evt);
    state.tilted = target;

    const button = evt.target?.closest?.('.btn');
    if (button) applyMagnet(button, evt);
  });
}

function releaseMagnet(event) {
  const button = event.target?.closest?.('.btn');
  if (!button) return;
  if (event.relatedTarget && button.contains(event.relatedTarget)) return;
  button.style.removeProperty('--mx');
  button.style.removeProperty('--my');
}

function spawnRipple(event) {
  if (!state.enabled || !state.fine || isLite() || event.pointerType === 'touch') return;
  if (event.button !== undefined && event.button !== 0) return;
  const trigger = event.target?.closest?.('.btn, .chip, .icon-btn, .qa, .shelf__arrow, .hero__nav, .hero__dot, .mood-tile');
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const ring = document.createElement('span');
  ring.className = 'fx-ripple';
  ring.style.left = `${event.clientX}px`;
  ring.style.top = `${event.clientY}px`;
  ring.style.setProperty('--ripple-scale', String(clamp(Math.max(rect.width, rect.height) / 6, 6, 22)));
  document.body.appendChild(ring);
  ring.addEventListener('animationend', () => ring.remove(), { once: true });
}

/* ------------------------------------------------------------------ */
/* Scroll                                                              */
/* ------------------------------------------------------------------ */

function onScroll() {
  if (state.scrollRaf) return;
  state.scrollRaf = requestAnimationFrame(() => {
    state.scrollRaf = 0;
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const progress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
    const bar = document.getElementById('fxProgress');
    if (bar) bar.style.transform = `scaleX(${progress.toFixed(4)})`;

    const slides = document.querySelector('.hero__slides');
    if (slides) {
      if (isLite()) {
        if (slides.style.transform) slides.style.transform = '';
      } else {
        slides.style.transform = `translate3d(0, ${clamp(window.scrollY * 0.14, 0, 140).toFixed(1)}px, 0)`;
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/* Route sweep + rings                                                 */
/* ------------------------------------------------------------------ */

function fireWipe() {
  const wipe = document.getElementById('fxWipe');
  if (!wipe) return;
  wipe.classList.remove('is-firing');
  /* Force a reflow so the animation can restart on consecutive routes. */
  void wipe.offsetWidth;
  wipe.classList.add('is-firing');
}

let wipeTimer = 0;
function scheduleWipe() {
  window.clearTimeout(wipeTimer);
  wipeTimer = window.setTimeout(fireWipe, 40);
}

function animateRings(root = document) {
  root.querySelectorAll('.score-ring').forEach((ring) => {
    if (ring.dataset.scored === '1') return;
    const target = Number(ring.style.getPropertyValue('--score')) || 0;
    ring.dataset.scored = '1';
    ring.style.setProperty('--score', '0');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => ring.style.setProperty('--score', String(target)));
    });
  });
}

/* ------------------------------------------------------------------ */
/* Refresh                                                             */
/* ------------------------------------------------------------------ */

function paint() {
  if (!state.enabled) return;
  state.mutations?.disconnect();
  try {
    tagMotion(document);
    splitHeading(document.querySelector('.hero__title'));
    splitHeading(document.querySelector('.detail-title'));
    splitHeading(document.querySelector('.spotlight__title'));
    animateRings(document);
    onScroll();
  } finally {
    const app = document.getElementById('app');
    if (app && state.mutations) {
      state.mutations.observe(app, { childList: true, subtree: true });
    }
  }
}

function schedulePaint() {
  window.clearTimeout(state.schedule);
  state.schedule = window.setTimeout(paint, 90);
}

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */

export function initMotion() {
  const root = document.documentElement;
  if (!state.enabled) {
    root.removeAttribute('data-motion');
    return;
  }

  root.setAttribute('data-motion', 'on');
  if (state.fine) root.setAttribute('data-pointer', 'fine');

  if ('IntersectionObserver' in window) {
    state.revealed = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        state.revealed.unobserve(entry.target);
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
  }

  const app = document.getElementById('app');
  if (app && 'MutationObserver' in window) {
    state.mutations = new MutationObserver(() => schedulePaint());
    state.mutations.observe(app, { childList: true, subtree: true });
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', spawnRipple, { passive: true });
  window.addEventListener('pointerout', releaseMagnet, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  mqReduce.addEventListener?.('change', (event) => {
    state.enabled = !event.matches;
    if (state.enabled) {
      root.setAttribute('data-motion', 'on');
      paint();
      scheduleWipe();
    } else {
      root.removeAttribute('data-motion');
      root.removeAttribute('data-pointer');
    }
  });

  mqFine.addEventListener?.('change', (event) => {
    state.fine = event.matches;
    if (state.fine) root.setAttribute('data-pointer', 'fine');
    else root.removeAttribute('data-pointer');
  });

  paint();
}

/** Called by the router after every page paint. */
export function refreshMotion({ wipe = true } = {}) {
  paint();
  if (wipe && state.enabled) scheduleWipe();
}

export default { initMotion, refreshMotion, tagMotion };
