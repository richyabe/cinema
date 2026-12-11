/**
 * CINEMORA — sample catalogue builder.
 *
 * The live platform reads TMDB (see js/api/tmdb.js). To keep the experience
 * beautiful before a TMDB token is configured, the app ships with a small
 * offline sample catalogue built by this script from Cinemeta's public
 * metadata addon (posters/backdrops served from images.metahub.space).
 *
 * Usage:  node scripts/build-sample-data.mjs
 * Output: js/data/sample.js
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const CINEMETA = 'https://v3-cinemeta.strem.io';
const IMG = 'https://images.metahub.space';

/* ------------------------------------------------------------------ */
/* Curated selection: [title, year, language?]                        */
/* ------------------------------------------------------------------ */
const MOVIES = [
  // Blockbuster / modern canon
  ['Inception', 2010], ['Interstellar', 2014], ['The Dark Knight', 2008],
  ['Oppenheimer', 2023], ['Dune', 2021], ['Dune: Part Two', 2024],
  ['Blade Runner 2049', 2017], ['Arrival', 2016], ['Mad Max: Fury Road', 2015],
  ['The Matrix', 1999], ['Parasite', 2019, 'ko'], ['Everything Everywhere All at Once', 2022],
  ['Whiplash', 2014], ['La La Land', 2016], ['The Grand Budapest Hotel', 2014],
  ['Pulp Fiction', 1994], ['Fight Club', 1999], ['Se7en', 1995], ['Zodiac', 2007],
  ['Gone Girl', 2014], ['Prisoners', 2013], ['Sicario', 2015],
  ['No Country for Old Men', 2007], ['The Shawshank Redemption', 1994],
  ['The Godfather', 1972], ['Goodfellas', 1990], ['The Departed', 2006], ['Heat', 1995],
  ['The Silence of the Lambs', 1991], ['The Prestige', 2006], ['Memento', 2000],
  ['Seven', 1995],
  ['Shutter Island', 2010], ['The Wolf of Wall Street', 2013], ['Good Will Hunting', 1997],
  ['Dead Poets Society', 1989], ['The Sixth Sense', 1999], ['The Usual Suspects', 1995],
  ['L.A. Confidential', 1997], ['The Big Lebowski', 1998], ['Knives Out', 2019],
  ['The Social Network', 2010], ['Moneyball', 2011], ['The Big Short', 2015],
  ['Spotlight', 2015], ['12 Angry Men', 1957], ['Rear Window', 1954], ['Vertigo', 1958],
  ['Psycho', 1960], ['Casablanca', 1942], ['Singin\' in the Rain', 1952],
  ['Some Like It Hot', 1959], ['Modern Times', 1936], ['Metropolis', 1927],
  ['Citizen Kane', 1941], ['8½', 1963, 'it'], ['The Seventh Seal', 1957, 'sv'],
  ['Persona', 1966, 'sv'], ['Stalker', 1979, 'ru'], ['The Tree of Life', 2011],
  ['Apocalypse Now', 1979], ['Full Metal Jacket', 1987],
  ['Once Upon a Time in the West', 1968, 'it'], ['The Good, the Bad and the Ugly', 1966, 'it'],
  ['There Will Be Blood', 2007], ['The Master', 2012], ['Nocturnal Animals', 2016],
  ['Unforgiven', 1992], ['Gladiator', 2000], ['Braveheart', 1995],
  ['Saving Private Ryan', 1998], ['Dunkirk', 2017], ['1917', 2019],
  ['Inglourious Basterds', 2009], ['Django Unchained', 2012],
  ['Once Upon a Time in Hollywood', 2019], ['Reservoir Dogs', 1992], ['Kill Bill: Vol. 1', 2003],
  ['The Green Mile', 1999], ['Forrest Gump', 1994], ['The Truman Show', 1998],
  ['Eternal Sunshine of the Spotless Mind', 2004], ['Her', 2013],
  ['Lost in Translation', 2003], ['Before Sunrise', 1995], ['Before Sunset', 2004],
  ['(500) Days of Summer', 2009], ['Pride & Prejudice', 2005], ['Little Women', 2019],
  ['Call Me by Your Name', 2017, 'en'], ['Moonlight', 2016], ['Manchester by the Sea', 2016],
  ['Marriage Story', 2019], ['Schindler\'s List', 1993], ['Birdman', 2014],
  ['The Shape of Water', 2017], ['Green Book', 2018], ['Nomadland', 2020],
  ['12 Years a Slave', 2013], ['Amadeus', 1984], ['One Flew Over the Cuckoo\'s Nest', 1975],
  ['Rain Man', 1988], ['The Artist', 2011, 'fr'], ['CODA', 2021],
  // Horror / thriller
  ['Get Out', 2017], ['Hereditary', 2018], ['The Witch', 2015], ['Midsommar', 2019],
  ['It Follows', 2014], ['A Quiet Place', 2018], ['The Conjuring', 2013],
  ['Alien', 1979], ['The Thing', 1982], ['Jaws', 1975], ['The Shining', 1980],
  ['2001: A Space Odyssey', 1968], ['Aliens', 1986], ['Terminator 2: Judgment Day', 1991],
  ['Jurassic Park', 1993], ['Back to the Future', 1985], ['Raiders of the Lost Ark', 1981],
  ['Star Wars', 1977], ['The Empire Strikes Back', 1980],
  ['The Lord of the Rings: The Fellowship of the Ring', 2001],
  ['The Lord of the Rings: The Return of the King', 2003],
  ['Harry Potter and the Prisoner of Azkaban', 2004],
  // Animation & anime
  ['Spirited Away', 2001, 'ja'], ['Princess Mononoke', 1997, 'ja'],
  ['Your Name.', 2016, 'ja'], ['Akira', 1988, 'ja'], ['Grave of the Fireflies', 1988, 'ja'],
  ['Perfect Blue', 1997, 'ja'], ['The Boy and the Heron', 2023, 'ja'],
  ['Toy Story', 1995], ['Coco', 2017], ['Inside Out', 2015], ['WALL·E', 2008], ['Up', 2009],
  ['Spider-Man: Into the Spider-Verse', 2018], ['The Incredibles', 2004],
  ['Ratatouille', 2007], ['Shrek', 2001], ['How to Train Your Dragon', 2010],
  // World cinema
  ['Amélie', 2001, 'fr'], ['City of God', 2002, 'pt'], ['The Intouchables', 2011, 'fr'],
  ['Pan\'s Labyrinth', 2006, 'es'], ['Rashomon', 1950, 'ja'], ['Seven Samurai', 1954, 'ja'],
  ['Yojimbo', 1961, 'ja'], ['In the Mood for Love', 2000, 'cn'], ['Chungking Express', 1994, 'cn'],
  ['Oldboy', 2003, 'ko'], ['Memories of Murder', 2003, 'ko'], ['The Handmaiden', 2016, 'ko'],
  ['Train to Busan', 2016, 'ko'], ['RRR', 2022, 'te'], ['3 Idiots', 2009, 'hi'],
  ['Dangal', 2016, 'hi'], ['Lagaan', 2001, 'hi'], ['The Lunchbox', 2013, 'hi'],
  ['Roma', 2018, 'es'], ['Y Tu Mamá También', 2001, 'es'], ['The Lives of Others', 2006, 'de'],
  ['Cinema Paradiso', 1988, 'it'], ['La Haine', 1995, 'fr'],
  ['Portrait of a Lady on Fire', 2019, 'fr'], ['The Great Beauty', 2013, 'it'],
  ['A Separation', 2011, 'fa'], ['The Secret in Their Eyes', 2009, 'es'],
  // Action / crime / heist
  ['Drive', 2011], ['Nightcrawler', 2014], ['Baby Driver', 2017], ['John Wick', 2014],
  ['Mission: Impossible - Fallout', 2018], ['Top Gun: Maverick', 2022], ['Skyfall', 2012],
  ['Casino Royale', 2006], ['The Bourne Identity', 2002], ['Heat', 1995],
  ['The Nice Guys', 2016], ['Paddington 2', 2017], ['Hot Fuzz', 2007],
  ['Shaun of the Dead', 2004], ['Groundhog Day', 1993],
  ['Monty Python and the Holy Grail', 1975], ['When Harry Met Sally...', 1989],
  ['Notting Hill', 1999], ['About Time', 2013],
  // Documentary
  ['Free Solo', 2018], ['Jiro Dreams of Sushi', 2011, 'ja'], ['Man on Wire', 2008],
  ['13th', 2016], ['My Octopus Teacher', 2020], ['Senna', 2010, 'pt'],
  ['The Act of Killing', 2012, 'id'], ['Apollo 11', 2019], ['Fire of Love', 2022],
];

