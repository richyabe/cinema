/* CINEMORA — film & series detail pages */

import { api } from '../api.js';
import { store } from '../store.js';
import { remember } from '../registry.js';
import { openTrailer, posterGrid, emptyState, svgIcon, ratingRing } from '../components.js';
import { GENRES } from '../collections.js';
import { CONFIG, LANGUAGES } from '../config.js';
import {
  escapeHtml, formatRuntime, formatDate, formatCount, slugify, initials, yearOf,
} from '../utils.js';

const genreSlug = (name) => GENRES.find((g) => g.name.toLowerCase() === String(name).toLowerCase())?.slug || null;

const genreChips = (title) => (title.genres || []).map((g) => {
  const slug = genreSlug(g.name);
  return slug
    ? `<a class="chip" href="#/genre/${slug}">${escapeHtml(g.name)}</a>`
    : `<span class="chip chip--static">${escapeHtml(g.name)}</span>`;
}).join('');

const personHref = (person) => `#/person/${person.personId || slugify(person.name)}`;

const castBlock = (title) => {
  if (!title.cast?.length) return '';
  return `
    <section class="section" style="margin:1.8rem 0 0">
      <div class="page-section-title"><h2>Cast</h2><span class="result-count">${title.cast.length} billed</span></div>
      <div class="cast-grid">
        ${title.cast.slice(0, 12).map((person) => `
          <a class="cast-card" href="${personHref(person)}">
            <span class="cast-card__avatar">
              ${person.profileUrl
                ? `<img src="${escapeHtml(person.profileUrl)}" alt="${escapeHtml(person.name)}" loading="lazy" decoding="async" />`
                : escapeHtml(initials(person.name))}
            </span>
            <span class="cast-card__name">${escapeHtml(person.name)}</span>
            ${person.character ? `<span class="cast-card__role clamp-2">${escapeHtml(person.character)}</span>` : ''}
          </a>`).join('')}
      </div>
    </section>`;
};

const seasonsBlock = (title) => {
  if (title.type !== 'tv' || !title.seasons?.length) return '';
  return `
    <section class="section" style="margin:1.8rem 0 0">
      <div class="page-section-title">
        <h2>Seasons &amp; episodes</h2>
        <span class="result-count">${title.seasonCount || title.seasons.length} seasons · ${title.episodeCount || '—'} episodes</span>
      </div>
      <div class="season-list">
        ${title.seasons.map((season, index) => `
          <div class="season ${index === 0 ? 'is-open' : ''}" data-season="${season.seasonNumber}">
            <button class="season__toggle" type="button" aria-expanded="${index === 0}">
              <span class="season__num">S${String(season.seasonNumber).padStart(2, '0')}</span>
              <span class="season__name">${escapeHtml(season.name || `Season ${season.seasonNumber}`)}</span>
              <span class="season__count">${season.episodeCount || season.episodes?.length || ''} ${season.airDate ? `· ${String(season.airDate).slice(0, 4)}` : ''}</span>
              <span class="season__chev">${svgIcon('right')}</span>
            </button>
            <div class="season__panel" ${index === 0 ? '' : 'hidden'}>
              <p class="tiny muted" style="padding:.9rem 1rem">Loading episodes…</p>
            </div>
          </div>`).join('')}
      </div>
    </section>`;
};

const factsBlock = (title) => {
  const facts = [];
  if (title.releaseDate) facts.push(['Release date', formatDate(title.releaseDate)]);
  if (title.year && !title.releaseDate) facts.push(['Released', String(title.year)]);
  if (title.runtime) facts.push([title.type === 'tv' ? 'Episode runtime' : 'Runtime', formatRuntime(title.runtime)]);
  if (title.status) facts.push(['Status', title.status]);
  if (title.language) facts.push(['Original language', LANGUAGES[title.language] || title.language.toUpperCase()]);
  if (title.countries?.length) facts.push(['Country', title.countries.slice(0, 3).join(', ')]);
  if (title.director?.length) {
    const people = title.directors?.length ? title.directors : title.director.map((name) => ({ name }));
    facts.push(['Directed by', people
      .map((person) => `<a href="#/person/${person.personId || slugify(person.name)}">${escapeHtml(person.name)}</a>`)
      .join(', ')]);
  }
  if (title.writers?.length) facts.push(['Written by', title.writers.slice(0, 3).map((w) => escapeHtml(w)).join(', ')]);
  if (title.votes) facts.push(['Votes', formatCount(title.votes)]);
  if (title.awards) facts.push(['Awards', escapeHtml(title.awards)]);
  if (title.facts?.budget) facts.push(['Budget', `$${formatCount(title.facts.budget)}`]);
  if (title.facts?.revenue) facts.push(['Box office', `$${formatCount(title.facts.revenue)}`]);
  if (title.facts?.networks?.length) facts.push(['Network', escapeHtml(title.facts.networks.join(', '))]);
  if (title.facts?.companies?.length) facts.push(['Production', escapeHtml(title.facts.companies.join(', '))]);
  return facts;
};

