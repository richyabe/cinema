/* CINEMORA — presentational components */

import { escapeHtml, formatRuntime, initials, lockScroll } from './utils.js';
import { store } from './store.js';
import { CONFIG } from './config.js';
import { api } from './api.js';

const icon = (name, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
export const svgIcon = icon;

const safeAlt = (value) => escapeHtml(value || 'Poster');

const hrefFor = (title) => `#/${title.type === 'tv' ? 'tv' : 'movie'}/${title.id}`;

const ratingBadge = (rating) =>
  rating ? `<span class="badge badge--rating">${icon('star')}${Number(rating).toFixed(1)}</span>` : '';

export function posterCard(title, options = {}) {
  const { rank = null, actions = true } = options;
  const saved = store.inWatchlist(title.key);
  const fav = store.inFavourites(title.key);
  const genre = (title.genreNames || [])[0] || '';
  return `
    <article class="poster-card" data-key="${escapeHtml(title.key)}">
      <div class="poster-card__media">
        ${title.posterUrl
          ? `<img class="poster-card__img is-loading" data-lazy src="${escapeHtml(title.posterUrl)}"
                ${title.posterSrcSet ? `srcset="${escapeHtml(title.posterSrcSet)}" sizes="(max-width: 640px) 22vw, (max-width: 1000px) 30vw, 220px"` : ''}
                alt="${safeAlt(`${title.title} poster`)}" loading="lazy" decoding="async" fetchpriority="low" />`
          : `<div class="poster-card__img" style="display:grid;place-items:center;color:var(--muted);font-weight:800">${escapeHtml(initials(title.title))}</div>`}
        <div class="poster-card__bags">
          ${ratingBadge(title.rating)}
          ${title.type === 'tv' ? '<span class="badge badge--type">Series</span>' : ''}
        </div>
        ${rank ? `<span class="poster-card__rank" aria-hidden="true">${rank}</span>` : ''}
        ${actions ? `
        <div class="poster-card__actions">
          <button class="qa" type="button" data-action="trailer" data-key="${escapeHtml(title.key)}" aria-label="Play trailer for ${safeAlt(title.title)}">${icon('play')}</button>
          <button class="qa ${saved ? 'is-on' : ''}" type="button" data-action="watchlist" data-key="${escapeHtml(title.key)}" aria-label="${saved ? 'Remove from' : 'Add to'} watchlist" aria-pressed="${saved}">${icon(saved ? 'check' : 'plus')}</button>
          <button class="qa ${fav ? 'is-on' : ''}" type="button" data-action="favourite" data-key="${escapeHtml(title.key)}" aria-label="${fav ? 'Remove from' : 'Add to'} favourites" aria-pressed="${fav}">${icon('heart')}</button>
        </div>` : ''}
        <a class="poster-card__link" href="${hrefFor(title)}" aria-label="${safeAlt(title.title)}${title.year ? ` (${title.year})` : ''} — view details"></a>
      </div>
      <div class="poster-card__info">
        <h3 class="poster-card__title">${escapeHtml(title.title)}</h3>
        <p class="poster-card__meta">
          ${title.year ? `<span>${title.year}</span>` : ''}
          ${genre ? `<span>${escapeHtml(genre)}</span>` : ''}
        </p>
      </div>
    </article>`;
}

export function posterGrid(items, options = {}) {
  return items.map((item) => posterCard(item, options)).join('');
}

export function skeletonCards(count = 6) {
  return Array.from({ length: count }, () => `
    <div class="poster-card" aria-hidden="true">
      <div class="skeleton" style="aspect-ratio:2/3;border-radius:var(--radius)"></div>
      <div class="poster-card__info">
        <div class="skeleton" style="height:12px;width:78%;border-radius:4px"></div>
        <div class="skeleton" style="height:10px;width:44%;border-radius:4px;margin-top:6px"></div>
      </div>
    </div>`).join('');
}

export function shelf({ id, title, sub = '', href = '', rank = false, items = null, count = 7, cta = 'See all' }) {
  return `
    <section class="shelf" data-shelf="${escapeHtml(id)}" aria-labelledby="shelf-title-${escapeHtml(id)}">
      <div class="shelf__head">
        <div class="shelf__title-wrap">
          <h2 class="shelf__title" id="shelf-title-${escapeHtml(id)}">${escapeHtml(title)}</h2>
          ${sub ? `<p class="shelf__sub">${escapeHtml(sub)}</p>` : ''}
        </div>
        <div class="shelf__tools">
          <button class="shelf__arrow" type="button" data-scroll="-1" aria-label="Scroll ${escapeHtml(title)} left">${icon('left')}</button>
          <button class="shelf__arrow" type="button" data-scroll="1" aria-label="Scroll ${escapeHtml(title)} right">${icon('right')}</button>
          ${href ? `<a class="link-arrow" href="${href}">${escapeHtml(cta)} ${icon('right')}</a>` : ''}
        </div>
      </div>
      <div class="shelf__track" tabindex="0" role="list" aria-label="${escapeHtml(title)}">
        ${items ? (items.length ? items.map((item, index) => posterCard(item, { rank: rank ? index + 1 : null })).join('') : emptyInline()) : skeletonCards(count)}
      </div>
    </section>`;
}

const emptyInline = () => `<p class="muted tiny" style="padding:1rem 0">Nothing here yet — try another shelf.</p>`;

/** Fill a shelf that was rendered with skeletons. */
export function fillShelf(root, id, items, { rank = false } = {}) {
  const shelfEl = root.querySelector(`[data-shelf="${id}"]`);
  if (!shelfEl) return;
  const track = shelfEl.querySelector('.shelf__track');
  if (!track) return;
  if (!items || !items.length) {
    shelfEl.hidden = true;
    return;
  }
  track.innerHTML = items
    .map((item, index) => posterCard(item, { rank: rank ? index + 1 : null }))
    .join('');
  updateArrows(track);
}

export function updateArrows(track) {
  const shell = track.closest('.shelf');
  if (!shell) return;
  const prev = shell.querySelector('[data-scroll="-1"]');
  const next = shell.querySelector('[data-scroll="1"]');
  const max = track.scrollWidth - track.clientWidth - 4;
  if (prev) prev.disabled = track.scrollLeft <= 4;
  if (next) next.disabled = track.scrollLeft >= max;
}

/* Hero ------------------------------------------------------------------- */

export function heroHtml(items) {
  const slides = items.map((item, index) => `
    <div class="hero__slide ${index === 0 ? 'is-active' : ''}" data-slide="${index}" aria-hidden="${index === 0 ? 'false' : 'true'}">
      ${item.backdropUrl
        ? (index === 0
          ? `<img class="hero__bgimg" src="${escapeHtml(item.backdropUrl)}"
                ${item.backdropSrcSet ? `srcset="${escapeHtml(item.backdropSrcSet)}" sizes="100vw"` : ''}
                alt="" fetchpriority="high" decoding="async" />`
          : `<img class="hero__bgimg" alt="" data-src="${escapeHtml(item.backdropUrl)}"
                ${item.backdropSrcSet ? `data-srcset="${escapeHtml(item.backdropSrcSet)}"` : ''}
                sizes="100vw" decoding="async" />`)
        : '<div class="hero__bgimg" style="background:linear-gradient(140deg,#241021,#07070b)"></div>'}
    </div>`).join('');

  return `
    <div class="hero__slides" aria-hidden="true">${slides}</div>
    <div class="hero__inner">
      <div class="hero__content" id="heroContent" aria-live="polite"></div>
    </div>
    <div class="hero__rail">
      <button class="hero__nav" type="button" data-hero-prev aria-label="Previous featured title">${icon('left')}</button>
      <button class="hero__nav" type="button" data-hero-next aria-label="Next featured title">${icon('right')}</button>
      <div class="hero__dots" role="tablist" aria-label="Featured titles">
        ${items.map((item, index) => `
          <button class="hero__dot ${index === 0 ? 'is-active' : ''}" type="button" role="tab"
            aria-selected="${index === 0}" aria-label="${escapeHtml(item.title)}" data-hero-dot="${index}">
            <span></span>
          </button>`).join('')}
      </div>
      <p class="hero__index"><b id="heroIndex">01</b> / ${String(items.length).padStart(2, '0')}</p>
    </div>`;
}

export function heroContent(item) {
  const meta = [
    item.year ? `<span>${item.year}</span>` : '',
    item.runtime ? `<span>${formatRuntime(item.runtime)}</span>` : '',
    item.type === 'tv' && item.seasonCount ? `<span>${item.seasonCount} season${item.seasonCount > 1 ? 's' : ''}</span>` : '',
    item.rating ? `<span class="rating-inline">${icon('star')}${Number(item.rating).toFixed(1)}</span>` : '',
    (item.genreNames || []).slice(0, 2).map((g) => `<span>${escapeHtml(g)}</span>`).join(''),
  ].filter(Boolean).join('');

  return `
    <span class="hero__tag">${icon('sparkle')} Featured ${item.type === 'tv' ? 'series' : 'film'}</span>
    <h1 class="hero__title">${escapeHtml(item.title)}</h1>
    <div class="hero__meta">${meta}</div>
    <p class="hero__synopsis clamp-3">${escapeHtml(item.overview || '')}</p>
    <div class="hero__actions">
      <a class="btn btn-ghost" href="${hrefFor(item)}">${icon('play')} Explore ${item.type === 'tv' ? 'series' : 'film'}</a>
      <a class="btn btn-primary" href="${apiTelegram(item)}" target="_blank" rel="noopener">${icon('send')} Download via Telegram</a>
    </div>`;
}

export const apiTelegram = (item) => CONFIG.telegram.deepLink(item.type, item.id);

/** Hero rotator. Returns a cleanup function. */
export function mountHero(root, items) {
  if (!items?.length) return () => {};
  const content = root.querySelector('#heroContent');
  const indexEl = root.querySelector('#heroIndex');
  const dots = [...root.querySelectorAll('[data-hero-dot]')];
  const slides = [...root.querySelectorAll('[data-slide]')];
  const duration = CONFIG.heroInterval;
  let index = 0;
  let timer = null;
  let paused = false;

  /* Only the active slide, its successor and the previous one keep artwork
     loaded. Far slides are unloaded so phones do not hold every backdrop. */
  const ensureArt = (i) => {
    const slide = slides[((i % items.length) + items.length) % items.length];
    const img = slide?.querySelector('img[data-src]');
    if (!img) return;
    if (!img.getAttribute('src')) {
      img.src = img.dataset.src;
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
    }
  };
  const trimArt = () => {
    slides.forEach((slide, i) => {
      const ahead = (i - index + items.length) % items.length;
      const behind = (index - i + items.length) % items.length;
      if (Math.min(ahead, behind) > 1) {
        const img = slide.querySelector('img[data-src][src]');
        if (img) {
          img.removeAttribute('src');
          img.removeAttribute('srcset');
        }
      }
    });
  };
  let paintTimer = 0;

  const paint = () => {
    ensureArt(index);
    ensureArt(index + 1);
    trimArt();
    content.classList.add('is-swapping');
    window.clearTimeout(paintTimer);
    paintTimer = window.setTimeout(() => {
      if (!content.isConnected) return;
      content.innerHTML = heroContent(items[index]);
      content.classList.remove('is-swapping');
    }, 180);
    slides.forEach((s, i) => {
      s.classList.toggle('is-active', i === index);
      s.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === index);
      d.setAttribute('aria-selected', String(i === index));
      const fill = d.querySelector('span');
      if (fill) {
        fill.style.animation = 'none';
        void fill.offsetWidth;
        fill.style.animation = '';
      }
    });
    if (indexEl) indexEl.textContent = String(index + 1).padStart(2, '0');
  };

  const go = (next) => {
    index = (next + items.length) % items.length;
    paint();
    restart();
  };

  const restart = () => {
    window.clearInterval(timer);
    root.style.setProperty('--hero-duration', `${duration}ms`);
    if (!paused) timer = window.setInterval(() => go(index + 1), duration);
  };

  const onEnter = () => { paused = true; window.clearInterval(timer); };
  const onLeave = () => { paused = false; restart(); };

  content.innerHTML = heroContent(items[0]);
  dots.forEach((dot, i) => dot.addEventListener('click', () => go(i)));
  root.querySelector('[data-hero-prev]')?.addEventListener('click', () => go(index - 1));
  root.querySelector('[data-hero-next]')?.addEventListener('click', () => go(index + 1));
  root.addEventListener('mouseenter', onEnter);
  root.addEventListener('mouseleave', onLeave);
  root.addEventListener('focusin', onEnter);
  root.addEventListener('focusout', onLeave);
  restart();

  return () => {
    window.clearInterval(timer);
    window.clearTimeout(paintTimer);
    root.removeEventListener('mouseenter', onEnter);
    root.removeEventListener('mouseleave', onLeave);
    root.removeEventListener('focusin', onEnter);
    root.removeEventListener('focusout', onLeave);
  };
}

