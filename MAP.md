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
- `layout.json` - positions, sizes and rotations saved by the launcher; wins over the code
- `style.css` - page styles
- `core/` - stage, camera, shaders, effects, asset loading, drawing and baking of paperwork
- `world/` - 3D objects and behaviour (room, lamp, papers, strings, physics); `index.js` assembles the board, `textures.js` draws the 2D artwork
- `motion/` - intro shot, idle and short-circuit animation
- `ui/` - loader, panel, tutorial, fade-ins, input (gamepad, gyro), sound, scratch-off
- `baked/` - generated pictures; recreate with `/?bake` on the dev server

## Other
- `README.md` - GitHub front page; its screenshots are in `docs/`
- `public/` - served files: images, audio, fonts, `data.json`, resume
- `api/_blob.js` - shared Blob reader (not deployed as its own function)
- `scripts/` - `design-check.mjs`, `make-ambience.py` (audio loops), `api-check.mjs` (API storage test: `node --experimental-test-module-mocks scripts/api-check.mjs`)
- `vite.config.js` - build plugins (Rapier wasm, save-baked, mobile preloading)
- `vercel.json` - build and cache headers
- Not served (see `.vercelignore`): `_original/` (first version), and root `assets/`, `fonts/`, `admin.*`, `script*.js`, `styles*.css`, `data.json`, resume
