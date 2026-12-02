# Portfolio of worlds (world 1 + HeadsUp) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single-file HeadsUp page into a maintainable static site where world 1 ("the room", floating concrete blocks) hides the HeadsUp work and hands over seamlessly into its page, published at https://daanart.github.io/drift_portfolio/.

**Architecture:** Vite + TypeScript, plain DOM modules, no framework. Content (text as Markdown with front matter, media as files) lives in `content/` and is compiled into JS modules at build time by a small Vite plugin. A hash router switches between world views and work views; each world implements one contract (`StartWorld`) and hands over to its work in-page, without a page load.

**Tech Stack:** Vite 8, TypeScript ~7.0, Vitest 4 (+ happy-dom for DOM tests), markdown-it + markdown-it-attrs, yaml, Playwright 1.65, oxlint. Node 25. GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-02-portfolio-worlds-design.md` (read it first). The approved prototype to port from: `.superpowers/brainstorm/8208-1796233468/content/world1-v3.html` (gitignored; local only). The current site to port from: `HeadsUp.html` (gitignored; embeds base64 media, read it with `data:` URIs stripped: `sed -E 's/data:[a-z]+\/[a-z0-9]+;base64,[A-Za-z0-9+\/=]+/DATAURI/g' HeadsUp.html`).

## Global Constraints

- Repo root is `/Users/daanvandervorm/Documents/Headsup`; GitHub repo `DaanArt/drift_portfolio` (public); site https://daanart.github.io/drift_portfolio/. Vite `base: './'`.
- Git identity local to the repo: `user.name DaanArt`, `user.email 24526729+DaanArt@users.noreply.github.com`. Never change global git config. Push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push`.
- Never commit: `.superpowers/`, `HeadsUp.html`, `node_modules`, `dist`, `test-results`, `playwright-report`, `.claude/`, `block-ref.webp` (the floating-block reference photo).
- All visitor-facing text comes from `content/**/*.md`; no visitor-facing copy hard-coded in `src/` except "Process", "Back", "Skip" and the next-world link label "Next", which live in `src/shared/copy.ts`.
- Look of the work page is the current HeadsUp page: background `#000`, ink `#e9e4da`, muted `#8a857c`, line `#f4efe6`; fonts Instrument Serif (titles, captions) and Instrument Sans (Process body) via the same Google Fonts link as `HeadsUp.html`.
- Room colours: page `#f2f0ec`, label ink `#2b2925`, hint `#6f6a61`.
- Mouse and touch only (Pointer Events). Must work on phones in portrait and landscape.
- Addresses: `#/` world 1, `#/world/N` world N (1-based), `#/<slug>` work, `#/<slug>/process` its Process view. Every visit starts fresh (no storage).
- The next-world link only renders when the next world exists (today: never).
- Test hooks only when the URL query has `test` (`/?test#/`); floor markers only with `debug=floor`.

## Review Focus

1. **Resizing or rotating a phone mid-play** → the room re-measures, blocks stay inside walls/floor at the new size, nothing reloads. Pinned in Task 7 (`clampToBounds after geometry change`) and Task 11 (`resize mid-play`).
2. **Leaving a world mid-animation (Back button, editing the address during the merge)** → the loop stops, no handoff fires later, no stray elements remain. Pinned in Task 6 (`stop prevents late handoff`) and Task 9 (`advance after stop`).
3. **Slow network: the video isn't decoded when the merge ends** → the visitor still sees the head, not a black hole. Pinned in Task 5 (`video poster is the first frame`).
4. **Touch lifts or pointer leaves the window** → blocks stop fleeing from a stale position. Pinned in Task 8 (`null pointer applies no flee force`).
5. **Tab in background, then back (huge frame gap)** → no block tunnels through a wall or the floor. Pinned in Task 8 (`large dt is clamped`).

---

## File map

```
.github/workflows/deploy.yml   CI: lint, unit tests, build, publish to Pages
build/markdown.ts              Markdown → { attributes, html, assets } and the Vite plugin
build/markdown.test.ts
content/works/01-headsup/{work.md, process.md, media/*}
content/worlds/01-room/{world.md, media/room.jpg}
src/main.ts                    entry: loads content, starts the app
src/app.ts                     view switching + handoff orchestration
src/router.ts                  hash ↔ route
src/content.ts                 typed access to compiled content (import.meta.glob)
src/shared/{copy.ts, base.css, rect.ts}
src/works/workView.ts          the work page (intro, slider, process, next link)
src/works/work.css
src/worlds/world.ts            the contract
src/worlds/registry.ts         world key → StartWorld
src/worlds/room/geometry.ts    photo calibration, projection, bounds
src/worlds/room/physics.ts     bodies, flee, drift, walls, collisions → hits
src/worlds/room/hero.ts        crack levels + ending phases (pure state machine)
src/worlds/room/concrete.ts    procedural concrete + fracture textures (canvas)
src/worlds/room/box.ts         CSS-3D box/half-box DOM + face shading
src/worlds/room/cracks.ts      crack paths, see-through masks, painting
src/worlds/room/effects.ts     dust, chips, chunks on the fx canvas
src/worlds/room/shadow.ts      floor-plane shadows
src/worlds/room/index.ts       startRoom: wires everything, the frame loop
src/worlds/room/room.css
tests: *.test.ts next to the module; e2e/*.e2e.ts
CLAUDE.md, README.md
```