const SERIES = [
  ['Breaking Bad', 2008], ['Better Call Saul', 2015], ['The Sopranos', 1999],
  ['The Wire', 2002], ['Game of Thrones', 2011], ['Succession', 2018],
  ['Chernobyl', 2019], ['True Detective', 2014], ['Fargo', 2014], ['Dark', 2017, 'de'],
  ['Stranger Things', 2016], ['The Crown', 2016], ['Peaky Blinders', 2013],
  ['Mad Men', 2007], ['The Office', 2005], ['Brooklyn Nine-Nine', 2013],
  ['Ted Lasso', 2020], ['Severance', 2022], ['The Bear', 2022], ['Money Heist', 2017, 'es'],
  ['Squid Game', 2021, 'ko'], ['Arcane', 2021], ['Rick and Morty', 2013],
  ['BoJack Horseman', 2014], ['Black Mirror', 2011], ['The Last of Us', 2023],
  ['Shōgun', 2024], ['House of the Dragon', 2022], ['The Boys', 2019], ['Andor', 2022],
  ['Sherlock', 2010], ['Twin Peaks', 1990], ['Lost', 2004], ['Westworld', 2016],
  // Anime series
  ['Attack on Titan', 2013, 'ja'], ['Death Note', 2006, 'ja'],
  ['Fullmetal Alchemist: Brotherhood', 2009, 'ja'], ['Demon Slayer: Kimetsu no Yaiba', 2019, 'ja'],
  ['Jujutsu Kaisen', 2020, 'ja'], ['Cowboy Bebop', 1998, 'ja'],
  ['Neon Genesis Evangelion', 1995, 'ja'], ['Vinland Saga', 2019, 'ja'],
  ['One Punch Man', 2015, 'ja'], ['Cyberpunk: Edgerunners', 2022, 'ja'],
];