/* Small pieces ----------------------------------------------------------- */

export function emptyState({ iconName = 'search', title, copy, actions = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-state__icon">${icon(iconName)}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(copy)}</p>
      ${actions ? `<div class="empty-state__actions">${actions}</div>` : ''}
    </div>`;
}

export function skeletonGrid(count = 12) {
  return `<div class="poster-grid" aria-hidden="true">${skeletonCards(count)}</div>`;
}

export function skeletonRows(count = 3) {
  return Array.from({ length: count }, () => `
    <section class="shelf" aria-hidden="true">
      <div class="shelf__head"><div class="skeleton" style="height:18px;width:220px"></div></div>
      <div class="shelf__skeletons">${Array.from({ length: 7 }, () => '<div class="skeleton"></div>').join('')}</div>
    </section>`).join('');
}

export function tabs(items, active) {
  return `<div class="tabs" role="tablist">${items.map((item) => `
    <button type="button" role="tab" aria-selected="${item.value === active}" class="${item.value === active ? 'is-active' : ''}"
      data-tab="${escapeHtml(item.value)}">${escapeHtml(item.label)}</button>`).join('')}</div>`;
}

export function ratingRing(rating) {
  if (!rating) return '';
  const score = Math.round(Number(rating) * 10);
  return `<span class="score-ring" style="--score:${score}" aria-label="Rated ${Number(rating).toFixed(1)} out of 10"><span>${Number(rating).toFixed(1)}</span></span>`;
}

export function collectionTile(collection, art = []) {
  const posters = art.slice(0, 3).map((t) => t.posterUrl).filter(Boolean);
  return `
    <a class="collection-tile" href="#/collection/${escapeHtml(collection.id)}" data-collection-id="${escapeHtml(collection.id)}"
       style="--tile-bg:linear-gradient(150deg, ${collection.colors[0]}, ${collection.colors[1]})">
      ${posters.length ? `<span class="collection-tile__art" aria-hidden="true">${posters.map((p) => `<img src="${escapeHtml(p)}" alt="" loading="lazy" decoding="async" />`).join('')}</span>` : ''}
      <span class="collection-tile__kicker">${escapeHtml(collection.kicker)}</span>
      <span class="collection-tile__title">${escapeHtml(collection.title)}</span>
      <span class="collection-tile__sub">${escapeHtml(collection.blurb)}</span>
    </a>`;
}

/** Add movie poster art to collection tiles as they scroll into view.
 *  Works with both the sample catalogue and live TMDB data. */
export function mountCollectionArt(root, collections, { limit = 3 } = {}) {
  const tiles = [...root.querySelectorAll('[data-collection-id]')]
    .filter((tile) => !tile.querySelector('.collection-tile__art'));
  if (!tiles.length) return () => {};

  const byId = new Map((collections || []).map((c) => [c.id, c]));
  let queue = [];
  let active = 0;
  let observer = null;
  let pending = tiles.length;

  const addArt = (tile, posters) => {
    if (!posters.length || !tile.isConnected) return;
    const art = document.createElement('span');
    art.className = 'collection-tile__art';
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = posters.map((url) => `<img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async" />`).join('');
    tile.prepend(art);
  };

  const finishIfIdle = () => {
    if (observer && pending === 0 && active === 0 && queue.length === 0) {
      observer.disconnect();
      observer = null;
    }
  };

  const pump = () => {
    while (active < 2 && queue.length) {
      const tile = queue.shift();
      const def = byId.get(tile.getAttribute('data-collection-id'));
      if (!def) {
        pending = Math.max(0, pending - 1);
        continue;
      }
      active += 1;
      api.collectionPosters(def, limit)
        .then((posters) => addArt(tile, posters))
        .catch(() => {})
        .finally(() => { active -= 1; pump(); finishIfIdle(); });
    }
    finishIfIdle();
  };

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        pending = Math.max(0, pending - 1);
        queue.push(entry.target);
      }
      pump();
    }, { rootMargin: '300px 0px' });
    tiles.forEach((tile) => observer.observe(tile));
  } else {
    pending = 0;
    queue = tiles;
    pump();
  }

  return () => {
    observer?.disconnect();
    observer = null;
    queue = [];
  };
}