---

### Task 1: Project skeleton

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `.oxlintrc.json`, `.gitignore`, `index.html`, `src/main.ts`, `src/shared/base.css`, `src/smoke.test.ts`, `.github/workflows/deploy.yml`

**Interfaces:**
- Produces: scripts `dev`, `build` (`tsc -b && vite build`), `lint` (`oxlint`), `test` (`vitest run`), `e2e` (`playwright test`), `preview`.

- [ ] **Step 1: Initialise git with the local identity**

```bash
cd /Users/daanvandervorm/Documents/Headsup
git init -b main
git config user.name DaanArt
git config user.email 24526729+DaanArt@users.noreply.github.com
```

- [ ] **Step 2: Write `.gitignore`** with china-trip's entries plus `.superpowers/`, `HeadsUp.html`, `.claude/`, `block-ref.webp`, `test-results/`, `playwright-report/`. Run `git status --short` and confirm none of those appear.

- [ ] **Step 3: Write the config files.** Copy china-trip's `tsconfig*.json` (drop `"jsx"`; add `"build"` to `tsconfig.node.json` `include` next to `vite.config.ts`; set `types` in app to `["vite/client"]`). `.oxlintrc.json` with plugins `["typescript", "oxc"]`. `vite.config.ts`: `base: './'`, `test: { environment: 'node', include: ['src/**/*.test.ts', 'build/**/*.test.ts'] }`. Dev deps: `vite`, `typescript@~7.0`, `vitest`, `happy-dom`, `oxlint`, `@playwright/test`, `@types/node`, `markdown-it`, `@types/markdown-it`, `markdown-it-attrs`, `yaml`.

- [ ] **Step 4: Write `index.html`** (`<div id="app"></div>`, title "HeadsUp" for now, viewport `width=device-width, initial-scale=1, viewport-fit=cover`, the Google Fonts links from `HeadsUp.html`) and `src/main.ts` importing `./shared/base.css`. `base.css`: `html, body { margin:0; height:100%; overflow:hidden; }`, `touch-action:none` on body.