/* ------------------------------------------------------------------ */
/* Genre mapping (Cinemeta display names -> TMDB genre ids/names)     */
/* ------------------------------------------------------------------ */
const GENRES = {
  Action: [28, 'Action'], Adventure: [12, 'Adventure'], Animation: [16, 'Animation'],
  Anime: [16, 'Animation'], Biography: [18, 'Drama'], Comedy: [35, 'Comedy'],
  Crime: [80, 'Crime'], Documentary: [99, 'Documentary'], Drama: [18, 'Drama'],
  Family: [10751, 'Family'], Fantasy: [14, 'Fantasy'], History: [36, 'History'],
  Horror: [27, 'Horror'], Music: [10402, 'Music'], Musical: [10402, 'Music'],
  Mystery: [9648, 'Mystery'], Romance: [10749, 'Romance'], 'Sci-Fi': [878, 'Science Fiction'],
  Short: [18, 'Drama'], Sport: [18, 'Drama'], Thriller: [53, 'Thriller'],
  War: [10752, 'War'], Western: [37, 'Western'], 'Talk-Show': [18, 'Drama'],
  'Reality-TV': [18, 'Drama'], 'Game-Show': [18, 'Drama'], News: [99, 'Documentary'],
};

const TV_GENRES = {
  ...GENRES,
  'Action & Adventure': [10759, 'Action & Adventure'],
  'Sci-Fi & Fantasy': [10765, 'Sci-Fi & Fantasy'],
  Kids: [10762, 'Kids'], War: [10768, 'War & Politics'],
};

const COUNTRY_LANG = [
  [/japan/i, 'ja'], [/korea/i, 'ko'], [/france/i, 'fr'], [/india/i, 'hi'],
  [/italy/i, 'it'], [/spain/i, 'es'], [/germany/i, 'de'], [/brazil/i, 'pt'],
  [/china|hong kong|taiwan/i, 'cn'], [/denmark/i, 'da'], [/sweden/i, 'sv'],
  [/russia|soviet/i, 'ru'], [/argentina|mexico|chile|colombia/i, 'es'],
  [/poland/i, 'pl'], [/iran/i, 'fa'], [/turkey/i, 'tr'], [/thailand/i, 'th'],
  [/indonesia/i, 'id'], [/finland/i, 'fi'], [/norway/i, 'no'], [/netherlands/i, 'nl'],
];

