/* CINEMORA — discovery tools: of-the-day, random, compare, people, moods */

import { api } from '../api.js';
import { MOODS, CURATED_PEOPLE, GENRES } from '../collections.js';
import { remember } from '../registry.js';
import { svgIcon, posterCard } from '../components.js';
import { escapeHtml, dayIndex, formatRuntime, formatCount, slugify, debounce, initials } from '../utils.js';

const emptyPick = (slot) => `
  <div class="compare-pick__empty" style="display:grid;gap:.5rem;justify-items:center;width:100%">
    <span class="tiny muted">Film ${slot === 0 ? 'A' : 'B'}</span>
    <input type="search" data-compare-input="${slot}" placeholder="Search a title…" aria-label="Search film ${slot === 0 ? 'A' : 'B'}"
      style="width:100%;padding:.5rem .7rem;border-radius:var(--radius-pill);border:1px solid var(--line-strong);background:rgba(0,0,0,.3);font-size:.8rem" />
    <div data-compare-sugg="${slot}" style="width:100%;display:grid;gap:.2rem"></div>
  </div>`;

const pickCard = (title, slot) => `
  ${title.posterUrl ? `<img src="${escapeHtml(title.posterUrl)}" alt="" loading="lazy" decoding="async" />` : `<span class="cast-card__avatar" style="width:64px;height:64px;border-radius:8px">${escapeHtml(initials(title.title))}</span>`}
  <span class="compare-pick__name">${escapeHtml(title.title)}${title.year ? ` <span class="muted">(${title.year})</span>` : ''}</span>
  <button class="chip" type="button" data-clear-compare="${slot}">Change</button>`;

