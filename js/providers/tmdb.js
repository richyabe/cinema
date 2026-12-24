/* CINEMORA — live TMDB provider
 * All requests go either through the same-origin proxy (/api/tmdb, which holds
 * the token server-side) or — only if the visitor supplied their own read
 * token in Settings — straight to api.themoviedb.org.
 */

import { CONFIG, LANGUAGES } from '../config.js';
import { yearOf } from '../utils.js';

const cache = new Map();
let token = '';
let useProxy = false;
let genreMovies = new Map();
let genreTv = new Map();
let languageNames = new Map();
let countryNames = new Map();
let configuration = null;

class TmdbError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'TmdbError';
    this.status = status;
  }
}

const imgUrl = (path, size) => (path ? `${CONFIG.tmdb.image}/${size}${path}` : null);

function srcSet(path, sizes) {
  if (!path) return null;
  return sizes.map((s) => `${CONFIG.tmdb.image}/${s}${path} ${parseInt(s.replace(/\D/g, ''), 10)}w`).join(', ');
}

async function request(path, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  if (!query.has('language')) query.set('language', CONFIG.tmdb.language);

  const key = `${path}?${query.toString()}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;

  let url;
  const headers = { accept: 'application/json' };
  if (useProxy) {
    url = `${CONFIG.tmdb.proxy}?path=${encodeURIComponent(path)}&${query.toString()}`;
  } else {
    url = `${CONFIG.tmdb.base}${path}?${query.toString()}`;
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : 0;
  let res;
  try {
    res = await fetch(url, { headers, ...(controller ? { signal: controller.signal } : {}) });
  } catch (err) {
    throw new TmdbError(err?.name === 'AbortError' ? 'TMDB request timed out' : 'Could not reach TMDB', 0);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.status_message || ''; } catch { /* no body */ }
    throw new TmdbError(detail || `TMDB request failed (${res.status})`, res.status);
  }
  const data = await res.json();
  cache.set(key, { value: data, expires: Date.now() + CONFIG.cacheTTL });
  if (cache.size > 240) cache.delete(cache.keys().next().value);
  return data;
}

async function ensureGenres() {
  if (genreMovies.size && genreTv.size) return;
  const [movies, tv] = await Promise.all([
    request('/genre/movie/list'),
    request('/genre/tv/list'),
  ]);
  genreMovies = new Map((movies.genres || []).map((g) => [g.id, g.name]));
  genreTv = new Map((tv.genres || []).map((g) => [g.id, g.name]));
}

const genresFor = (item, type) => {
  const map = type === 'tv' ? genreTv : genreMovies;
  if (Array.isArray(item.genres) && item.genres.length) {
    return item.genres.map((g) => ({ id: g.id, name: g.name }));
  }
  return (item.genre_ids || []).map((id) => ({ id, name: map.get(id) || 'Drama' }));
};

function mapTitle(raw, fallbackType = 'movie') {
  const type = raw.media_type === 'tv' || raw.media_type === 'movie' ? raw.media_type : fallbackType;
  const genres = genresFor(raw, type);
  const releaseDate = raw.release_date || raw.first_air_date || null;
  return {
    key: `${type}-${raw.id}`,
    id: raw.id,
    type,
    title: raw.title || raw.name || raw.original_title || raw.original_name || 'Untitled',
    originalTitle: raw.original_title || raw.original_name || null,
    overview: raw.overview || '',
    year: yearOf(releaseDate),
    releaseDate,
    rating: raw.vote_average ? Math.round(raw.vote_average * 10) / 10 : null,
    votes: raw.vote_count || null,
    popularity: raw.popularity || 0,
    posterUrl: imgUrl(raw.poster_path, 'w500'),
    posterSrcSet: srcSet(raw.poster_path, ['w342', 'w500']),
    backdropUrl: imgUrl(raw.backdrop_path, 'w1280'),
    backdropSrcSet: srcSet(raw.backdrop_path, ['w780', 'w1280']),
    logoUrl: null,
    genres,
    genreNames: genres.map((g) => g.name),
    language: raw.original_language || null,
    countries: (raw.production_countries || raw.origin_country || []).map((c) => (typeof c === 'string' ? c : c.name)),
    runtime: raw.runtime || (raw.episode_run_time ? raw.episode_run_time[0] : null) || null,
    tagline: raw.tagline || null,
    status: raw.status || null,
    cast: [],
    director: [],
    writers: [],
    trailerKey: null,
    mediaLabel: type === 'tv' ? 'Series' : 'Film',
    isAnime: (raw.original_language === 'ja' && genres.some((g) => g.id === 16)) || false,
  };
}

function pickTrailer(videos = {}) {
  const list = (videos.results || []).filter((v) => v.site === 'YouTube');
  const trailer = list.find((v) => v.type === 'Trailer' && v.official) || list.find((v) => v.type === 'Trailer') || list.find((v) => v.type === 'Teaser');
  return trailer?.key || null;
}

function mapDetailMovie(raw) {
  const base = mapTitle(raw, 'movie');
  const credits = raw.credits || {};
  base.tagline = raw.tagline || null;
  base.runtime = raw.runtime || null;
  base.cast = (credits.cast || []).slice(0, 14).map((c) => ({
    name: c.name,
    character: c.character || null,
    personId: c.id,
    profileUrl: imgUrl(c.profile_path, 'w185'),
  }));
  base.director = (credits.crew || []).filter((c) => c.job === 'Director').map((c) => c.name);
  base.directors = (credits.crew || []).filter((c) => c.job === 'Director').map((c) => ({ name: c.name, personId: c.id, profileUrl: imgUrl(c.profile_path, 'w185') }));
  base.writers = [...new Set((credits.crew || []).filter((c) => ['Screenplay', 'Writer', 'Story', 'Novel'].includes(c.job)).map((c) => c.name))].slice(0, 4);
  base.trailerKey = pickTrailer(raw.videos);
  base.awards = null;
  base.facts = {
    budget: raw.budget || null,
    revenue: raw.revenue || null,
    companies: (raw.production_companies || []).map((c) => c.name).slice(0, 4),
    releaseDate: raw.release_date,
    originalLanguage: raw.original_language,
    votes: raw.vote_count,
    status: raw.status,
  };
  const logo = (raw.images?.logos || []).find((l) => l.iso_639_1 === 'en') || (raw.images?.logos || [])[0];
  base.logoUrl = logo ? imgUrl(logo.file_path, 'w500') : null;
  base.similarItems = (raw.similar?.results || []).map((r) => mapTitle(r, 'movie'));
  base.recommendationItems = (raw.recommendations?.results || []).map((r) => mapTitle(r, 'movie'));
  return base;
}

function mapDetailTv(raw) {
  const base = mapTitle(raw, 'tv');
  const credits = raw.credits || {};
  const aggregate = raw.aggregate_credits?.cast || [];
  const castSource = credits.cast?.length ? credits.cast : aggregate;
  base.tagline = raw.tagline || null;
  base.runtime = raw.episode_run_time?.[0] || raw.last_episode_to_air?.runtime || null;
  base.cast = castSource.slice(0, 14).map((c) => ({
    name: c.name,
    character: c.character || c.roles?.[0]?.character || null,
    personId: c.id,
    profileUrl: imgUrl(c.profile_path, 'w185'),
  }));
  base.director = (raw.created_by || []).map((c) => c.name);
  base.writers = (raw.created_by || []).map((c) => c.name);
  base.trailerKey = pickTrailer(raw.videos);
  base.status = raw.status || null;
  base.seasonCount = raw.number_of_seasons || 0;
  base.episodeCount = raw.number_of_episodes || 0;
  base.seasons = (raw.seasons || [])
    .filter((s) => s.season_number > 0)
    .map((s) => ({
      seasonNumber: s.season_number,
      name: s.name,
      episodeCount: s.episode_count,
      airDate: s.air_date,
      overview: s.overview,
      posterUrl: imgUrl(s.poster_path, 'w342'),
      episodes: [],
    }));
  base.facts = {
    firstAir: raw.first_air_date,
    lastAir: raw.last_air_date,
    networks: (raw.networks || []).map((n) => n.name),
    companies: (raw.production_companies || []).map((c) => c.name).slice(0, 4),
    originalLanguage: raw.original_language,
    votes: raw.vote_count,
    status: raw.status,
  };
  const logo = (raw.images?.logos || []).find((l) => l.iso_639_1 === 'en') || (raw.images?.logos || [])[0];
  base.logoUrl = logo ? imgUrl(logo.file_path, 'w500') : null;
  base.similarItems = (raw.similar?.results || []).map((r) => mapTitle(r, 'tv'));
  base.recommendationItems = (raw.recommendations?.results || []).map((r) => mapTitle(r, 'tv'));
  return base;
}

const depaginate = (data, type, page) => ({
  items: (data.results || []).filter((r) => r.media_type !== 'person').map((r) => mapTitle(r, type)),
  page: data.page || page || 1,
  totalPages: Math.min(data.total_pages || 1, 500),
  totalResults: data.total_results || 0,
});

const discoverSort = (sort, type) => {
  const tv = type === 'tv';
  switch (sort) {
    case 'rating': return { sort_by: 'vote_average.desc', 'vote_count.gte': 200 };
    case 'newest': return { sort_by: tv ? 'first_air_date.desc' : 'primary_release_date.desc' };
    case 'oldest': return { sort_by: tv ? 'first_air_date.asc' : 'primary_release_date.asc' };
    case 'title': return { sort_by: tv ? 'name.asc' : 'original_title.asc' };
    default: return { sort_by: 'popularity.desc' };
  }
};

async function discover(type, params = {}, page = 1) {
  await ensureGenres();
  const query = { page, include_adult: 'false', ...discoverSort(params.sort, type) };
  const genreId = params.genreId || params.genre;
  if (genreId) query.with_genres = genreId;
  if (params.anime) {
    query.with_genres = genreId || '16';
    query.with_original_language = 'ja';
  }
  if (params.year) {
    if (String(params.year).endsWith('s')) {
      const start = Number(String(params.year).slice(0, 4));
      if (type === 'tv') {
        query['first_air_date.gte'] = `${start}-01-01`;
        query['first_air_date.lte'] = `${start + 9}-12-31`;
      } else {
        query['primary_release_date.gte'] = `${start}-01-01`;
        query['primary_release_date.lte'] = `${start + 9}-12-31`;
      }
    } else if (type === 'tv') query.first_air_date_year = params.year;
    else query.primary_release_year = params.year;
  }
  if (params.language && params.language !== 'non-en') query.with_original_language = params.language;
  if (params.country) query.with_origin_country = params.country;
  if (params.minRating) query['vote_average.gte'] = params.minRating;
  const data = await request(`/discover/${type}`, query);
  return depaginate(data, type, page);
}

const titleSearchCache = new Map();

export const tmdbProvider = {
  id: 'tmdb',
  label: 'TMDB',
  isSample: false,

  get proxyMode() { return useProxy; },

  async init({ proxy = false, userToken = '' } = {}) {
    useProxy = proxy;
    token = userToken;
    cache.clear();
    configuration = await request('/configuration');
    await ensureGenres();
    const [langs, countries] = await Promise.all([
      request('/configuration/languages').catch(() => []),
      request('/configuration/countries').catch(() => []),
    ]);
    languageNames = new Map((langs || []).filter((l) => l.iso_639_1).map((l) => [l.iso_639_1, l.english_name || l.name]));
    countryNames = new Map((countries || []).map((c) => [c.iso_3166_1, c.english_name || c.name]));
    return true;
  },

  async hero() {
    const data = await request('/trending/all/week');
    return (data.results || [])
      .filter((r) => r.media_type !== 'person' && r.backdrop_path && r.overview)
      .slice(0, 6)
      .map((r) => mapTitle(r, r.media_type));
  },

  async trending() {
    await ensureGenres();
    return depaginate(await request('/trending/all/week'), 'movie').items;
  },

  async popularMovies() {
    await ensureGenres();
    return depaginate(await request('/movie/popular'), 'movie').items;
  },

  async nowPlaying() {
    await ensureGenres();
    const data = await request('/movie/now_playing', { region: CONFIG.tmdb.region });
    return depaginate(data, 'movie').items;
  },

  async topRated() {
    await ensureGenres();
    return depaginate(await request('/movie/top_rated'), 'movie').items;
  },

  async popularTV() {
    await ensureGenres();
    return depaginate(await request('/tv/popular'), 'tv').items;
  },

  async anime() {
    const [movies, shows] = await Promise.all([
      discover('movie', { genre: '16', anime: true, sort: 'rating' }),
      discover('tv', { genre: '16', anime: true, sort: 'rating' }),
    ]);
    return [...movies.items, ...shows.items].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 20);
  },

  async hiddenGems() {
    const data = await discover('movie', { sort: 'rating', minRating: 7.6 });
    return data.items.filter((t) => (t.votes || 0) < 6000 && (t.votes || 0) > 200).slice(0, 20);
  },

  async awardWinners() {
    const list = [
      ['Oppenheimer', 2023], ['Parasite', 2019], ['Everything Everywhere All at Once', 2022],
      ['Moonlight', 2016], ['Spotlight', 2015], ['Birdman', 2014], ['12 Years a Slave', 2013],
      ['The Departed', 2006], ['No Country for Old Men', 2007], ['Gladiator', 2000],
      ['Schindler\'s List', 1993], ['The Silence of the Lambs', 1991], ['Rain Man', 1988],
      ['Amadeus', 1984], ['One Flew Over the Cuckoo\'s Nest', 1975], ['The Godfather', 1972],
      ['The Lord of the Rings: The Return of the King', 2003], ['CODA', 2021], ['Nomadland', 2020],
    ];
    const found = await Promise.all(list.map(([title, year]) => this.findTitle(title, year)));
    return found.filter(Boolean);
  },

  async findTitle(title, year, type = 'movie') {
    const key = `${type}:${title}:${year}`;
    if (titleSearchCache.has(key)) return titleSearchCache.get(key);
    try {
      const data = await request(`/search/${type}`, { query: title, year, include_adult: 'false' });
      const hit = (data.results || []).find((r) => yearOf(r.release_date || r.first_air_date) === Number(year)) || data.results?.[0];
      const mapped = hit ? mapTitle(hit, type) : null;
      titleSearchCache.set(key, mapped);
      return mapped;
    } catch {
      titleSearchCache.set(key, null);
      return null;
    }
  },

  async browse(params = {}) {
    const type = params.type === 'tv' ? 'tv' : 'movie';
    if (params.query) {
      const data = await request(`/search/${type}`, { query: params.query, page: params.page || 1, include_adult: 'false' });
      return depaginate(data, type, params.page);
    }
    if (params.type === 'all') {
      const [movies, shows] = await Promise.all([
        discover('movie', params, params.page),
        discover('tv', params, params.page),
      ]);
      const merged = [...movies.items, ...shows.items].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      return { items: merged, page: movies.page, totalPages: Math.max(movies.totalPages, shows.totalPages), totalResults: movies.totalResults + shows.totalResults };
    }
    return discover(type, params, params.page);
  },

  async search(query, page = 1) {
    if (!query || !query.trim()) return { items: [], people: [], totalResults: 0, page: 1, totalPages: 1 };
    const data = await request('/search/multi', { query: query.trim(), page, include_adult: 'false' });
    await ensureGenres();
    const items = (data.results || [])
      .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
      .map((r) => mapTitle(r, r.media_type));
    const people = (data.results || [])
      .filter((r) => r.media_type === 'person')
      .slice(0, 6)
      .map((r) => ({
        id: r.id,
        name: r.name,
        role: r.known_for_department || 'Acting',
        profileUrl: imgUrl(r.profile_path, 'w185'),
      }));
    return { items, people, page: data.page || 1, totalPages: Math.min(data.total_pages || 1, 500), totalResults: data.total_results || 0 };
  },

  async title(type, id) {
    const path = type === 'tv' ? `/tv/${id}` : `/movie/${id}`;
    const append = 'credits,videos,recommendations,similar,images';
    const data = await request(path, { append_to_response: append });
    await ensureGenres();
    const mapped = type === 'tv' ? mapDetailTv(data) : mapDetailMovie(data);
    mapped.countries = (data.production_countries || []).map((c) => c.name);
    return mapped;
  },

  async similar(title, limit = 12) {
    if (title.similarItems?.length) return title.similarItems.slice(0, limit);
    const type = title.type === 'tv' ? 'tv' : 'movie';
    const data = await request(`/${type}/${title.id}/similar`, { page: 1 });
    return depaginate(data, type).items.slice(0, limit);
  },

  async related(title, limit = 12) {
    if (title.recommendationItems?.length) return title.recommendationItems.slice(0, limit);
    return this.similar(title, limit);
  },

  async recommended(seed) {
    if (!seed) return [];
    if (seed.recommendationItems?.length) return seed.recommendationItems.slice(0, 20);
    const type = seed.type;
    const genre = (seed.genres || [])[0]?.id;
    const data = await this.browse({ type, genre, sort: 'rating', page: 1 });
    return data.items.filter((t) => t.key !== seed.key).slice(0, 20);
  },

  async collection(collection) {
    if (collection.curated?.length) {
      const found = await Promise.all(collection.curated.map(([title, year]) => this.findTitle(title, year)));
      return found.filter(Boolean);
    }
    if (!collection.tmdb) return [];
    const data = await request('/discover/movie', { page: 1, include_adult: 'false', ...collection.tmdb });
    await ensureGenres();
    return depaginate(data, 'movie').items;
  },

  /* Light version for tile art: only fetch the first few posters. */
  async collectionPosters(collection, limit = 3) {
    if (collection.curated?.length) {
      const found = await Promise.all(collection.curated.slice(0, limit + 2).map(([title, year]) => this.findTitle(title, year)));
      return found.filter((t) => t?.posterUrl).slice(0, limit).map((t) => t.posterUrl.replace('/w500/', '/w342/'));
    }
    if (!collection.tmdb) return [];
    const data = await request('/discover/movie', { page: 1, include_adult: 'false', ...collection.tmdb });
    return (data.results || []).map((r) => imgUrl(r.poster_path, 'w342')).filter(Boolean).slice(0, limit);
  },

  async season(type, id, seasonNumber) {
    const data = await request(`/tv/${id}/season/${seasonNumber}`);
    return (data.episodes || []).map((e) => ({
      episodeNumber: e.episode_number,
      name: e.name,
      overview: e.overview,
      airDate: e.air_date,
      rating: e.vote_average ? Math.round(e.vote_average * 10) / 10 : null,
      runtime: e.runtime,
    }));
  },

  async person(id) {
    const data = await request(`/person/${id}`, { append_to_response: 'combined_credits' });
    const cast = (data.combined_credits?.cast || [])
      .filter((c) => c.poster_path || c.backdrop_path)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    const seen = new Set();
    const titles = [];
    for (const c of cast) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      titles.push(mapTitle(c, c.media_type === 'tv' ? 'tv' : 'movie'));
      if (titles.length >= 30) break;
    }
    return {
      id: data.id,
      name: data.name,
      photoUrl: imgUrl(data.profile_path, 'w500'),
      roles: [data.known_for_department || 'Acting'],
      biography: data.biography || null,
      birthday: data.birthday,
      placeOfBirth: data.place_of_birth,
      titles,
    };
  },

  async personSearch(query) {
    if (!query || query.length < 2) return [];
    const data = await request('/search/person', { query, include_adult: 'false' });
    return (data.results || []).slice(0, 8).map((p) => ({
      id: p.id,
      name: p.name,
      role: p.known_for_department || 'Acting',
      profileUrl: imgUrl(p.profile_path, 'w185'),
    }));
  },

  async filters() {
    const languages = [...languageNames.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const countries = [...countryNames.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const years = [];
    const current = new Date().getFullYear();
    for (let decade = Math.floor(current / 10) * 10; decade >= 1920; decade -= 10) {
      years.push({ value: `${decade}s`, label: `${decade}s` });
    }
    return { languages, countries, years };
  },

  async poolForRandom() {
    const [movies, shows] = await Promise.all([
      this.popularMovies().catch(() => []),
      this.popularTV().catch(() => []),
    ]);
    return [...movies, ...shows].filter((t) => (t.rating || 0) >= 6.5);
  },

  async meta() {
    return {
      generatedAt: new Date().toISOString().slice(0, 10),
      movies: (configuration?.images?.poster_sizes || []).length ? null : null,
      series: null,
    };
  },
};

export { TmdbError };
export const languageLabel = (code) => languageNames.get(code) || LANGUAGES[code] || (code ? code.toUpperCase() : 'Unknown');
