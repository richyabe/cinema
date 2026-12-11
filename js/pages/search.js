/* CINEMORA — full search results */

import { api } from '../api.js';
import { store } from '../store.js';
import { posterGrid, emptyState, svgIcon, skeletonGrid } from '../components.js';
import { escapeHtml, plural, initials } from '../utils.js';

const SUGGESTIONS = ['Dune', 'Parasite', 'Ghibli', 'Nolan', 'Korean thriller', 'Anime', '1990s', 'Courtroom'];

export const searchPage = {
  async render(ctx) {
    const query = (ctx.query.q || '').trim();

    if (!query) {
      const html = `
        <div class="shell">
          <header class="page-head">
            <span class="eyebrow">Search</span>
            <h1>Look something up</h1>
            <p>Films, series, anime and the people who make them. Start typing or try one of these.</p>
            <div class="chip-row" style="margin-top:.6rem">
              ${SUGGESTIONS.map((s) => `<a class="chip" href="#/search?q=${encodeURIComponent(s)}">${escapeHtml(s)}</a>`).join('')}
            </div>
          </header>
          ${store.searches.length ? `
            <section class="section">
              <div class="page-section-title"><h2>Recent searches</h2></div>
              <div class="chip-row">
                ${store.searches.map((s) => `<a class="chip" href="#/search?q=${encodeURIComponent(s)}">${escapeHtml(s)}</a>`).join('')}
              </div>
            </section>` : ''}
        </div>`;
      return { title: 'Search — CINEMORA', html, mount: () => {} };
    }

    store.addSearch(query);

    const html = `
      <div class="shell">
        <header class="page-head search-page-head">
          <span class="eyebrow">Results</span>
          <h1>“<span class="search-query">${escapeHtml(query)}</span>”</h1>
          <div class="page-head__meta">
            <span class="result-count" id="searchCount">Searching…</span>
            <div class="tabs" role="tablist" id="searchTabs">
              <button type="button" class="is-active" data-search-type="all" aria-selected="true">All</button>
              <button type="button" data-search-type="movie" aria-selected="false">Films</button>
              <button type="button" data-search-type="tv" aria-selected="false">Series</button>
            </div>
          </div>
        </header>
        <div id="searchPeople" style="margin-bottom:1rem"></div>
        <div id="searchResults">${skeletonGrid(10)}</div>
        <div class="load-more-wrap" id="searchMoreWrap" hidden>
          <button class="btn btn-ghost" type="button" data-search-more>Load more results</button>
        </div>
      </div>`;

    return {
      title: `Search: ${query} — CINEMORA`,
      html,
      mount(root) {
        let items = [];
        let people = [];
        let filter = 'all';
        let page = 1;
        let totalPages = 1;
        let total = 0;
        const results = root.querySelector('#searchResults');
        const peopleBox = root.querySelector('#searchPeople');
        const count = root.querySelector('#searchCount');
        const moreWrap = root.querySelector('#searchMoreWrap');

        const paint = () => {
          const filtered = filter === 'all' ? items : items.filter((t) => t.type === filter);
          results.innerHTML = filtered.length
            ? `<div class="poster-grid">${posterGrid(filtered)}</div>`
            : emptyState({
              iconName: 'search',
              title: 'No titles for that filter',
              copy: items.length ? 'Try “All” to see everything this search returned.' : `Nothing in the catalogue matches “${query}”. Try a shorter query or browse by genre.`,
              actions: '<a class="btn btn-primary btn-sm" href="#/genres">Browse genres</a>',
            });
          count.textContent = `${plural(total || items.length, 'result')}${filter !== 'all' ? ` · ${filtered.length} shown` : ''}`;
        };

        const paintPeople = () => {
          if (!people.length) { peopleBox.innerHTML = ''; return; }
          peopleBox.innerHTML = `
            <div class="search-group">
              <p class="search-group__title">People</p>
              <div class="chip-row">
                ${people.map((p) => `
                  <a class="chip" href="#/person/${encodeURIComponent(p.id)}">
                    <span class="search-hit__ph" style="width:22px;height:22px;border-radius:50%;font-size:.6rem">${escapeHtml(initials(p.name))}</span>
                    ${escapeHtml(p.name)}
                  </a>`).join('')}
              </div>
            </div>`;
        };

        const load = async (append) => {
          try {
            const data = await api.search(query, page);
            items = append ? [...items, ...data.items] : data.items;
            people = data.people || [];
            total = data.totalResults;
            totalPages = data.totalPages;
            moreWrap.hidden = page >= totalPages;
            paint();
            paintPeople();
          } catch (err) {
            console.error(err);
            results.innerHTML = emptyState({
              iconName: 'close',
              title: 'Search failed',
              copy: 'The catalogue could not be reached. Try again in a moment.',
              actions: `<button class="btn btn-primary btn-sm" type="button" data-open-settings>Check settings</button>`,
            });
          }
        };

        load(false);

        root.querySelector('#searchTabs')?.addEventListener('click', (event) => {
          const btn = event.target.closest('[data-search-type]');
          if (!btn) return;
          filter = btn.getAttribute('data-search-type');
          root.querySelectorAll('[data-search-type]').forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', String(active));
          });
          paint();
        });

        moreWrap.addEventListener('click', () => {
          page += 1;
          load(true);
        });
      },
    };
  },
};

export default searchPage;
