/* CINEMORA — runtime configuration */

export const CONFIG = {
  brand: 'CINEMORA',
  tagline: 'A cinematic home for movie lovers',

  /** Telegram delivery bot. Downloads are served only for licensed titles. */
  telegram: {
    bot: 'CinemoraBot',
    join: 'https://t.me/CinemoraBot',
    deepLink(type, id) {
      return `https://t.me/${this.bot}?start=${type === 'tv' ? 'series' : 'movie'}_${id}`;
    },
  },

  /** TMDB is the live metadata provider. The token is never bundled. */
  tmdb: {
    proxy: '/api/tmdb',
    base: 'https://api.themoviedb.org/3',
    image: 'https://image.tmdb.org/t/p',
    language: 'en-US',
    region: 'US',
  },

  storageKey: 'cinemora',
  heroInterval: 9000,
  pageSize: 30,
  cacheTTL: 5 * 60 * 1000,
};

export const LANGUAGES = {
  en: 'English', ja: 'Japanese', ko: 'Korean', fr: 'French', it: 'Italian',
  es: 'Spanish', de: 'German', pt: 'Portuguese', cn: 'Chinese', zh: 'Chinese',
  hi: 'Hindi', te: 'Telugu', ta: 'Tamil', sv: 'Swedish', ru: 'Russian',
  fa: 'Persian', id: 'Indonesian', da: 'Danish', pl: 'Polish', tr: 'Turkish',
  th: 'Thai', no: 'Norwegian', nl: 'Dutch', fi: 'Finnish', ar: 'Arabic',
  he: 'Hebrew', cs: 'Czech', hu: 'Hungarian', ro: 'Romanian', el: 'Greek',
  uk: 'Ukrainian', vi: 'Vietnamese', bn: 'Bengali', ml: 'Malayalam', xx: 'Other',
};