- [ ] **Step 5: Smoke test** `src/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Run `npm test` → PASS; `npm run build` → `dist/index.html` exists; `npm run lint` → 0 errors.

- [ ] **Step 6: Deploy workflow.** Copy china-trip's `.github/workflows/deploy.yml`, with the build job steps: `npm ci`, `npm run lint`, `npm test`, `npm run build`, upload `dist`.

- [ ] **Step 7: Commit** `chore: project skeleton (vite, typescript, vitest, pages workflow)`.

---

### Task 2: Markdown content pipeline

**Files:**
- Create: `build/markdown.ts`, `build/markdown.test.ts`
- Modify: `vite.config.ts` (register `markdownPlugin()`)

**Interfaces:**
- Produces:
  - `renderMarkdown(source: string): { attributes: Record<string, unknown>; html: string; assets: string[] }`
  - `markdownToModule(source: string): string` (JS module code; exports `attributes` and `html`, with every asset imported relative to the `.md` file so Vite fingerprints it)
  - `markdownPlugin(): Plugin` (transforms ids ending in `.md`)
- Conventions (spec leaves syntax to the builder; these are the decisions):
  - Front matter: YAML between `---` lines. Any string value starting with `media/` is an asset.
  - A paragraph that contains exactly one image → `<figure class="{classes}"><img src alt loading="lazy"><figcaption>{title}</figcaption></figure>`; classes from markdown-it-attrs on the image: `![alt](media/x.webp "Caption"){.wide}`. No title → no figcaption.
  - A paragraph with exactly two images → `<div class="pair">` containing two such figures.
  - Image `src` starting with `media/` is an asset.

- [ ] **Step 1: Write failing tests** in `build/markdown.test.ts`:
  - `front matter becomes attributes`: `renderMarkdown('---\ntitle: HeadsUp\nyear: 2026\n---\nHi')` → `attributes` equals `{ title: 'HeadsUp', year: 2026 }`, `html` is `<p>Hi</p>\n`.
  - `single image becomes a figure with caption and size`: input `![Plates](media/plates.webp "Figure 1. Plates."){.wide}` → html contains `<figure class="wide">`, `alt="Plates"`, `<figcaption>Figure 1. Plates.</figcaption>`; `assets` equals `['media/plates.webp']`.
  - `two images become a pair`: `![A](media/a.webp "One") ![B](media/b.webp "Two")` → html contains `<div class="pair">` and two `<figure>`.
  - `front matter media becomes an asset`: `---\nvideo: media/t.mp4\n---` → `assets` contains `media/t.mp4`.
  - `module imports every asset`: `markdownToModule(...)` output matches `/import \w+ from "\.\/media\/plates\.webp"/` and contains `export const html` and `export const attributes`.
  - `non-breaking spaces and curly quotes survive`: `500&nbsp;ml, roommates’` round-trips into the html unchanged.

- [ ] **Step 2: Run** `npx vitest run build/markdown.test.ts` → FAIL (module missing).

- [ ] **Step 3: Implement** in `build/markdown.ts`: markdown-it (`html: true`, `typographer: false`) + markdown-it-attrs; figure/pair via a core rule or a `paragraph_open`/`image` renderer override; assets replaced in html and attributes by placeholders `__ASSET_<n>__`, which `markdownToModule` swaps back at runtime for the imported URLs.

- [ ] **Step 4: Run** the tests → PASS. Register the plugin in `vite.config.ts` (it also applies under Vitest).

- [ ] **Step 5: Commit** `feat: markdown content pipeline with figures, pairs and media assets`.

---

### Task 3: Content and typed loader

**Files:**
- Create: `content/works/01-headsup/work.md`, `content/works/01-headsup/process.md`, `content/works/01-headsup/media/*`, `content/worlds/01-room/world.md`, `content/worlds/01-room/media/room.jpg`, `src/content.ts`, `src/content.test.ts`, `src/content.d.ts` (module declaration for `*.md`)

**Interfaces:**
- Consumes: `markdownPlugin` (Task 2).
- Produces (`src/content.ts`):

```ts
export interface WorkContent {
  slug: string; order: number; title: string; year: string;
  before: string; after: string;                 // slider captions
  beforeImage: string; beforeAlt: string; afterImage: string; afterAlt: string;
  introVideo: string; introAlt: string; firstFrame: string;  // URLs
  processHtml: string;
}
export interface WorldContent { key: string; order: number; hint: string; media: Record<string, string> }
export interface Sequence { works: WorkContent[]; worlds: WorldContent[] }   // sorted by order; worlds[i] leads to works[i]
export function loadSequence(): Sequence
```

Folder `NN-name` gives `order = NN` and `slug`/`key = name`.

- [ ] **Step 1: Extract the media** from `HeadsUp.html` (base64 data URIs, in document order) into `content/works/01-headsup/media/` with these names: 0 `plates-first-batch.webp`, 1 `pressure-cooker.webp`, 2 `plates-bedrooms.webp`, 3 `first-isolates.webp`, 4 `head-fresh-plate.webp`, 5 `head-colonised-plate.webp`, 6 `timelapse.mp4`, 7 `head-colonised.webp` (slider "after"), 8 `head-fresh.webp` (slider "before"). Use `python3 -I` with `re` + `base64` (no third-party modules). Check with `ls -la` that 9 files exist and the mp4 is ~716 KB.

- [ ] **Step 2: Make the head cut-out** `head-frame0.webp`: the first frame of `timelapse.mp4` (480×720) with the black background made transparent. Starting point (used in the prototype):
  `ffmpeg -i timelapse.mp4 -vf "select=eq(n\,0),format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='clip(((r(X,Y)+g(X,Y)+b(X,Y))/3-14)*255/34,0,255)'" -frames:v 1 cut.png`
  then improve the edge (the left cheek is soft): try a slightly higher low threshold plus a 1-px alpha blur. Check: composite over white (`ffmpeg … overlay`) and view it; the size must stay 480×720 so it lines up with the video. Encode as webp (q 90).

- [ ] **Step 3: Room photo.** Re-encode `.superpowers/brainstorm/8208-1796233468/content/room.jpg` at the same 2432×1746 size (`ffmpeg -q:v 4`) to `content/worlds/01-room/media/room.jpg`. Calibration depends on these pixel dimensions; do not resize.

- [ ] **Step 4: Write the content files.**
  - `work.md` front matter: `title: HeadsUp`, `year: 2026`, `before: Freshly cast`, `after: Colonised`, `beforeImage: media/head-fresh.webp`, `beforeAlt: The freshly cast agar baby head`, `afterImage: media/head-colonised.webp`, `afterAlt: The agar head after colonisation, covered in moulds and bacteria`, `introVideo: media/timelapse.mp4`, `introAlt: Time-lapse of microbes starting to grow on the agar head`, `firstFrame: media/head-frame0.webp`. No body.
  - `process.md`: the full Process text from `HeadsUp.html` verbatim (four intro paragraphs, `### Isolating the microorganisms`, `### The heads`), with Figures 1–4 as figures (`{.wide}`, `{.narrow}`, `{.mid}`, `{.wide}`, same alt and caption text as today) and the final two images as a pair with captions "The freshly cast agar head." / "The same head after colonisation."
  - `world.md`: `hint: one of them isn't empty. push them into each other.` and `room: media/room.jpg`.

- [ ] **Step 5: Write failing tests** `src/content.test.ts`:
  - `loads HeadsUp as work 1`: `loadSequence().works[0]` has `slug 'headsup'`, `order 1`, `title 'HeadsUp'`, `before 'Freshly cast'`, `after 'Colonised'`, and `introVideo`, `firstFrame`, `beforeImage`, `afterImage` are non-empty strings not starting with `media/`.
  - `process html has four figures and a pair`: count of `<figure` in `processHtml` is 6, contains `<div class="pair">`, contains `Figure 4. The first three isolates for HeadsUp.`
  - `loads the room as world 1`: `worlds[0]` has `key 'room'`, `hint` starting with `one of them isn't empty`, `media.room` set.
  - `worlds and works line up`: `worlds.length === works.length`.

- [ ] **Step 6: Run** `npx vitest run src/content.test.ts` → FAIL. **Implement** `loadSequence()` with `import.meta.glob('/content/works/*/work.md', { eager: true })`, `…/process.md`, `/content/worlds/*/world.md`. Front matter keys other than the fixed fields go into `WorldContent.media` when they are asset URLs. **Run** → PASS.

