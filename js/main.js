/* CINEMORA — application shell, global interactions, boot */

import { api } from './api.js';
import { store } from './store.js';
import { router } from './router.js';
import { CONFIG } from './config.js';
import { recall, remember } from './registry.js';
import {
  toast, openSettings, openLegal, openTrailer, openTelegram, openModal, closeModal,
  modalHead, updateArrows, svgIcon,
} from './components.js';
import { escapeHtml, debounce, lockScroll, initials, formatRuntime } from './utils.js';

import { homePage } from './pages/home.js';
import { moviesPage, tvPage, animePage, genrePage, makeBrowsePage } from './pages/browse.js';
import { detailPage } from './pages/detail.js';
import { genresPage } from './pages/genres.js';
import { collectionsPage, collectionPage } from './pages/collections.js';
import { discoverPage } from './pages/discover.js';
import { searchPage } from './pages/search.js';
import { watchlistPage } from './pages/watchlist.js';
import { personPage } from './pages/person.js';
import { notFoundPage } from './pages/notfound.js';
import { initMotion, refreshMotion } from './motion.js';

const overlay = () => document.getElementById('searchOverlay');
const searchInput = () => document.getElementById('searchInput');
const searchResults = () => document.getElementById('searchResults');

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */
function registerRoutes() {
  router
    .add('/', homePage.render)
    .add('/movies', moviesPage.render)
    .add('/tv', tvPage.render)
    .add('/anime', animePage.render)
    .add('/browse', makeBrowsePage({ kind: 'browse' }).render)
    .add('/genres', genresPage.render)
    .add('/genre/:slug', genrePage.render)
    .add('/collections', collectionsPage.render)
    .add('/collection/:id', collectionPage.render)
    .add('/discover', discoverPage.render)
    .add('/search', searchPage.render)
    .add('/watchlist', watchlistPage.render)
    .add('/movie/:id', detailPage.render, { type: 'movie' })
    .add('/tv/:id', detailPage.render, { type: 'tv' })
    .add('/person/:id', personPage.render)
    .setNotFound(notFoundPage.render);

  router.afterRender(() => {
    closeSearch({ silent: true });
    closeModal();
    closeMobileNav();
    refreshMotion();
  });
}

/* ------------------------------------------------------------------ */
/* Search overlay                                                      */
/* ------------------------------------------------------------------ */
const SEARCH_SUGGESTIONS = ['Inception', 'Parasite', 'Spirited Away', 'Breaking Bad', 'Nolan', 'Korean thriller', 'Anime', 'Documentary'];
let activeHit = -1;

