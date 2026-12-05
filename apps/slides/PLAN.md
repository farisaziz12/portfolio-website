# Faris Slides: status

What is built, what isn't, and what to know before changing it. Design rules
are in `DESIGN.md`. Each deck's own history (outline approval, review runs,
fixes, open factual items) is in `decks/<talk>/review.md` and `sources.md`.
The full build log up to 2026-10-15 is in git history.

## Built

- The `slidev-theme-faris` theme (`packages/`), with light and dark modes,
  cover variants, the approved avatar sprites and duck.
- The `pnpm slides` CLI (`scripts/slides/`): `new`, `dev`, `status`, `review`,
  `edition`, `export`, `build` and `publish`. `review` typechecks, builds and
  screenshots every slide and click state. `publish` writes a checked build to
  `apps/web/public/slides/<slug>/`, which Netlify serves at `/slides/<slug>/`.
- Editions: conference cuts in `decks/<talk>/slides.<edition>.md`
  (example: `decks/caching-dark-arts/EDITIONS.md`).
- Published decks: the folders under `apps/web/public/slides/`.

## Known constraints

- The avatar sprites are prepared raster PNGs, not vector art or an animation
  atlas. `media/sprites/review-v1` holds source intermediates only.
- Three.js visuals and editable PowerPoint export are out of scope. PDF is the
  export format.
- Presenter-window video playback does not start audience playback. Use the
  audience window's controls and rehearse that setup.
- Slidev's optional Twoslash client logs a caught FloatingVue message. The
  review harness filters it and fails on any other console error.
- Raw recordings (`media/source-video/`) and review runs (`artifacts/`) are
  local only. Tests that hash raw video skip when the files are absent.
- `markdown-it` is pinned to 14.3.2: 15.x breaks `@comark/markdown-it`.