- [ ] **Step 7: Commit** `feat: HeadsUp and room content as markdown + media files`.

---

### Task 4: Router

**Files:**
- Create: `src/router.ts`, `src/router.test.ts`

**Interfaces:**
- Consumes: `Sequence` (Task 3).
- Produces:

```ts
export type Route = { kind: 'world'; index: number } | { kind: 'work'; slug: string; process: boolean }
export function parseRoute(hash: string, seq: Sequence): Route
export function routeToHash(route: Route): string
export function nextWorldHash(slug: string, seq: Sequence): string | null   // null when no next world
```

- [ ] **Step 1: Failing tests** (fixture sequence: works `headsup` (order 1), worlds `room` (order 1); a second fixture with two of each):
  - `''`, `'#'`, `'#/'` → `{ kind:'world', index:0 }`.
  - `'#/world/1'` → index 0; with two worlds `'#/world/2'` → index 1; `'#/world/9'` → index 0.
  - `'#/headsup'` → `{ kind:'work', slug:'headsup', process:false }`; `'#/headsup/process'` → `process:true`; `'#/nope'` → world 0.
  - `routeToHash` of the above round-trips (`world 0 → '#/'`, `world 1 → '#/world/2'`, process → `'#/headsup/process'`).
  - `nextWorldHash('headsup', oneWorld)` → `null`; with two worlds → `'#/world/2'`; for the last work of two → `'#/'`.

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat: hash router`.

---

### Task 5: Work page

**Files:**
- Create: `src/works/workView.ts`, `src/works/work.css`, `src/works/workView.test.ts`, `src/shared/copy.ts`, `src/shared/rect.ts`

**Interfaces:**
- Consumes: `WorkContent` (Task 3).
- Produces:

```ts
// src/shared/rect.ts
export interface Rect { left: number; top: number; width: number; height: number }
export const toRect = (r: DOMRect): Rect => …
// src/shared/copy.ts
export const COPY = { process: 'Process', back: 'Back', skip: 'Skip', next: 'Next' } as const
// src/works/workView.ts
export interface WorkView {
  el: HTMLElement
  introRect(): Rect          // on-screen box of the intro video (transform included)
  titleRect(): Rect          // on-screen box of the title
  reveal(): void             // waiting mode → play the intro from frame 0
  setProcess(on: boolean): void
  destroy(): void
}
export function mountWork(container: HTMLElement, work: WorkContent,
  opts: { waiting: boolean; nextHref: string | null; processHref: string; backHref: string }): WorkView
```

Port `HeadsUp.html` markup, CSS and script into these files (class names may stay). Behaviour to keep: intro plays once muted then fades (0.9 s) into the slider; Skip; slider by pointer drag and keys (←/→ step 2, Shift step 10, Home 0, End 100), `aria-valuenow`; captions light up (`before` on when pos > 60, `after` on when pos < 40); Process view opens over the page and scrolls to top; "Back" link. New: `waiting` mode (video paused at 0, page fully laid out but `visibility:hidden` until `reveal()`), `video.poster = work.firstFrame`, and the next link (bottom right, italic, muted, like "Process") only when `nextHref` is not null.

- [ ] **Step 1: Failing tests** (`// @vitest-environment happy-dom` at the top; fixture `WorkContent` with dummy URLs):
  - `renders title and captions from content`: h1 text `HeadsUp`, captions `Freshly cast` / `Colonised`.
  - `slider keys`: focus the slider, ArrowRight → `aria-valuenow` 52; Shift+ArrowRight → 62; Home → 0; End → 100.
  - `captions follow the slider`: at 61 the before caption has class `on`; at 39 the after caption has `on`.
  - `video poster is the first frame` (Review Focus 3): `video.poster` ends with the fixture `firstFrame`.
  - `waiting mode holds the intro`: `mountWork(…, { waiting:true … })` → root has `visibility: hidden`, `video.autoplay === false`; after `reveal()` visibility is not hidden and `play` was called (spy on `HTMLMediaElement.prototype.play`).
  - `no next link without a next world`: `nextHref:null` → no element with text `Next`; with `'#/world/2'` → a link with that href.
  - `setProcess toggles the process view`: `setProcess(true)` → process section displayed, contains the fixture `processHtml`.
  - `destroy removes everything`: container empty after `destroy()`.

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

