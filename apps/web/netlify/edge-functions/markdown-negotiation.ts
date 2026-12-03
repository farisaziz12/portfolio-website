/**
 * `Accept: text/markdown` → the page's .md mirror, or the Markdown 404.
 * Logic and tests: src/lib/markdown-negotiation.ts. Routes (an Accept filter,
 * plus /404.md): apps/web/netlify.toml.
 */
import { negotiate } from '../../src/lib/markdown-negotiation.ts';

interface EdgeContext {
  next(): Promise<Response>;
}

export default (request: Request, context: EdgeContext) => negotiate(request, () => context.next(), (url) => fetch(url));