/* Toasts ----------------------------------------------------------------- */

export function toast(message, iconName = 'sparkle') {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const node = document.createElement('div');
  node.className = 'toast';
  node.innerHTML = `${icon(iconName)}<span>${escapeHtml(message)}</span>`;
  stack.appendChild(node);
  window.setTimeout(() => {
    node.classList.add('is-out');
    window.setTimeout(() => node.remove(), 300);
  }, 2600);
}

/* Modals ----------------------------------------------------------------- */

const layer = () => document.getElementById('modalLayer');
const modal = () => document.getElementById('modal');

export function openModal(html, { wide = false } = {}) {
  const l = layer();
  const m = modal();
  if (!l || !m) return;
  m.className = `modal${wide ? ' modal--wide' : ''}`;
  m.innerHTML = html;
  l.hidden = false;
  lockScroll(true);
  const focusable = m.querySelector('button, [href], input, select, textarea');
  window.setTimeout(() => focusable?.focus(), 60);
}

export function closeModal() {
  const l = layer();
  const m = modal();
  if (!l || !m) return;
  l.hidden = true;
  m.innerHTML = '';
  m.className = 'modal';
  if (!document.getElementById('searchOverlay')?.hidden) return;
  lockScroll(false);
}

export function modalHead(title) {
  return `<div class="modal__head">
    <h2 class="modal__title" id="modalTitle">${escapeHtml(title)}</h2>
    <button class="modal__close" type="button" data-close-modal aria-label="Close">${icon('close')}</button>
  </div>`;
}

