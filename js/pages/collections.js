/* CINEMORA — curated collections index and detail */

import { api } from '../api.js';
import { COLLECTIONS, collectionById } from '../collections.js';
import { collectionTile, posterGrid, skeletonGrid, emptyState, svgIcon } from '../components.js';
import { escapeHtml, plural } from '../utils.js';

export const collectionsPage = {
  async render() {
    const html = `
      <div class="shell">
        <header class="page-head">
          <span class="eyebrow">Curated by CINEMORA</span>
          <h1>Collections that <span class="accent">hold together</span></h1>
          <p>Not algorithms — arguments. Each collection is a short, opinionated case for watching these films in this order.</p>
          <div class="page-head__meta">
            <span class="chip chip--static">${plural(COLLECTIONS.length, 'collection')}</span>
            <span class="chip chip--static">Films, series &amp; anime</span>
          </div>
        </header>

        <div class="collection-grid">
          ${COLLECTIONS.map((c) => collectionTile(c)).join('')}
        </div>

        <section class="section">
          <div class="banner banner--info">
            ${svgIcon('sparkle')}
            <span><strong>How these are built:</strong> every collection maps to a set of filters over the catalogue, so new releases join the right shelf automatically. Poster art fills in as each list loads.</span>
          </div>
        </section>
      </div>`;

    return {
      title: 'Collections — CINEMORA',
      html,
      mount(root) {
        if (!api.isSample) return;
        root.querySelectorAll('[data-collection-id]').forEach((tile) => {
          const def = collectionById(tile.getAttribute('data-collection-id'));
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
      },
    };
  },
};

export const collectionPage = {
  async render(ctx) {
    const def = collectionById(ctx.params.id);
    if (!def) {
      return {
        title: 'Collection not found — CINEMORA',
        html: `<div class="shell">${emptyState({
          iconName: 'grid',
          title: 'Collection not found',
          copy: 'That list has been retired or never existed. The full archive is one click away.',
          actions: '<a class="btn btn-primary btn-sm" href="#/collections">All collections</a>',
        })}</div>`,
        mount: () => {},
      };
    }

    let items = [];
    try {
      items = await api.collection(def);
    } catch (err) {
      console.warn('[CINEMORA] collection failed', err);
    }

    const others = COLLECTIONS.filter((c) => c.id !== def.id).slice(0, 6);

    const html = `
      <div class="shell">
        <header class="page-head page-head--band" style="--band:linear-gradient(140deg, ${def.colors[0]}, ${def.colors[1]})">
          <a class="back-link" href="#/collections">${svgIcon('left')} All collections</a>
          <span class="eyebrow">${escapeHtml(def.kicker)}</span>
          <h1>${escapeHtml(def.title)}</h1>
          <p>${escapeHtml(def.blurb)}</p>
          <div class="page-head__meta">
            <span class="chip chip--static">${items.length ? plural(items.length, 'title') : 'Loading'}</span>
            <button class="chip" type="button" data-action="random">${svgIcon('sparkle')} Surprise me</button>
          </div>
        </header>

        <div style="margin-top:1.6rem" id="collectionGrid">
          ${items.length ? `<div class="poster-grid">${posterGrid(items)}</div>` : skeletonGrid(12)}
        </div>

        ${!items.length ? `<div style="margin-top:1.4rem">${emptyState({
          iconName: 'sliders',
          title: 'This collection is empty right now',
          copy: 'The data source returned no titles for these filters. Try another collection while it refills.',
          actions: '<a class="btn btn-primary btn-sm" href="#/collections">Browse collections</a>',
        })}</div>` : ''}

        <section class="section">
          <div class="section__head">
            <div>
              <span class="eyebrow">Keep going</span>
              <h2 style="margin-top:.5rem">Other collections</h2>
            </div>
          </div>
          <div class="collection-grid">
            ${others.map((c) => collectionTile(c)).join('')}
          </div>
        </section>
      </div>`;

    return { title: `${def.title} — CINEMORA`, html, mount: () => {} };
  },
};