- [ ] **Step 5: Commit** `feat: HeadsUp work page with waiting mode and next link`.

---

### Task 6: World contract, registry and app shell

**Files:**
- Create: `src/worlds/world.ts`, `src/worlds/registry.ts` (empty map for now; Task 10 adds `room`), `src/app.ts`, `src/app.test.ts`
- Modify: `src/main.ts`

**Interfaces:**
- Consumes: `Sequence`, `WorkContent`, `WorldContent` (Task 3); router (Task 4); `mountWork`, `Rect` (Task 5).
- Produces:

```ts
// src/worlds/world.ts
export interface HandoffTarget { video: Rect; title: Rect }
export interface WorldContext {
  container: HTMLElement
  world: WorldContent
  work: WorkContent
  prepareHandoff(): HandoffTarget   // mounts the work page in waiting mode underneath and measures it
  handoff(): void                   // reveals the work page, removes the world, sets the hash to the work
  debug: { test: boolean; floor: boolean }
}
export interface WorldInstance { stop(): void }
export type StartWorld = (ctx: WorldContext) => WorldInstance
// src/worlds/registry.ts
export const WORLDS: Record<string, StartWorld>
// src/app.ts
export function startApp(root: HTMLElement, seq: Sequence, worlds: Record<string, StartWorld>, debug: { test: boolean; floor: boolean }): { destroy(): void }
```

Rules: on each `hashchange` parse the route. Same work slug as the current view → only `setProcess`. Otherwise stop/destroy the current view, then start the new one. The world container sits above the work container (z-index). `handoff()` sets `location.hash` with `history.replaceState` + manual route update, so the work view is not remounted and Back from the work goes to whatever was before the world. After `stop()`, `prepareHandoff`/`handoff` calls from that world are ignored.

- [ ] **Step 1: Failing tests** (`happy-dom`; a fake world `StartWorld` that records calls and exposes its ctx; fixture sequence):
  - `opening the site starts world 1`: hash `''` → fake world started once with `work.slug === 'headsup'`.
  - `handoff shows the work without remounting`: ctx.prepareHandoff() returns rects; ctx.handoff() → location.hash `#/headsup`, world `stop` called once, exactly one work root in the DOM, and its `reveal` was called (spy).
  - `direct work address skips the world`: hash `#/headsup` → no world started, work view mounted not waiting.
  - `process address on the same work does not remount`: `#/headsup` then `#/headsup/process` → same work root element.
  - `stop prevents late handoff` (Review Focus 2): start world, change hash to `#/headsup/process`, then call the old ctx.handoff() → no second work root, hash unchanged.

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; `src/main.ts` calls `startApp(document.getElementById('app')!, loadSequence(), WORLDS, { test: params.has('test'), floor: params.get('debug') === 'floor' })`. **Step 4: Run** → PASS.

- [ ] **Step 5: Commit** `feat: app shell, world contract and in-page handoff`.

---

### Task 7: Room geometry (photo calibration)

**Files:**
- Create: `src/worlds/room/geometry.ts`, `src/worlds/room/geometry.test.ts`

**Interfaces:**
- Produces:

```ts
export const PHOTO = { w: 2432, h: 1746, vpx: 1677.1, vpy: 1343.2, backFloor: 1434.8, wallTop: 960,
  left: { m: -0.2091, b: 1693.9 }, right: { m: 0.2325, b: 953.2 } } as const   // floor lines y = m·x + b in photo px
export interface Geometry {
  viewW: number; viewH: number
  s: number                                   // photo px → screen px
  img: { left: number; top: number; width: number; height: number }   // where the photo is drawn
  Ox: number; Oy: number                      // vanishing point on screen = CSS perspective-origin
  P: number                                   // CSS perspective, = 1786·s
  F: number                                   // camera height above floor in world px, = 309·s
  Yf: number; Yc: number; Xl: number; Xr: number   // floor, ceiling, left wall, right wall (world)
  U: number                                   // depth scale = s / 0.6158
  sizeScale: number                           // object size scale = min(U, viewW / 800)
}
export function computeGeometry(viewW: number, viewH: number): Geometry
export function kOf(g: Geometry, z: number): number                    // (P − z) / P
export function toWorld(g: Geometry, sx: number, sy: number, z: number): [number, number]
export function toScreen(g: Geometry, wx: number, wy: number, z: number): [number, number]
export function floorAt(g: Geometry, z: number): number                // screen y of the floor at depth z
export function screenBounds(g: Geometry, z: number, ext: number, hh: number): { minX: number; maxX: number; minY: number; maxY: number }
export function clampToBounds(body: { sx: number; sy: number; z: number; ext: number; hh: number }, g: Geometry): void
```

