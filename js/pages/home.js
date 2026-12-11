/* CINEMORA — homepage */

import { api } from '../api.js';
import { store } from '../store.js';
import { remember } from '../registry.js';
import {
  heroHtml, mountHero, shelf, fillShelf, collectionTile, skeletonRows,
  emptyState, posterCard, svgIcon,
} from '../components.js';
import { COLLECTIONS, MOODS } from '../collections.js';
import { escapeHtml, dayIndex, formatRuntime, initials } from '../utils.js';

const heroFallback = () => `
  <div class="hero__inner">
    <div class="hero__content">
      <span class="hero__tag">${svgIcon('sparkle')} CINEMORA</span>
      <h1 class="hero__title">Every film<br />has a night.</h1>
      <p class="hero__synopsis">A cinematic home for people who take movies personally — trending films, quiet classics, series worth a weekend, and a watchlist that remembers.</p>
      <div class="hero__actions">
        <a class="btn btn-primary" href="#/movies">${svgIcon('grid')} Browse the catalogue</a>
        <a class="btn btn-ghost" href="#/discover">${svgIcon('sparkle')} Surprise me</a>
      </div>
    </div>
  </div>`;

const pulseStrip = () => `
  <div class="pulse-strip">
    <strong>Tonight's mood?</strong>
    <div class="pulse-items">
      ${MOODS.slice(0, 4).map((mood) => `<a class="chip" href="${mood.href}">${escapeHtml(mood.label)}</a>`).join('')}
      <button class="chip" type="button" data-action="random">${svgIcon('sparkle')} Random pick</button>
    </div>
  </div>`;

const spotlight = (title) => `
  <div class="spotlight">
    <div class="spotlight__poster">
      ${title.posterUrl
        ? `<img src="${escapeHtml(title.posterUrl)}" alt="${escapeHtml(`${title.title} poster`)}" loading="lazy" decoding="async" />`
        : `<div style="display:grid;place-items:center;height:100%;font-size:2rem;font-weight:800">${escapeHtml(initials(title.title))}</div>`}
    </div>
    <div class="spotlight__body">
      <span class="eyebrow">Movie of the day</span>
      <h2 class="spotlight__title"><a href="#/${title.type}/${title.id}">${escapeHtml(title.title)}</a></h2>
      <div class="detail-meta">
        ${title.year ? `<span>${title.year}</span>` : ''}
        ${title.runtime ? `<span>${formatRuntime(title.runtime)}</span>` : ''}
        ${title.rating ? `<span class="rating-inline">${svgIcon('star')}${Number(title.rating).toFixed(1)}</span>` : ''}
        ${(title.genreNames || []).slice(0, 3).map((g) => `<span>${escapeHtml(g)}</span>`).join('')}
      </div>
      <p class="spotlight__quote clamp-4">${escapeHtml(title.overview || '')}</p>
      <div class="spotlight__actions">
        <a class="btn btn-primary btn-sm" href="#/${title.type}/${title.id}">${svgIcon('play')} View details</a>
        <button class="btn btn-ghost btn-sm" type="button" data-action="watchlist" data-key="${escapeHtml(title.key)}">${svgIcon('plus')} Watchlist</button>
        <button class="btn btn-quiet btn-sm" type="button" data-action="trailer" data-key="${escapeHtml(title.key)}">Trailer</button>
      </div>
    </div>
  </div>`;

