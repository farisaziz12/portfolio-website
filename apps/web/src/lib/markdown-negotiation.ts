/**
 * `Accept: text/markdown` content negotiation, done in a Netlify Edge Function
 * (netlify/edge-functions/markdown-negotiation.ts) in front of the CDN.
 *
 * Every page except `/` is a static file, and `/` is CDN-cached, so
 * negotiation cannot live in page code: the first variant rendered would be
 * served to everyone. The edge function picks the variant before any cache is
 * consulted:
 *
 *   - `/` and every page with a `.md` mirror: `Accept: text/markdown` gets the
 *     mirror (`/` → `/home.md`, `/talks` → `/talks.md`).
 *   - Unknown paths: `Accept: text/markdown` gets `/404.md` with status 404.
 *   - `/404.md` is a 404 even when fetched by name.
 *
 * Browsers never send `text/markdown`, so HTML visitors never reach the
 * function (it is declared with an Accept header filter in netlify.toml).
 * `Vary: Accept` and the `.md` Content-Type for static files come from the
 * `_headers` file that `integrations/markdown-negotiation.ts` writes.
 *
 * No imports: this module is bundled into the Deno edge function as is.
 */

/** Path of the markdown 404 body (src/pages/404.md.ts). */
export const NOT_FOUND_MD = '/404.md';
/** Markdown mirror of `/` (src/pages/home.md.ts). */
export const HOME_MD = '/home.md';

export const MARKDOWN_HEADERS = { 'Content-Type': 'text/markdown; charset=utf-8', Vary: 'Accept', 'X-Robots-Tag': 'noindex' };

/** Same test the edge function's header filter applies, kept in code so it can't drift. */
export function acceptsMarkdown(accept: string | null | undefined): boolean {
  return /text\/markdown/i.test(accept ?? '');
}

/**
 * Page paths that can be negotiated: each `.md` mirror with an HTML sibling
 * (`talks.md` + `talks/index.html` → `talks`). `home.md` and `404.md` are
 * handled separately.
 */
export function negotiablePages(files: string[]): string[] {
  const set = new Set(files.map((f) => f.replace(/^\/+/, '')));
  return files
    .map((f) => f.replace(/^\/+/, ''))
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.slice(0, -'.md'.length))
    .filter((page) => page !== 'home' && page !== '404')
    .filter((page) => set.has(`${page}/index.html`) || set.has(`${page}.html`))
    .sort();
}

/**
 * The mirror to try for a Markdown request, or null when the path has none
 * (files, and the names of the mirrors themselves).
 */
export function mirrorFor(pathname: string): { path: string; status: number } | null {
  if (pathname === '/') return { path: HOME_MD, status: 200 };
  const page = pathname.replace(/\/+$/, '');
  // /404 itself (workshop-link misses redirect there: pages/workshops/attend/[token].astro).
  if (page === '/404') return { path: NOT_FOUND_MD, status: 404 };
  if (page === '/home' || page.endsWith('.md')) return null;
  return { path: `${page}.md`, status: 200 };
}

/**
 * `_headers` rules for the build output: Markdown type and noindex on every
 * `.md` file, `Vary: Accept` on every negotiated HTML page.
 */
export function headersFile(files: string[]): string {
  const rules: string[] = [];
  for (const f of files.map((x) => x.replace(/^\/+/, '')).filter((x) => x.endsWith('.md')).sort()) {
    rules.push(`/${f}`, `  Content-Type: ${MARKDOWN_HEADERS['Content-Type']}`, `  X-Robots-Tag: noindex`);
  }
  for (const page of negotiablePages(files)) {
    rules.push(`/${page}`, `  Vary: Accept`, `/${page}/`, `  Vary: Accept`);
  }
  return rules.join('\n') + '\n';
}

async function markdown(from: Response, status: number): Promise<Response> {
  return new Response(await from.text(), { status, headers: MARKDOWN_HEADERS });
}

/**
 * The edge function's logic. `next` continues to the static file or the SSR
 * function at the requested path; `fetchAsset` reads another path on the same
 * deploy. Returns undefined to let the request through untouched.
 */
export async function negotiate(
  request: Request,
  next: () => Promise<Response>,
  fetchAsset: (url: URL) => Promise<Response>,
): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (url.pathname === NOT_FOUND_MD) return markdown(await next(), 404);
  if (!acceptsMarkdown(request.headers.get('accept'))) return undefined;

  const target = mirrorFor(url.pathname);
  if (target) {
    const mirror = await fetchAsset(new URL(target.path, url));
    // /404.md answers 404 by design, so its body counts as found.
    if (mirror.ok || target.path === NOT_FOUND_MD) return markdown(mirror, target.status);
  }

  const res = await next();
  if (res.status !== 404) return res;
  return markdown(await fetchAsset(new URL(NOT_FOUND_MD, url)), 404);
}
