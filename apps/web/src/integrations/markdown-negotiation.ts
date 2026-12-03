import { appendFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { headersFile, negotiablePages } from '../lib/markdown-negotiation';

/**
 * Appends the Markdown rules to the build's `_headers` file (see
 * lib/markdown-negotiation.ts): text/markdown + noindex on every `.md` mirror,
 * `Vary: Accept` on every negotiated page. The negotiation itself runs in
 * netlify/edge-functions/markdown-negotiation.ts.
 */
export default function markdownNegotiation(): AstroIntegration {
  return {
    name: 'markdown-negotiation',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const clientDir = fileURLToPath(dir);
        const files = (await readdir(clientDir, { recursive: true })).map((f) => f.replaceAll('\\', '/'));
        await appendFile(new URL('_headers', dir), `\n${headersFile(files)}`);
        logger.info(`Markdown headers for ${files.filter((f) => f.endsWith('.md')).length} mirrors, Vary: Accept on ${negotiablePages(files).length} pages`);
      },
    },
  };
}