export const homePage = {
  async render() {
    let heroItems = [];
    try {
      heroItems = await api.hero();
    } catch (err) {
      console.warn('[CINEMORA] hero unavailable', err);
    }

    const html = `
      <section class="hero" id="hero" aria-label="Featured titles">
        ${heroItems.length ? heroHtml(heroItems) : heroFallback()}
      </section>

      <div class="shell">
        ${pulseStrip()}

        <section class="section" id="spotlightSection" aria-live="polite">
          <div class="skeleton" style="height:clamp(260px,32vw,380px);border-radius:var(--radius-lg)"></div>
        </section>

        ${shelf({ id: 'trending', title: 'Trending this week', sub: 'What everyone is watching right now', href: '#/browse?type=all&sort=popular' })}
        ${shelf({ id: 'popular', title: 'Popular this week', sub: 'The most-watched films of the last seven days', href: '#/movies' })}
        ${shelf({ id: 'recent', title: 'Recently released', sub: 'Fresh from cinemas and festivals', href: '#/browse?type=movie&sort=newest' })}
        ${shelf({ id: 'top', title: 'Top rated of all time', sub: 'The canon, ranked by viewers', href: '#/browse?type=movie&sort=rating' })}
        ${shelf({ id: 'tv', title: 'Series worth a weekend', sub: 'Long-form storytelling at its best', href: '#/tv' })}
        ${shelf({ id: 'hidden', title: 'Hidden gems', sub: 'High praise, small audiences — your next discovery', href: '#/browse?type=movie&sort=rating' })}
        ${shelf({ id: 'forYou', title: 'Recommended for you', sub: 'A starting point until we learn your taste', href: '#/discover' })}
        ${shelf({ id: 'continue', title: 'Continue exploring', sub: 'Picked up from your viewing history', href: '#/watchlist' })}
        ${shelf({ id: 'anime', title: 'Anime collection', sub: 'The films and series that define the form', href: '#/anime' })}
        ${shelf({ id: 'awards', title: 'Award-winning cinema', sub: 'Trophies, festival crowns and enduring reputations', href: '#/collection/oscar-winners' })}

        <section class="section">
          <div class="section__head">
            <div>
              <span class="eyebrow">Curated</span>
              <h2 style="margin-top:.5rem">Collections for a proper film night</h2>
              <p class="section__lead">Hand-assembled lists: a mood, a movement, a director's obsessions.</p>
            </div>
            <a class="link-arrow" href="#/collections">All collections ${svgIcon('right')}</a>
          </div>
          <div class="collection-grid">
            ${COLLECTIONS.slice(0, 8).map((c) => collectionTile(c)).join('')}
          </div>
        </section>

        <section class="section">
          <div class="section__head">
            <div>
              <span class="eyebrow">Explore by feeling</span>
              <h2 style="margin-top:.5rem">What kind of night is it?</h2>
            </div>
          </div>
          <div class="mood-grid">
            ${MOODS.map((mood) => `
              <a class="mood-tile" href="${mood.href}">
                <span class="mood-tile__dot" style="--dot:${mood.dot}"></span>
                <span>${escapeHtml(mood.label)}<small>${escapeHtml(mood.sub)}</small></span>
              </a>`).join('')}
          </div>
        </section>
      </div>`;

    return {
      title: 'CINEMORA — A cinematic home for movie lovers',
      html,
      mount(root) {
        let cleanup = () => {};
        if (heroItems.length) cleanup = mountHero(root, heroItems);

        const spotlightSlot = root.querySelector('#spotlightSection');

        const topRated = api.topRated();
        topRated
          .then((items) => {
            if (!items?.length) {
              spotlightSlot.hidden = true;
              return;
            }
            const pick = items[dayIndex(items.length, 'spotlight')];
            remember([pick]);
            spotlightSlot.innerHTML = spotlight(pick);
          })
          .catch(() => { spotlightSlot.hidden = true; });

        const jobs = [
          ['trending', () => api.trending()],
          ['popular', () => api.popularMovies()],
          ['recent', () => api.nowPlaying()],
          ['top', () => topRated],
          ['tv', () => api.popularTV()],
          ['hidden', () => api.hiddenGems()],
          ['anime', () => api.anime()],
          ['awards', () => api.awardWinners()],
        ];

        jobs.forEach(([id, load]) => {
          load()
            .then((items) => fillShelf(root, id, items))
            .catch((err) => {
              console.warn(`[CINEMORA] shelf ${id} failed`, err);
              const el = root.querySelector(`[data-shelf="${id}"]`);
              if (el) el.hidden = true;
            });
        });

        api.forYou()
          .then(({ seed, items }) => {
            if (!items?.length) return;
            fillShelf(root, 'forYou', items);
            if (seed?.title) {
              const sub = root.querySelector('[data-shelf="forYou"] .shelf__sub');
              if (sub) sub.textContent = `Because you liked ${seed.title}`;
            }
          })
          .catch(() => {});

        /* Continue exploring — built from local history */
        const recent = store.recent;
        const continueShelf = root.querySelector('[data-shelf="continue"]');
        if (continueShelf) {
          const track = continueShelf.querySelector('.shelf__track');
          if (recent.length) {
            remember(recent);
            track.innerHTML = recent.slice(0, 14).map((item) => posterCard(item)).join('');
          } else {
            continueShelf.querySelector('.shelf__sub').textContent = 'Your history starts with the first film you open';
            track.innerHTML = `<div style="flex:1 1 100%">
              ${emptyState({
                iconName: 'clock',
                title: 'Nothing watched yet',
                copy: 'Open any film or series and it will wait for you here — no account, no cloud, just your browser.',
                actions: '<a class="btn btn-primary btn-sm" href="#/movies">Find something to watch</a>',
              })}
            </div>`;
          }
        }

        /* Collection tiles get poster art from the sample catalogue */
        if (api.isSample) {
          root.querySelectorAll('[data-collection-id]').forEach((tile) => {
            const id = tile.getAttribute('data-collection-id');
            const def = COLLECTIONS.find((c) => c.id === id);
            if (!def) return;
            api.collection(def).then((items) => {
              const posters = items.filter((t) => t.posterUrl).slice(0, 3);
              if (!posters.length) return;
              const art = document.createElement('span');
              art.className = 'collection-tile__art';
              art.setAttribute('aria-hidden', 'true');
              art.innerHTML = posters.map((p) => `<img src="${escapeHtml(p.posterUrl)}" alt="" loading="lazy" decoding="async" />`).join('');
              tile.prepend(art);
            }).catch(() => {});
          });
        }

        return () => cleanup();
      },
    };
  },
};

export default homePage;