export const detailPage = {
  async render(ctx) {
    const type = (ctx.params.type || ctx.meta?.type) === 'tv' ? 'tv' : 'movie';
    let title = null;
    try {
      title = await api.title(type, ctx.params.id);
    } catch (err) {
      console.warn('[CINEMORA] title failed', err);
    }

    if (!title) {
      return {
        title: 'Title not found — CINEMORA',
        html: `<div class="shell" style="padding-top:calc(var(--header-h) + 3rem)">
          ${emptyState({
            iconName: 'search',
            title: 'We could not find that title',
            copy: 'It may have been removed from the catalogue, or the identifier is off by a character.',
            actions: `<a class="btn btn-primary" href="#/${type === 'tv' ? 'tv' : 'movies'}">Back to ${type === 'tv' ? 'series' : 'movies'}</a>`,
          })}
        </div>`,
        mount: () => {},
      };
    }

    remember([title]);
    store.addRecent(title);

    const saved = store.inWatchlist(title.key);
    const fav = store.inFavourites(title.key);
    const meta = [
      title.year ? `<span>${title.year}</span>` : '',
      title.type === 'tv'
        ? (title.seasonCount ? `<span>${title.seasonCount} season${title.seasonCount > 1 ? 's' : ''}</span>` : '')
        : (title.runtime ? `<span>${formatRuntime(title.runtime)}</span>` : ''),
      title.releaseDate ? `<span>${escapeHtml(formatDate(title.releaseDate, { short: true }))}</span>` : '',
      title.countries?.length ? `<span>${escapeHtml(title.countries[0])}</span>` : '',
    ].filter(Boolean).join('<span class="dot-sep">·</span>');

    const facts = factsBlock(title);
    const html = `
      <section class="detail-hero">
        <div class="detail-hero__bg">
          ${title.backdropUrl
            ? `<img src="${escapeHtml(title.backdropUrl)}" ${title.backdropSrcSet ? `srcset="${escapeHtml(title.backdropSrcSet)}" sizes="100vw"` : ''} alt="" fetchpriority="high" decoding="async" />`
            : '<div style="height:100%;background:linear-gradient(140deg,#1a1020,#07070b)"></div>'}
        </div>
        <div class="detail-hero__inner">
          <a class="back-link" href="#/${title.type === 'tv' ? 'tv' : 'movies'}">${svgIcon('left')} Back to ${title.type === 'tv' ? 'series' : 'movies'}</a>
          <div class="detail-grid">
            <div class="detail-poster">
              ${title.posterUrl
                ? `<img src="${escapeHtml(title.posterUrl)}" ${title.posterSrcSet ? `srcset="${escapeHtml(title.posterSrcSet)}" sizes="264px"` : ''} alt="${escapeHtml(`${title.title} poster`)}" decoding="async" />`
                : `<div style="display:grid;place-items:center;height:100%;font-size:2rem;font-weight:800;color:var(--muted)">${escapeHtml(initials(title.title))}</div>`}
            </div>
            <div class="detail-main">
              <span class="eyebrow">${title.type === 'tv' ? 'Series' : 'Film'}${title.year ? ` · ${title.year}` : ''}</span>
              <h1 class="detail-title">${escapeHtml(title.title)}</h1>
              ${title.tagline ? `<p class="detail-tagline">“${escapeHtml(title.tagline)}”</p>` : ''}
              <div class="detail-meta">
                ${title.rating ? `<span class="rating-block">${ratingRing(title.rating)}<span><b>${Number(title.rating).toFixed(1)}</b> <small>/ 10</small>${title.votes ? `<br /><small>${formatCount(title.votes)} votes</small>` : '<br /><small>viewer rating</small>'}</span></span>` : ''}
                ${meta}
              </div>
              <div class="detail-genres">${genreChips(title)}</div>
              <div class="detail-actions">
                <button class="btn btn-primary" type="button" data-action="telegram" data-key="${escapeHtml(title.key)}">${svgIcon('send')} Download via Telegram</button>
                <button class="btn btn-ghost" type="button" data-action="trailer" data-key="${escapeHtml(title.key)}">${svgIcon('play')} Watch trailer</button>
                <button class="btn ${saved ? 'btn-ghost is-on' : 'btn-ghost'}" type="button" data-action="watchlist" data-key="${escapeHtml(title.key)}" aria-pressed="${saved}">
                  ${svgIcon(saved ? 'check' : 'plus')} <span class="btn-label">${saved ? 'In watchlist' : 'Watchlist'}</span>
                </button>
                <button class="btn ${fav ? 'btn-ghost is-on' : 'btn-ghost'}" type="button" data-action="favourite" data-key="${escapeHtml(title.key)}" aria-pressed="${fav}">
                  ${svgIcon('heart')} <span class="btn-label">${fav ? 'Favourited' : 'Favourite'}</span>
                </button>
                <button class="btn btn-quiet" type="button" data-action="share" data-key="${escapeHtml(title.key)}">${svgIcon('share')} Share</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div class="shell">
        <div class="detail-body-grid">
          <div>
            <section class="prose-block">
              <h2>Synopsis</h2>
              <p class="prose-block__text is-clamped" id="synopsisText">${escapeHtml(title.overview || 'No synopsis has been published for this title yet.')}</p>
              ${(title.overview || '').length > 420 ? `<button class="read-more" type="button" data-read-more aria-expanded="false">Read more</button>` : ''}
            </section>

            ${castBlock(title)}
            ${seasonsBlock(title)}

            <section class="section" style="margin:1.8rem 0 0" id="similarSection">
              <div class="page-section-title"><h2>More like this</h2></div>
              <div id="similarGrid">${'<div class="skeleton" style="height:300px;border-radius:var(--radius)"></div>'}</div>
            </section>

            <section class="section" style="margin:1.8rem 0 0" id="relatedSection" hidden>
              <div class="page-section-title"><h2>Related from the same era</h2></div>
              <div id="relatedGrid"></div>
            </section>
          </div>

          <aside>
            <div class="prose-block">
              <h2>Details</h2>
              <dl class="facts">
                ${facts.map(([label, value]) => `<div class="fact"><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`).join('')}
              </dl>
            </div>

            <div class="telegram-panel" style="margin-top:1.4rem">
              <h3>${svgIcon('send')} Download via Telegram</h3>
              <p>Our delivery bot confirms availability for your region and returns file size, audio tracks and subtitles — only for titles we are licensed to distribute.</p>
              <div class="telegram-panel__file">
                <span>Request ID</span>
                <code>${escapeHtml(`${title.type === 'tv' ? 'series' : 'movie'}_${title.id}`)}</code>
              </div>
              <a class="btn btn-primary" href="${CONFIG.telegram.deepLink(title.type, title.id)}" target="_blank" rel="noopener">${svgIcon('send')} Open @${escapeHtml(CONFIG.telegram.bot)}</a>
              <p class="tiny">Not licensed in your region? The bot will tell you and suggest an authorised alternative.</p>
            </div>

            <div class="banner" style="margin-top:1.4rem">
              ${svgIcon('sparkle')}
              <span><strong>Legal:</strong> this page hosts metadata only. Trailers are streamed by YouTube; downloads are handled by the bot and limited to licensed titles.</span>
            </div>
          </aside>
        </div>
      </div>`;

    return {
      title: `${title.title}${title.year ? ` (${title.year})` : ''} — CINEMORA`,
      html,
      mount(root) {
        const synopsis = root.querySelector('#synopsisText');
        root.querySelector('[data-read-more]')?.addEventListener('click', (event) => {
          const open = synopsis.classList.toggle('is-clamped') === false;
          event.currentTarget.textContent = open ? 'Read less' : 'Read more';
          event.currentTarget.setAttribute('aria-expanded', String(open));
        });

        /* Similar + related */
        api.similar(title, 12).then((items) => {
          const grid = root.querySelector('#similarGrid');
          if (!grid) return;
          grid.innerHTML = items.length
            ? `<div class="poster-grid">${posterGrid(items)}</div>`
            : `<p class="muted tiny">No close matches in this catalogue yet.</p>`;
        }).catch(() => {});

        api.related(title, 12)
          .then((items) => {
            const section = root.querySelector('#relatedSection');
            const grid = root.querySelector('#relatedGrid');
            if (!section || !grid || !items.length) return;
            section.hidden = false;
            grid.innerHTML = `<div class="poster-grid">${posterGrid(items)}</div>`;
          })
          .catch(() => {});

        /* Seasons */
        root.querySelectorAll('[data-season]').forEach((seasonEl) => {
          const number = seasonEl.getAttribute('data-season');
          const panel = seasonEl.querySelector('.season__panel');
          const toggle = seasonEl.querySelector('.season__toggle');
          let loaded = false;

          const loadEpisodes = () => {
            if (loaded) return;
            loaded = true;
            api.season(title.type, title.id, number).then((episodes) => {
              if (!episodes.length) {
                panel.innerHTML = '<p class="tiny muted" style="padding:.9rem 1rem">Episode details are not available for this season.</p>';
                return;
              }
              panel.innerHTML = episodes.map((ep) => `
                <div class="episode">
                  <span class="episode__num">${String(ep.episodeNumber).padStart(2, '0')}</span>
                  <div>
                    <p class="episode__title">${escapeHtml(ep.name || `Episode ${ep.episodeNumber}`)}</p>
                    ${ep.overview ? `<p class="episode__overview clamp-3">${escapeHtml(ep.overview)}</p>` : ''}
                  </div>
                  <div class="episode__meta">
                    ${ep.airDate ? `<span>${escapeHtml(formatDate(ep.airDate, { short: true }) || '')}</span>` : ''}
                    ${ep.rating ? `<span class="rating-inline">${svgIcon('star')}${Number(ep.rating).toFixed(1)}</span>` : ''}
                  </div>
                </div>`).join('');
            }).catch(() => {
              panel.innerHTML = '<p class="tiny muted" style="padding:.9rem 1rem">Could not load episodes.</p>';
            });
          };

          toggle?.addEventListener('click', () => {
            const open = seasonEl.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', String(open));
            panel.hidden = !open;
            if (open) loadEpisodes();
          });

          if (seasonEl.classList.contains('is-open')) loadEpisodes();
        });
      },
    };
  },
};

export default detailPage;
