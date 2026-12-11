/* CINEMORA — small shared helpers */

export const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const slugify = (value = '') =>
  String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const yearOf = (date) => {
  if (!date) return null;
  const m = String(date).match(/\d{4}/);
  return m ? Number(m[0]) : null;
};

export const formatRuntime = (minutes) => {
  const n = Number(minutes);
  if (!n || Number.isNaN(n)) return null;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return h ? `${h}h ${m ? `${m}m` : ''}`.trim() : `${m}m`;
};

export const formatDate = (value, opts = {}) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: opts.short ? 'short' : 'long', day: 'numeric' });
};

export const formatCount = (n) => {
  const num = Number(n) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${Math.round(num / 100) / 10}K`;
  return String(num);
};

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export const debounce = (fn, wait = 220) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
};

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

export const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const lockScroll = (locked) => {
  document.body.classList.toggle('no-scroll', locked);
};

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Deterministic pseudo-random index for "day of" features. */
export const dayIndex = (length, salt = '') => {
  if (!length) return 0;
  const now = new Date();
  const seed = `${now.getUTCFullYear()}-${now.getUTCMonth()}-${now.getUTCDate()}-${salt}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  return hash % length;
};

export const titleKey = (type, id) => `${type}-${id}`;

export const plural = (n, singular, pluralForm = `${singular}s`) => `${n} ${n === 1 ? singular : pluralForm}`;

/** Reading time style label used on synopsis blocks. */
export const wordsLabel = (text = '') => {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 200))} min read`;
};