Photo placement: cover the viewport (`s = max(viewW/2432, viewH/1746)`), vertical position 70 % (`top = (viewH − h)·0.7`). Horizontal: 50 %, except when that puts the vanishing point outside 35–65 % of the width (phones in portrait): then shift so the vanishing point sits at 50 %, clamped so the photo still covers the viewport. `screenBounds` = walls/ceiling/floor projected at depth z (ceiling + hh, floor − hh − 40·U), intersected with the viewport (30 px side margin, 20 px top). The room view draws the photo with these exact numbers (no CSS `cover`).

- [ ] **Step 1: Failing tests:**
  - `vanishing point is the perspective origin`: for 1440×900, `img.left + 1677.1·s === Ox` and `img.top + 1343.2·s === Oy` (to 0.01).
  - `photo covers the viewport` at 1440×900, 1100×900, 390×844, 844×390: `img.left ≤ 0`, `img.top ≤ 0`, `img.left + img.width ≥ viewW`, `img.top + img.height ≥ viewH`.
  - `3D floor edges land on the photo's floor lines`: at 1440×900 and 390×844, for z in `[0, −500, −2000]`, `toScreen(g, g.Xl, g.Yf, z)` converted back to photo px `((x − img.left)/s, (y − img.top)/s)` satisfies `|y − (−0.2091x + 1693.9)| < 1`; same for `Xr` with the right line.
  - `portrait keeps the vanishing point near the middle`: 390×844 → `0.35·viewW ≤ Ox ≤ 0.65·viewW`.
  - `size scale`: 1440×900 → `sizeScale === U`; 390×844 → `sizeScale === 390/800`.
  - `toWorld and toScreen are inverse`: random points round-trip to 1e-9.
  - `clampToBounds after geometry change` (Review Focus 1): a body placed with 1440×900 bounds, then clamped with the 390×844 geometry, ends inside that geometry's `screenBounds`.

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

- [ ] **Step 5: Commit** `feat: room geometry calibrated to the photo`.

---

### Task 8: Room physics

**Files:**
- Create: `src/worlds/room/physics.ts`, `src/worlds/room/physics.test.ts`

**Interfaces:**
- Consumes: `Geometry`, `screenBounds`, `kOf` (Task 7).
- Produces:

```ts
export interface Body {
  id: string; hero: boolean
  sx: number; sy: number; vx: number; vy: number   // screen position/velocity at depth z
  z: number; r: number; mass: number; ext: number; hh: number
  yaw: number; yawV: number; ph: number
  fixed?: boolean                                    // obstacles (the floating head)
}
export interface Hit { a: Body; b: Body; vrel: number; x: number; y: number }
export const PHYS = { FLEE_EXTRA: 170, FLEE_FORCE: 5200, DRAG_PER_S: 0.7, MAX_SPEED: 900, BOUNCE: 0.6, IMPULSE: 1.5, MAX_DT: 0.033 } as const
export function stepBodies(bodies: Body[], obstacles: Body[], dt: number, t: number, pointer: { x: number; y: number } | null, g: Geometry): Hit[]
```

Port the prototype's loop: flee force `FLEE_FORCE·(1 − d/R)/√mass` within `R = r + FLEE_EXTRA`, gentle drift (sin/cos of t), drag `DRAG_PER_S^dt`, speed cap, yaw spin, wall bounce using `screenBounds`, pairwise circle collisions with positional separation and impulse; obstacles never move. Return one `Hit` per colliding pair that is approaching (`vrel > 0`).

- [ ] **Step 1: Failing tests** (fixture geometry 1440×900):
  - `bodies flee the pointer`: body at (800, 400), pointer at (760, 400) → after 10 steps of 1/60 s, `sx > 800`.
  - `null pointer applies no flee force` (Review Focus 4): same body, `pointer null`, 10 steps → `|sx − 800| < 5` (drift only).
  - `approaching bodies report a hit with relative speed`: two bodies 2r+2 apart moving at ±200 px/s toward each other → within 5 steps one `Hit` with `vrel ≈ 400` (±40) and they move apart afterwards.
  - `obstacles do not move`: body hits a fixed obstacle → obstacle position unchanged, body bounced.
  - `walls hold`: a body shot at the left wall at 900 px/s for 120 steps is always `≥ screenBounds(...).minX`.
  - `large dt is clamped` (Review Focus 5): one call with `dt = 5` moves a 900 px/s body at most `900·0.033` px and keeps it within bounds.

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat: room physics`.

---

### Task 9: The HeadsUp block's story (cracks and ending)

**Files:**
- Create: `src/worlds/room/hero.ts`, `src/worlds/room/hero.test.ts`

**Interfaces:**
- Consumes: `Hit` (Task 8).
- Produces:

```ts
export const STORY = { CRACK_SPEED: 140, COOLDOWN_S: 0.6, TO_CENTER_S: 3.4, MERGE_S: 6.5, HANDOFF_DELAY_S: 0.5, FREE_MARGIN: 20 } as const
export type Phase = 'whole' | 'split' | 'toCenter' | 'merge' | 'done'
export interface HeroStory { level: 0 | 1 | 2 | 3; phase: Phase; phaseT: number; cooldownUntil: number; stopped: boolean }
export function newStory(): HeroStory
export function registerHit(s: HeroStory, hit: Hit, t: number): 'crack1' | 'crack2' | 'split' | null
export function advance(s: HeroStory, dt: number, halvesClear: boolean): 'startCenter' | 'startMerge' | 'handoff' | null
export function centerProgress(s: HeroStory): number   // 0..1 during toCenter
export function mergeProgress(s: HeroStory): number    // 0..1 during merge
export function stopStory(s: HeroStory): void
```

- [ ] **Step 1: Failing tests:**
  - `only hits on the HeadsUp block count`: a hit between two non-hero bodies at vrel 500 → `null`, level 0.
  - `soft hits do not crack`: hero hit at vrel 139 → `null`; 141 → `'crack1'`.
  - `cooldown`: two hero hits at t=1.0 and t=1.3 → second `null`; at t=1.61 → `'crack2'`.
  - `third crack splits`: third counted hit → `'split'`, phase `'split'`; further hits → `null`.
  - `head waits until free`: in `'split'`, `advance(s, 1, false)` ×10 → `null`; `advance(s, 0.016, true)` → `'startCenter'`.
  - `centre then merge then one handoff`: after `'startCenter'`, advancing 3.4 s total → `'startMerge'` exactly once; then 6.5 s + 0.5 s → `'handoff'` exactly once, phase `'done'`; more advancing → `null`.
  - `advance after stop` (Review Focus 2): `stopStory(s)` during merge → `advance` returns `null` forever.

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat: crack and ending state machine for the HeadsUp block`.