const idleSearchHtml = () => {
  const recent = store.searches;
  return `
    <div class="search-group">
      <p class="search-group__title">Jump to</p>
      <div class="search-suggests">
        <a class="chip" href="#/movies">All movies</a>
        <a class="chip" href="#/tv">TV series</a>
        <a class="chip" href="#/anime">Anime</a>
        <a class="chip" href="#/genres">Genres</a>
        <a class="chip" href="#/collections">Collections</a>
        <a class="chip" href="#/watchlist">My watchlist</a>
      </div>
    </div>
    ${recent.length ? `
      <div class="search-group">
        <p class="search-group__title">Recent searches</p>
        <div class="search-suggests">${recent.map((s) => `<button class="chip" type="button" data-search-suggest="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}</div>
      </div>` : ''}
    <div class="search-group">
      <p class="search-group__title">Try</p>
      <div class="search-suggests">${SEARCH_SUGGESTIONS.map((s) => `<button class="chip" type="button" data-search-suggest="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}</div>
    </div>`;
};

const hitHtml = (item) => `
  <a class="search-hit" href="#/${item.type === 'tv' ? 'tv' : 'movie'}/${item.id}">
    ${item.posterUrl
      ? `<img src="${escapeHtml(item.posterUrl)}" alt="" loading="lazy" decoding="async" />`
      : `<span class="search-hit__ph">${escapeHtml(initials(item.title))}</span>`}
    <span class="search-hit__body">
      <span class="search-hit__title">${escapeHtml(item.title)}</span>
      <span class="search-hit__meta">
        ${item.year ? `<span>${item.year}</span>` : ''}
        <span class="badge badge--type">${item.type === 'tv' ? 'Series' : 'Film'}</span>
        ${item.rating ? `<span class="rating-inline">${svgIcon('star')}${Number(item.rating).toFixed(1)}</span>` : ''}
        ${(item.genreNames || []).slice(0, 1).map((g) => `<span>${escapeHtml(g)}</span>`).join('')}
      </span>
    </span>
    <span class="search-hit__go">↵</span>
  </a>`;

const personHitHtml = (person) => `
  <a class="search-hit" href="#/person/${encodeURIComponent(person.id)}">
    ${person.profileUrl
      ? `<img src="${escapeHtml(person.profileUrl)}" alt="" loading="lazy" decoding="async" />`
      : `<span class="search-hit__ph">${escapeHtml(initials(person.name))}</span>`}
    <span class="search-hit__body">
      <span class="search-hit__title">${escapeHtml(person.name)}</span>
      <span class="search-hit__meta">${escapeHtml(person.role || 'Person')}</span>
    </span>
  </a>`;

function paintHits(data, query) {
  const box = searchResults();
  if (!box) return;
  activeHit = -1;
  const items = (data.items || []).slice(0, 7);
  const people = (data.people || []).slice(0, 4);
  if (!items.length && !people.length) {
    box.innerHTML = `<div class="search-empty">No matches for “${escapeHtml(query)}”. Try a shorter query or <a href="#/genres" style="color:var(--accent-soft)">browse genres</a>.</div>`;
    return;
  }
  box.innerHTML = `
    ${items.length ? `<div class="search-group">
      <p class="search-group__title">Films &amp; series</p>
      ${items.map(hitHtml).join('')}
    </div>` : ''}
    ${people.length ? `<div class="search-group">
      <p class="search-group__title">People</p>
      ${people.map(personHitHtml).join('')}
    </div>` : ''}
    <div class="search-group">
      <a class="chip" href="#/search?q=${encodeURIComponent(query)}">See all results for “${escapeHtml(query)}” ${svgIcon('right')}</a>
    </div>`;
}

const runSearch = debounce(async (value) => {
  const query = value.trim();
  if (query.length < 2) {
    paintIdle();
    return;
  }
  const box = searchResults();
  if (box) box.innerHTML = '<div class="search-empty">Searching…</div>';
  try {
    const data = await api.search(query);
    paintHits(data, query);
  } catch {
    if (box) box.innerHTML = '<div class="search-empty">Search is unavailable right now.</div>';
  }
}, 220);

function paintIdle() {
  const box = searchResults();
  if (box) box.innerHTML = idleSearchHtml();
  activeHit = -1;
}

function openSearch(preset = '') {
  const el = overlay();
  const input = searchInput();
  if (!el || !input) return;
  el.hidden = false;
  lockScroll(true);
  input.value = preset;
  if (preset) runSearch(preset);
  else paintIdle();
  window.setTimeout(() => input.focus(), 40);
}

function closeSearch({ silent = false } = {}) {
  const el = overlay();
  if (!el) return;
  const wasOpen = !el.hidden;
  el.hidden = true;
  const input = searchInput();
  if (input) input.value = '';
  if (wasOpen && !silent) lockScroll(false);
}

function moveHit(delta) {
  const hits = [...document.querySelectorAll('#searchResults .search-hit')];
  if (!hits.length) return;
  hits[activeHit]?.classList.remove('is-active');
  activeHit = (activeHit + delta + hits.length) % hits.length;
  hits[activeHit].classList.add('is-active');
  hits[activeHit].scrollIntoView({ block: 'nearest' });
}

/* ------------------------------------------------------------------ */
/* Header, mobile nav, source chip                                     */
/* ------------------------------------------------------------------ */
function closeMobileNav() {
  const nav = document.getElementById('mobileNav');
  const btn = document.getElementById('menuBtn');
  if (nav) nav.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function updateSourceChip() {
  const label = document.getElementById('sourceLabel');
  const chip = document.getElementById('sourceBtn');
  if (label) label.textContent = api.isSample ? 'Sample' : 'TMDB';
  if (chip) chip.title = api.isSample ? 'Browsing the bundled sample catalogue — open settings to connect TMDB' : 'Live TMDB data';
}

function updateBadge() {
  const badge = document.getElementById('watchlistCount');
  const count = store.watchlist.length;
  if (!badge) return;
  badge.textContent = String(count);
  badge.hidden = count === 0;
}

function syncActionButtons(key) {
  const saved = store.inWatchlist(key);
  const fav = store.inFavourites(key);
  document.querySelectorAll(`[data-action="watchlist"][data-key="${key}"]`).forEach((btn) => {
    btn.classList.toggle('is-on', saved);
    btn.setAttribute('aria-pressed', String(saved));
    btn.querySelector('use')?.setAttribute('href', saved ? '#i-check' : '#i-plus');
    const label = btn.querySelector('.btn-label');
    if (label) label.textContent = saved ? 'In watchlist' : 'Watchlist';
  });
  document.querySelectorAll(`[data-action="favourite"][data-key="${key}"]`).forEach((btn) => {
    btn.classList.toggle('is-on', fav);
    btn.setAttribute('aria-pressed', String(fav));
    const label = btn.querySelector('.btn-label');
    if (label) label.textContent = fav ? 'Favourited' : 'Favourite';
  });
  updateBadge();
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */
async function shareTitle(title) {
  if (!title) return;
  const url = `${location.origin}${location.pathname}#/${title.type}/${title.id}`;
  const data = { title: `${title.title} — CINEMORA`, text: title.overview?.slice(0, 120) || '', url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch { /* fall through to clipboard */ }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied to clipboard.', 'share');
  } catch {
    toast('Copy this link: ' + url, 'share');
  }
}

async function showRandomPick() {
  const picked = await api.randomRecord().catch(() => null);
  if (!picked) {
    toast('Nothing available to pick right now.', 'sparkle');
    return;
  }
  remember([picked]);
  openModal(`
    ${modalHead('Tonight’s random pick')}
    <div class="random-stage" style="border-style:solid">
      ${picked.posterUrl ? `<img src="${escapeHtml(picked.posterUrl)}" alt="" loading="lazy" decoding="async" />` : ''}
      <div class="random-stage__body">
        <span class="random-stage__title">${escapeHtml(picked.title)}</span>
        <span class="random-stage__meta">${[picked.year, formatRuntime(picked.runtime), (picked.genreNames || []).slice(0, 2).join(' · '), picked.rating ? `${Number(picked.rating).toFixed(1)}/10` : ''].filter(Boolean).map(escapeHtml).join(' · ')}</span>
        <span class="random-stage__meta clamp-3">${escapeHtml(picked.overview || '')}</span>
      </div>
    </div>
    <div class="modal__actions">
      <a class="btn btn-primary" href="#/${picked.type}/${picked.id}" data-close-modal>Open details</a>
      <button class="btn btn-ghost" type="button" data-random-again>${svgIcon('sparkle')} Roll again</button>
      <button class="btn btn-quiet" type="button" data-close-modal>Close</button>
    </div>`);
}

function handleAction(action, key, dataset) {
  const title = key ? recall(key) : null;
  switch (action) {
    case 'trailer':
      openTrailer(title);
      break;
    case 'watchlist': {
      if (!title) return;
      const added = store.toggleWatchlist(title);
      syncActionButtons(key);
      toast(added ? `Added “${title.title}” to your watchlist.` : `Removed “${title.title}” from your watchlist.`, added ? 'check' : 'plus');
      break;
    }
    case 'favourite': {
      if (!title) return;
      const added = store.toggleFavourite(title);
      syncActionButtons(key);
      toast(added ? `Favourited “${title.title}”.` : `Removed “${title.title}” from favourites.`, 'heart');
      break;
    }
    case 'share':
      shareTitle(title);
      break;
    case 'telegram':
      if (title) openTelegram(title);
      break;
    case 'random':
      showRandomPick();
      break;
    case 'remove-saved': {
      const area = dataset.area;
      if (!area) return;
      store.remove(area, key);
      toast('Removed from this list.', 'trash');
      router.render();
      break;
    }
    default:
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Wiring                                                              */
/* ------------------------------------------------------------------ */
function wireShell() {
  const header = document.getElementById('siteHeader');
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  document.getElementById('searchBtn')?.addEventListener('click', () => openSearch());
  document.getElementById('searchClose')?.addEventListener('click', () => { closeSearch(); document.getElementById('searchBtn')?.focus(); });
  document.getElementById('sourceBtn')?.addEventListener('click', () => openSettings({ mode: api.mode, note: api.note }));

  document.getElementById('menuBtn')?.addEventListener('click', () => {
    const nav = document.getElementById('mobileNav');
    const btn = document.getElementById('menuBtn');
    if (!nav) return;
    const open = nav.hidden;
    nav.hidden = !open;
    btn?.setAttribute('aria-expanded', String(open));
  });

  const input = searchInput();
  input?.addEventListener('input', (event) => runSearch(event.target.value));
  input?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); moveHit(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); moveHit(-1); }
    else if (event.key === 'Enter') {
      const hits = [...document.querySelectorAll('#searchResults .search-hit')];
      const target = hits[activeHit] || hits[0];
      if (target) {
        event.preventDefault();
        target.click();
      } else if (input.value.trim().length > 1) {
        window.location.hash = `#/search?q=${encodeURIComponent(input.value.trim())}`;
      }
    }
  });

  overlay()?.addEventListener('click', (event) => {
    if (event.target === overlay()) closeSearch();
    const suggest = event.target.closest('[data-search-suggest]');
    if (suggest) {
      const value = suggest.getAttribute('data-search-suggest');
      input.value = value;
      runSearch(value);
      input.focus();
    }
  });

  document.getElementById('footerTelegram')?.setAttribute('href', CONFIG.telegram.join);

  /* Global click delegation */
  document.addEventListener('click', async (event) => {
    const closer = event.target.closest('[data-close-modal]');
    if (closer) closeModal();

    if (event.target.closest('[data-modal-dismiss]')) closeModal();

    const shelfBtn = event.target.closest('[data-scroll]');
    if (shelfBtn) {
      const track = shelfBtn.closest('.shelf')?.querySelector('.shelf__track');
      if (track) {
        const direction = Number(shelfBtn.getAttribute('data-scroll')) || 1;
        track.scrollBy({ left: direction * Math.max(280, track.clientWidth * 0.82), behavior: 'smooth' });
      }
    }

    if (event.target.closest('[data-open-settings]')) {
      openSettings({ mode: api.mode, note: api.note });
      return;
    }
    if (event.target.closest('[data-open-legal]')) {
      openLegal();
      return;
    }

    const clearArea = event.target.closest('[data-clear-area]');
    if (clearArea) {
      const area = clearArea.getAttribute('data-clear-area');
      if (window.confirm('Clear this list? This cannot be undone.')) {
        store.clear(area);
        toast('List cleared.', 'trash');
        router.render();
      }
      return;
    }

    if (event.target.closest('[data-save-token]')) {
      const token = document.getElementById('tmdbToken')?.value || '';
      closeModal();
      const mode = await api.saveToken(token);
      updateSourceChip();
      toast(mode === 'tmdb' ? 'Connected to TMDB — live catalogue active.' : 'That token could not be used. Sample catalogue remains active.', mode === 'tmdb' ? 'check' : 'close');
      router.render();
      return;
    }

    if (event.target.closest('[data-use-sample]')) {
      closeModal();
      await api.useSample();
      updateSourceChip();
      toast('Sample catalogue restored.', 'check');
      router.render();
      return;
    }

    if (event.target.closest('[data-clear-local]')) {
      if (window.confirm('Clear watchlist, favourites and viewing history from this browser?')) {
        store.clear('watchlist');
        store.clear('favourites');
        store.clear('recent');
        closeModal();
        toast('Local library cleared.', 'trash');
        router.render();
      }
      return;
    }

    if (event.target.closest('[data-random-again]')) {
      closeModal();
      showRandomPick();
      return;
    }

    const shareBtn = event.target.closest('[data-share]');
    if (shareBtn) {
      shareTitle(recall(shareBtn.getAttribute('data-share')));
      return;
    }

    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      handleAction(actionEl.getAttribute('data-action'), actionEl.getAttribute('data-key'), actionEl.dataset);
    }
  });

  /* Keyboard */
  document.addEventListener('keydown', (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if ((event.key === '/' && !typing) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
      event.preventDefault();
      openSearch();
      return;
    }
    if (event.key === 'Escape') {
      const modalLayer = document.getElementById('modalLayer');
      if (modalLayer && !modalLayer.hidden) {
        closeModal();
        return;
      }
      if (overlay() && !overlay().hidden) {
        closeSearch();
        document.getElementById('searchBtn')?.focus();
      }
      return;
    }
    if (event.key === 'Tab') {
      const modalLayer = document.getElementById('modalLayer');
      const modal = document.getElementById('modal');
      if (!modalLayer || modalLayer.hidden || !modal) return;
      const focusables = [...modal.querySelectorAll('a[href], button:not([disabled]), input, select, textarea')]
        .filter((node) => node.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* Lazy image reveal + graceful failures */
  document.addEventListener('load', (event) => {
    const img = event.target;
    if (img?.tagName === 'IMG' && img.classList.contains('is-loading')) img.classList.remove('is-loading');
  }, true);

  document.addEventListener('error', (event) => {
    const img = event.target;
    if (img?.tagName === 'IMG') {
      img.style.opacity = '0';
      img.classList.remove('is-loading');
    }
  }, true);

  document.addEventListener('scroll', (event) => {
    const track = event.target;
    if (track?.classList?.contains('shelf__track')) updateArrows(track);
  }, true);

  store.subscribe(() => updateBadge());
  updateBadge();

  window.addEventListener('hashchange', () => {
    closeMobileNav();
    const el = overlay();
    if (el && !el.hidden) closeSearch();
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */
async function boot() {
  initMotion();

  try {
    await api.init();
  } catch (err) {
    console.error('[CINEMORA] data source failed to initialise', err);
  }

  registerRoutes();
  wireShell();
  updateSourceChip();
  await router.start();

  if (api.isSample) {
    try {
      if (!localStorage.getItem('cinemora:welcomed')) {
        localStorage.setItem('cinemora:welcomed', '1');
        window.setTimeout(() => {
          toast('Browsing the sample catalogue — open settings to connect a TMDB token.', 'sparkle');
        }, 1800);
      }
    } catch { /* storage unavailable */ }
  }
}

boot();
