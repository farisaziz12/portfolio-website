export const SITE = 'https://farisaziz.com';

/** The site's old hosts. */
const LEGACY_HOSTS = new Set(['faziz-dev.com', 'www.faziz-dev.com']);

/**
 * "https://faziz-dev.com/slides/x/" → "https://farisaziz.com/slides/x/". Only slide decks: Sanity
 * stores their old URLs, and the decks moved with the site. Other old-host URLs, other ports and
 * other hosts pass through unchanged.
 */
export function onSite<T extends string | undefined>(url: T): T {
  if (!url) return url;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  // `port` is empty for the scheme's default (:443 on https, :80 on http).
  const legacySlides = /^https?:$/.test(u.protocol) && LEGACY_HOSTS.has(u.hostname) && !u.port && /^\/slides(?:\/|$)/.test(u.pathname);
  return (legacySlides ? `${SITE}${u.pathname}${u.search}${u.hash}` : url) as T;
}
