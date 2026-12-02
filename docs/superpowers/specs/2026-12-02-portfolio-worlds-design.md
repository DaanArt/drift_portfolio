# Portfolio of worlds: design

Date: 2026-12-02. Status: draft for approval. Repository: `DaanArt/drift_portfolio`, published at https://daanart.github.io/drift_portfolio/. Scope of this build: the app skeleton, world 1 ("the room") and the HeadsUp project. Worlds 2 to 4 get designed one at a time afterwards.

## Intent

Daan has four art works. The site shows the works, not the artist: there is no about page, no CV, no grid of thumbnails. Every work is hidden in its own interactive "world". The visitor has to play with the world to discover the work, and the world then hands over, without a visible cut, into that work's own page. After a work, the visitor goes on to the next world.

Today the site is one hand-made HTML file (`HeadsUp.html`, 1.4 MB, with all images and the video embedded as base64). It is hard to edit and cannot grow. The new site is real code in a GitHub repository, hosted like `china-trip` and `amany-game`, where text, media and code each live in their own files.

## Goals

- A visitor discovers each work by doing something, not by scrolling or clicking a list.
- World 1 works exactly like the approved prototype (`.superpowers/brainstorm/…/content/world1-v3.html`), see "World 1" below.
- The handoff from a world into its work is seamless: the last frame of the world and the first frame of the work look the same.
- All text a visitor reads (titles, captions, the process write-up, hints in a world) lives in plain Markdown files that Daan can edit without touching code.
- Media (photos, video, the room photo) are separate files, not embedded.
- Adding a world later means adding a folder with the work's content and a world module, without changing the other worlds.
- Push to `main` publishes the site (GitHub Actions, GitHub Pages, account DaanArt).

## Non-goals

- Designing worlds 2 to 4 now. The app has a place for them; each is designed in its own session.
- A content management system, a database, user accounts or analytics.
- A page about the artist.
- Real-time 3D (WebGL) for world 1. CSS 3D is enough here; a later world may choose otherwise.

## Anti-goals (would make it a failure even if it "works")

- It feels like a normal scrolling portfolio.
- Anything visibly does not belong in the room photo: objects bouncing in the air where the photo has floor, shadows floating, blocks going through walls.
- A visible jump, flash or resize at the moment a world hands over to its work.
- Changing a caption or a paragraph needs a code change.

## Constraints

