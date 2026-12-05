/**
 * `Accept: text/markdown` → the page's .md mirror, or the Markdown 404.
 * Logic and tests: src/lib/markdown-negotiation.ts. Routes (an Accept filter,
 * plus /404.md): apps/web/netlify.toml.
 */
import { isRedirectHost } from '../../src/lib/host-redirects.ts';
import { negotiate } from '../../src/lib/markdown-negotiation.ts';

interface EdgeContext {
  next(): Promise<Response>;
}

// Edge functions run before redirects, so redirect-only hosts pass straight through to them.
export default (request: Request, context: EdgeContext) =>
  isRedirectHost(new URL(request.url).hostname) ? undefined : negotiate(request, () => context.next(), (url) => fetch(url));
