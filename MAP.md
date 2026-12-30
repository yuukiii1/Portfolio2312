# Portfolio2312 map

Dheeman's portfolio: a 3D police evidence board (Vite + Three.js), deployed on Vercel.
Repo: https://github.com/yuukiii1/Portfolio2312 (branch `main`).

## Run
Node >= 22.12. `npm install`, then:
- `npm run dev` - local server, port 5173
- `npm run phone` - https server for devices on the Wi-Fi, port 5174
- `npm run build` / `npm run preview` - production build into `dist/`
- `npm run debug` - layout launcher (`/?debug`): drag or slide board parts, Save writes `src/layout.json`. Live: admin page, "Edit layout"; Save publishes with the admin password
- `npm run design` - checks DESIGN.md rules; read DESIGN.md before any visual change

## Entry points
- `index.html` -> `src/main.js` (the site)
- `public/admin.html` + `public/admin.js`, `admin.css` - admin page
- `api/portfolio.js` (read data), `api/admin.js` (save data; needs `ADMIN_PASSWORD`) - Vercel functions, stored in Vercel Blob (`BLOB_READ_WRITE_TOKEN`), falling back to `public/data.json`

## src/
- `config.js` - shared constants and device flags
- `main.js`: `?purchased=1` opens `#store`; adds `/_vercel/insights/script.js` in production (Web Analytics, must be enabled on Vercel); `TITLES` + project titles set `document.title` per view; closing a sheet or the menu focuses `#index-toggle`; a pointer press outside `#index` closes it; without WebGL the front page opens `#work` and `hint()` points at the index
- `ui/panel.js` `stage(name)` / `place()`: opening a store row (`data-shots`) slides its prints in from the right beside the sheet (`#showcase`), centred left of the sheet, edges torn by `tearElement` (main.js; smaller on PHONE; img clipped to `--torn`); `onShowcase(on)` -> `world.showKeys(!on)` hides the held keys meanwhile
- `ui/panel.js`: panel scroll drifts the camera (`onDrift`) on every sheet except `store`
- `ui/loader.js` `fail(message)`: shows the message and swaps the gate buttons for `#retry` (`Try again`, reloads)
- `index.html`: contact rows carry our own drawn `svg.mark` social marks; `a[data-resume]` buttons on About and Contact (href from `settings.resumeUrl` in `ui/panel.js`); `#showcase`: two large UI prints per store row (`public/assets/store/`, captured from the current panel sources), outside `#panel`, then a help line linking `#contact`
- `layout.json` - positions, sizes and rotations saved by the launcher; wins over the code
- `style.css` - page styles; `.price-row`/`.product`: the two collapsible `<details>` rows in the `store` doc of `index.html` (name + price; inside: description and fact cells); inside the rows: `Buy on Gumroad` (LAPSE!T) and `Get DROP!T on GitHub` (DROP!T) buttons, full width, black with paper text (`#panel .product > a.btn`); `createPanel` in `ui/panel.js` animates them with gsap (row contents drop in on `toggle`, lift out and the row shrinks on a `summary` click before it closes, button scales on hover, focus, press; none under `REDUCED`)
- `core/` - stage, camera, shaders, effects, asset loading, drawing and baking of paperwork
  - `bounds.js`: `inside(x, y, w, h, angle) -> [x, y]` - nearest centre that keeps a turned sheet inside the frame; used by `world/paper.js` (hang), `world/physics.js` (carry, swing) and `world/index.js` (drag)
- `world/index.js` `spotlight()`: in the All work view, hovering a list entry moves the camera from the fixed work frame (`rest`, set in `focus`) to the print, beside the panel
  - `bounds.js` also: `hung(px, py, lx, ly, a)` - sheet centre from its pin; `swingStop(px, py, lx, ly, w, h, rest, a)` - angle where a swinging sheet meets the frame, pin unmoved; used by `world/physics.js` `bounce()`