- Static site: Vite build, GitHub Pages under DaanArt, deploy by GitHub Actions on push to `main` (same setup as `china-trip`).
- Git identity local to the repo (DaanArt noreply); never change global git config; push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push` (as in the other repos).
- Works on desktop with a mouse and on phones and tablets with touch (the blocks flee from the finger the same way). Mobile is a first-class target, not an afterthought: the room, the cracking, the handoff and the work page must all work and look right on a phone, in portrait and landscape.
- Mouse and touch only. There is no keyboard or screen-reader way through a world; the direct address of each work is the way past (Daan's decision).
- The look of the existing HeadsUp page is kept: black background, Instrument Serif and Instrument Sans, the before/after slider, the time-lapse intro, the Process page.
- Rights: the empty-room photo comes from elsewhere and its maker is unknown. It is the only outside image used on the site (the floating-block reference photo is not used and is never committed). Daan has decided to publish it and accepts the risk of a takedown request.

## Approaches considered

1. **Vite + TypeScript, plain DOM modules (chosen).** The prototype is CSS 3D transforms driven by one animation loop; it ports nearly line by line. Small bundle, fast load, same tooling and deploy as `china-trip`.
2. **Vite + React (as in `china-trip` and `amany-game`).** Familiar layout, but the world is an imperative animation loop; React would only wrap it and add re-render pitfalls in a 60 fps loop.
3. **Three.js / WebGL.** Real lighting and shadows, but a full rewrite and the room calibration redone in another camera model. Too heavy for world 1; kept as an option for a later world.

Chosen by Claude (Daan talked about what it should do, not about tools): approach 1.

## How the site is organised

### Sequence and addresses

The site is a fixed sequence: world 1 → work 1 → world 2 → work 2 → … → work 4.

- Opening the site starts world 1.
- When a world hands over, its work opens.
- Each work page has a quiet link (bottom right, italic, like the existing "Process" link) to the next world. After work 4 it leads back to world 1. The link only appears when the next world exists, so with only world 1 and HeadsUp the HeadsUp page has no next link. *(Claude's call; Daan can change the wording and placement.)*
- Every work has its own address, so Daan can send someone straight to a work (for example a curator, or showing HeadsUp on his phone). There is no visible list of works; the direct address is the quiet way past the game. *(Claude's call, answering the "curator" question that stayed open in the conversation.)*
- Addresses use the hash, so GitHub Pages needs no server rules: `/#/` (world 1), `/#/headsup`, `/#/headsup/process`, `/#/world/2`, and so on. The browser Back button works between them.
- A world starts fresh on every visit; nothing is remembered between visits. *(Claude's call.)*

### Folders

```
content/
  works/
    01-headsup/
      work.md          title, year, slider captions, alt texts (front matter) + short intro text if any
      process.md       the Process write-up, figures and captions
      media/           photos, time-lapse video, first-frame cut-out of the head
  worlds/
    01-room/
      world.md         the hint line and any other text shown in the world
      media/           room photo, concrete textures
src/
  main.ts              starts the app, reads the address, switches views
  router.ts            hash addresses → views
  content.ts           loads the Markdown files at build time
  works/               the work page (intro video, slider, Process view)
  worlds/
    room/              world 1: scene, physics, cracking, handoff
    world.ts           the contract every world implements
  shared/              fonts, colours, small helpers
```

Numbers in folder names set the order of the sequence. Adding work 2 means adding `content/works/02-…/`, `content/worlds/02-…/` and `src/worlds/<name>/`.

### Text files

- Markdown with a small front matter block for short fields. Example `work.md`:

  ```
  ---
  title: HeadsUp
  year: 2026
  before: Freshly cast
  after: Colonised
  ---
  ```

- `process.md` is the full Process text as it is today. Figures are written as Markdown images with the caption as the image title and the size as a class: `![Three LB agar plates…](media/plates.webp "Figure 1. From left to right…"){.wide}`. Sizes available: `wide`, `mid`, `narrow`, and two images side by side as a pair. The builder chooses the exact syntax for size and pairs, as long as Daan can change a caption or a size by editing only this file.
- Markdown is turned into HTML at build time, not in the browser.
- The world's hint line ("one of them isn't empty. push them into each other.") lives in `world.md`.

### The world contract

Every world is a module that receives a container element and the content of its work, and calls back when it is done:

- `start(container, content)` builds and runs the world.
- When the world reaches its handoff it calls `onHandoff(frame)`, where `frame` describes exactly what is on screen at that moment (for world 1: a black screen with the head image at a given rectangle, plus the title).
- The app then shows the work page with its first frame in that same place, and removes the world.
- `stop()` cleans up (animation loop, listeners), so Back and forward navigation never leave a loop running.

## World 1: the room

Everything in this section was tried and approved in the prototype. The builder ports the behaviour; tuning numbers in the prototype are the starting values.

### Scene

- The empty gallery room photo fills the screen (cover). No mouse parallax.
- Four concrete blocks float in the room in 3D (CSS 3D boxes with concrete texture, light on top, warm dark underside, sides shaded by which way they face). Three are empty. One holds HeadsUp; nothing marks which.
- The blocks bob gently, turn slowly and drift.

### Matching the photo (calibration)

The 3D camera is matched to the photo so that the 3D floor is the photo's floor:

- Measured in the photo (2432 × 1746 px): the floor lines along the left and right walls meet at the vanishing point (1677.1, 1343.2). The back-wall floor line is level at y = 1434.8. Left floor line slope −0.2091, right +0.2325. Back wall top at y ≈ 960.
- The CSS perspective origin is that vanishing point on screen (taking the cover scaling and position into account). The perspective distance and camera height scale with the image (at 1440 × 900: perspective 1100 px, camera 190 px above the floor).
- From this follow the floor plane, the left and right wall planes and the ceiling. Blocks bounce off walls and ceiling at their own depth and stay above the floor.
- A debug mode (for example `?debug=floor`) draws markers along the floor/wall edges, to check calibration after any change. In the prototype these sit on the baseboards at 1440 × 900 and 1100 × 900.
- Phones in portrait crop the photo differently; the builder makes sure the room is still playable and still reads as the room there (for example by choosing the background position so the vanishing point stays on screen, and sizing the blocks to the screen) and checks it with the debug markers.

### Play

- The blocks flee from the cursor or finger. The visitor herds them into each other.
- Blocks that collide bounce off each other. Collisions between empty blocks only make a little dust.
- A hard enough hit (relative speed above the threshold) involving the HeadsUp block cracks it. There is a short cooldown so one bump counts once.
- First crack: hairline cracks spread from a seam down the middle of the block.
- Second crack: the seam opens, chips break out along it, and the head is visible through the gap (the faces have see-through cracks with a dark inside behind them).
- Third crack: the block splits into two halves along the seam, with a burst of dust and chunks.
- The hint line is visible until the first crack, then fades.

### After the split

- The two halves keep floating. Each slowly picks up its own direction and starts to tumble, faster over time. They drift away; they do not fall.
- The head floats where the block was. The head image is the first frame of the time-lapse video, cut out from its black background.
- Once both halves are clear of the head, the head glides to the centre of the screen.
- In the centre, the room darkens from the edges inward while the head grows. "HeadsUp" fades in below it, at the place where the work page shows its title.
- When the room is fully black, the head is exactly where the work page shows its video. The work page takes over and the time-lapse plays from its first frame.

### Shadows and debris

- Shadows are flat shapes lying on the floor plane under each block, half and the head; they turn with the object and get softer and wider the higher it floats.
- Chips and chunks fall and come to rest on the floor at their own depth.

## Work page: HeadsUp

A port of the current `HeadsUp.html`, looking the same:

- The intro time-lapse plays muted, then fades into the before/after slider (drag, or arrow keys). "Skip" during the intro. Captions "Freshly cast" / "Colonised" light up depending on the slider.
- "Process" opens the Process view (its own address); "Back" returns.
- New: the link to the next world.
- Because the world and the work are one app, the video is loaded before the handoff and shown in place without a page load. Nothing visible changes at that moment except that the video starts playing.

## Media

- The 8 images and the video are extracted from `HeadsUp.html` into `content/works/01-headsup/media/` with clear names.
- The head cut-out: the prototype used an automatic cut-out of the first video frame with slightly soft edges (left cheek). The builder makes a cleaner one (for example a hand-tuned mask), and it must still line up with the video's first frame.
- The concrete texture is generated in code, as in the prototype. Real concrete photos may replace it later.
- Fonts as today (Instrument Serif, Instrument Sans).

## Testing

- Unit tests for the parts with rules: projection and calibration (photo point ↔ screen ↔ world), wall/ceiling/floor bounds, the crack rules (only hits involving the HeadsUp block crack it, threshold, cooldown, three cracks split it), the content loader (Markdown and front matter to the right fields).
- One browser test (Playwright) of the whole flow: open the site, crack the block through a test hook, wait for the handoff, check that the work page's video sits within 3 px of where the head was, open Process, follow the next-world link.
- The floor debug markers checked at a desktop and a phone size.
- Tests run in GitHub Actions before deploy, as in `china-trip`.
- Phone checks: the Playwright flow also runs at a phone size with touch input (portrait), and the floor markers are checked there.

## Decided by Claude (Daan can overrule)

- Tech: Vite + TypeScript, plain DOM modules.
- Hash-based addresses; every work has a direct address; no visible list.
- A next-world link on each work page; after work 4, back to world 1.
- Every visit starts fresh.
- Concrete stays code-generated for now.
- The next-world link is hidden until the next world exists.
- The repo is the `Headsup` folder; `.superpowers/` (prototypes, the reference photo) is gitignored and never committed.

## Decided by Daan

- Go live as soon as world 1 and HeadsUp are built.
- Publish the empty-room photo; Daan accepts the risk of a takedown request.
- Repository name `drift_portfolio` (address https://daanart.github.io/drift_portfolio/).
- Mouse and touch only; must work well on mobile devices.

## Left to the builder

- The exact Markdown syntax for figure sizes and image pairs.
- Module boundaries inside `src/worlds/room/`, the physics tuning and the crack drawing, as long as the behaviour above holds.
- How the phone layout keeps the room playable.

## Open questions for Daan

- None. (The room photo: Daan accepts the risk of a takedown request and publishes it. If it ever has to be replaced, the new photo's floor is measured again with the documented calibration step and the debug markers.)