export function openTrailer(title) {
  if (!title?.trailerKey) {
    toast('No trailer available for this title yet.', 'play');
    return;
  }
  openModal(`
    <div class="trailer-frame">
      <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(title.trailerKey)}?autoplay=1&rel=0&modestbranding=1"
        title="${safeAlt(`${title.title} trailer`)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
    </div>
    <div class="modal__pad">
      <div class="trailer-meta">
        <div>
          <h2 class="modal__title">${escapeHtml(title.title)}</h2>
          <p class="tiny muted">${[title.year, (title.genreNames || []).slice(0, 2).join(' · ')].filter(Boolean).join(' · ')}</p>
        </div>
        <a class="btn btn-ghost btn-sm" href="${hrefFor(title)}">View details ${icon('right')}</a>
      </div>
    </div>`, { wide: true });
}

export function openLegal() {
  openModal(`
    ${modalHead('Authorized content policy')}
    <p>CINEMORA is a discovery catalogue. It holds only publicly available metadata, artwork and trailers.</p>
    <p>Download and viewing requests are handed off to the Telegram bot, which distributes a title only when it holds distribution rights for that title and region. If a title is not licensed, the bot says so instead of sharing a file.</p>
    <p>Nothing on this site hosts, stores or streams copyrighted video. Trailers are embedded from YouTube in its privacy-enhanced mode.</p>
    <div class="modal__note">Metadata and artwork are provided by TMDB and the bundled sample source. This product uses the TMDB API but is not endorsed or certified by TMDB.</div>
    <div class="modal__actions">
      <a class="btn btn-primary" href="${CONFIG.telegram.join}" target="_blank" rel="noopener">${icon('send')} Open @${CONFIG.telegram.bot}</a>
      <button class="btn btn-quiet" type="button" data-close-modal>Close</button>
    </div>`);
}

