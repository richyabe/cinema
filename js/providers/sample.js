/* CINEMORA — sample provider (bundled catalogue, no API key required) */

import { LANGUAGES, CONFIG } from '../config.js';
import { slugify } from '../utils.js';

let DATA = null;
let movieIndex = new Map();
let personIndex = new Map();

const isAnime = (t) =>
  (t.genres || []).some((g) => g.name === 'Animation') &&
  (t.language === 'ja' || (t.countries || []).some((c) => /japan/i.test(c)));

function normalise(raw) {
  const type = raw.type;
  const item = {
    ...raw,
    key: `${type}-${raw.id}`,
    genreNames: (raw.genres || []).map((g) => g.name),
    cast: (raw.cast || []).map((c) => (typeof c === 'string' ? { name: c } : c)),
    votes: raw.votes || null,
    isAnime: isAnime(raw),
  };
  item.mediaLabel = type === 'tv' ? 'Series' : 'Film';
  if (type === 'tv' && item.seasons) {
    item.seasonCount = item.seasons.length;
    item.episodeCount = item.seasons.reduce((n, s) => n + (s.episodes?.length || 0), 0);
  }
  return item;
}

async function load() {
  if (DATA) return DATA;
  const mod = await import('../data/sample.js');
  const catalogue = mod.SAMPLE_CATALOGUE;
  DATA = {
    movies: (catalogue.movies || []).map(normalise),
    series: (catalogue.series || []).map(normalise),
    generatedAt: catalogue.generatedAt,
  };
  DATA.all = [...DATA.movies, ...DATA.series];
  movieIndex = new Map(DATA.all.map((t) => [String(t.id), t]));
  buildPeople();
  return DATA;
}

function buildPeople() {
  personIndex = new Map();
  for (const title of DATA.all) {
    const add = (name, role) => {
      if (!name) return;
      const key = slugify(name);
      if (!personIndex.has(key)) personIndex.set(key, { key, name, titles: [], roles: new Set() });
      const person = personIndex.get(key);
      person.roles.add(role);
      if (!person.titles.some((t) => t.key === title.key)) person.titles.push(title);
    };
    (title.cast || []).slice(0, 8).forEach((c) => add(c.name, 'Act'));
    (title.director || []).forEach((name) => add(name, 'Directing'));
    (title.writers || []).forEach((name) => add(name, 'Writing'));
  }
}

const byPopularity = (a, b) => (b.popularity || 0) - (a.popularity || 0);
const byRating = (a, b) => (b.rating || 0) - (a.rating || 0);
const byNewest = (a, b) => String(b.releaseDate || b.year || '').localeCompare(String(a.releaseDate || a.year || ''));
const unique = (items) => {
  const seen = new Set();
  return items.filter((t) => {
    if (seen.has(t.key)) return false;
    seen.add(t.key);
    return true;
  });
};

function sortItems(items, sort) {
  const list = [...items];
  switch (sort) {
    case 'rating': return list.sort(byRating);
    case 'newest': return list.sort(byNewest);
    case 'oldest': return list.sort((a, b) => (a.year || 0) - (b.year || 0));
    case 'title': return list.sort((a, b) => a.title.localeCompare(b.title));
    default: return list.sort(byPopularity);
  }
}

function paginate(items, page = 1) {
  const pageSize = CONFIG.pageSize;
  const start = (Math.max(1, page) - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: Number(page) || 1,
    totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
    totalResults: items.length,
  };
}