- `world/physics.js` `bounce(s)`: after each step, a sheet that reaches the frame swings back from it; the pin does not move
- `world/keychain.js` `makeKeychain() -> {contents, hangOn(group, pinY), kick(speed), brush(x, y), tick(dt, stage)}`: the `store` object: split ring on the pin, chains, LAPSE!T tag, old bronze lever-lock key, DROP!T tag; built in `world/evidence.js`, which gives every mesh the `store` item (`userData.item`, so a click anywhere on it opens the store) and exports them as `tags` for `pickables` in `world/index.js`; `userData.inHand` is what `pick` returns while it is held (turn only); tag art `tagLapse`/`tagDrop` from `core/art.js`; `patina()` bronze colour map and `bitShape()` for the key; `grain(streaks, repeat)` canvas texture for brushed and handled metal; `shake()` swings it (exported; `world/index.js` times it); tags are wide brass plates (`WIDE` x `TALL`) hung upright from a hole at the top (`HOLE`), name running down, one each side of the key (`HANG`); name on the front only, faces from `keyTag(name)` in `world/textures.js`, baked (rebake at `/?bake`); `onZip(slider, film, w, h) -> {ridge, ride, seam}`: a raised red tube (`seam()`) along the film's printed line and the slider seated on it (`ride()`), lifted by `LIFT`; `bag()` redoes both after each `film.open(k)`, `inspect.js` calls `ride` on each slider tween step
- `world/swing.js` `createSwing(specs, R, keep) -> {chains, reset, lean, pin, push(vx, vy, x, y), step(dt, x, y)}`: pure verlet chains on the ring (weights part sideways, never climb over the ring); used by `world/keychain.js`
- `world/textures.js` `keyTag(name)`: one tag face, brass with the name debossed, 1024x480
- `world/` - 3D objects and behaviour (room, lamp, papers, strings, physics); `index.js` assembles the board, `textures.js` draws the 2D artwork
- `motion/` - intro shot, idle and short-circuit animation
- `motion/idle.js` `createIdleManager(world, isFree, onLook) -> {dispose}`: after `WAIT` (60 s; dev `?idle=N`) without input the camera turns to the next room; `chrome(on)` fades `CHROME` (`.hud`, `#index`, `#pad-help`, `#crosshair`) out and back; `#tip` hides by `.is-away` in `style.css`; used by `main.js`
- `world/index.js` `fidget()`: every 20 s runs `folder.shake` or `evidence.keys.shake`, picked at random (not under `REDUCED`); `world/folder.js` `shake()` twitches the closed case file
- `world/plastic.js` `makeFilmShade(w, h) -> Mesh`: soft black sheet the size of the whole bag, its shadow on the board; `bag()` in `world/evidence.js` offsets it down and to the side
- `ui/` - loader, panel, tutorial, fade-ins, input (gamepad, gyro), sound, scratch-off
- `baked/` - generated pictures; recreate with `/?bake` on the dev server

## Other
- `README.md` - GitHub front page; its screenshots are in `docs/`
- `public/` - served files: images, audio, fonts, `data.json`, resume
- `api/_blob.js` - shared Blob reader (not deployed as its own function)
- `api/admin.js` `checkPassword(req)`: 5 wrong passwords from one address answer 429 for 15 minutes (`fails`, per server instance); tested in `scripts/api-check.mjs`
- `vercel.json` `headers`: nosniff, frame, referrer and permissions headers on every path; `public/robots.txt`, `sitemap.xml`; `assets/og.jpg` is the link preview picture (meta tags in `index.html` head, with `canonical`)
- `scripts/` - `design-check.mjs`, `make-ambience.py` (audio loops), `api-check.mjs` (API storage test: `node --experimental-test-module-mocks scripts/api-check.mjs`)
- `vite.config.js` - build plugins (Rapier wasm, save-baked, mobile preloading)
- `vercel.json` - build and cache headers
- Not served (see `.vercelignore`): `scripts/`, `*.md`, `dist/` (the first version and old root copies were removed; see git history)
