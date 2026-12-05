import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isInternalHref } from './internal-link';

test('isInternalHref: relative paths, fragments and both site hosts are internal', () => {
  for (const href of ['/talks', '#intro', 'https://farisaziz.com', 'https://www.farisaziz.com/events/x', 'https://www.faziz-dev.com/talks/y', 'http://faziz-dev.com?x=1']) {
    assert.equal(isInternalHref(href), true, href);
  }
});

test('isInternalHref: other hosts, including lookalikes, are external', () => {
  for (const href of ['https://github.com/farisaziz12', 'https://farisaziz.com.evil.io', 'https://notfarisaziz.com']) {
    assert.equal(isInternalHref(href), false, href);
  }
});
