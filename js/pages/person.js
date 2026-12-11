/* CINEMORA — actor & director pages */

import { api } from '../api.js';
import { remember } from '../registry.js';
import { posterGrid, emptyState, svgIcon } from '../components.js';
import { escapeHtml, initials, plural, formatDate } from '../utils.js';

export const personPage = {
  async render(ctx) {
    const id = decodeURIComponent(ctx.params.id || '');
    let person = null;
    try {
      person = await api.person(id);
    } catch (err) {
      console.warn('[CINEMORA] person failed', err);
    }

    if (!person) {
      return {
        title: 'Person not found — CINEMORA',
        html: `<div class="shell" style="padding-top:calc(var(--header-h) + 3rem)">
          ${emptyState({
            iconName: 'search',
            title: 'Nobody by that name',
            copy: 'We could not find this person in the catalogue. Try searching from the header instead.',
            actions: '<a class="btn btn-primary" href="#/discover">Back to discover</a>',
          })}
        </div>`,
        mount: () => {},
      };
    }

    remember(person.titles || []);
    const roles = (person.roles || []).join(' · ') || 'Film industry';

    const html = `
      <div class="shell">
        <div class="person-hero">
          <div class="person-hero__photo">
            ${person.photoUrl
              ? `<img src="${escapeHtml(person.photoUrl)}" alt="${escapeHtml(person.name)}" decoding="async" />`
              : escapeHtml(initials(person.name))}
          </div>
          <div class="person-hero__body">
            <a class="back-link" href="#/discover">${svgIcon('left')} Discover</a>
            <span class="eyebrow">${escapeHtml(roles)}</span>
            <h1>${escapeHtml(person.name)}</h1>
            <div class="detail-meta">
              <span>${plural((person.titles || []).length, 'title')} in the catalogue</span>
              ${person.birthday ? `<span>Born ${escapeHtml(formatDate(person.birthday) || person.birthday)}</span>` : ''}
              ${person.placeOfBirth ? `<span>${escapeHtml(person.placeOfBirth)}</span>` : ''}
            </div>
            ${person.biography ? `
              <div>
                <p class="person-bio clamp-4" id="personBio">${escapeHtml(person.biography)}</p>
                <button class="read-more" type="button" data-person-more aria-expanded="false">Read more</button>
              </div>` : `<p class="person-bio">No biography is published for this person yet — the filmography below is the better introduction anyway.</p>`}
          </div>
        </div>

        <section class="section">
          <div class="page-section-title">
            <h2>Filmography</h2>
            <span class="result-count">Sorted by rating</span>
          </div>
          ${(person.titles || []).length
            ? `<div class="poster-grid">${posterGrid(person.titles)}</div>`
            : emptyState({ iconName: 'grid', title: 'No credits found', copy: 'This person is not attached to any title in the current catalogue.' })}
        </section>
      </div>`;

    return {
      title: `${person.name} — CINEMORA`,
      html,
      mount(root) {
        const bio = root.querySelector('#personBio');
        root.querySelector('[data-person-more]')?.addEventListener('click', (event) => {
          const open = bio.classList.toggle('clamp-4') === false;
          event.currentTarget.textContent = open ? 'Read less' : 'Read more';
          event.currentTarget.setAttribute('aria-expanded', String(open));
        });
      },
    };
  },
};

export default personPage;
