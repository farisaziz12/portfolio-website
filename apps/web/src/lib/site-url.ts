export const SITE = 'https://farisaziz.com';

/** The site's old host. Its pages redirect, but a link should name the current one. */
const LEGACY_HOST = /^https?:\/\/(?:www\.)?faziz-dev\.com(?=[/?#]|$)/i;

/** "https://faziz-dev.com/slides/x/" → "https://farisaziz.com/slides/x/". Other URLs pass through. */
export function onSite<T extends string | undefined>(url: T): T {
  return (url ? url.replace(LEGACY_HOST, SITE) : url) as T;
}
