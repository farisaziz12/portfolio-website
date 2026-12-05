import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onSite, SITE } from './site-url';

test('onSite: links on the old host point at the current one', () => {
  assert.equal(onSite('https://faziz-dev.com/slides/caching-payloads-heapcon/'), `${SITE}/slides/caching-payloads-heapcon/`);
  assert.equal(onSite('http://www.faziz-dev.com/connect?x=1'), `${SITE}/connect?x=1`);
  assert.equal(onSite('https://faziz-dev.com'), SITE);
});

test('onSite: other hosts and empty values pass through', () => {
  assert.equal(onSite('https://farisaziz12.github.io/cityjs-athens-2025-conference-talk/1'), 'https://farisaziz12.github.io/cityjs-athens-2025-conference-talk/1');
  assert.equal(onSite('https://faziz-dev.community.example/x'), 'https://faziz-dev.community.example/x');
  assert.equal(onSite(undefined), undefined);
});
