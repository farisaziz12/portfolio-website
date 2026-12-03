# faziz-dev.com

Faris Aziz's site: talks, events, workshops, writing and ways to get in touch. It also holds the Sanity Studio that
feeds it and the Slidev decks it publishes.

## Run it

You need Node.js 22.12+ and pnpm 9+.

```bash
git clone https://github.com/farisaziz12/portfolio-website.git
cd portfolio-website
pnpm install
SANITY_FIXTURES=1 pnpm web   # localhost:4321, offline, no credentials
```

For live content, copy `apps/web/.env.example` to `apps/web/.env` and fill in the Sanity values. The site renders
without any credentials: pages fall back to empty states.

| Command | Does |
|---|---|
| `pnpm web` | Runs the website |
| `pnpm studio` | Runs Sanity Studio |
| `pnpm slides` | Opens the slide deck menu |
| `pnpm verify` | Lints, typechecks and tests. Run it before a PR |
| `pnpm build` | Builds every workspace |

## Find your way around

```
apps/web         Astro 7 website, React islands, Resend emails
apps/studio      Sanity v3 Studio (schemas/, desk/)
apps/slides      Slidev decks and their CLI
packages/shared  Content vocabulary and types used by web and studio
scripts          Sanity V3 migration
docs             Guides
```

| To learn about | Read |
|---|---|
| Where to change what, and the rules CI enforces | [`AGENTS.md`](./AGENTS.md) (for people too) |
| How the website works | [`apps/web/README.md`](./apps/web/README.md) |
| Email, Resend and env vars | [`apps/web/CLAUDE.md`](./apps/web/CLAUDE.md) |
| Design tokens, components, accessibility | [`docs/ui-rules.md`](./docs/ui-rules.md) |
| Content model and editing recipes | [`docs/sanity-guide.md`](./docs/sanity-guide.md) |
| Writing copy | [`docs/voice.md`](./docs/voice.md) |
| Analytics events | [`docs/measurement.md`](./docs/measurement.md) |
| Slide decks | [`apps/slides/README.md`](./apps/slides/README.md) |
| Agent rules, skills and MCP setup | [`.cursor/README.md`](./.cursor/README.md) |

Routes live in `apps/web/src/pages`, and the site menu in `apps/web/src/lib/nav.ts`. Agents can start from
[`/llms.txt`](https://faziz-dev.com/llms.txt); every main page has a Markdown copy at the same path plus `.md`.

## Deploy

Netlify builds the website on every push to `main` and every pull request (Deploy Previews), using
`apps/web/netlify.toml`. GitHub Actions deploys the Studio from `main`
(`.github/workflows/deploy-studio.yml`).

## License

MIT
