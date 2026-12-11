/* CINEMORA — 404 */

import { emptyState } from '../components.js';

export const notFoundPage = {
  async render() {
    return {
      title: 'Page not found — CINEMORA',
      html: `<div class="shell" style="padding-top:calc(var(--header-h) + 4rem)">
        ${emptyState({
          iconName: 'search',
          title: 'This reel does not exist',
          copy: 'The page you followed has been cut from the final edit. The catalogue is still waiting.',
          actions: `<a class="btn btn-primary" href="#/">Back home</a><a class="btn btn-ghost" href="#/movies">Browse films</a>`,
        })}
      </div>`,
      mount: () => {},
    };
  },
};

export default notFoundPage;
