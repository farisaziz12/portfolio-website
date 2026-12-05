# Agent instructions — faziz-dev.com

Personal site for Faris Aziz. Treat this as a design-sensitive, CMS-backed marketing site, not a generic CRUD app.

This file is the always-on map. Do **not** copy long guides into chat — open the linked file when the task needs it.

## Stack

| Piece | Where | Notes |
|---|---|---|
| Astro 7 + React islands | `apps/web` | Netlify (`apps/web/netlify.toml`). Homepage is SSR, CDN-cached 12h (`prerender = false`); everything else is prerendered. |
| Sanity v3 | `apps/studio` | Content model V3 (editions → sessions with roles). All GROQ lives in the loaders in `apps/web/src/lib/sanity/v3/`. Vocabulary: `packages/shared/src/content-model.ts`. |
| Design System v3 | `apps/web/src/styles/tokens.css`, `ds.css`, `components/v3/` | "Panels & Bands": Figtree, yellow accent, skewed bands. Rules: `docs/ui-rules.md`. Guardrails: `apps/web/scripts/ui-guardrails.mjs`. |
| Resend + React Email | `apps/web/src/emails`, `apps/web/src/pages/api` | No `mailto:` on the site. Spec: `apps/web/CLAUDE.md`. |
| PostHog (EU) | `apps/web/src/components/posthog.astro`, `apps/web/src/lib/analytics.ts` | Inventory: `docs/measurement.md`. |
| Slidev decks | `apps/slides` (decks, CLI, tests), theme in `apps/slides/packages/slidev-theme-faris` | Vue, not React. Published builds land in `apps/web/public/slides/<slug>/`. Rules: `apps/slides/AGENTS.md`. |

## Commands

```sh
pnpm install
pnpm web          # site → http://localhost:4321
SANITY_FIXTURES=1 pnpm web   # same, offline, against apps/web/fixtures/sanity-dataset.json
pnpm studio       # Sanity Studio
pnpm slides                  # interactive menu (TTY only): new talk, editions, review, publish
pnpm slides status <talk> [--edition <n>] [--json]   # stage, next step, numbered slides (agents)
pnpm slides edition <talk> --edition <n> --change|--add-after|--remove <slide>   # edition edits (agents)
pnpm slides dev <talk>       # edit a deck (apps/slides/decks/<talk>/slides.md)
pnpm slides review <talk>    # typecheck, build, screenshot every slide/click state
pnpm slides publish <talk> [--slug <url-slug>]   # checked build → apps/web/public/slides/<slug>/
                             # add --edition <name> for decks/<talk>/slides.<name>.md (conference cuts)
pnpm verify       # everything CI needs before a PR: lint + typecheck + test
pnpm lint         # ESLint + UI guardrails + file-size/convention ratchet
pnpm --filter web lint:ui
pnpm --filter web lint:conventions
pnpm --filter web typecheck     # astro check
pnpm test         # loader contract tests + migration tests
pnpm voice:cms    # AI-tell report for Sanity content (SANITY_FIXTURES=1 offline, --json for agents)
pnpm --filter web check:stats   # sessions/countries agree everywhere (live Sanity; --dist apps/web/dist after a build)
```

The site must still render without Sanity/Resend/PostHog credentials (empty states / hardcoded proof fallbacks). Missing env is not a crash.

## Where to change things

| To change | Edit |
|---|---|
| Header, sub-nav, drawer or footer links | `apps/web/src/lib/nav.ts` |
| A page's layout | `apps/web/src/pages/<route>.astro`, sections in `apps/web/src/components/<area>/` |
| What an agent reads for that page | the sibling `<route>.md.ts`, and the index in `apps/web/src/pages/llms.txt.ts` |
| Copy, bios, talks, events, quotes | Sanity, not code (defaults: `apps/web/src/lib/sanity/v3/defaults.ts`) |
| Which Sanity fields a page gets | the loader in `apps/web/src/lib/sanity/v3/` |
| Colours, type, spacing | `apps/web/src/styles/tokens.css`, then `ds.css` |
| Redirects, caching | retired paths: `apps/web/src/lib/redirects.ts`; old domain → farisaziz.com: `apps/web/src/lib/host-redirects.ts` (runbook `docs/domain-cutover.md`); home page cache header: `pages/index.astro`; hosting: `apps/web/netlify.toml` |
| Social cards | `apps/web/src/pages/og/[...slug].png.ts` |

## Canonical docs (read, don't duplicate)

