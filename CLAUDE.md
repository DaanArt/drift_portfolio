# drift_portfolio

Daan's art portfolio: four works, each hidden in its own interactive "world". The visitor plays with a world to discover the work, and the world hands over, without a visible cut, into the work's page. Static Vite + TypeScript site (no framework), published to GitHub Pages (DaanArt) at https://daanart.github.io/drift_portfolio/.
Design: `docs/superpowers/specs/2026-12-02-portfolio-worlds-design.md`. Plan: `docs/superpowers/plans/2026-12-02-portfolio-worlds.md`.

## Rules
- Git identity is local to this repo (DaanArt noreply). Never change global git config. Push with:
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push`
- Never commit `.superpowers/` (prototypes, the floating-block reference photo), `HeadsUp.html` (the old single-file site) or anything in `.gitignore`.
- All visitor-facing text lives in `content/**/*.md`. The only words in code are in `src/shared/copy.ts` (Process, Back, Skip, Next).
- Mouse and touch only; must work on phones (portrait and landscape).
- The empty-room photo is published at Daan's own risk (unknown maker). If it must be replaced, re-measure (see below).

## Content
- `content/works/NN-slug/work.md`: front matter only (title, year, slider captions and images, intro video, first frame cut-out). `NN` sets the order, `slug` the address (`#/slug`).
- `content/works/NN-slug/process.md`: the Process page. A paragraph with one image becomes a figure; the image title is the caption; size with `{.wide}`, `{.mid}` or `{.narrow}`:
  `![Alt text](media/file.webp "Figure 1. Caption."){.wide}`. Two images in one paragraph become a side-by-side pair.
- `content/worlds/NN-key/world.md`: the world's text (`hint`) and media (`room: media/room.jpg`).
- Any `media/...` path is bundled by `build/markdown.ts`.

## Adding a world
1. `content/works/NN-slug/` and `content/worlds/NN-key/` with the same `NN`.
2. `src/worlds/<key>/index.ts` exporting a `StartWorld` (contract in `src/worlds/world.ts`): build inside `ctx.container`, call `ctx.prepareHandoff()` to learn where the work's video and title will be, then `ctx.handoff()`; clean up everything in `stop()`.
3. Register it in `src/worlds/registry.ts`. The "Next" link on the previous work appears automatically.

## World 1 (the room) calibration
`src/worlds/room/geometry.ts` holds `PHOTO`: the photo's size, the vanishing point and the two floor lines (baseboards), measured in photo pixels. The CSS perspective origin sits on the vanishing point so the 3D floor is the photo's floor. Check with `/?debug=floor#/`: red dots must sit on both baseboards. For a new photo: fit the left and right baseboard lines (y = m·x + b) and the back-wall floor line, update `PHOTO`, run `npm test` (geometry tests) and look at the markers on desktop and phone sizes.

## Tests
- `npm test`: unit tests (Vitest; DOM tests use happy-dom). Also run in CI before deploy.
- `npm run e2e`: Playwright on desktop (1440×900) and phone (390×844, touch) against a production build. Test hooks exist only with `?test` in the URL (`window.__room`).
- `npm run lint`, `npm run build`.

## Deploy
Push to `main`; GitHub Actions lints, tests, builds and publishes.
