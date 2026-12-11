z/* CINEMORA — curation: genres, collections, award lists, moods */

export const GENRES = [
  {
    slug: 'action', name: 'Action', movieId: 28, tvId: 10759,
    blurb: 'Adrenaline, choreography and controlled chaos.',
    bg: 'linear-gradient(150deg, #ff5b2e 0%, #7a1420 55%, #17070b 100%)',
  },
  {
    slug: 'adventure', name: 'Adventure', movieId: 12, tvId: 10759,
    blurb: 'Maps, quests and horizons worth crossing.',
    bg: 'linear-gradient(150deg, #ffb347 0%, #7a3d0c 55%, #1a1005 100%)',
  },
  {
    slug: 'comedy', name: 'Comedy', movieId: 35, tvId: 35,
    blurb: 'Timing, absurdity and the perfect punchline.',
    bg: 'linear-gradient(150deg, #ffe066 0%, #8a6a10 55%, #1c1706 100%)',
  },
  {
    slug: 'drama', name: 'Drama', movieId: 18, tvId: 18,
    blurb: 'Rooms, silences and everything left unsaid.',
    bg: 'linear-gradient(150deg, #8992ff 0%, #2c2f7a 55%, #0a0b1c 100%)',
  },
  {
    slug: 'horror', name: 'Horror', movieId: 27, tvId: 27,
    blurb: 'The dark that follows you home afterwards.',
    bg: 'linear-gradient(150deg, #b3273f 0%, #4a0a12 55%, #080407 100%)',
  },
  {
    slug: 'thriller', name: 'Thriller', movieId: 53, tvId: 9648,
    blurb: 'Tight wires, ticking clocks, held breath.',
    bg: 'linear-gradient(150deg, #4a8fa8 0%, #173039 55%, #070c0f 100%)',
  },
  {
    slug: 'romance', name: 'Romance', movieId: 10749, tvId: 10749,
    blurb: 'Longing, timing and the near-miss kiss.',
    bg: 'linear-gradient(150deg, #ff7aa2 0%, #6b1435 55%, #1a0710 100%)',
  },
  {
    slug: 'science-fiction', name: 'Science Fiction', movieId: 878, tvId: 10765,
    blurb: 'Tomorrow, engineered and interrogated.',
    bg: 'linear-gradient(150deg, #43e0ff 0%, #0e4a63 55%, #04121a 100%)',
  },
  {
    slug: 'fantasy', name: 'Fantasy', movieId: 14, tvId: 10765,
    blurb: 'Older magic, newer worlds.',
    bg: 'linear-gradient(150deg, #b28dff 0%, #3d2168 55%, #110a1e 100%)',
  },
  {
    slug: 'animation', name: 'Animation', movieId: 16, tvId: 16,
    blurb: 'Drawn frame by frame, felt for a lifetime.',
    bg: 'linear-gradient(150deg, #ff9f68 0%, #7a2d5a 55%, #1c0d1c 100%)',
  },
  {
    slug: 'documentary', name: 'Documentary', movieId: 99, tvId: 99,
    blurb: 'Real people, real stakes, no script.',
    bg: 'linear-gradient(150deg, #8fd694 0%, #24503a 55%, #07150f 100%)',
  },
  {
    slug: 'crime', name: 'Crime', movieId: 80, tvId: 80,
    blurb: 'Bad decisions with beautiful consequences.',
    bg: 'linear-gradient(150deg, #c9b8a3 0%, #4b3a2c 55%, #120d0a 100%)',
  },
  {
    slug: 'mystery', name: 'Mystery', movieId: 9648, tvId: 9648,
    blurb: 'Clues, rooms and unreliable narrators.',
    bg: 'linear-gradient(150deg, #6d5bd0 0%, #2b1e5c 55%, #0b0817 100%)',
  },
  {
    slug: 'anime', name: 'Anime', movieId: 16, tvId: 16, anime: true,
    blurb: 'Japan’s boldest storytelling, in every era.',
    bg: 'linear-gradient(150deg, #ff5c8a 0%, #5b1263 55%, #160820 100%)',
  },
];

export const genreBySlug = (slug) => GENRES.find((g) => g.slug === slug) || null;

/* ------------------------------------------------------------------------- */
/* Curated collections. `tmdb` drives the live provider, `sample` filters the */
/* bundled catalogue, `curated` covers editorial lists in live mode.          */
/* ------------------------------------------------------------------------- */

const has = (title, name) => (title.genres || []).some((g) => g.name === name);
const people = (title) => [...(title.director || []), ...(title.writers || [])].join(' ');