const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Cinemora/1.0 (sample data builder)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === tries - 1) throw err;
      await sleep(400 * (i + 1));
    }
  }
}

async function findTitle(title, year, type) {
  const queries = [title];
  if (title.includes('&')) queries.push(title.replace(/&/g, 'and'));
  for (const q of queries) {
    try {
      const data = await getJson(`${CINEMETA}/catalog/${type}/top/search=${encodeURIComponent(q)}.json`);
      const metas = data?.metas || [];
      if (!metas.length) continue;
      const scored = metas.map((m) => {
        let score = 0;
        if (norm(m.name) === norm(title)) score += 10;
        else if (norm(m.name).includes(norm(title)) || norm(title).includes(norm(m.name))) score += 5;
        const y = parseInt(String(m.year || m.releaseInfo || '').slice(0, 4), 10);
        if (y === year) score += 6;
        else if (Math.abs(y - year) <= 1) score += 3;
        return { m, score, y };
      }).sort((a, b) => b.score - a.score);
      if (scored[0].score >= 6) return scored[0].m;
    } catch { /* try next query */ }
  }
  return null;
}

function normaliseGenres(list, isTv) {
  const map = isTv ? TV_GENRES : GENRES;
  const ids = new Map();
  for (const raw of list || []) {
    const hit = map[raw] || GENRES[raw];
    if (hit) ids.set(hit[0], hit[1]);
  }
  return [...ids.entries()].map(([id, name]) => ({ id, name }));
}

function pickLanguage(countries, explicit) {
  if (explicit) return explicit;
  for (const [re, lang] of COUNTRY_LANG) {
    if (re.test(countries)) return lang;
  }
  return 'en';
}

