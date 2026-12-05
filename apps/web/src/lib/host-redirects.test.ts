import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CANONICAL_ORIGIN, hostRedirectRules, isRedirectHost, pagePaths } from './host-redirects';
import { REDIRECTS } from './redirects';
import { SITE } from './site-url';

const FILES = ['index.html', 'talks/index.html', 'talks/a-b/index.html', 'talks.md', 'slides/deck/index.html', 'slides/deck/assets/x.js', 'llms.txt', '404.html'];

/** First matching rule for a host + path, as Netlify picks it (top to bottom, splat at the end). */
function resolve(rules: string, host: string, path: string): string | undefined {
  for (const line of rules.split('\n')) {
    const [from, to] = line.split(' ');
    if (!from?.startsWith('https://')) continue;
    const url = new URL(from);
    if (url.hostname !== host) continue;
    if (url.pathname === '/*') return to.replace(':splat', path.slice(1));
    if (url.pathname === path.replace(/(.)\/$/, '$1')) return to;
  }
  return undefined;
}

describe('host redirects', () => {
  const rules = hostRedirectRules(pagePaths(FILES), REDIRECTS);

  it('use the canonical origin', () => {
    assert.equal(CANONICAL_ORIGIN, SITE);
  });

  it('match the old domain and the production netlify.app host only', () => {
    for (const h of ['faziz-dev.com', 'www.faziz-dev.com', 'WWW.faziz-dev.com', 'faris-aziz.netlify.app']) assert.ok(isRedirectHost(h), h);
    for (const h of ['farisaziz.com', 'www.farisaziz.com', 'deploy-preview-74--faris-aziz.netlify.app', 'main--faris-aziz.netlify.app', '6b1453b810124bcd4a9db385--faris-aziz.netlify.app', 'localhost']) {
      assert.ok(!isRedirectHost(h), h);
    }
  });

  it('send pages to their trailing-slash URL in one hop, with or without the slash', () => {
    for (const host of ['faziz-dev.com', 'www.faziz-dev.com', 'faris-aziz.netlify.app']) {
      assert.equal(resolve(rules, host, '/talks'), 'https://farisaziz.com/talks/');
      assert.equal(resolve(rules, host, '/talks/'), 'https://farisaziz.com/talks/');
      assert.equal(resolve(rules, host, '/slides/deck'), 'https://farisaziz.com/slides/deck/');
      assert.equal(resolve(rules, host, '/'), 'https://farisaziz.com/');
    }
  });

  it('send retired paths straight to their replacement', () => {
    assert.equal(resolve(rules, 'faziz-dev.com', '/consulting'), 'https://farisaziz.com/services/');
    assert.equal(resolve(rules, 'www.faziz-dev.com', '/track-record/'), 'https://farisaziz.com/impact/');
  });

  it('keep files and unknown paths as they are, so a missing page is still a 404', () => {
    assert.equal(resolve(rules, 'faziz-dev.com', '/llms.txt'), 'https://farisaziz.com/llms.txt');
    assert.equal(resolve(rules, 'faziz-dev.com', '/talks.md'), 'https://farisaziz.com/talks.md');
    assert.equal(resolve(rules, 'faziz-dev.com', '/no-such-page'), 'https://farisaziz.com/no-such-page');
  });

  it('are forced (301!) so a static file at the path never shadows them', () => {
    for (const line of rules.split('\n').filter((l) => l.startsWith('https://'))) assert.match(line, / 301!$/);
  });
});