| When | Open |
|---|---|
| Architecture, islands, ViewTransitions, conventions | `apps/web/README.md` |
| Email / Resend / no-mailto | `apps/web/CLAUDE.md` |
| Tokens, a11y, no emojis, component checklist | `docs/ui-rules.md` (`tokens.css` wins if they disagree) |
| Content model, talk vs event, editing recipes | `docs/sanity-guide.md` |
| Migrating / cleaning content with the Sanity MCP | `docs/sanity-mcp-prompts.md` |
| Writing or reviewing any copy (voice, AI tells) | `docs/voice.md` · skill `voice-copy` |
| Events, identify, recordings | `docs/measurement.md` |
| Cursor rules / skills / MCPs | `.cursor/README.md` |

Nested `AGENTS.md` files in `apps/web`, `apps/studio` and `apps/slides` apply when you work in those trees.

## Hard constraints

1. **No `mailto:`** in site UI. Contact goes through Resend forms. The only allowed `mailto:` is inside admin email templates.
2. **No raw Tailwind palette classes** (`bg-slate-800`, `text-blue-500`, …). Use `ds-*` / `rgb(var(--token) / …)`. `pnpm lint` fails the build.
3. **No new hex literals** outside `styles/tokens.css` and emails (satori `og.ts` is allowlisted). No new inline `style=""` in `.astro` files.
4. **No emojis in the UI** (country flags excepted). Decorative emoji counts are ratcheted — they can only shrink.
5. **File-size ratchet.** New files stay under the cap in `apps/web/scripts/conventions.mjs`. Existing giants cannot grow; split instead of raising a baseline. Explicit `any` and missing `.md` mirrors are ratcheted the same way.
6. **Sanity fetches are failure-tolerant.** Pages read through `lib/sanity/v3` loaders (they never throw). Any direct `sanityFetch(...)` must `.catch(...)`. A CMS outage must never 500 a page.
7. **Numbers come from data**, not copy: derived counts (`getSpeakingStats()`, rule `HEADLINE_BUCKETS`), phrased with `speakingLine()` (`lib/sanity/v3/facts.ts`); dated metrics (`metric`, approved only). CMS copy quotes them as `{sessions}` / `{countries}` / `{metric:<id>}`, never typed numbers. `pnpm --filter web check:stats` fails on divergence.
8. **Talk ≠ event.** A talk is bookable and timeless. An event is a dated edition; what Faris did there is `sessions[]` with an explicit role. Recordings/slides go on the session.
9. **Agent surface stays in sync.** New/renamed public pages need a `.md` mirror, an `llms.txt.ts` entry, and an OG card in `pages/og/[...slug].png.ts`.
10. **Do not reimplement** theme, scroll-reveal, `data-track` analytics, or cal.com modal — they live in `BaseLayout.astro`.
11. **Do not add analytics events** unless a decision depends on them. If you do, update `AnalyticsEvent` and `docs/measurement.md` together.
12. **Copy sounds like Faris, not an AI.** `pnpm lint` fails on AI tells in site copy (`packages/shared/src/voice.ts`); read `docs/voice.md` before writing copy. Never edit praise quotes.

## MCPs for this repo

Project servers live in `.cursor/mcp.json` (OAuth, no secrets in git):

| Server | Use for |
|---|---|
| Sanity | Schema, GROQ, documents — never guess field names |
| PostHog | Event inventory, insights, docs — don't invent event names |
| Netlify | Deploy Previews, function and edge logs, env |
| GitHub | PRs, checks, review threads |

Authenticate in Cursor (Customize → MCP) if a server shows `needsAuth`. Do not put tokens in `mcp.json`.

## Agent PRs — visual evidence is mandatory

If you are an agent (Cursor, Claude Code, Copilot, Codex, …) opening a PR:

1. Follow `.cursor/skills/agent-pr-visual-evidence/SKILL.md`.
2. Fill `.github/PULL_REQUEST_TEMPLATE.md` (and the agent template when applicable).
3. **UI changes require before + after screenshots** of the real pages (desktop; mobile too if layout/CSS changed). Interactive flows need a short recording.
4. `<!-- visual-evidence: not-applicable -->` is allowed **only** when the diff touches no visual surface. CI rejects N/A on UI paths.
5. Embed images in the PR body. Cloud agents: HTML `<img>` tags pointing at walkthrough artifact files.

CI: `.github/workflows/agent-pr-visual-evidence.yml`.