---

### Task 10: The room, rendered

**Files:**
- Create: `src/worlds/room/concrete.ts`, `box.ts`, `cracks.ts`, `effects.ts`, `shadow.ts`, `index.ts`, `room.css`
- Modify: `src/worlds/registry.ts` (add `room: startRoom`)

**Interfaces:**
- Consumes: `StartWorld`, `WorldContext` (Task 6); geometry (Task 7); physics (Task 8); story (Task 9).
- Produces: `export const startRoom: StartWorld` in `src/worlds/room/index.ts`. When `ctx.debug.test`: `window.__room = { hit(): void; geometry(): Geometry; lastFrame(): Rect | null }` (`hit` forces one counted hit on the HeadsUp block; `lastFrame` is the head image box at the moment `handoff` was called). When `ctx.debug.floor`: red 14 px dots on the floor/wall edges (`(Xl, Yf, z)` and `(Xr, Yf, z)` for z = 400…−3000 step −200) and blue dots down the middle.

Port from the prototype (`world1-v3.html`), split by file:
- `concrete.ts`: `concreteCanvas(seed, size)`, `brokenCanvas(seed)` (seeded RNG; same look).
- `box.ts`: decoy boxes (6 faces), the HeadsUp block as two half-boxes with inner dark faces and hidden fracture faces, face shading by yaw (light from yaw 25°), top light, warm underside.
- `cracks.ts`: per-face crack state (paths, seam band, spalls) and `paintFace` (texture + CSS mask). Level 1: hairlines from the seam, band 1.5 px. Level 2: widths 1.1–2.2, more cracks, band 7 px, 3 spalls along the seam. Crack line style from the final prototype (thin).
- `effects.ts`: dust/chips/chunks; chips and chunks fall to `floorAt(g, z ± jitter)` and stop.
- `shadow.ts`: `makeShadow(w, d)`, `placeShadow(el, wx, wy, z, yawDeg, fade)`: a plane at `(wx, Yf, z)` `rotateX(90deg) rotateZ(−yaw)`, softer/wider with height. Gradient `rgba(70,48,25,.46) → .16 at 60 % → 0`, opacity `(1 − .5t)·fade`.
- `index.ts`: builds the scene from `computeGeometry(innerWidth, innerHeight)`; three decoys `{W:150,H:170,D:140,fx:.30,fy:.26,z:−320}`, `{260,100,120,.74,.20,−380}`, `{130,130,130,.86,.50,−160}` and the HeadsUp block `{300,210,200,.48,.40,−200}` (sizes × `sizeScale`, z × `U`); the head image is `ctx.work.firstFrame` sized `268·sizeScale` tall, face centre at (52 %, 66.7 %) of the frame; the hint from `ctx.world.hint`, bottom left, fading out (1 s) on the first crack. Collisions that are not counted cracks make a small dust puff when `vrel > 60`. The frame loop: `stepBodies` → for each hit `registerHit` → crack/split effects; after the split the halves drift with their own direction and tumble (speed `min(55, 6 + 16t)`·U, spin ramps over 4 s); `halvesClear` when both halves' inner edges are `HEAD_HALF + FREE_MARGIN` from the centre; `'startMerge'` → `ctx.prepareHandoff()` gives the target rects, the head switches to a fixed 2D element, interpolates its box to `target.video` with ease-in-out while the vignette closes (`radial-gradient` from 50 %/50 %), and the title fades in at `target.title` after 72 %; `'handoff'` → `ctx.handoff()`. Resize: recompute geometry, re-apply perspective and photo box, `clampToBounds` every body (no reload). `stop()`: cancel the frame, remove listeners and DOM.
- Pointer: `pointermove`/`pointerdown` set the pointer; `pointerup` for touch, `pointercancel`, and `pointerleave` clear it.

