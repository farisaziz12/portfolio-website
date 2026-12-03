import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { acceptsMarkdown, headersFile, mirrorFor, negotiablePages, negotiate } from './markdown-negotiation';

const STATIC_FILES = ['404.html', 'about/index.html', 'about.md', 'talks/index.html', 'talks.md', 'talks/a-b.c/index.html', 'talks/a-b.c.md', 'home.md', '404.md', 'llms.txt'];

/** Body of each static file, and what the deploy answers at paths that aren't files. */
const ASSETS: Record<string, string> = Object.fromEntries(STATIC_FILES.map((f) => [`/${f}`, `body of ${f}`]));

const MD = 'text/markdown';
const HTML = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

/** Stand-in for the CDN behind the edge function: static files, an SSR page, a redirect, else 404. */
function origin(path: string): Response {
  if (ASSETS[path]) return new Response(ASSETS[path], { status: 200 });
  if (path === '/') return new Response('<html>home</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
  if (path === '/consulting') return new Response(null, { status: 301, headers: { Location: '/services' } });
  if (path === '/api/contact') return new Response('{}', { status: 405 });
  return new Response('<html>404</html>', { status: 404, headers: { 'Content-Type': 'text/html' } });
}

async function run(path: string, accept: string) {
  const fetched: string[] = [];
  const res = await negotiate(
    new Request(`https://faziz-dev.com${path}`, { headers: { accept } }),
    async () => origin(new URL(path, 'https://x').pathname),
    async (url) => {
      fetched.push(url.pathname);
      // A fetch of /404.md goes back through the edge function, which makes it a 404.
      return url.pathname === '/404.md' ? new Response(ASSETS['/404.md'], { status: 404 }) : origin(url.pathname);
    },
  );
  return { res, fetched, body: res ? await res.text() : undefined };
}

describe('acceptsMarkdown', () => {
  it('matches markdown anywhere in the Accept list', () => {
    assert.ok(acceptsMarkdown(MD));
    assert.ok(acceptsMarkdown('text/markdown, text/html;q=0.9'));
    assert.ok(acceptsMarkdown('text/plain;q=0.5, text/markdown;q=1'));
    assert.ok(!acceptsMarkdown(HTML));
    assert.ok(!acceptsMarkdown(null));
  });
});

describe('negotiablePages', () => {
  it('keeps .md mirrors that have an HTML page, minus home and 404', () => {
    assert.deepEqual(negotiablePages(STATIC_FILES), ['about', 'talks', 'talks/a-b.c']);
  });

  it('drops a mirror with no HTML sibling', () => {
    assert.deepEqual(negotiablePages(['orphan.md', 'x/index.html']), []);
  });
});

describe('mirrorFor', () => {
  it('maps pages to their mirror, with or without a trailing slash', () => {
    assert.deepEqual(mirrorFor('/'), { path: '/home.md', status: 200 });
    assert.deepEqual(mirrorFor('/talks/'), { path: '/talks.md', status: 200 });
    assert.deepEqual(mirrorFor('/talks/a-b.c'), { path: '/talks/a-b.c.md', status: 200 });
  });

  it('answers /404 with the Markdown 404, and leaves mirrors and /home alone', () => {
    assert.deepEqual(mirrorFor('/404'), { path: '/404.md', status: 404 });
    assert.equal(mirrorFor('/talks.md'), null);
    assert.equal(mirrorFor('/home'), null);
  });
});

describe('negotiate', () => {
  it('serves the home mirror for Accept: text/markdown on /', async () => {
    const { res, body } = await run('/', MD);
    assert.equal(res?.status, 200);
    assert.equal(body, 'body of home.md');
    assert.equal(res?.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
    assert.equal(res?.headers.get('Vary'), 'Accept');
  });

  it('lets browsers through untouched', async () => {
    assert.equal((await run('/', HTML)).res, undefined);
    assert.equal((await run('/about', HTML)).res, undefined);
  });

  it('negotiates pages that have a mirror, with or without a trailing slash', async () => {
    assert.equal((await run('/about', MD)).body, 'body of about.md');
    assert.equal((await run('/talks/', MD)).body, 'body of talks.md');
    assert.equal((await run('/talks/a-b.c', MD)).body, 'body of talks/a-b.c.md');
  });

  it('answers unknown paths with a Markdown 404', async () => {
    const { res, body } = await run('/nope/deeper', MD);
    assert.equal(res?.status, 404);
    assert.equal(body, 'body of 404.md');
    assert.equal(res?.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
  });

  it('answers the short-path miss target /404 with a Markdown 404', async () => {
    const { res, body } = await run('/404', MD);
    assert.deepEqual([res?.status, body], [404, 'body of 404.md']);
  });

  it('serves /404.md as a 404, never a 200, whatever the Accept header', async () => {
    assert.equal((await run('/404.md', HTML)).res?.status, 404);
    assert.equal((await run('/404.md', MD)).res?.status, 404);
  });

  it('passes files, redirects and API routes through', async () => {
    assert.equal((await run('/llms.txt', MD)).res?.status, 200);
    assert.equal((await run('/llms.txt', MD)).body, 'body of llms.txt');
    assert.equal((await run('/talks.md', MD)).body, 'body of talks.md');
    assert.equal((await run('/consulting', MD)).res?.status, 301);
    assert.equal((await run('/api/contact', MD)).res?.status, 405);
  });

  it('only looks up the mirror, never the 404, for a page that has one', async () => {
    assert.deepEqual((await run('/about', MD)).fetched, ['/about.md']);
  });
});

describe('headersFile', () => {
  const out = headersFile(STATIC_FILES);

  it('types every .md file as Markdown and keeps it out of search', () => {
    assert.match(out, /^\/talks\.md\n {2}Content-Type: text\/markdown; charset=utf-8\n {2}X-Robots-Tag: noindex$/m);
    assert.match(out, /^\/404\.md\n/m);
  });

  it('varies negotiated pages on Accept, with and without a trailing slash', () => {
    assert.match(out, /^\/about\n {2}Vary: Accept$/m);
    assert.match(out, /^\/about\/\n {2}Vary: Accept$/m);
    assert.doesNotMatch(out, /^\/home\n/m);
  });
});