function matchesFilters(t, { type, genre, genreId, genreName, year, language, country, anime }) {
  if (type && type !== 'all' && t.type !== type) return false;
  if (anime && !t.isAnime) return false;
  const wantedId = genreId || (/^\d+$/.test(String(genre || '')) ? genre : '');
  const wantedName = genreName || (genre && !/^\d+$/.test(String(genre)) ? genre : '');
  if (wantedId || wantedName) {
    const ids = (t.genres || []).map((g) => g.id);
    const names = (t.genres || []).map((g) => g.name.toLowerCase());
    const ok = (wantedId && ids.includes(Number(wantedId))) ||
      (wantedName && names.includes(String(wantedName).toLowerCase()));
    if (!ok) return false;
  }
  if (year) {
    if (String(year).endsWith('s')) {
      const decade = Number(String(year).slice(0, 4));
      if (!t.year || t.year < decade || t.year > decade + 9) return false;
    } else if (String(year) === '2020s+' ) {
      if (!t.year || t.year < 2020) return false;
    } else if (String(t.year) !== String(year)) return false;
  }
  if (language) {
    if (language === 'non-en') { if (t.language === 'en') return false; }
    else if (t.language !== language) return false;
  }
  if (country) {
    const list = (t.countries || []).map((c) => c.toLowerCase());
    if (!list.some((c) => c === String(country).toLowerCase())) return false;
  }
  return true;
}

const searchScore = (t, q) => {
  const title = t.title.toLowerCase();
  const query = q.toLowerCase();
  if (title === query) return 100;
  if (title.startsWith(query)) return 80;
  if (title.includes(query)) return 60;
  if ((t.originalTitle || '').toLowerCase().includes(query)) return 45;
  if ((t.director || []).join(' ').toLowerCase().includes(query)) return 25;
  if ((t.cast || []).map((c) => c.name).join(' ').toLowerCase().includes(query)) return 20;
  if ((t.overview || '').toLowerCase().includes(query)) return 8;
  return 0;
};

