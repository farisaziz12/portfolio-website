import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import netlify from '@astrojs/netlify';
import markdownNegotiation from './src/integrations/markdown-negotiation';
import hostRedirects from './src/integrations/host-redirects';
import { REDIRECTS } from './src/lib/redirects';
import { SITE } from './src/lib/site-url';

// https://astro.build/config
export default defineConfig({
  site: SITE,
  // Retired URLs; the list lives in src/lib/redirects.ts (loaders read it too).
  redirects: REDIRECTS,
  integrations: [
    sitemap({
      filter: (page) =>
        !page.includes('/workshops/attend/') &&
        !page.includes('/admin') &&
        !page.includes('/og/') &&
        !page.endsWith('.md'),
    }),
    react(),
    // Markdown headers for the .md mirrors (_headers). Negotiation itself runs
    // in netlify/edge-functions/markdown-negotiation.ts.
    markdownNegotiation(),
    // faziz-dev.com and the netlify.app hostname → farisaziz.com (lib/host-redirects.ts).
    hostRedirects(),
  ],
  vite: {
    ssr: {
      noExternal: ['shared'],
    },
    // Pre-bundle React's JSX runtimes with React itself. Without this, a dep
    // re-optimisation mid-session can leave islands with two React copies
    // ("jsxDEV is not a function" in dev only).
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
  },
  // On-demand routes (home, API, admin, workshop attend, /[shortPath]) run as a
  // Netlify Function. Nothing is CDN-cached unless the route opts in: the home
  // page sets Netlify-CDN-Cache-Control itself (see pages/index.astro). API,
  // admin and short paths never do, because they use cookies or answer per request.
  // imageCDN off: <Image /> is optimised at build time with sharp, no runtime image service.
  adapter: netlify({ imageCDN: false }),
  build: {
    inlineStylesheets: 'auto',
  },
});
