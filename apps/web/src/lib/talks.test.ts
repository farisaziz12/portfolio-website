/** Catalogue order and "new" detection (lib/talks.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byPopularity, deliveryYears, isNewTalk, talkSortKeys, talkStatus } from './talks';
import type { TalkWithHistory } from './sanity/v3';

const past = (date: string) => ({ event: { date, isUpcoming: false } });
const soon = (date: string) => ({ event: { date, isUpcoming: true } });
const talk = (id: string, count: number, last?: string, extra: Partial<TalkWithHistory> = {}) =>
  ({
    _id: id,
    deliveredCount: count,
    lastDelivery: last ? past(last) : undefined,
    deliveries: last ? [past(last)] : [],
    versions: [],
    ...extra,
  }) as unknown as TalkWithHistory;

test('byPopularity: most given first, then most recently given, then editor order', () => {
  const list = [
    talk('a', 2, '2024-05-01', { order: 1 }),
    talk('b', 5, '2025-01-01'),
    talk('c', 2, '2025-09-01', { order: 2 }),
    talk('d', 0, undefined, { order: 0 }),
  ];
  assert.deepEqual([...list].sort(byPopularity).map((t) => t._id), ['b', 'c', 'a', 'd']);
});

test('isNewTalk: no past session in the family; an upcoming premiere still counts as new', () => {
  assert.equal(isNewTalk(talk('x', 0)), true);
  assert.equal(isNewTalk({ deliveries: [soon('2026-10-09')] } as unknown as TalkWithHistory), true);
  assert.equal(isNewTalk(talk('y', 1, '2025-06-01')), false);
});

test('talkSortKeys: newest falls back to the first delivery when _createdAt is missing', () => {
  const t = talk('z', 1, '2025-06-01', { versions: [{ firstDelivered: '2024-12-13' }] as TalkWithHistory['versions'] });
  assert.equal(talkSortKeys(t).newest, '2024-12-13');
  assert.equal(talkSortKeys({ ...t, _createdAt: '2026-01-02T00:00:00Z' } as TalkWithHistory).newest, '2026-01-02T00:00:00Z');
});

test('deliveryYears: past only, newest first, one per event, grouped by year, capped with an earlier count', () => {
  const d = (id: string, date: string, isUpcoming = false) => ({ event: { _id: id, date, isUpcoming } });
  const t = {
    deliveries: [d('a', '2025-03-01'), d('b', '2026-05-12'), d('b', '2026-05-12'), d('c', '2026-01-20'), d('next', '2027-03-19', true), d('e', '2024-11-02')],
  } as unknown as TalkWithHistory;
  const all = deliveryYears(t);
  assert.deepEqual(all.years.map((g) => [g.year, g.items.map((i) => i.event._id)]), [[2026, ['b', 'c']], [2025, ['a']], [2024, ['e']]]);
  assert.equal(all.earlier, 0);
  const capped = deliveryYears(t, 2);
  assert.deepEqual(capped.years.map((g) => g.year), [2026]);
  assert.equal(capped.earlier, 2);
});

test('talkStatus: a talk with a future date is never retired or an earlier version', () => {
  const nextDelivery = soon('2026-12-07') as unknown as TalkWithHistory['nextDelivery'];
  assert.equal(talkStatus({ isCurrent: true, isBookable: false, nextDelivery }), 'upcoming');
  assert.equal(talkStatus({ isCurrent: false, isBookable: false, nextDelivery }), 'upcoming');
  assert.equal(talkStatus({ isCurrent: true, isBookable: true, nextDelivery }), 'current');
  assert.equal(talkStatus({ isCurrent: false, isBookable: true }), 'earlier');
  assert.equal(talkStatus({ isCurrent: true, isBookable: false }), 'retired');
});