export const COLLECTIONS = [
  {
    id: 'mind-benders',
    title: 'Mind Benders',
    kicker: 'Reality, folded',
    blurb: 'Films that rearrange the furniture of your brain and leave the lights off.',
    colors: ['#ff2b4e', '#3b1d63'],
    tmdb: { with_genres: '878,9648', sort_by: 'vote_average.desc', 'vote_count.gte': 500, 'vote_average.gte': 7.2 },
    sample: (t) => (has(t, 'Science Fiction') || has(t, 'Mystery')) && (has(t, 'Thriller') || has(t, 'Mystery')) && t.rating >= 7.5,
  },
  {
    id: 'neo-noir',
    title: 'Neo-Noir Nights',
    kicker: 'Rain, neon, bad luck',
    blurb: 'Cynical detectives, sodium lights and moral fog. Watch after midnight.',
    colors: ['#4a8fa8', '#0b1a22'],
    tmdb: { with_genres: '80,53', sort_by: 'vote_average.desc', 'vote_count.gte': 700 },
    sample: (t) => (has(t, 'Crime') && has(t, 'Thriller')) || has(t, 'Mystery'),
  },
  {
    id: 'modern-horror',
    title: 'Modern Horror Renaissance',
    kicker: 'Post-2010 dread',
    blurb: 'Elevated horror that trades jump cuts for a slow, spreading cold.',
    colors: ['#b3273f', '#160408'],
    tmdb: { with_genres: '27', 'primary_release_date.gte': '2010-01-01', sort_by: 'vote_average.desc', 'vote_count.gte': 300 },
    sample: (t) => has(t, 'Horror') && (t.year || 0) >= 2010,
  },
  {
    id: 'anime-essentials',
    title: 'Anime Essentials',
    kicker: 'Start here',
    blurb: 'The gateway films and series that convert sceptics into devotees.',
    colors: ['#ff5c8a', '#2a0a3d'],
    tmdb: { with_genres: '16', with_original_language: 'ja', sort_by: 'vote_average.desc', 'vote_count.gte': 250 },
    sample: (t) => t.language === 'ja' && has(t, 'Animation'),
  },
  {
    id: 'ghibli',
    title: 'The Ghibli Feeling',
    kicker: 'Hand-drawn wonder',
    blurb: 'Warm light, quiet grief and food that looks better than most films.',
    colors: ['#8fd694', '#1a3524'],
    tmdb: { with_companies: '10342' },
    sample: (t) => has(t, 'Animation') && /miyazaki|takahata/i.test(people(t)),
  },
  {
    id: 'nolan',
    title: 'The Nolan Effect',
    kicker: 'Structural obsession',
    blurb: 'Time as a toy, sound as a weapon, exposition as a plot device.',
    colors: ['#7f9dff', '#101828'],
    tmdb: { with_people: '525', sort_by: 'primary_release_date.desc' },
    sample: (t) => /christopher nolan/i.test(people(t)),
  },
  {
    id: 'oscar-winners',
    title: 'Award Season',
    kicker: 'Trophies & speeches',
    blurb: 'Best Picture winners and festival darlings that actually hold up.',
    colors: ['#ffc247', '#3a2608'],
    tmdb: { sort_by: 'vote_average.desc', 'vote_count.gte': 6000, 'vote_average.gte': 8 },
    curated: [
      ['Oppenheimer', 2023], ['Parasite', 2019], ['Everything Everywhere All at Once', 2022],
      ['Moonlight', 2016], ['Spotlight', 2015], ['Birdman', 2014], ['12 Years a Slave', 2013],
      ['The Artist', 2011], ['The Departed', 2006], ['No Country for Old Men', 2007],
      ['The Lord of the Rings: The Return of the King', 2003], ['Gladiator', 2000],
      ['American Beauty', 1999], ['Schindler\'s List', 1993], ['The Silence of the Lambs', 1991],
      ['Rain Man', 1988], ['Amadeus', 1984], ['One Flew Over the Cuckoo\'s Nest', 1975],
      ['The Godfather', 1972], ['CODA', 2021],
    ],
    sample: (t) => /oscar|academy award/i.test(t.awards || ''),
  },
  {
    id: 'world-cinema',
    title: 'World Cinema Atlas',
    kicker: 'Beyond English',
    blurb: 'A passport in movie form: Korea, Japan, France, Brazil, Iran and beyond.',
    colors: ['#ff8f5b', '#2a1208'],
    tmdb: { with_original_language: 'ko', sort_by: 'vote_average.desc', 'vote_count.gte': 300 },
    curated: [
      ['Parasite', 2019], ['Oldboy', 2003], ['Memories of Murder', 2003], ['The Handmaiden', 2016],
      ['Spirited Away', 2001], ['Seven Samurai', 1954], ['In the Mood for Love', 2000],
      ['City of God', 2002], ['Amélie', 2001], ['The Intouchables', 2011], ['A Separation', 2011],
      ['Cinema Paradiso', 1988], ['La Haine', 1995], ['Portrait of a Lady on Fire', 2019],
      ['The Lives of Others', 2006], ['Pan\'s Labyrinth', 2006], ['Roma', 2018],
      ['RRR', 2022], ['Train to Busan', 2016], ['The Great Beauty', 2013],
    ],
    sample: (t) => t.language && t.language !== 'en',
  },
  {
    id: 'nineties',
    title: 'The 1990s Vault',
    kicker: 'Rewind',
    blurb: 'The decade that gave us indie grit, blockbuster perfection and CD soundtracks.',
    colors: ['#c9b8a3', '#241a12'],
    tmdb: { 'primary_release_date.gte': '1990-01-01', 'primary_release_date.lte': '1999-12-31', sort_by: 'vote_average.desc', 'vote_count.gte': 900 },
    sample: (t) => (t.year || 0) >= 1990 && (t.year || 0) <= 1999,
  },
  {
    id: 'slow-burn-romance',
    title: 'Slow Burn Romance',
    kicker: 'A glance, held',
    blurb: 'Longing stretched over two hours — worth every minute.',
    colors: ['#ff7aa2', '#2a0a18'],
    tmdb: { with_genres: '10749', sort_by: 'vote_average.desc', 'vote_count.gte': 500 },
    sample: (t) => has(t, 'Romance'),
  },
  {
    id: 'documentaries',
    title: 'Documentaries that Stay',
    kicker: 'Non-fiction',
    blurb: 'Obsession, justice, oceans and the people who refused to look away.',
    colors: ['#8fd694', '#0a1a12'],
    tmdb: { with_genres: '99', sort_by: 'vote_average.desc', 'vote_count.gte': 150 },
    sample: (t) => has(t, 'Documentary'),
  },
  {
    id: 'heist',
    title: 'Heists & Getaways',
    kicker: 'One last job',
    blurb: 'Crews assembled, plans explained, plans ruined. Pure genre pleasure.',
    colors: ['#ffc247', '#2a1d08'],
    tmdb: { with_genres: '80|28', sort_by: 'popularity.desc', 'vote_count.gte': 500 },
    sample: (t) => (has(t, 'Crime') || has(t, 'Action')) && (t.rating || 0) >= 7,
  },
];

