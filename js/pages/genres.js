/* CINEMORA — genre index */

import { GENRES } from '../collections.js';
import { escapeHtml, plural } from '../utils.js';
import { svgIcon } from '../components.js';

export const genresPage = {
  async render() {
    const html = `
      <div class="shell">
        <header class="page-head">
          <span class="eyebrow">Fourteen worlds</span>
          <h1>Browse by <span class="accent">genre</span></h1>
          <p>Every genre is a promise about the kind of evening you are about to have. Pick a world and we will keep the shelves stocked.</p>
          <div class="page-head__meta">
            <span class="chip chip--static">${svgIcon('grid')} ${plural(GENRES.length, 'genre')}</span>
            <span class="chip chip--static">Films &amp; series</span>
            <span class="chip chip--static">Curated per category</span>
          </div>
        </header>

        <div class="genre-grid">
          ${GENRES.map((genre) => `
            <a class="genre-tile" href="#/genre/${genre.slug}" style="--tile-bg:${genre.bg}">
              <span class="genre-tile__count">${genre.anime ? 'Animation · Japan' : 'Collection'}</span>
              <span>
                <span class="genre-tile__name">${escapeHtml(genre.name)}</span>
                <span class="genre-tile__sub">${escapeHtml(genre.blurb)}</span>
              </span>
            </a>`).join('')}
        </div>

        <section class="section">
          <div class="section__head">
            <div>
              <span class="eyebrow">Not sure where to start?</span>
              <h2 style="margin-top:.5rem">Let the catalogue choose</h2>
              <p class="section__lead">A random film from the highest-rated tier, or a curated collection assembled by hand.</p>
            </div>
          </div>
          <div class="mood-grid">
            <button class="mood-tile" type="button" data-action="random"><span class="mood-tile__dot"></span><span>Random pick<small>One click, one film</small></span></button>
            <a class="mood-tile" href="#/collections"><span class="mood-tile__dot" style="--dot:#8b6cff"></span><span>Collections<small>Editorial lists</small></span></a>
            <a class="mood-tile" href="#/discover"><span class="mood-tile__dot" style="--dot:#4fd1c5"></span><span>Discover<small>Tools &amp; comparisons</small></span></a>
            <a class="mood-tile" href="#/browse?type=movie&sort=rating"><span class="mood-tile__dot" style="--dot:#ffc247"></span><span>Top rated<small>The canon</small></span></a>
          </div>
        </section>
      </div>`;

    return { title: 'Genres — CINEMORA', html, mount: () => {} };
  },
};

export default genresPage;