function cleanText(s, max = 620) {
  if (!s) return '';
  const text = String(s).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max).replace(/[\s,.;:-]+\S*$/, '')}…` : text;
}

function buildMovie(m, lang) {
  const imdb = m.imdb_id || m.id;
  const genres = normaliseGenres(m.genres || m.genre, false);
  const countries = String(m.country || '').split(',').map((c) => c.trim()).filter(Boolean);
  const language = pickLanguage(m.country || '', lang);
  const trailer = (m.trailers || m.trailerStreams || []).find((t) => t.source || t.ytId);
  return {
    id: Number(m.moviedb_id) || imdb,
    imdbId: imdb,
    type: 'movie',
    title: m.name,
    year: parseInt(String(m.year || m.releaseInfo || '').slice(0, 4), 10) || null,
    releaseDate: (m.released || '').slice(0, 10) || null,
    overview: cleanText(m.description),
    posterUrl: `${IMG}/poster/medium/${imdb}/img`,
    backdropUrl: `${IMG}/background/large/${imdb}/img`,
    logoUrl: `${IMG}/logo/medium/${imdb}/img`,
    rating: parseFloat(m.imdbRating) || null,
    votes: null,
    runtime: parseInt(m.runtime, 10) || null,
    genres,
    language,
    countries,
    director: m.director || [],
    writers: m.writer || [],
    cast: (m.cast || []).slice(0, 10).map((name) => ({ name })),
    trailerKey: trailer ? (trailer.source || trailer.ytId) : null,
    awards: m.awards || null,
    popularity: Math.round((m.popularity || 0) * 100) / 100,
  };
}

function buildSeries(m, lang) {
  const imdb = m.imdb_id || m.id;
  const genres = normaliseGenres(m.genres || m.genre, true);
  const countries = String(m.country || '').split(',').map((c) => c.trim()).filter(Boolean);
  const language = pickLanguage(m.country || '', lang);
  const seasonMap = new Map();
  for (const v of m.videos || []) {
    const sn = Number(v.season) || 1;
    if (sn < 1 || sn > 4) continue;
    if (!seasonMap.has(sn)) seasonMap.set(sn, []);
    seasonMap.get(sn).push({
      episodeNumber: Number(v.number) || seasonMap.get(sn).length + 1,
      name: v.name || `Episode ${v.number}`,
      overview: cleanText(v.overview || '', 320),
      airDate: (v.firstAired || '').slice(0, 10) || null,
      rating: parseFloat(v.rating) || null,
    });
  }
  const seasons = [...seasonMap.entries()].sort((a, b) => a[0] - b[0]).map(([sn, eps]) => ({
    seasonNumber: sn,
    name: `Season ${sn}`,
    episodeCount: eps.length,
    episodes: eps.sort((a, b) => a.episodeNumber - b.episodeNumber).slice(0, 16),
  }));
  const trailer = (m.trailers || []).find((t) => t.source);
  const yearLabel = String(m.year || m.releaseInfo || '');
  return {
    id: Number(m.moviedb_id) || imdb,
    imdbId: imdb,
    type: 'tv',
    title: m.name,
    year: parseInt(yearLabel.slice(0, 4), 10) || null,
    lastYear: parseInt((yearLabel.split(/[–-]/)[1] || '').slice(0, 4), 10) || null,
    releaseDate: (m.released || '').slice(0, 10) || null,
    overview: cleanText(m.description),
    posterUrl: `${IMG}/poster/medium/${imdb}/img`,
    backdropUrl: `${IMG}/background/large/${imdb}/img`,
    logoUrl: `${IMG}/logo/medium/${imdb}/img`,
    rating: parseFloat(m.imdbRating) || null,
    votes: null,
    runtime: parseInt(m.runtime, 10) || null,
    genres,
    language,
    countries,
    director: m.director || [],
    writers: m.writer || [],
    cast: (m.cast || []).slice(0, 10).map((name) => ({ name })),
    trailerKey: trailer ? trailer.source : null,
    awards: m.awards || null,
    status: m.status || null,
    popularity: Math.round((m.popularity || 0) * 100) / 100,
    seasons,
    seasonCount: seasons.length,
    episodeCount: seasons.reduce((n, s) => n + s.episodes.length, 0),
  };
}

async function harvest(list, type) {
  const out = [];
  const failed = [];
  const queue = [...list];
  const workers = Array.from({ length: 5 }, async () => {
    while (queue.length) {
      const [title, year, lang] = queue.shift();
      try {
        const hit = await findTitle(title, year, type);
        if (!hit?.id) { failed.push(`${title} (${year}) — not found`); continue; }
        const meta = (await getJson(`${CINEMETA}/meta/${type}/${hit.id}.json`))?.meta;
        if (!meta) { failed.push(`${title} (${year}) — no meta`); continue; }
        const item = type === 'movie' ? buildMovie(meta, lang) : buildSeries(meta, lang);
        if (!item.overview) { failed.push(`${title} — no overview`); continue; }
        out.push(item);
        process.stdout.write('.');
      } catch (err) {
        failed.push(`${title} (${year}) — ${err.message}`);
      }
    }
  });
  await Promise.all(workers);
  return { out, failed };
}

const started = Date.now();
const movies = await harvest(MOVIES, 'movie');
const series = await harvest(SERIES, 'series');

const dedupe = (items) => {
  const seen = new Set();
  return items.filter((i) => {
    const k = `${i.type}-${i.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const payload = {
  generatedAt: new Date().toISOString().slice(0, 10),
  source: 'Cinemeta public metadata addon (IMDb ratings & artwork via images.metahub.space)',
  movies: dedupe(movies.out).sort((a, b) => b.popularity - a.popularity),
  series: dedupe(series.out).sort((a, b) => b.popularity - a.popularity),
};

const body = `/* CINEMORA — bundled sample catalogue.
 * Generated ${payload.generatedAt} from ${payload.source}.
 * Used only until a TMDB token is connected (see Settings → Data source).
 * Ratings shown here are IMDb ratings supplied by that addon, not TMDB.
 */
export const SAMPLE_CATALOGUE = ${JSON.stringify(payload)};

export default SAMPLE_CATALOGUE;
`;

await mkdir(dirname('js/data/sample.js'), { recursive: true });
await writeFile('js/data/sample.js', body, 'utf8');

console.log(`\n\nmovies: ${payload.movies.length}/${MOVIES.length}  series: ${payload.series.length}/${SERIES.length}`);
if (movies.failed.length) console.log('movie issues:\n  ' + movies.failed.join('\n  '));
if (series.failed.length) console.log('series issues:\n  ' + series.failed.join('\n  '));
console.log(`wrote js/data/sample.js (${(body.length / 1024).toFixed(0)} KB) in ${((Date.now() - started) / 1000).toFixed(0)}s`);
