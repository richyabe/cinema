/* CINEMORA — LocalStorage preferences: watchlist, favourites, recently viewed, settings */

import { CONFIG } from './config.js';

const EMPTY = { watchlist: [], favourites: [], recent: [], settings: { token: '', region: 'US' }, searches: [] };

let state = load();
const listeners = new Set();

/* Plain clone: structuredClone() is missing on iOS Safari before 15.4. */
function fresh() {
  return {
    watchlist: [],
    favourites: [],
    recent: [],
    searches: [],
    settings: { ...EMPTY.settings },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) return fresh();
    const parsed = JSON.parse(raw);
    return {
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
      favourites: Array.isArray(parsed.favourites) ? parsed.favourites : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent : [],
      searches: Array.isArray(parsed.searches) ? parsed.searches : [],
      settings: { ...EMPTY.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return fresh();
  }
}

function persist(area) {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
  } catch {
    /* storage full or disabled — preferences stay in memory for this session */
  }
  listeners.forEach((fn) => {
    try { fn(area, state); } catch (err) { console.error(err); }
  });
}

const snapshot = (title) => ({
  key: title.key,
  id: title.id,
  type: title.type,
  title: title.title,
  year: title.year || (title.releaseDate ? Number(String(title.releaseDate).slice(0, 4)) : null),
  posterUrl: title.posterUrl || null,
  rating: title.rating || null,
  genres: (title.genres || [])
    .map((g) => (typeof g === 'string' ? g : g?.name))
    .filter(Boolean)
    .slice(0, 3),
  ts: Date.now(),
});

const has = (list, key) => list.some((item) => item.key === key);

export const store = {
  get watchlist() { return state.watchlist; },
  get favourites() { return state.favourites; },
  get recent() { return state.recent; },
  get searches() { return state.searches; },
  get settings() { return state.settings; },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  count() {
    return state.watchlist.length;
  },

  inWatchlist(key) { return has(state.watchlist, key); },
  inFavourites(key) { return has(state.favourites, key); },

  toggleWatchlist(title) {
    const added = !has(state.watchlist, title.key);
    state.watchlist = added
      ? [snapshot(title), ...state.watchlist].slice(0, 500)
      : state.watchlist.filter((item) => item.key !== title.key);
    persist('watchlist');
    return added;
  },

  toggleFavourite(title) {
    const added = !has(state.favourites, title.key);
    state.favourites = added
      ? [snapshot(title), ...state.favourites].slice(0, 500)
      : state.favourites.filter((item) => item.key !== title.key);
    persist('favourites');
    return added;
  },

  remove(area, key) {
    state[area] = state[area].filter((item) => item.key !== key);
    persist(area);
  },

  clear(area) {
    state[area] = [];
    persist(area);
  },

  addRecent(title) {
    if (!title?.key) return;
    state.recent = [snapshot(title), ...state.recent.filter((item) => item.key !== title.key)].slice(0, 30);
    persist('recent');
  },

  addSearch(term) {
    const clean = term.trim();
    if (clean.length < 2) return;
    state.searches = [clean, ...state.searches.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    persist('searches');
  },

  saveSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    persist('settings');
  },

  /** Used by "Continue exploring" and recommendation seeds. */
  seedTitle() {
    return state.favourites[0] || state.watchlist[0] || state.recent[0] || null;
  },
};

export const STORAGE_AREAS = { watchlist: 'watchlist', favourites: 'favourites', recent: 'recent' };
