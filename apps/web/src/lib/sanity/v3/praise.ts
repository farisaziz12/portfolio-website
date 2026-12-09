/** Praise: what people said about Faris, from `praise` documents. */
import groq from 'groq';
import { PRAISE_TOPICS, type PraisePlatform, type PraiseTopic } from 'shared';
import { load, memo, TALK_REF, WORKSHOP_REF } from './fetch';
import { monthYear } from './dates';
import type { Praise } from './types';

const EVENT_REF = `{ _id, title, "slug": slug.current }`;

export const praiseQuery = groq`*[_type == "praise" && defined(quote)] {
  _id, quote, pullQuote, platform, url, date, topic, label, featured, order,
  "author": author{ name, handle, headline, image },
  "talk": talk->${TALK_REF}, "workshop": workshop->${WORKSHOP_REF}, "event": event->${EVENT_REF}
}`;

type RawPraise = Omit<Praise, 'label' | 'featured' | 'topic' | 'platform'> & {
  platform?: string;
  topic?: PraiseTopic;
  label?: string;
  featured?: boolean;
};

function platformOf(p?: string): PraisePlatform {
  if (p === 'twitter' || p === 'x') return 'x';
  if (p === 'linkedin' || p === 'bluesky' || p === 'mentorcruise' || p === 'direct') return p;
  return 'direct';
}

/** "On the caching talk" · "On the workshop" · "On mentoring" · "On stage". */
export function praiseLabel(p: Pick<Praise, 'topic' | 'talk' | 'workshop'> & { label?: string }): string {
  if (p.label) return p.label;
  if (p.topic === 'talk' && p.talk) return `On ${p.talk.shortTitle || p.talk.title}`;
  switch (p.topic) {
    case 'talk':
      return 'On the talk';
    case 'workshop':
      return 'On the workshop';
    case 'mentoring':
      return 'On mentoring';
    case 'community':
      return 'On ZurichJS';
    case 'work':
      return 'On working together';
    default:
      return 'On stage';
  }
}

function finish(raw: RawPraise): Praise | null {
  if (!raw.quote || !raw.author?.name) return null;
  const topic = raw.topic ?? (raw.talk ? 'talk' : 'stage');
  const base = {
    _id: raw._id,
    quote: raw.quote.trim(),
    pullQuote: raw.pullQuote,
    platform: platformOf(raw.platform),
    url: raw.url,
    date: raw.date,
    author: raw.author,
    topic: PRAISE_TOPICS.some((t) => t.value === topic) ? topic : 'stage',
    talk: raw.talk ?? undefined,
    workshop: raw.workshop ?? undefined,
    event: raw.event ?? undefined,
    featured: Boolean(raw.featured),
    order: raw.order,
  } satisfies Omit<Praise, 'label'>;
  return { ...base, label: praiseLabel({ ...base, label: raw.label }) };
}

export function getAllPraise(): Promise<Praise[]> {
  return memo('praise:all', async () => {
    const data = await load<RawPraise[]>(praiseQuery, []);
    return (data ?? [])
      .map(finish)
      .filter((p): p is Praise => Boolean(p))
      .sort(byCmsOrder);
  });
}

/** CMS order: featured first, then `order` ascending, then newest. */
export function byCmsOrder(a: Praise, b: Praise): number {
  return (
    Number(b.featured) - Number(a.featured) ||
    (a.order ?? 999) - (b.order ?? 999) ||
    (b.date ?? '').localeCompare(a.date ?? '')
  );
}

/**
 * The first `limit` community-topic quotes from an already CMS-ordered list.
 * No fallback to stage or workshop praise: fewer community quotes means fewer cards.
 */
export function pickCommunityPraise(all: Praise[], limit = 2): Praise[] {
  return all.filter((p) => p.topic === 'community').slice(0, limit);
}

/** Quotes about ZurichJS and its organisers, for the community page and its mirror. */
export async function getCommunityPraise(limit = 2): Promise<Praise[]> {
  return pickCommunityPraise(await getAllPraise(), limit);
}

export async function getFeaturedPraise(limit = 6): Promise<Praise[]> {
  const all = await getAllPraise();
  const featured = all.filter((p) => p.featured);
  return (featured.length ? featured : all).slice(0, limit);
}

export async function getPraiseFor(opts: { talkId?: string; workshopId?: string; eventId?: string; topic?: PraiseTopic }): Promise<Praise[]> {
  const all = await getAllPraise();
  return all.filter(
    (p) =>
      (opts.talkId && p.talk?._id === opts.talkId) ||
      (opts.workshopId && p.workshop?._id === opts.workshopId) ||
      (opts.eventId && p.event?._id === opts.eventId) ||
      (opts.topic && p.topic === opts.topic)
  );
}

/** Card text: the pull quote when set, else the quote trimmed to ~`max` chars at a word boundary. */
export function shortQuote(p: Pick<Praise, 'quote' | 'pullQuote'>, max = 140): string {
  if (p.pullQuote) return p.pullQuote;
  if (p.quote.length <= max) return p.quote;
  const cut = p.quote.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '')}…`;
}

export const PLATFORM_LABEL: Record<PraisePlatform, string> = {
  linkedin: 'LinkedIn',
  x: 'X',
  bluesky: 'Bluesky',
  mentorcruise: 'MentorCruise',
  direct: 'Direct',
};

/** "Name · Headline · LinkedIn, Mar 2026": the attribution line under a quote card. */
export function praiseAttribution(p: Pick<Praise, 'author' | 'platform' | 'date'>): string {
  const when = [PLATFORM_LABEL[p.platform] !== 'Direct' ? PLATFORM_LABEL[p.platform] : null, monthYear(p.date)].filter(Boolean).join(', ');
  return [p.author.name, p.author.headline, when].filter(Boolean).join(' · ');
}
