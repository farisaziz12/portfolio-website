import type { APIRoute } from 'astro';
import { TOPICS, titleFor } from 'shared';
import { renderOgCard, OG_HEADERS, type OgCard } from '../../lib/og';
import { lengthRange } from '../../lib/workshops-view';
import {
  getAllEvents,
  getCatalogueTalks,
  getWorkshops,
  getWriting,
  getSpeakingStats,
  getSiteSettings,
  getMetrics,
  getProfile,
  basedIn,
  eventPlace,
  fullDate,
  monthYear,
  primarySession,
  sessionLine,
  speakingLine,
} from '../../lib/sanity/v3';

/**
 * One OG card per public page. Static pages are listed here; talks, events,
 * posts and workshops get a card each. Every page passes `image` as
 * `/og/<slug>.png` to BaseLayout.
 */
export async function getStaticPaths() {
  const [talks, events, writing, workshops, stats, settings, metrics, profile] = await Promise.all([
    getCatalogueTalks(),
    getAllEvents(),
    getWriting(),
    getWorkshops(),
    getSpeakingStats(),
    getSiteSettings(),
    getMetrics(),
    getProfile(),
  ]);
  // "3 h to full day" → "3 hours to a full day"
  const range = lengthRange(workshops.filter((w) => w.isBookable)).replace(/ h\b/g, ' hours').replace('to full day', 'to a full day');
  const byline = settings.nowLine;
  const members = metrics.find((m) => m.domain === 'community');

  const statics: Record<string, OgCard> = {
    default: { kicker: byline, title: 'Faris Aziz', meta: 'Talks and workshops on production engineering, payments at scale and technical leadership.' },
    home: {
      kicker: byline,
      title: 'Product engineering, monetization and technical leadership.',
      mark: String(stats.sessionsDelivered),
      markLabel: 'sessions',
    },
    speaking: {
      kicker: 'Speaking',
      title: 'Production stories, told from the inside.',
      meta: `${speakingLine(stats)}. Booking now.`,
      mark: String(stats.sessionsDelivered),
      markLabel: 'sessions',
    },
    talks: { kicker: 'Speaking · Talk catalogue', title: `${stats.catalogueTalks} talks you can book.`, meta: 'Premise, audience, length and a recording where one exists.', mark: String(stats.catalogueTalks) },
    events: { kicker: 'Speaking · Events', title: 'My upcoming events, and all the past ones.', meta: `${stats.upcoming} upcoming · ${stats.countries} countries`, mark: String(stats.countries), markLabel: 'countries' },
    workshops: { kicker: 'Speaking · Workshops', title: range ? `Hands-on, ${range}.` : 'Hands-on, and you keep the repo.', meta: 'You keep the repo and the resources after.' },
    invite: { kicker: 'Invite me', title: 'What did you have in mind?', meta: `Conferences, meetups, podcasts, workshops, panels. I reply within ${profile.replyTime}.` },
    'press-kit': { kicker: 'Speaking · Press kit', title: 'Bios, photos and everything else for your event.', meta: 'Bios, photos and the speaker rider.' },
    community: {
      kicker: 'Community',
      title: 'I run meetups, teach at them, and write the code behind them.',
      ...(members ? { mark: members.value, markLabel: members.label } : {}),
    },
    blog: { kicker: 'Articles & podcasts', title: 'Articles, podcasts and the odd video.', meta: 'Blog posts, guest articles and podcasts, newest first.' },
    about: { kicker: `About · ${basedIn(profile.travelBase).city}`, title: 'A builder at heart. Products, payments and a JavaScript community.', meta: byline },
    impact: { kicker: 'Track record', title: 'What changed, by how much, and when.', meta: 'Everything dated and defined.', mark: String(stats.countries), markLabel: 'countries spoken in' },
    appreciation: { kicker: 'What people say', title: 'What people have said about Faris.', meta: 'Every card links to the original post.' },
    services: { kicker: 'Services', title: 'How I can help.', meta: 'Events: speaking and workshops · Advisory · Mentorship. A sentence is enough to start.' },
    mentorship: { kicker: 'Mentorship', title: 'Help with getting to senior, leading a team, or giving your first talk.', meta: 'One-to-one, every two to four weeks.' },
    contact: { kicker: 'Contact', title: "Hey, what's on your mind?", meta: 'Invite me to speak, or just drop me a message.' },
    connect: { kicker: 'After the talk', title: 'Thanks for coming.', meta: 'Socials, a quick call, or invite me to speak.' },
    'pay-it-forward': { kicker: 'Open calendar', title: 'My calendar is open.', meta: 'A one-off 15-minute chat.' },
    projects: { kicker: 'Work · Projects', title: 'Work I can show you.', meta: 'Conference software, payments and open source.' },
    gallery: { kicker: 'About · Gallery', title: 'Stages, hallways, and the bits in between.', meta: 'Photos from events, credited.' },
    privacy: { kicker: 'Privacy', title: 'What this site collects.', meta: 'Analytics, forms, and the services each page loads.' },
  };

  const cards: { params: { slug: string }; props: { card: OgCard } }[] = Object.entries(statics).map(([slug, card]) => ({
    params: { slug },
    props: { card: { byline, ...card } },
  }));

  talks.forEach((t, i) => {
    const kicker = ['Talk', titleFor(TOPICS, t.pillar) || null, t.duration ? `${t.duration} min` : null].filter(Boolean).join(' · ');
    const meta = t.deliveredCount
      ? `Delivered ${t.deliveredCount}×${t.lastDelivery ? ` · last at ${t.lastDelivery.event.title}, ${monthYear(t.lastDelivery.event.date)}` : ''}`
      : t.summary;
    cards.push({ params: { slug: `talks/${t.slug}` }, props: { card: { byline, kicker, title: t.title, meta, mark: String(i + 1).padStart(2, '0') } } });
  });

  for (const e of events) {
    const s = primarySession(e);
    cards.push({
      params: { slug: `events/${e.slug}` },
      props: {
        card: {
          byline,
          kicker: [fullDate(e.date), eventPlace(e), e.isUpcoming ? 'Upcoming' : null].filter(Boolean).join(' · '),
          title: e.title,
          meta: s ? sessionLine(s) : e.seriesName,
          mark: String(Number(e.date.slice(8, 10))),
          markLabel: monthYear(e.date),
        },
      },
    });
  }

  for (const w of writing.filter((x) => x.isInternal)) {
    cards.push({
      params: { slug: `blog/${w.href.replace('/blog/', '')}` },
      props: {
        card: {
          byline,
          kicker: ['Article', titleFor(TOPICS, w.topic) || null, w.minutes ? `${w.minutes} min read` : null].filter(Boolean).join(' · '),
          title: w.title,
          meta: fullDate(w.date),
          mark: 'Aa',
        },
      },
    });
  }

  for (const w of workshops) {
    cards.push({
      params: { slug: `workshops/${w.slug}` },
      props: {
        card: {
          byline,
          kicker: ['Workshop', titleFor(TOPICS, w.pillar) || null, w.duration].filter(Boolean).join(' · '),
          title: w.title,
          meta: w.summary || 'Hands-on training for conferences and teams.',
        },
      },
    });
  }

  return cards;
}

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOgCard((props as { card: OgCard }).card);
  return new Response(png, { headers: OG_HEADERS });
};
