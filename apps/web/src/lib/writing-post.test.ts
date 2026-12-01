/** In-article next step placement (lib/writing-post.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.SANITY_FIXTURES = '1';
const { nextStepIndex } = await import('./writing-post');

const p = (n: number) => ({ _type: 'block', style: 'normal', children: [{ text: 'x'.repeat(n) }] });
const h2 = { _type: 'block', style: 'h2', children: [{ text: 'Heading' }] };

test('nextStepIndex: the h2 closest to 60% of the text', () => {
  assert.equal(nextStepIndex([p(2000), h2, p(4000), h2, p(4000)]), 3);
});

test('nextStepIndex: short posts and posts without a mid heading get none', () => {
  assert.equal(nextStepIndex([p(1000), h2, p(1000)]), -1);
  assert.equal(nextStepIndex([h2, p(9000)]), -1);
});