- [ ] **Step 1: Implement** the files above. Keep each file focused; `index.ts` only wires.
- [ ] **Step 2: Typecheck and unit tests:** `npm run build && npm test` → both pass.
- [ ] **Step 3: Look at it:** `npm run dev`, open `/?debug=floor#/` at 1440×900 and in the browser's phone emulation (390×844). Red dots must sit on both brown baseboards; take screenshots (Playwright one-off or devtools) and check them.
- [ ] **Step 4: Play it:** herd blocks until the block cracks three times; watch the halves drift, the head centre, the room close in, and the HeadsUp video take over without a visible jump.
- [ ] **Step 5: Commit** `feat: world 1, the room`.

---

### Task 11: End-to-end tests

**Files:**
- Create: `playwright.config.ts`, `e2e/flow.e2e.ts`

**Interfaces:**
- Consumes: test hooks `window.__room` (Task 10); addresses (Task 4).

`playwright.config.ts`: `testDir: 'e2e'`, `testMatch: '**/*.e2e.ts'`, workers 1, `webServer: { command: 'npm run build && npx vite preview --port 5299 --strictPort', url: 'http://localhost:5299/' }`, projects `desktop` (1440×900) and `phone` (390×844, `hasTouch: true`, `isMobile: true`).

- [ ] **Step 1: Write the tests** in `e2e/flow.e2e.ts`:
  - `world 1 opens and the hint shows`: goto `/?test#/` → hint text `one of them isn't empty. push them into each other.` visible; 4 blocks present; no console errors.
  - `floor markers sit on the floor`: goto `/?debug=floor&test#/`; for each red dot, its screen centre converted to photo px (via `__room.geometry()`) lies within 2 px of the left or right floor line.
  - `breaking the block hands over to HeadsUp`: `__room.hit()` ×3 (600 ms apart) → within 25 s the hash is `#/headsup`; `__room.lastFrame()` vs the work video's `getBoundingClientRect()`: each of left/top/width/height within 3 px; the video is playing (`currentTime > 0` after 500 ms).
  - `process and back`: from `#/headsup` click `Process` → hash `#/headsup/process`, heading `Process` visible; click `Back` → `#/headsup`, slider visible, intro not replayed.
  - `direct address`: goto `/#/headsup` → intro video visible, no room in the DOM.
  - `no next link yet`: on `#/headsup` no link with text `Next`.
  - `resize mid-play` (Review Focus 1): goto `/?test#/`, wait 1 s, `setViewportSize` to 844×390 then 390×844; no console errors, every block's centre inside `__room.geometry()` bounds; then the break-and-handoff flow still works.
  - On the `phone` project, the same tests run with touch: herd once with `page.touchscreen.tap` + a touch drag near a block and expect it to move.

- [ ] **Step 2: Run** `npx playwright install chromium` (once) then `npm run e2e` → all pass on both projects. Fix code, not tests, if anything fails.
- [ ] **Step 3: Commit** `test: end-to-end flow on desktop and phone`.

---

### Task 12: Documentation, GitHub repo and going live

**Files:**
- Create: `CLAUDE.md`, `README.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write `CLAUDE.md`** in the style of china-trip's: what the site is, the Global Constraints rules (identity, push command, never-commit list), how to edit text (`content/**.md`, figure syntax), tests (`npm test`, `npm run e2e`), floor calibration (`PHOTO` constants in `geometry.ts`; `?debug=floor`; how to re-measure a new photo: fit the baseboard lines and back-wall floor line, update `PHOTO`, run the geometry tests and look at the markers), how to add a world (content folders `NN-name`, a `StartWorld` in `src/worlds/<name>/`, register it), deploy (push to `main`).
- [ ] **Step 2: Write `README.md`**: one paragraph, the live address, `npm install`, `npm run dev`, how to edit text.
- [ ] **Step 3: Full check:** `npm run lint && npm test && npm run build && npm run e2e` → all pass. `git status --short --ignored` shows `.superpowers/` and `HeadsUp.html` ignored.
- [ ] **Step 4: Commit** `docs: CLAUDE.md and README`.
- [ ] **Step 5: Create the repo and push** (Daan approved going live):

```bash
gh repo create DaanArt/drift_portfolio --public --description "Four art works, each hidden in its own world" --source . --remote origin
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin main
gh api -X POST repos/DaanArt/drift_portfolio/pages -f build_type=workflow
gh workflow run deploy.yml --repo DaanArt/drift_portfolio
```

- [ ] **Step 6: Verify live:** `gh run watch --repo DaanArt/drift_portfolio` → success; `curl -sI https://daanart.github.io/drift_portfolio/` → `200`; run the `desktop` e2e project once against the live URL (`PLAYWRIGHT_BASE_URL`) or open it and play through on a phone.
