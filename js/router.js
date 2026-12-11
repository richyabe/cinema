/* CINEMORA — tiny hash router with async page rendering */

import { qsa } from './utils.js';

const routes = [];
let current = { path: '/', query: {}, token: 0 };
let notFoundHandler = null;
let mountCleanup = null;
let onAfterRender = null;

function parseHash(hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const query = Object.fromEntries(new URLSearchParams(queryPart));
  return { path: path.replace(/\/+$/, '') || '/', query };
}

const compile = (pattern) => {
  const keys = [];
  const regex = new RegExp(`^${pattern.replace(/:([A-Za-z0-9_]+)/g, (_, key) => {
    keys.push(key);
    return '([^/]+)';
  })}$`);
  return { regex, keys };
};

export const router = {
  add(pattern, handler, meta = {}) {
    const { regex, keys } = compile(pattern);
    routes.push({ pattern, regex, keys, handler, meta });
    return this;
  },

  setNotFound(handler) {
    notFoundHandler = handler;
  },

  afterRender(fn) {
    onAfterRender = fn;
  },

  current() {
    return current;
  },

  async render() {
    const { path, query } = parseHash(window.location.hash);
    const token = ++current.token;
    current = { path, query, token };

    let matched = null;
    let params = {};
    for (const route of routes) {
      const result = route.regex.exec(path);
      if (result) {
        matched = route;
        params = Object.fromEntries(route.keys.map((key, i) => [key, decodeURIComponent(result[i + 1])]));
        break;
      }
    }

    const app = document.getElementById('app');
    if (!app) return;

    if (typeof mountCleanup === 'function') {
      try { mountCleanup(); } catch (err) { console.error(err); }
      mountCleanup = null;
    }

    const handler = matched?.handler || notFoundHandler;
    if (!handler) return;

    const ctx = { path, query, params, meta: matched?.meta || {} };
    let result;
    try {
      result = await handler(ctx);
    } catch (err) {
      console.error('[CINEMORA] page error', err);
      result = {
        title: 'Something went wrong — CINEMORA',
        html: `<div class="shell" style="padding-top:calc(var(--header-h) + 4rem)">
          <div class="empty-state">
            <div class="empty-state__icon"><svg class="i"><use href="#i-close"></use></svg></div>
            <h3>That reel snapped</h3>
            <p>${err?.status === 401 ? 'TMDB rejected the credentials. Open settings to supply a valid read token or switch to the sample catalogue.' : 'We could not load this page. Check your connection and try again.'}</p>
            <div class="empty-state__actions">
              <button class="btn btn-primary" type="button" data-open-settings>Open settings</button>
              <a class="btn btn-ghost" href="#/">Back home</a>
            </div>
          </div>
        </div>`,
        mount: () => {},
      };
    }

    if (token !== current.token) return;

    if (result?.title) document.title = result.title;
    app.innerHTML = `<div class="page">${result?.html || ''}</div>`;

    if (typeof result?.mount === 'function') {
      try {
        mountCleanup = result.mount(app) || null;
      } catch (err) {
        console.error('[CINEMORA] mount error', err);
      }
    }

    /* Keep the primary nav in sync */
    qsa('[data-nav]').forEach((link) => {
      const href = link.getAttribute('href') || '';
      const target = parseHash(href).path;
      const active = target === '/' ? path === '/' : path === target || path.startsWith(`${target}/`);
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });

    if (typeof onAfterRender === 'function') {
      try { onAfterRender(ctx, result); } catch (err) { console.error(err); }
    }
  },

  navigate(path, { replace = false } = {}) {
    const target = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`;
    if (replace) {
      history.replaceState(null, '', target);
      this.render();
      return;
    }
    if (window.location.hash === target) {
      this.render();
      return;
    }
    window.location.hash = target;
  },

  start() {
    window.addEventListener('hashchange', () => this.render());
    if (!window.location.hash) history.replaceState(null, '', '#/');
    return this.render();
  },
};

export default router;