export const collectionById = (id) => COLLECTIONS.find((c) => c.id === id) || null;

export const MOODS = [
  { label: 'Mind-bending', sub: 'Puzzle box films', dot: '#6d5bd0', href: '#/genre/science-fiction?sort=rating' },
  { label: 'Feel-good', sub: 'Comfort watch', dot: '#ffd166', href: '#/genre/comedy?sort=rating' },
  { label: 'Slow burn', sub: 'Let it build', dot: '#4a8fa8', href: '#/genre/thriller?sort=rating' },
  { label: 'Cry it out', sub: 'Bring tissues', dot: '#ff7aa2', href: '#/genre/drama?sort=rating' },
  { label: 'Adrenaline', sub: 'Grab the armrest', dot: '#ff5b2e', href: '#/genre/action?sort=rating' },
  { label: 'Spine-chilling', sub: 'Lights on, please', dot: '#b3273f', href: '#/genre/horror?sort=rating' },
  { label: 'True stories', sub: 'Non-fiction', dot: '#8fd694', href: '#/genre/documentary?sort=rating' },
  { label: 'Beyond English', sub: 'Subtitles on', dot: '#ff8f5b', href: '#/collection/world-cinema' },
];

/* Editorial anchor titles for live TMDB mode. */
export const CURATED_PEOPLE = [
  { name: 'Christopher Nolan', role: 'Director' },
  { name: 'Denis Villeneuve', role: 'Director' },
  { name: 'Greta Gerwig', role: 'Director' },
  { name: 'Bong Joon-ho', role: 'Director' },
  { name: 'Hayao Miyazaki', role: 'Director' },
  { name: 'Ari Aster', role: 'Director' },
  { name: 'Céline Sciamma', role: 'Director' },
  { name: 'Barry Jenkins', role: 'Director' },
  { name: 'Leonardo DiCaprio', role: 'Actor' },
  { name: 'Cate Blanchett', role: 'Actor' },
  { name: 'Song Kang-ho', role: 'Actor' },
  { name: 'Tilda Swinton', role: 'Actor' },
];