export const discoverPage = {
  async render() {
    let motd = null;
    try {
      const top = await api.topRated();
      motd = top.length ? top[dayIndex(top.length, 'motd')] : null;
      if (motd) remember([motd]);
    } catch (err) {
      console.warn('[CINEMORA] movie of the day unavailable', err);
    }

    const html = `
      <div class="shell">
        <header class="page-head">
          <span class="eyebrow">Discovery lab</span>
          <h1>Find the film you did not <span class="accent">know you wanted</span></h1>
          <p>Tools for the indecisive: a film of the day, a random picker that respects quality, a side-by-side comparator and people-first browsing.</p>
        </header>

        <div class="discover-grid">
          <article class="tool-card" id="motdCard">
            <div class="tool-card__head">
              <h2>${svgIcon('sparkle')} Movie of the day</h2>
              <p>Chosen once per day from the top-rated tier. No refresh, no arguing.</p>
            </div>
            ${motd ? `
              <div class="random-stage">
                ${motd.posterUrl ? `<img src="${escapeHtml(motd.posterUrl)}" alt="" loading="lazy" decoding="async" />` : ''}
                <div class="random-stage__body">
                  <span class="random-stage__title">${escapeHtml(motd.title)}</span>
                  <span class="random-stage__meta">${[motd.year, (motd.genreNames || []).slice(0, 2).join(' · '), motd.rating ? `${Number(motd.rating).toFixed(1)}/10` : ''].filter(Boolean).map(escapeHtml).join(' · ')}</span>
                  <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.3rem">
                    <a class="btn btn-primary btn-sm" href="#/${motd.type}/${motd.id}">Open</a>
                    <button class="btn btn-ghost btn-sm" type="button" data-action="watchlist" data-key="${escapeHtml(motd.key)}">Watchlist</button>
                  </div>
                </div>
              </div>` : '<p class="tiny muted">The catalogue is still loading.</p>'}
          </article>

          <article class="tool-card" id="randomCard">
            <div class="tool-card__head">
              <h2>${svgIcon('sparkle')} Random picker</h2>
              <p>A weighted roll through well-reviewed films and series. Land on something, commit to it.</p>
            </div>
            <div class="random-stage" id="randomStage">
              <div class="skeleton" style="width:96px;aspect-ratio:2/3;border-radius:8px"></div>
              <div class="random-stage__body">
                <span class="random-stage__title">Ready when you are</span>
                <span class="random-stage__meta">Press roll — we will not pick anything below a 7.2.</span>
              </div>
            </div>
            <div class="field-row">
              <button class="btn btn-primary" type="button" data-random-roll>${svgIcon('sparkle')} Roll the dice</button>
              <a class="btn btn-ghost" href="#/browse?type=all&sort=rating" hidden data-random-open>Open details</a>
            </div>
          </article>

          <article class="tool-card tool-card--wide" id="compareCard">
            <div class="tool-card__head">
              <h2>${svgIcon('sliders')} Compare two films</h2>
              <p>Pick two titles and see ratings, runtime, release year and vote counts side by side. Useful for group chats.</p>
            </div>
            <div class="compare-picks">
              <div class="compare-pick" data-compare-slot="0">${emptyPick(0)}</div>
              <div class="compare-pick" data-compare-slot="1">${emptyPick(1)}</div>
            </div>
            <div class="compare-table" id="compareResult">
              <p class="tiny muted">Choose both films to compare them.</p>
            </div>
          </article>

          <article class="tool-card">
            <div class="tool-card__head">
              <h2>${svgIcon('search')} Actors &amp; directors</h2>
              <p>Search a name to see everything we hold by or with them.</p>
            </div>
            <div class="field-row">
              <input type="search" data-people-input placeholder="Try “Nolan”, “Cate Blanchett”…" aria-label="Search people" />
            </div>
            <div id="peopleResults" style="display:grid;gap:.3rem">
              ${CURATED_PEOPLE.slice(0, 6).map((p) => `
                <a class="search-hit" href="#/person/${slugify(p.name)}" style="padding:.45rem .5rem">
                  <span class="search-hit__ph" aria-hidden="true">${escapeHtml(initials(p.name))}</span>
                  <span class="search-hit__body"><span class="search-hit__title">${escapeHtml(p.name)}</span>
                  <span class="search-hit__meta">${escapeHtml(p.role)}</span></span>
                </a>`).join('')}
            </div>
          </article>

          <article class="tool-card">
            <div class="tool-card__head">
              <h2>${svgIcon('grid')} Advanced filters</h2>
              <p>Shortcuts into the catalogue's filter engine.</p>
            </div>
            <div class="chip-row">
              <a class="chip" href="#/browse?type=movie&minRating=8&sort=rating">Rated 8+</a>
              <a class="chip" href="#/browse?type=movie&year=2020s&sort=popular">This decade</a>
              <a class="chip" href="#/browse?type=movie&year=1990s&sort=rating">1990s</a>
              <a class="chip" href="#/browse?type=movie&language=ja&sort=rating">Japanese</a>
              <a class="chip" href="#/browse?type=movie&language=ko&sort=rating">Korean</a>
              <a class="chip" href="#/browse?type=tv&sort=rating">Best series</a>
              <a class="chip" href="#/browse?type=movie&genre=${GENRES.find((g) => g.slug === 'documentary').movieId}&genreName=Documentary">Documentaries</a>
              <a class="chip" href="#/browse?type=movie&sort=oldest">Silent era onward</a>
            </div>
          </article>
        </div>

        <section class="section">
          <div class="section__head">
            <div>
              <span class="eyebrow">By feeling</span>
              <h2 style="margin-top:.5rem">Pick a mood, not a genre</h2>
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
      title: 'Discover — CINEMORA',
      html,
      mount(root) {
        /* Random picker */
        const stage = root.querySelector('#randomStage');
        const openLink = root.querySelector('[data-random-open]');
        let current = null;
        let rolling = false;

        const roll = async () => {
          if (rolling) return;
          rolling = true;
          stage.classList.add('is-spinning');
          const picked = await api.randomRecord().catch(() => null);
          window.setTimeout(() => {
            if (!stage.isConnected) return;
            stage.classList.remove('is-spinning');
            rolling = false;
            if (!picked) {
              stage.querySelector('.random-stage__title').textContent = 'Nothing to pick yet';
              return;
            }
            current = picked;
            remember([picked]);
            stage.innerHTML = `
              ${picked.posterUrl ? `<img src="${escapeHtml(picked.posterUrl)}" alt="" loading="lazy" decoding="async" />` : ''}
              <div class="random-stage__body">
                <span class="random-stage__title">${escapeHtml(picked.title)}</span>
                <span class="random-stage__meta">${[picked.year, formatRuntime(picked.runtime), (picked.genreNames || []).slice(0, 2).join(' · '), picked.rating ? `${Number(picked.rating).toFixed(1)}/10` : ''].filter(Boolean).map(escapeHtml).join(' · ')}</span>
                <span class="random-stage__meta clamp-2">${escapeHtml(picked.overview || '')}</span>
              </div>`;
            if (openLink) {
              openLink.hidden = false;
              openLink.href = `#/${picked.type}/${picked.id}`;
            }
          }, 620);
        };

        root.querySelector('[data-random-roll]')?.addEventListener('click', roll);

        /* Compare tool */
        const picks = [null, null];
        const slots = [...root.querySelectorAll('[data-compare-slot]')];
        const result = root.querySelector('#compareResult');

        const metricRows = (a, b) => {
          const rows = [
            { label: 'Rating', a: a.rating, b: b.rating, fmt: (v) => (v ? `${Number(v).toFixed(1)} / 10` : '—'), better: 'high' },
            { label: 'Released', a: a.year, b: b.year, fmt: (v) => (v ? String(v) : '—') },
            { label: 'Runtime', a: a.runtime, b: b.runtime, fmt: (v) => formatRuntime(v) || '—' },
            { label: 'Votes', a: a.votes, b: b.votes, fmt: (v) => (v ? formatCount(v) : '—'), better: 'high' },
            { label: 'Seasons', a: a.seasonCount, b: b.seasonCount, fmt: (v) => (v ? String(v) : '—'), better: 'high' },
          ];
          return rows.map((row) => {
            const aVal = row.a || 0;
            const bVal = row.b || 0;
            const aBetter = row.better && aVal > bVal;
            const bBetter = row.better && bVal > aVal;
            return `<div class="compare-row">
              <span class="compare-value ${aBetter ? 'is-better' : ''}">${escapeHtml(row.fmt(row.a))}</span>
              <span class="compare-row__label">${escapeHtml(row.label)}</span>
              <span class="compare-value ${bBetter ? 'is-better' : ''}">${escapeHtml(row.fmt(row.b))}</span>
            </div>`;
          }).join('');
        };

        const paintResult = () => {
          if (!picks[0] || !picks[1]) {
            result.innerHTML = '<p class="tiny muted">Choose both films to compare them.</p>';
            return;
          }
          const [a, b] = picks;
          const verdict = (a.rating || 0) === (b.rating || 0)
            ? 'Dead heat on rating.'
            : `${(a.rating || 0) > (b.rating || 0) ? a.title : b.title} wins on rating by ${Math.abs((a.rating || 0) - (b.rating || 0)).toFixed(1)}.`;
          result.innerHTML = `${metricRows(a, b)}
            <p class="tiny" style="margin-top:.5rem;color:var(--text-2)">${escapeHtml(verdict)}</p>`;
        };

        slots.forEach((slot, index) => {
          const paint = () => {
            slot.innerHTML = picks[index] ? pickCard(picks[index], index) : emptyPick(index);
            bind(slot, index);
          };

          const search = debounce(async (value, container) => {
            if (value.trim().length < 2) {
              container.innerHTML = '';
              return;
            }
            const data = await api.search(value).catch(() => ({ items: [] }));
            container.innerHTML = (data.items || []).slice(0, 5).map((item) => `
              <button class="search-hit" type="button" data-compare-pick="${escapeHtml(item.key)}" style="padding:.4rem .45rem">
                ${item.posterUrl ? `<img src="${escapeHtml(item.posterUrl)}" alt="" loading="lazy" />` : '<span class="search-hit__ph"></span>'}
                <span class="search-hit__body">
                  <span class="search-hit__title">${escapeHtml(item.title)}</span>
                  <span class="search-hit__meta">${[item.year, (item.genreNames || [])[0]].filter(Boolean).map(escapeHtml).join(' · ')}</span>
                </span>
              </button>`).join('') || '<p class="tiny muted" style="padding:.4rem">No matches.</p>';
            container.querySelectorAll('[data-compare-pick]').forEach((btn) => {
              btn.addEventListener('click', async () => {
                const title = await api.title(itemType(btn.getAttribute('data-compare-pick')), itemId(btn.getAttribute('data-compare-pick')));
                const basic = (data.items || []).find((i) => i.key === btn.getAttribute('data-compare-pick'));
                picks[index] = title || basic;
                if (picks[index]) remember([picks[index]]);
                paint();
                paintResult();
              });
            });
          }, 220);

          const itemType = (key) => key.split('-')[0];
          const itemId = (key) => key.split('-').slice(1).join('-');

          function bind(container, slotIndex) {
            const input = container.querySelector(`[data-compare-input="${slotIndex}"]`);
            const sugg = container.querySelector(`[data-compare-sugg="${slotIndex}"]`);
            if (input && sugg) {
              input.addEventListener('input', (event) => search(event.target.value, sugg));
            }
            container.querySelector(`[data-clear-compare="${slotIndex}"]`)?.addEventListener('click', () => {
              picks[slotIndex] = null;
              paint();
              paintResult();
            });
          }

          paint();
        });

        /* People search */
        const peopleInput = root.querySelector('[data-people-input]');
        const peopleResults = root.querySelector('#peopleResults');
        const searchPeople = debounce(async (value) => {
          if (value.trim().length < 2) return;
          const people = await api.personSearch(value).catch(() => []);
          peopleResults.innerHTML = people.length
            ? people.map((p) => `
              <a class="search-hit" href="#/person/${encodeURIComponent(p.id)}" style="padding:.45rem .5rem">
                ${p.profileUrl ? `<img src="${escapeHtml(p.profileUrl)}" alt="" loading="lazy" />` : `<span class="search-hit__ph" aria-hidden="true">${escapeHtml(initials(p.name))}</span>`}
                <span class="search-hit__body"><span class="search-hit__title">${escapeHtml(p.name)}</span>
                <span class="search-hit__meta">${escapeHtml(p.role || '')}</span></span>
              </a>`).join('')
            : '<p class="tiny muted" style="padding:.5rem">Nobody found with that name.</p>';
        }, 260);
        peopleInput?.addEventListener('input', (event) => searchPeople(event.target.value));
      },
    };
  },
};

export default discoverPage;

