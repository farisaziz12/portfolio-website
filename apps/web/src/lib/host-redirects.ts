/**
 * Hostnames that answer only with a permanent redirect to the canonical site,
 * and the `_redirects` rules that do it (written by integrations/host-redirects.ts).
 *
 * - faziz-dev.com and www.faziz-dev.com: the old domain. Once they are Netlify
 *   domain aliases, these rules replace the Vercel project that redirects today.
 * - faris-aziz.netlify.app: the production deploy's own hostname. Deploy
 *   Previews (deploy-preview-12--faris-aziz.netlify.app), branch deploys
 *   (main--faris-aziz.netlify.app) and deploy permalinks are different
 *   hostnames, so the rules never match them.
 *
 * Each page gets its own rule so the redirect lands on the trailing-slash URL
 * in one hop. A splat rule alone would send /talks to /talks, and Netlify would
 * add the slash with a second 301. Retired paths (lib/redirects.ts) go straight
 * to their replacement. Anything else keeps its path, so unknown paths still
 * end in a real 404 on the canonical host. Netlify passes query strings through.
 *
 * No imports: the edge function bundles this module as is.
 */
export const CANONICAL_ORIGIN = 'https://farisaziz.com';

export const REDIRECT_HOSTS = ['faziz-dev.com', 'www.faziz-dev.com', 'faris-aziz.netlify.app'] as const;

export function isRedirectHost(hostname: string): boolean {
  return (REDIRECT_HOSTS as readonly string[]).includes(hostname.toLowerCase());
}

/** Built page paths with a trailing slash, from the build's file list (`talks/index.html` → `/talks/`). */
export function pagePaths(files: string[]): string[] {
  return files
    .map((f) => f.replaceAll('\\', '/').replace(/^\/+/, ''))
    .filter((f) => f.endsWith('/index.html'))
    .map((f) => `/${f.slice(0, -'index.html'.length)}`)
    .sort();
}

/**
 * Rules for the top of `_redirects`. They must come before the path-only rules
 * Astro appends (/consulting → /services/), which would otherwise match on the
 * old host first and add a hop.
 */
export function hostRedirectRules(pages: string[], retired: Record<string, string>): string {
  const lines = ['# Old and internal hostnames → canonical (src/lib/host-redirects.ts)'];
  for (const host of REDIRECT_HOSTS) {
    for (const [from, to] of Object.entries(retired)) {
      lines.push(`https://${host}${from} ${CANONICAL_ORIGIN}${to} 301!`);
    }
    for (const page of pages) {
      if (page === '/') continue;
      lines.push(`https://${host}${page.replace(/\/$/, '')} ${CANONICAL_ORIGIN}${page} 301!`);
    }
    lines.push(`https://${host}/* ${CANONICAL_ORIGIN}/:splat 301!`);
  }
  return lines.join('\n') + '\n';
}
