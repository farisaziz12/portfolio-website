import type { APIRoute } from 'astro';
import { mdResponse } from '../lib/markdown';
import { getProjects, orderProjects } from '../lib/secondary-content';
import { SITE } from '../lib/seo';
import { roleLabel } from '../lib/events-view';
import {
  getHomePage,
  plainHeadline,
  getHomeLatest,
  getPrimaryCommunity,
  getMetricsByDomain,
  getUpcomingEvents,
  getSpeakingStats,
  getSiteSettings,
  getProfile,
  primarySession,
  sessionLine,
  eventPlace,
  fullDate,
  monthYear,
} from '../lib/sanity/v3';

const abs = (href: string) => (href.startsWith('http') ? href : `${SITE}${href}`);

export const GET: APIRoute = async () => {
  const home = await getHomePage();
  const [settings, profile, latest, projects, community, communityMetrics, upcoming, stats] = await Promise.all([
    getSiteSettings(),
    getProfile(),
    getHomeLatest(),
    getProjects(),
    getPrimaryCommunity(home.communityId),
    getMetricsByDomain('community'),
    getUpcomingEvents(),
    getSpeakingStats(),
  ]);

  const metrics = (community?.metrics.length ? community.metrics : communityMetrics).filter((m) => m.dateLabel);
  const { selected: work } = orderProjects(projects, home.selectedWorkIds);

  const statLine = [
    `${stats.sessionsDelivered} sessions`,
    stats.workshopsDelivered ? `${stats.workshopsDelivered} workshops delivered` : null,
    stats.hosted ? `${stats.hosted} events hosted (not included in talks)` : null,
    `${stats.countries} countries`,
    stats.podcasts ? `${stats.podcasts} podcast appearances` : null,
    `${stats.catalogueTalks} talks in the current catalogue`,
  ]
    .filter(Boolean)
    .join(' · ');

  const body = [
    `# ${profile.name}: ${home.kicker || settings.nowLine}`,
    ``,
    `> ${plainHeadline(home.headline)} ${home.intro}`,
    ``,
    `Based in ${profile.travelBase}. ${settings.metaDescription ?? ''}`.trim(),
    ``,
    `## Speaking record (derived, as of ${fullDate(stats.asOf)})`,
    ``,
    statLine,
    ``,
    upcoming.length
      ? [
          `## Next up`,
          ``,
          ...upcoming.slice(0, 5).map((e) => {
            const s = primarySession(e);
            return `- ${fullDate(e.date)}: [${e.title}](${SITE}/events/${e.slug}), ${eventPlace(e)}. ${roleLabel(e)}${s && s.bucket !== 'attended' ? `: ${sessionLine(s)}` : ''}`;
          }),
          ``,
        ].join('\n')
      : `## Next up\n\nNo public dates announced right now. [Invite me](${SITE}/invite).\n`,
    work.length
      ? [`## Selected work`, ``, ...work.slice(0, 2).map((p) => `- [${p.title}](${SITE}/projects/${p.slug})${p.description ? `: ${p.description.replace(/\s+/g, ' ')}` : ''}`), ``, `All work: ${SITE}/projects`, ``].join('\n')
      : null,
    latest.article || latest.recording || latest.podcast
      ? [
          `## Watch, listen, read`,
          ``,
          latest.article ? `- Latest article, ${fullDate(latest.article.date)}: [${latest.article.title}](${abs(latest.article.href)})` : null,
          latest.recording
            ? `- Latest recording, ${latest.recording.delivery.event.title}, ${monthYear(latest.recording.delivery.event.date)}: [${latest.recording.talk.title}](${SITE}/talks/${latest.recording.talk.slug}). ${latest.recording.delivery.session.recordingUrl}`
            : null,
          latest.podcast ? `- Latest podcast, ${latest.podcast.source}, ${monthYear(latest.podcast.date)}: [${latest.podcast.title}](${abs(latest.podcast.href)})` : null,
          latest.technical ? `- Something technical: [${latest.technical.title}](${SITE}/talks/${latest.technical.slug})` : null,
          ``,
          `Talks: ${SITE}/talks · Articles and podcasts: ${SITE}/blog`,
          ``,
        ]
          .filter((l) => l !== null)
          .join('\n')
      : null,
    community
      ? [
          `## ${community.name}`,
          ``,
          `${community.headline ?? ''} ${community.role ? `Role: ${community.role}.` : ''} ${community.summary ?? ''}`.replace(/\s+/g, ' ').trim(),
          ``,
          ...metrics.map((m) => `- ${m.value} ${m.label} (${m.dateLabel})`),
          ...community.recognition.map((r) => `- Recognition: ${[r.title, r.issuer, r.year].filter(Boolean).join(', ')}`),
          community.aftermovie
            ? `- Aftermovie: ${community.aftermovie.published && community.aftermovie.url ? community.aftermovie.url : 'not yet published'}`
            : null,
          ``,
          `More: ${SITE}/community`,
          ``,
        ]
          .filter((l) => l !== null)
          .join('\n')
      : null,
    `## How to book`,
    ``,
    `${home.invitePanel.body}`,
    ``,
    `- Invite me to speak: ${SITE}/invite`,
    `- Talk catalogue: ${SITE}/talks`,
    `- Workshops: ${SITE}/workshops`,
    `- Press kit (bios, photos, rider): ${SITE}/press-kit`,
    `- Everything else: ${SITE}/contact`,
  ]
    .filter((l) => l !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');

  return mdResponse(body);
};
