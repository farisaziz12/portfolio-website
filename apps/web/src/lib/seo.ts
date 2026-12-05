/**
 * schema.org builders shared by pages, so the Person, Events, Breadcrumbs and
 * CreativeWorks are described the same way everywhere (SEO + answer engines).
 * Every node points at one Person, `${SITE}/#person`, whatever page it is on.
 */
import { eventPlace, type EventEdition, type TalkWithHistory } from './sanity/v3';
import { SITE } from './site-url';

export { SITE };
export const PERSON_ID = `${SITE}/#person`;
export const WEBSITE_ID = `${SITE}/#website`;

/** A page's canonical URL: trailing slash, as the site serves it and the sitemap lists it. */
export function pageUrl(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${SITE}${p.endsWith('/') ? p : `${p}/`}`;
}
const PERSON = { '@id': PERSON_ID };

/**
 * The one public email address. Structured data and llms.txt only: the site UI
 * never shows it or links it (no mailto:), the forms stay the way in.
 */
export const PUBLIC_EMAIL = 'faris@zurichjs.com';

/** How to reach the person: the two forms, each with the public email as a fallback. */
export function personContactPoints(siteUrl = SITE): Record<string, unknown>[] {
  return [
    { '@type': 'ContactPoint', contactType: 'speaking and workshop invitations', url: `${siteUrl}/invite`, email: PUBLIC_EMAIL, availableLanguage: 'English' },
    { '@type': 'ContactPoint', contactType: 'general enquiries', url: `${siteUrl}/contact`, email: PUBLIC_EMAIL, availableLanguage: 'English' },
  ];
}

export interface CommunityFacts {
  name: string;
  url?: string;
  city?: string;
}

/** "ZurichJS" → "https://farisaziz.com/#org-zurichjs": the same @id on every page. */
export const communityId = (name: string) => `${SITE}/#org-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** The co-founded community as its own Organization node, founded by the Person. */
export function communityOrganization(community: CommunityFacts, founder: string): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': communityId(community.name),
    name: community.name,
    ...(community.url ? { url: community.url } : {}),
    description: `JavaScript community and conference, co-founded by ${founder}.`,
    founder: PERSON,
    ...(community.city ? { address: { '@type': 'PostalAddress', addressLocality: community.city } } : {}),
    contactPoint: { '@type': 'ContactPoint', contactType: 'community enquiries', email: PUBLIC_EMAIL, ...(community.url ? { url: community.url } : {}) },
  };
}

export interface PersonFacts {
  name: string;
  jobTitle: string;
  basedIn: { city: string; country?: string };
  description: string;
  image?: string;
  awards: string[];
  /** Profiles of the person (LinkedIn, GitHub…). Organisations they run go in `community`. */
  profiles: (string | undefined)[];
  community?: CommunityFacts;
}

const KNOWS_ABOUT = [
  'React',
  'Next.js',
  'Frontend architecture',
  'Payment systems',
  'Fintech',
  'Web performance',
  'Developer experience',
  'Engineering leadership',
  'Public speaking',
  'Community building',
];

/** The Person node plus the Organization it co-founded, linked by @id both ways. */
export function personGraph(p: PersonFacts): Record<string, unknown>[] {
  const org = p.community ? communityOrganization(p.community, p.name) : undefined;
  const person: Record<string, unknown> = {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: p.name,
    url: SITE,
    jobTitle: p.jobTitle,
    address: { '@type': 'PostalAddress', addressLocality: p.basedIn.city, ...(p.basedIn.country ? { addressCountry: p.basedIn.country } : {}) },
    description: p.description,
    ...(p.awards.length ? { award: p.awards.length === 1 ? p.awards[0] : p.awards } : {}),
    contactPoint: personContactPoints(),
    ...(org ? { affiliation: { '@id': org['@id'] } } : {}),
    knowsAbout: KNOWS_ABOUT,
    sameAs: [...new Set(p.profiles.filter((u): u is string => Boolean(u)))],
    ...(p.image ? { image: { '@type': 'ImageObject', url: p.image } } : {}),
  };
  return org ? [person, org] : [person];
}

/** The page itself. Articles describe themselves in their own node (BlogPosting), so this stays a WebPage. */
export function webPageNode(page: { url: string; name: string; description: string; image: string; profilePage?: boolean }): Record<string, unknown> {
  return {
    '@type': page.profilePage ? 'ProfilePage' : 'WebPage',
    '@id': `${page.url}#page`,
    url: page.url,
    name: page.name,
    description: page.description,
    image: page.image,
    isPartOf: { '@id': WEBSITE_ID },
    ...(page.profilePage ? { mainEntity: PERSON } : { about: PERSON }),
  };
}

export function breadcrumbs(items: { name: string; path: string }[]): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: pageUrl(it.path) })),
  };
}

export function eventSchema(e: EventEdition): Record<string, unknown> {
  // Every talk given there, under the title it was billed as. `exampleOfWork` (inverse of
  // `workExample`) points at the catalogue talk node, so the billed title and the talk it is
  // a delivery of stay one graph without renaming the talk.
  const given = e.sessions.filter((s) => s.talk && s.status !== 'cancelled');
  const works = [
    ...new Map(
      given.map((s) => {
        const t = s.talk!;
        const name = s.title?.trim() || t.title;
        const work = { '@type': 'CreativeWork', name, url: pageUrl(`/talks/${t.slug}`), exampleOfWork: { '@id': `${pageUrl(`/talks/${t.slug}`)}#talk` } };
        return [`${t._id}\n${name}`, work] as const;
      })
    ).values(),
  ];
  return {
    '@type': 'Event',
    '@id': `${pageUrl(`/events/${e.slug}`)}#event`,
    name: e.title,
    startDate: e.date,
    ...(e.endDate ? { endDate: e.endDate } : {}),
    eventStatus: e.sessions.every((s) => s.status === 'cancelled') ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: e.location.isOnline ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    location: e.location.isOnline
      ? { '@type': 'VirtualLocation', url: e.url || pageUrl(`/events/${e.slug}`) }
      : {
          '@type': 'Place',
          name: e.location.venue || eventPlace(e),
          address: { '@type': 'PostalAddress', addressLocality: e.location.city, addressCountry: e.location.country },
        },
    ...(e.url ? { url: e.url } : {}),
    ...(e.description ? { description: e.description } : {}),
    ...(e.sessions.some((s) => ['spoke', 'workshop'].includes(s.bucket)) ? { performer: PERSON } : {}),
    ...(works.length ? { workPerformed: works.length === 1 ? works[0] : works } : {}),
  };
}

export function talkSchema(t: TalkWithHistory): Record<string, unknown> {
  return {
    '@type': 'CreativeWork',
    '@id': `${pageUrl(`/talks/${t.slug}`)}#talk`,
    name: t.title,
    url: pageUrl(`/talks/${t.slug}`),
    ...(t.abstract || t.summary ? { abstract: t.abstract || t.summary } : {}),
    author: PERSON,
    ...(t.tags.length ? { keywords: t.tags.join(', ') } : {}),
    ...(t.recording ? { video: { '@type': 'VideoObject', name: t.title, url: t.recording.url, embedUrl: t.recording.url } } : {}),
  };
}

export function itemList(name: string, urls: string[]): Record<string, unknown> {
  return {
    '@type': 'ItemList',
    name,
    itemListElement: urls.map((url, i) => ({ '@type': 'ListItem', position: i + 1, url: url.startsWith('http') ? url : pageUrl(url) })),
  };
}
