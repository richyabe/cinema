/* CINEMORA — catalogue browsing (movies, series, anime, genres) */

import { api } from '../api.js';
import { GENRES, genreBySlug } from '../collections.js';
import { posterGrid, skeletonGrid, emptyState, svgIcon } from '../components.js';
import { router } from '../router.js';
import { escapeHtml, plural } from '../utils.js';

const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'A–Z' },
];

const select = (name, label, options, value) => `
  <label class="select-wrap">
    <span class="sr-only">${escapeHtml(label)}</span>
    <select data-filter="${name}" aria-label="${escapeHtml(label)}">
      ${options.map((opt) => `<option value="${escapeHtml(opt.value)}" ${String(opt.value) === String(value) ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
    </select>
    ${svgIcon('right')}
  </label>`;

function filterBar(state, filters) {
  const active = [state.genreId, state.year, state.language, state.country, state.minRating].filter(Boolean).length;
  return `
    <div class="filter-bar" role="group" aria-label="Filter catalogue">
      ${select('genreId', 'Genre', [{ value: '', label: 'All genres' }, ...GENRES.map((g) => ({ value: state.type === 'tv' ? g.tvId : g.movieId, label: g.name }))], state.genreId)}
      ${select('year', 'Release year', [{ value: '', label: 'Any year' }, ...filters.years], state.year)}
      ${select('language', 'Language', [{ value: '', label: 'Any language' }, ...filters.languages], state.language)}
      ${select('country', 'Country', [{ value: '', label: 'Any country' }, ...filters.countries], state.country)}
      ${select('sort', 'Sort by', SORTS, state.sort)}
      ${active ? `<button class="chip is-active filter-clear" type="button" data-clear-filters>Clear ${active}</button>` : ''}
      <span class="filter-count" id="browseCount">Loading…</span>
    </div>`;
}

export function makeBrowsePage(config = {}) {
  return {
    async render(ctx) {
      const genreDef = config.genreSlug ? genreBySlug(config.genreSlug) : null;
      const requestedType = ctx.query.type || config.type || 'movie';
      const type = requestedType === 'tv' ? 'tv' : requestedType === 'all' ? 'all' : 'movie';
      const anime = Boolean(config.anime);
      const filters = await api.filters().catch(() => ({ languages: [], countries: [], years: [] }));

      const state = {
        type,
        anime,
        genreId: ctx.query.genre || (genreDef ? String(type === 'tv' ? genreDef.tvId : genreDef.movieId) : ''),
        genreName: genreDef?.name || '',
        year: ctx.query.year || '',
        language: ctx.query.language || '',
        country: ctx.query.country || '',
        minRating: ctx.query.minRating || '',
        sort: ctx.query.sort || 'popular',
        query: ctx.query.q || '',
      };

      const heading = genreDef ? genreDef.name
        : anime ? 'Anime'
          : config.kind === 'tv' ? 'TV Series'
            : config.kind === 'movies' ? 'Movies' : 'Browse the catalogue';

      const sub = genreDef ? genreDef.blurb
        : anime ? 'Japan’s boldest storytelling — hand-drawn worlds, serialised epics and quiet masterpieces.'
          : config.kind === 'tv' ? 'Seasons, episodes and long-form stories that earn their runtime.'
            : config.kind === 'movies' ? 'Every film in the catalogue, filtered your way.'
              : 'Search the whole catalogue by genre, year, language, country and rating.';

      const bandStyle = genreDef ? `style="--band:${genreDef.bg}"` : '';

      const html = `
        <div class="shell">
          <header class="page-head ${genreDef ? 'page-head--band' : ''}" ${bandStyle}>
            <span class="eyebrow">${genreDef ? 'Genre' : anime ? 'Collection' : 'Catalogue'}</span>
            <h1>${escapeHtml(heading)}</h1>
            <p>${escapeHtml(sub)}</p>
            ${(genreDef || anime) ? `
              <div class="tabs" style="margin-top:.6rem" role="tablist">
                ${[['movie', 'Films'], ['tv', 'Series']].map(([value, label]) => `
                  <button type="button" role="tab" data-browse-type="${value}" class="${type === value ? 'is-active' : ''}" aria-selected="${type === value}">${label}</button>`).join('')}
              </div>` : ''}
          </header>

          ${filterBar(state, filters)}

          <div class="page-body" style="margin-top:1.4rem">
            <div id="browseResults">${skeletonGrid(12)}</div>
            <div class="load-more-wrap" id="loadMoreWrap" hidden>
              <button class="btn btn-ghost" type="button" data-load-more>Load more</button>
              <p class="tiny muted" id="loadMoreNote"></p>
            </div>
          </div>
        </div>`;

      return {
        title: `${heading} — CINEMORA`,
        html,
        mount(root) {
          const results = root.querySelector('#browseResults');
          const wrap = root.querySelector('#loadMoreWrap');
          const note = root.querySelector('#loadMoreNote');
          const countEl = root.querySelector('#browseCount');
          let page = 1;
          let totalPages = 1;
          let total = 0;
          let loading = false;

          const queryFor = () => ({
            type: state.type,
            anime: state.anime,
            genreId: state.genreId,
            genreName: state.genreName,
            year: state.year,
            language: state.language,
            country: state.country,
            minRating: state.minRating,
            sort: state.sort,
            query: state.query,
          });

          const paintCount = (items) => {
            countEl.textContent = `${plural(total || items.length, 'title')}`;
          };

          const loadPage = async (append) => {
            if (loading) return;
            loading = true;
            const button = wrap.querySelector('[data-load-more]');
            if (button && append) {
              button.disabled = true;
              button.textContent = 'Loading…';
            }
            try {
              const data = await api.browse({ ...queryFor(), page });
              total = data.totalResults;
              totalPages = data.totalPages;
              const items = data.items || [];
              if (!append) {
                results.innerHTML = items.length
                  ? `<div class="poster-grid">${posterGrid(items)}</div>`
                  : emptyState({
                    iconName: 'sliders',
                    title: 'No titles match those filters',
                    copy: 'Try widening the year range, choosing any language, or clearing the filters entirely.',
                    actions: '<button class="btn btn-primary btn-sm" type="button" data-clear-filters>Clear filters</button>',
                  });
              } else if (items.length) {
                results.querySelector('.poster-grid')?.insertAdjacentHTML('beforeend', posterGrid(items));
              }
              paintCount(items);
              wrap.hidden = page >= totalPages || !items.length;
              if (!wrap.hidden) {
                note.textContent = `Page ${page} of ${Math.min(totalPages, 500)}`;
                if (button) {
                  button.disabled = false;
                  button.textContent = 'Load more';
                }
              }
            } catch (err) {
              console.error('[CINEMORA] browse failed', err);
              if (!append) {
                results.innerHTML = emptyState({
                  iconName: 'close',
                  title: 'Could not load the catalogue',
                  copy: err?.status === 401
                    ? 'TMDB rejected the credentials. Open settings to supply a valid read token or switch to the sample catalogue.'
                    : 'The data source did not answer. Check your connection and try again.',
                  actions: '<button class="btn btn-primary btn-sm" type="button" data-open-settings>Open settings</button>',
                });
              }
            } finally {
              loading = false;
            }
          };

          loadPage(false);

          wrap.addEventListener('click', (event) => {
            if (!event.target.closest('[data-load-more]')) return;
            page += 1;
            loadPage(true);
          });

          root.addEventListener('change', (event) => {
            const field = event.target.closest('[data-filter]');
            if (!field) return;
            const name = field.getAttribute('data-filter');
            state[name] = field.value;
            if (name === 'genreId') {
              const match = GENRES.find((g) => String(state.type === 'tv' ? g.tvId : g.movieId) === String(field.value));
              state.genreName = match?.name || '';
            }
            syncUrl();
          });

          root.addEventListener('click', (event) => {
            const typeBtn = event.target.closest('[data-browse-type]');
            if (typeBtn) {
              state.type = typeBtn.getAttribute('data-browse-type');
              if (genreDef) state.genreId = String(state.type === 'tv' ? genreDef.tvId : genreDef.movieId);
              syncUrl();
              return;
            }
            if (event.target.closest('[data-clear-filters]')) {
              state.genreId = '';
              state.genreName = '';
              state.year = '';
              state.language = '';
              state.country = '';
              state.minRating = '';
              state.sort = 'popular';
              syncUrl();
            }
          });

          function syncUrl() {
            const params = new URLSearchParams();
            if (!config.type && state.type !== 'movie') params.set('type', state.type);
            if (config.type && state.type !== config.type) params.set('type', state.type);
            if (state.genreId) params.set('genre', state.genreId);
            if (state.genreName) params.set('genreName', state.genreName);
            if (state.year) params.set('year', state.year);
            if (state.language) params.set('language', state.language);
            if (state.country) params.set('country', state.country);
            if (state.minRating) params.set('minRating', state.minRating);
            if (state.sort && state.sort !== 'popular') params.set('sort', state.sort);
            if (state.query) params.set('q', state.query);
            const url = params.toString() ? `${ctx.path}?${params}` : ctx.path;
            router.navigate(`#${url}`, { replace: true });
          }
        },
      };
    },
  };
}

export const moviesPage = makeBrowsePage({ type: 'movie', kind: 'movies' });
export const tvPage = makeBrowsePage({ type: 'tv', kind: 'tv' });
export const animePage = makeBrowsePage({ type: 'all', kind: 'anime', anime: true });
export const genrePage = {
  async render(ctx) {
    const def = genreBySlug(ctx.params.slug);
    if (!def) {
      return {
        title: 'Genre not found — CINEMORA',
        html: `<div class="shell">${emptyState({ iconName: 'grid', title: 'Unknown genre', copy: 'That genre does not exist in this catalogue.', actions: '<a class="btn btn-primary btn-sm" href="#/genres">All genres</a>' })}</div>`,
        mount: () => {},
      };
    }
    return makeBrowsePage({ genreSlug: def.slug, kind: 'genre' }).render(ctx);
  },
};