export function openTelegram(title) {
  const url = CONFIG.telegram.deepLink(title.type, title.id);
  openModal(`
    ${modalHead('Download via Telegram')}
    <p><strong>${escapeHtml(title.title)}</strong>${title.year ? ` (${title.year})` : ''} is requested through our delivery bot.</p>
    <p>Tap the button below — the bot opens with this title's identifier pre-filled. It will confirm whether the title is available in your region on the license we hold, along with file size, audio tracks and subtitles.</p>
    <div class="telegram-panel__file">
      <span>Identifier</span>
      <code>${escapeHtml(`${title.type === 'tv' ? 'series' : 'movie'}_${title.id}`)}</code>
    </div>
    <div class="modal__note">Only titles licensed for distribution are served. No unlicensed files are shared.</div>
    <div class="modal__actions">
      <a class="btn btn-primary" href="${url}" target="_blank" rel="noopener">${icon('send')} Continue in Telegram</a>
      <button class="btn btn-ghost" type="button" data-share="${escapeHtml(title.key)}">${icon('share')} Share instead</button>
      <button class="btn btn-quiet" type="button" data-close-modal>Not now</button>
    </div>`);
}

export function openSettings({ mode, note }) {
  const savedToken = store.settings.token || '';
  openModal(`
    ${modalHead('Data source & settings')}
    <p>CINEMORA reads film metadata from <strong>TMDB</strong>. A token is never bundled with the site: it is either injected server-side by the <code>/api/tmdb</code> proxy, or supplied by you here and kept only in this browser's local storage.</p>
    <div class="banner ${mode === 'tmdb' ? 'banner--info' : ''}">
      ${icon('sliders')}
      <span><strong>Active source:</strong> ${escapeHtml(mode === 'tmdb' ? 'TMDB live' : 'Bundled sample catalogue')}. ${escapeHtml(note || '')}</span>
    </div>
    <div class="modal__field">
      <label for="tmdbToken">TMDB API read access token (optional)</label>
      <input id="tmdbToken" type="password" autocomplete="off" spellcheck="false"
        placeholder="eyJhbGciOi…" value="${escapeHtml(savedToken)}" />
      <span class="modal__hint">Create one at themoviedb.org → Settings → API. Stored locally; sent only to api.themoviedb.org.</span>
    </div>
    <div class="modal__actions">
      <button class="btn btn-primary" type="button" data-save-token>Connect TMDB</button>
      <button class="btn btn-ghost" type="button" data-use-sample>Use sample catalogue</button>
      <button class="btn btn-quiet" type="button" data-close-modal>Close</button>
    </div>
    <div class="modal__field">
      <label>Telegram delivery bot</label>
      <p class="modal__hint">Deep links point to <code>@${escapeHtml(CONFIG.telegram.bot)}</code>. Change the bot handle in <code>js/config.js</code> before deploying.</p>
    </div>
    <div class="modal__actions">
      <button class="btn btn-quiet" type="button" data-clear-local>${icon('trash')} Clear watchlist, favourites & history</button>
    </div>`);
}
