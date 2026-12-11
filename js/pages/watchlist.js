/* CINEMORA — personal watchlist, favourites and history (LocalStorage) */

import { store } from '../store.js';
import { remember } from '../registry.js';
import { emptyState, svgIcon, posterGrid } from '../components.js';
import { escapeHtml, plural } from '../utils.js';

const TABS = [
  { value: 'watchlist', label: 'Watchlist', empty: 'Your watchlist is empty', copy: 'Tap the + on any poster and it lands here. Stored in this browser only — no account needed.' },
  { value: 'favourites', label: 'Favourites', empty: 'No favourites yet', copy: 'Favourites are the films you would defend in an argument. Mark a few with the heart.' },
  { value: 'recent', label: 'Recently viewed', empty: 'Nothing viewed yet', copy: 'Every title you open is remembered here so you can pick the thread back up.' },
];

export const watchlistPage = {
  async render(ctx) {
    const active = TABS.some((t) => t.value === ctx.query.tab) ? ctx.query.tab : 'watchlist';
    const tab = TABS.find((t) => t.value === active);
    const items = store[active] || [];
    remember(items);

    const counts = TABS.map((t) => store[t.value]?.length || 0);

    const html = `
      <div class="shell">
        <header class="page-head">
          <span class="eyebrow">Your library</span>
          <h1>My <span class="accent">watchlist</span></h1>
          <p>Everything is stored locally on this device. Clear it whenever you like.</p>
          <div class="page-head__meta">
            ${TABS.map((t, i) => `<span class="chip chip--static">${plural(counts[i], t.label.replace(/s$/, ''))}</span>`).join('')}
          </div>
        </header>

        <div class="watch-toolbar">
          <div class="tabs" role="tablist">
            ${TABS.map((t) => `<button type="button" role="tab" aria-selected="${t.value === active}" data-watch-tab="${t.value}" class="${t.value === active ? 'is-active' : ''}">${t.label}</button>`).join('')}
          </div>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm" type="button" data-action="random">${svgIcon('sparkle')} Random pick</button>
            ${items.length ? `<button class="btn btn-quiet btn-sm" type="button" data-clear-area="${active}">${svgIcon('trash')} Clear ${tab.label.toLowerCase()}</button>` : ''}
          </div>
        </div>

        <div id="watchPanel">
          ${items.length ? `
            <div class="saved-list">
              ${items.map((item) => `
                <div class="saved-row">
                  <a href="#/${item.type}/${item.id}" aria-label="${escapeHtml(item.title)}">
                    ${item.posterUrl
                      ? `<img src="${escapeHtml(item.posterUrl)}" alt="" loading="lazy" decoding="async" />`
                      : `<span class="search-hit__ph" style="width:58px;height:87px">${escapeHtml((item.title || '?')[0])}</span>`}
                  </a>
                  <div>
                    <a class="saved-row__title" href="#/${item.type}/${item.id}">${escapeHtml(item.title)}</a>
                    <div class="saved-row__meta">
                      ${item.year ? `<span>${item.year}</span>` : ''}
                      <span>${item.type === 'tv' ? 'Series' : 'Film'}</span>
                      ${item.rating ? `<span class="rating-inline">${svgIcon('star')}${Number(item.rating).toFixed(1)}</span>` : ''}
                      ${(item.genres || []).slice(0, 2).map((g) => `<span>${escapeHtml(g)}</span>`).join('')}
                    </div>
                  </div>
                  <div class="saved-row__actions">
                    <a class="icon-btn" href="#/${item.type}/${item.id}" aria-label="Open ${escapeHtml(item.title)}" title="Open">
                      ${svgIcon('play')}
                    </a>
                    <button class="icon-btn" type="button" data-action="remove-saved" data-area="${active}" data-key="${escapeHtml(item.key)}" aria-label="Remove ${escapeHtml(item.title)}" title="Remove">
                      ${svgIcon('trash')}
                    </button>
                  </div>
                </div>`).join('')}
            </div>` : emptyState({
              iconName: active === 'recent' ? 'clock' : active === 'favourites' ? 'heart' : 'plus',
              title: tab.empty,
              copy: tab.copy,
              actions: `<a class="btn btn-primary btn-sm" href="#/movies">Browse films</a><a class="btn btn-ghost btn-sm" href="#/discover">Discover something</a>`,
            })}
        </div>

        ${items.length ? `
          <section class="section">
            <div class="page-section-title"><h2>At a glance</h2><span class="result-count">${plural(items.length, 'title')}</span></div>
            <div class="poster-grid">${posterGrid(items.map((item) => ({ ...item, genreNames: item.genres || [] })))}</div>
          </section>` : ''}
      </div>`;

    return {
      title: 'My watchlist — CINEMORA',
      html,
      mount(root) {
        root.querySelectorAll('[data-watch-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-watch-tab');
            window.location.hash = `#/watchlist${tabName === 'watchlist' ? '' : `?tab=${tabName}`}`;
          });
        });
      },
    };
  },
};

export default watchlistPage;
