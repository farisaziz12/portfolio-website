import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { hostRedirectRules, pagePaths } from '../lib/host-redirects';
import { REDIRECTS } from '../lib/redirects';

/**
 * Puts the host redirects (lib/host-redirects.ts) at the top of the build's
 * `_redirects`, whatever order the Netlify adapter appends its own rules in.
 */
export default function hostRedirects(): AstroIntegration {
  return {
    name: 'host-redirects',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const files = await readdir(fileURLToPath(dir), { recursive: true });
        const file = new URL('_redirects', dir);
        const existing = await readFile(file, 'utf8').catch(() => '');
        const rules = hostRedirectRules(pagePaths(files), REDIRECTS);
        await writeFile(file, `${rules}\n${existing}`);
        logger.info(`${rules.split('\n').filter((l) => l.startsWith('https://')).length} host redirect rules`);
      },
    },
  };
}
