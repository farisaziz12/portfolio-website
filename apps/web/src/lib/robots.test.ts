import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

/** robots.txt groups: user agents → Allow/Disallow rules, in file order. */
function groups(text: string) {
  const out: { agents: string[]; rules: string[] }[] = [];
  let current: { agents: string[]; rules: string[] } | undefined;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    const [key, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (/^user-agent$/i.test(key)) {
      if (!current || current.rules.length) out.push((current = { agents: [], rules: [] }));
      current.agents.push(value);
    } else if (/^(allow|disallow)$/i.test(key) && current) {
      current.rules.push(`${key.toLowerCase()}: ${value}`);
    }
  }
  return out;
}

const robots = readFileSync(new URL('../../public/robots.txt', import.meta.url), 'utf8');

describe('robots.txt', () => {
  const all = groups(robots);
  const wildcard = all.find((g) => g.agents.includes('*'));

  it('keeps private paths out for every crawler, named ones included', () => {
    assert.ok(wildcard);
    for (const path of ['/api/', '/admin', '/workshops/attend/']) {
      for (const g of all) assert.ok(g.rules.includes(`disallow: ${path}`), `${g.agents.join(', ')} may crawl ${path}`);
    }
  });

  it('gives named crawlers the same rules as everyone else', () => {
    for (const g of all) assert.deepEqual(g.rules, wildcard?.rules, g.agents.join(', '));
  });

  it('lets search and AI crawlers read public content', () => {
    const named = all.flatMap((g) => g.agents);
    for (const bot of ['OAI-SearchBot', 'GPTBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'CCBot']) {
      assert.ok(named.includes(bot), `${bot} is not listed`);
    }
    for (const g of all) assert.ok(!g.rules.includes('disallow: /'), `${g.agents.join(', ')} is blocked from everything`);
  });

  it('points at the canonical sitemap', () => {
    assert.match(robots, /^Sitemap: https:\/\/farisaziz\.com\/sitemap-index\.xml$/m);
  });
});