export const sampleProvider = {
  id: 'sample',
  label: 'Sample catalogue',
  isSample: true,

  async init() {
    await load();
    return true;
  },

  async meta() {
    return { generatedAt: DATA.generatedAt, movies: DATA.movies.length, series: DATA.series.length };
  },

  async hero() {
    await load();
    const pool = unique([...DATA.all].sort(byPopularity));
    return pool.filter((t) => t.backdropUrl && t.rating >= 7.6).slice(0, 6);
  },

  async trending() {
    await load();
    return unique([...DATA.all].sort((a, b) => (b.popularity * (b.rating || 1)) - (a.popularity * (a.rating || 1)))).slice(0, 20);
  },

  async popularMovies() {
    await load();
    return [...DATA.movies].sort(byPopularity).slice(0, 20);
  },

  async nowPlaying() {
    await load();
    return [...DATA.movies].sort(byNewest).slice(0, 20);
  },

  async topRated() {
    await load();
    return [...DATA.movies].filter((t) => (t.rating || 0) >= 7.5).sort(byRating).slice(0, 20);
  },

  async popularTV() {
    await load();
    return [...DATA.series].sort(byPopularity).slice(0, 20);
  },

  async anime() {
    await load();
    return unique([...DATA.all].filter((t) => t.isAnime).sort(byRating)).slice(0, 20);
  },

  async hiddenGems() {
    await load();
    const pool = [...DATA.movies].filter((t) => (t.rating || 0) >= 7.6);
    const cutoff = pool.map((t) => t.popularity || 0).sort((a, b) => a - b)[Math.floor(pool.length * 0.55)] ?? 0;
    const gems = pool.filter((t) => (t.popularity || 0) <= cutoff).sort(byRating);
    return unique([...gems, ...pool.filter((t) => (t.rating || 0) >= 8.1).sort(byRating)]).slice(0, 20);
  },

  async awardWinners() {
    await load();
    const won = [...DATA.all].filter((t) => /won .*(oscar|academy award|palme|bafta|golden globe)/i.test(t.awards || ''));
    const support = [...DATA.all].filter((t) => (t.rating || 0) >= 8.3).sort(byRating);
    return unique([...won.sort(byRating), ...support]).slice(0, 20);
  },

  async browse(params = {}) {
    await load();
    const page = Number(params.page) || 1;
    let items = DATA.all.filter((t) => matchesFilters(t, params));
    if (params.query) {
      items = items
        .map((t) => ({ t, s: searchScore(t, params.query) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .map((x) => x.t);
    }
    if (params.minRating) items = items.filter((t) => (t.rating || 0) >= Number(params.minRating));
    return paginate(sortItems(items, params.sort), page);
  },

  async search(query, page = 1) {
    await load();
    if (!query || !query.trim()) return { items: [], people: [], totalResults: 0, page: 1, totalPages: 1 };
    const q = query.trim();
    const scored = DATA.all
      .map((t) => ({ t, s: searchScore(t, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || (b.t.popularity || 0) - (a.t.popularity || 0))
      .map((x) => x.t);
    const people = [...personIndex.values()]
      .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.titles.length - a.titles.length)
      .slice(0, 6)
      .map((p) => ({ id: p.key, name: p.name, personUrl: null, role: [...p.roles][0] }));
    return { ...paginate(unique(scored), page), people };
  },

  async title(type, id) {
    await load();
    const key = `${type}-${id}`;
    return DATA.all.find((t) => t.key === key || String(t.id) === String(id) || t.imdbId === id) || null;
  },

  async similar(title, limit = 12) {
    await load();
    const names = new Set((title.genres || []).map((g) => g.name));
    return DATA.all
      .filter((t) => t.key !== title.key && (t.genres || []).some((g) => names.has(g.name)))
      .map((t) => ({
        t,
        score: (t.genres || []).filter((g) => names.has(g.name)).length * 3 + (t.type === title.type ? 1 : 0) + (t.rating || 0) / 10,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.t);
  },

  async related(title, limit = 12) {
    await load();
    const names = new Set((title.genres || []).map((g) => g.name));
    return DATA.all
      .filter((t) => t.key !== title.key && t.type === title.type && (t.genres || []).some((g) => names.has(g.name)) && Math.abs((t.year || 0) - (title.year || 0)) <= 15)
      .sort(byRating)
      .slice(0, limit);
  },

  async recommended(seed) {
    await load();
    if (!seed) return [];
    const names = new Set((seed.genres || []).map((g) => g.name));
    return DATA.all
      .filter((t) => t.key !== seed.key && (t.genres || []).some((g) => names.has(g.name)) && (t.rating || 0) >= 7.3)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 20);
  },

  async collection(collection) {
    await load();
    if (!collection.sample) return [];
    return sortItems(DATA.all.filter((t) => collection.sample(t)), 'rating').slice(0, 40);
  },

  async season(type, id, seasonNumber) {
    const title = await this.title(type, id);
    const season = (title?.seasons || []).find((s) => String(s.seasonNumber) === String(seasonNumber));
    return season?.episodes || [];
  },

  async person(id) {
    await load();
    const person = personIndex.get(id) || personIndex.get(slugify(id));
    if (!person) return null;
    return {
      id: person.key,
      name: person.name,
      photoUrl: null,
      roles: [...person.roles],
      biography: null,
      titles: person.titles.sort((a, b) => (b.rating || 0) - (a.rating || 0)),
    };
  },

  async personSearch(query) {
    await load();
    const q = query.toLowerCase();
    return [...personIndex.values()]
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((p) => ({ id: p.key, name: p.name, role: [...p.roles][0] }));
  },

  async filters() {
    await load();
    const languages = [...new Set(DATA.all.map((t) => t.language).filter(Boolean))]
      .map((code) => ({ value: code, label: LANGUAGES[code] || code.toUpperCase(), count: DATA.all.filter((t) => t.language === code).length }))
      .sort((a, b) => b.count - a.count);
    const countries = [...new Set(DATA.all.flatMap((t) => t.countries || []))]
      .map((name) => ({ value: name, label: name, count: DATA.all.filter((t) => (t.countries || []).includes(name)).length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 40);
    const yearSet = new Set(DATA.all.map((t) => t.year).filter(Boolean));
    const years = [];
    for (let decade = Math.floor(Math.max(...yearSet) / 10) * 10; decade >= 1920; decade -= 10) {
      years.push({ value: `${decade}s`, label: `${decade}s` });
    }
    return { languages, countries, years };
  },

  async poolForRandom() {
    await load();
    return DATA.all.filter((t) => (t.rating || 0) >= 7.2);
  },
};
