/** A CMS link that stays on this site: relative, a fragment, or our own host (old faziz-dev.com content included). */
export function isInternalHref(href: string): boolean {
  return href.startsWith('/') || href.startsWith('#') || /^https?:\/\/(www\.)?(farisaziz|faziz-dev)\.com(?=[/?#]|$)/.test(href);
}
