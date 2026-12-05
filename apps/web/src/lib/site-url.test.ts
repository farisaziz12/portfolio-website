import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onSite, SITE } from './site-url';

test('onSite: slide links on the old host point at the current one', () => {
  assert.equal(onSite('https://faziz-dev.com/slides/caching-payloads-heapcon/'), `${SITE}/slides/caching-payloads-heapcon/`);
  assert.equal(onSite('https://www.faziz-dev.com/slides/caching-payloads-heapcon'), `${SITE}/slides/caching-payloads-heapcon`);
  assert.equal(onSite('https://faziz-dev.com:443/slides/x/'), `${SITE}/slides/x/`);
  assert.equal(onSite('http://faziz-dev.com:80/slides/x/'), `${SITE}/slides/x/`);
  assert.equal(onSite('https://FAZIZ-DEV.com/slides/x/?p=3#12'), `${SITE}/slides/x/?p=3#12`);
});

test('onSite: everything else passes through unchanged', () => {
  for (const url of [
    'https://faziz-dev.com',
    'https://faziz-dev.com/connect?x=1',
    'https://faziz-dev.com/slidesx/',
    'https://faziz-dev.com:8443/slides/x/',
    'http://faziz-dev.com:443/slides/x/',
    'https://faziz-dev.com.example/slides/x/',
    'https://faziz-dev.community.example/slides/x/',
    'https://farisaziz12.github.io/cityjs-athens-2025-conference-talk/1',
    'not a url',
  ]) {
    assert.equal(onSite(url), url);
  }
  assert.equal(onSite(undefined), undefined);
});
