/* CINEMORA — provider facade
 * Chooses between the bundled sample catalogue and live TMDB, normalises the
 * shape the UI consumes and remembers titles for quick actions.
 */

import { CONFIG } from './config.js';
import { store } from './store.js';
import { remember } from './registry.js';
import { sampleProvider } from './providers/sample.js';
import { tmdbProvider } from './providers/tmdb.js';

const state = {
  provider: sampleProvider,
  mode: 'sample',
  note: '',
  ready: null,
};

const loaded = (fn) => api.init().then(fn).then(track);

const track = (value) => {
  if (Array.isArray(value)) remember(value);
  else if (value?.key) remember([value]);
  else if (Array.isArray(value?.items)) remember(value.items);
  return value;
};

async function probeProxy() {
  /* Never let a slow proxy keep the boot screen up forever. */
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 6000) : 0;
  try {
    const res = await fetch(`${CONFIG.tmdb.proxy}?path=${encodeURIComponent('/configuration')}`, {
      headers: { accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.images);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function chooseProvider() {
  const savedToken = (store.settings.token || '').trim();

  if (await probeProxy()) {
    try {
      await tmdbProvider.init({ proxy: true });
      return { provider: tmdbProvider, mode: 'tmdb', note: 'Live TMDB data via the site proxy.' };
    } catch (err) {
      console.warn('[CINEMORA] TMDB proxy unavailable:', err.message);
    }
  }

  if (savedToken) {
    try {
      await tmdbProvider.init({ proxy: false, userToken: savedToken });
      return { provider: tmdbProvider, mode: 'tmdb', note: 'Live TMDB data using your saved read token.' };
    } catch (err) {
      console.warn('[CINEMORA] TMDB token rejected:', err.message);
      return {
        provider: sampleProvider,
        mode: 'sample',
        note: 'Your TMDB token was rejected, so the bundled sample catalogue is being shown.',
      };
    }
  }

  await sampleProvider.init();
  return { provider: sampleProvider, mode: 'sample', note: 'Bundled sample catalogue.' };
}

export const api = {
  get mode() { return state.mode; },
  get isSample() { return state.mode !== 'tmdb'; },
  get note() { return state.note; },
  get providerLabel() { return state.mode === 'tmdb' ? 'TMDB live' : 'Sample catalogue'; },

  init() {
    if (!state.ready) {
      state.ready = chooseProvider().then((result) => {
        state.provider = result.provider;
        state.mode = result.mode;
        state.note = result.note;
        document.documentElement.dataset.source = result.mode;
        return result;
      });
    }
    return state.ready;
  },

  async reload() {
    state.ready = null;
    return this.init();
  },

  async saveToken(token) {
    store.saveSettings({ token: token.trim() });
    await this.reload();
    return this.mode;
  },

  async useSample() {
    store.saveSettings({ token: '' });
    await this.reload();
    return this.mode;
  },

  hero: () => loaded(() => state.provider.hero()),
  trending: () => loaded(() => state.provider.trending()),
  popularMovies: () => loaded(() => state.provider.popularMovies()),
  nowPlaying: () => loaded(() => state.provider.nowPlaying()),
  topRated: () => loaded(() => state.provider.topRated()),
  popularTV: () => loaded(() => state.provider.popularTV()),
  anime: () => loaded(() => state.provider.anime()),
  hiddenGems: () => loaded(() => state.provider.hiddenGems()),
  awardWinners: () => loaded(() => state.provider.awardWinners()),

  browse: (params) => loaded(() => state.provider.browse(params)),
  search: (query, page) => loaded(() => state.provider.search(query, page)),

  async title(type, id) {
    await this.init();
    const title = await state.provider.title(type, id);
    if (title) {
      remember([title]);
      if (title.similarItems) remember(title.similarItems);
      if (title.recommendationItems) remember(title.recommendationItems);
    }
    return title;
  },

  async similar(title, limit = 12) {
    await this.init();
    try {
      return track(await state.provider.similar(title, limit));
    } catch {
      return [];
    }
  },

  async related(title, limit = 12) {
    await this.init();
    try {
      return track(await state.provider.related(title, limit));
    } catch {
      return [];
    }
  },

  async recommended(seed) {
    await this.init();
    try {
      return track(await state.provider.recommended(seed));
    } catch {
      return [];
    }
  },

  async collection(collection) {
    await this.init();
    try {
      return track(await state.provider.collection(collection));
    } catch (err) {
      console.warn('[CINEMORA] collection failed', err);
      return [];
    }
  },

  async collectionPosters(collection, limit = 3) {
    await this.init();
    try {
      const posters = state.provider.collectionPosters
        ? await state.provider.collectionPosters(collection, limit)
        : (await state.provider.collection(collection)).map((t) => t.posterUrl).filter(Boolean);
      return (posters || []).filter(Boolean).slice(0, limit);
    } catch (err) {
      console.warn('[CINEMORA] collection posters failed', err);
      return [];
    }
  },

  async season(type, id, seasonNumber) {
    await this.init();
    try {
      return await state.provider.season(type, id, seasonNumber);
    } catch {
      return [];
    }
  },

  async person(id) {
    await this.init();
    return state.provider.person(id);
  },

  async personSearch(query) {
    await this.init();
    try {
      return await state.provider.personSearch(query);
    } catch {
      return [];
    }
  },

  async filters() {
    await this.init();
    try {
      return await state.provider.filters();
    } catch {
      return { languages: [], countries: [], years: [] };
    }
  },

  async randomRecord(pool) {
    await this.init();
    const list = pool || (await state.provider.poolForRandom());
    if (!list?.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  },

  async forYou() {
    await this.init();
    const seed = store.seedTitle();
    const remembered = seed ? await api.title(seed.type, seed.id).catch(() => null) : null;
    const items = remembered ? await api.recommended(remembered) : await api.topRated();
    return { seed: remembered || seed, items: items.slice(0, 20) };
  },

  telegramUrl(type, id) {
    return CONFIG.telegram.deepLink(type, id);
  },
};

export default api;
