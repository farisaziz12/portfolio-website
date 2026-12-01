/** Writing, proof and site shapes (see types.ts for speaking). */
import type { AvailabilityStatus, MetricArea, MetricDomain, PraisePlatform, PraiseTopic, PublicationFormat, ServiceType, Topic } from 'shared';
import type { SanityImage, TalkRef, TalkWithHistory, WorkshopRef, Cta } from './types';

export interface WritingItem {
  _id: string;
  kind: 'post' | 'external';
  format: PublicationFormat;
  topic?: Topic;
  title: string;
  date: string;
  /** "On this site", "PodRocket", "iJS". */
  source: string;
  sourceNote?: string;
  href: string;
  isInternal: boolean;
  minutes?: number;
  excerpt?: string;
  image?: SanityImage;
  /** Podcast/video cover looked up from the link when `image` is empty (lib/sanity/v3/artwork.ts). */
  artworkUrl?: string;
  hasCorrections?: boolean;
  featured?: boolean;
  relatedTalk?: TalkRef;
}

export interface PraiseAuthor {
  name: string;
  handle?: string;
  headline?: string;
  image?: SanityImage;
}

export interface Praise {
  _id: string;
  quote: string;
  pullQuote?: string;
  platform: PraisePlatform;
  url?: string;
  date?: string;
  author: PraiseAuthor;
  topic: PraiseTopic;
  /** Resolved small label: "On the caching talk", "On mentoring". */
  label: string;
  talk?: TalkRef;
  workshop?: WorkshopRef;
  event?: { _id: string; title: string; slug: string };
  featured: boolean;
  order?: number;
  legacy?: boolean;
}

export interface Metric {
  _id: string;
  value: string;
  label: string;
  qualifier?: string;
  asOf?: string;
  period?: string;
  /** "Jul 2026" or the period label. */
  dateLabel?: string;
  definition?: string;
  context?: string;
  domain: MetricDomain;
  /** Engineering only: what it's about (METRIC_AREAS). */
  area?: MetricArea;
  /** Engineering headline card. */
  featured?: boolean;
  /** The career entry it belongs to ("Smallpdf"). */
  company?: string;
  sourceUrl?: string;
  order?: number;
  legacy?: boolean;
}

export interface CommunityPillar {
  kicker?: string;
  title?: string;
  body?: string;
  link?: Cta;
}

export interface Award {
  title: string;
  issuer?: string;
  year?: number;
  url?: string;
}

export interface Community {
  _id: string;
  name: string;
  slug: string;
  role?: string;
  founded?: number;
  city?: string;
  url?: string;
  headline?: string;
  caseStudyHeadline?: string;
  summary?: string;
  pillars: CommunityPillar[];
  metrics: Metric[];
  recognition: Award[];
  aftermovie?: {
    title?: string;
    caption?: string;
    /** External URL, or the uploaded file's URL when there's no external one. */
    url?: string;
    /** Uploaded video file (plays inline on /community). */
    fileUrl?: string;
    mimeType?: string;
    captionsUrl?: string;
    published: boolean;
    credit?: string;
    poster?: SanityImage;
  };
  photos: SanityImage[];
  platformProject?: { title: string; slug: string };
}

export interface LabelledText {
  label: string;
  body: string;
}

export interface PressPhoto extends SanityImage {
  _key: string;
  label?: string;
  tag?: string;
  downloadable?: boolean;
}

export interface TopicPillar {
  pillar?: Topic;
  title: string;
  description?: string;
  talk?: TalkRef;
}

export interface SpeakingFormat {
  name: string;
  duration?: string;
  description?: string;
}

export interface Profile {
  name: string;
  pronunciation?: string;
  tagline: string;
  /** schema.org job title. */
  jobTitle: string;
  travelBase: string;
  replyTime: string;
  links: { linkedin?: string; bluesky?: string; twitter?: string; github?: string; youtube?: string; mentorcruise?: string };
  bios: { short?: string; medium?: string; long?: string; updatedAt?: string };
  photos: PressPhoto[];
  topicPillars: TopicPillar[];
  formats: SpeakingFormat[];
  rider: LabelledText[];
  goodToKnow: LabelledText[];
  avatarNote?: string;
}

export interface AvailabilityMonth {
  /** YYYY-MM */
  month: string;
  status: AvailabilityStatus;
  note?: string;
  /** Confirmed upcoming appearances that month. */
  booked: number;
  /** `events` = derived from the calendar; `override` = set in the Availability document. */
  source: 'events' | 'override';
}

export interface SiteSettings {
  siteTitle: string;
  siteUrl: string;
  nowLine: string;
  metaDescription?: string;
  keywords: string[];
  ogImage?: SanityImage;
  twitterHandle?: string;
  discoveryCallUrl: string;
  introEnabled: boolean;
  links: { linkedin?: string; github?: string; youtube?: string; bluesky?: string };
}

export type FeaturedItem =
  | { kind: 'talk'; talk: TalkWithHistory }
  | { kind: 'writing'; item: WritingItem };

export interface HomePage {
  heroVariant: 'band' | 'fullbleed';
  kicker?: string;
  headline: string;
  intro: string;
  primaryCta: Cta;
  secondaryCta: Cta;
  heroPhotos: SanityImage[];
  featuredRefs: { _type: string; _id: string }[];
  featuredQuoteId?: string;
  praiseIds: string[];
  communityId?: string;
  /** Project ids, in order. */
  selectedWorkIds: string[];
  technicalPickId?: string;
  invitePanel: { headline: string; body: string };
}

export interface ServiceOffer {
  _id: string;
  title: string;
  slug: string;
  serviceType: ServiceType;
  shortDescription?: string;
  audience?: string;
  reachOutIf?: string;
  youGet?: string;
  primaryCta?: Cta;
  secondaryCta?: Cta;
  bestFor?: string;
  outcomes: string[];
  engagementFormat?: string;
  showPricing?: boolean;
  priceFrom?: number;
  priceCurrency?: string;
  priceUnit?: string;
  bookingUrl?: string;
  bookingLabel?: string;
  featured?: boolean;
  order?: number;
}

export interface CareerEntry {
  _id: string;
  name: string;
  role?: string;
  /** Resolved label: manual periodLabel, else derived from the dates. */
  periodLabel?: string;
  period?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  highlight?: string;
  url?: string;
  order?: number;
  /** Agency/consulting roles: who the work was for. */
  clients?: { name: string; url?: string; note?: string }[];
}

export interface SpeakingStats {
  /**
   * THE headline count ("N talks in M countries"): past, not-cancelled
   * sessions in HEADLINE_BUCKETS (spoke + workshop). Talks, keynotes,
   * lightning talks, panels, podcast/livestream guest spots and workshops.
   */
  sessionsDelivered: number;
  /** Breakdown of sessionsDelivered. Speaker/keynote/lightning sessions only. */
  conferenceTalks: number;
  workshopsDelivered: number;
  panels: number;
  /** Podcast / livestream guest spots. */
  guestSpots: number;
  /** Not part of sessionsDelivered. */
  hosted: number;
  attended: number;
  /** In-person countries with at least one headline session. */
  countries: number;
  cities: number;
  countryList: string[];
  podcasts: number;
  catalogueTalks: number;
  catalogueWorkshops: number;
  /** Upcoming events on the schedule, attending included (matches getUpcomingEvents). */
  upcoming: number;
  /** Total event records (for "N records total"). */
  eventRecords: number;
  /** ISO date the counts were computed. */
  asOf: string;
  /** True when counts come from the hardcoded fallback. */
  fallback: boolean;
}
