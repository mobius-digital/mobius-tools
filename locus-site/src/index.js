/* mobiuslocus.com: the static app, served from Cloudflare Workers static assets.
 *
 * The files are the same allow-list build GitHub Pages served (.github/pages/build-site.sh); this worker only sits in
 * front of them to do four things GitHub Pages could not:
 *   1. www.mobiuslocus.com and any non-apex host go to https://mobiuslocus.com, same path and query.
 *   2. The root opens Locus v6 (/profit/v6/). v5 (/profit/v5/) and the old app (/profit/) stay at their paths.
 *   3. Versioned files (SPEED-3). Every deploy has a build id (env.BUILD, the commit). v6's HTML is rewritten so its
 *      own scripts and styles load from /_v/<build>/profit/v6/..., and every relative import inside them inherits that
 *      prefix. Those answers are immutable for a year. A request for an OLD build id answers 404, so a tab left open
 *      across a deploy can never mix old and new modules: the import fails and the router reloads the page once.
 *   4. Everything else revalidates on every load (no-cache + ETag), instead of GitHub Pages' blind 10 minutes.
 */

const APEX = 'mobiuslocus.com';
const V6 = '/profit/v6/';
const VERSIONED = /^\/_v\/([A-Za-z0-9]{6,40})(\/.*)$/;
const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#|data:)/i;
const YEAR = 'public, max-age=31536000, immutable';
const REVALIDATE = 'no-cache';

const withHeaders = (res, set) => {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(set)) h.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
};

/** v6's HTML pages: the app shell and the public report page. */
const isV6Html = path => path === V6 || (path.startsWith(V6) && path.endsWith('.html') && !path.slice(V6.length).includes('/'));

/** Rewrites one relative script/style URL in a v6 page to its versioned address. */
class Versioner {
  constructor(attr, base, build) { this.attr = attr; this.base = base; this.build = build; }
  element(el) {
    const v = el.getAttribute(this.attr);
    if (!v || ABSOLUTE.test(v.trim())) return;
    const u = new URL(v.trim(), this.base);
    el.setAttribute(this.attr, `/_v/${this.build}${u.pathname}${u.search}`);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. One address. workers.dev and preview hosts are left alone so a deploy can be checked before the domain points here.
    if (url.hostname === 'www.' + APEX) {
      url.hostname = APEX;
      return Response.redirect(url.toString(), 301);
    }

    const build = String(env.BUILD || 'dev').slice(0, 40);
    const path = url.pathname;

    // 2. The root is the app. The hash (#/route) is kept by the browser across the redirect.
    if (path === '/' || path === '/index.html') {
      return new Response(null, { status: 302, headers: { Location: V6 + url.search, 'Cache-Control': REVALIDATE } });
    }

    // 3. Versioned files.
    const m = path.match(VERSIONED);
    if (m) {
      if (m[1] !== build) {
        return new Response('This file belongs to an older version of the app. Reload the page.', {
          status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
      }
      const inner = new URL(url);
      inner.pathname = m[2];
      const res = await env.ASSETS.fetch(new Request(inner.toString(), request));
      if (res.status !== 200 && res.status !== 304) return withHeaders(res, { 'Cache-Control': 'no-store' });
      return withHeaders(res, { 'Cache-Control': YEAR, 'X-Locus-Build': build });
    }

    // 4. Everything else, straight from the assets.
    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get('Content-Type') || '';
    if (res.status === 200 && isV6Html(path) && type.includes('text/html')) {
      const out = new HTMLRewriter()
        .on('script[src]', new Versioner('src', url, build))
        .on('link[href][rel="stylesheet"]', new Versioner('href', url, build))
        .on('link[href][rel="modulepreload"]', new Versioner('href', url, build))
        .transform(res);
      return withHeaders(out, { 'Cache-Control': REVALIDATE, 'X-Locus-Build': build });
    }
    if (res.status === 200 || res.status === 304) return withHeaders(res, { 'Cache-Control': REVALIDATE });
    return res;
  },
};
