# Tiefenfang

A small, moody fishing game. Sail out of Lichterhafen, fish the bay, the reef and the trench, pack the catch into the hold, and get home before the night gets restless.

The game is German. It runs in the browser, saves in `localStorage`, and plays with a keyboard, a mouse, or a touchscreen. Landscape is the intended orientation, including iPad Safari.

## Play

```bash
npm install
npm run dev
```

Open the URL Vite prints. For a static build:

```bash
npm run build
npm run preview
```

`dist/` is a static site. Upload it anywhere that can host files: GitHub Pages, Netlify, nginx, or an S3 bucket. Use a host that serves `index.html` for the folder. No server-side code is required.

A single self-contained file, useful for sharing, is produced with:

```bash
npm run build:single
```

That writes `artifacts/tiefenfang.html`. Open it directly in a browser. The same folder holds gameplay screenshots and a short video from an automated playthrough.

## GitHub Pages

The iPad build is the same single file, published from `docs/` on `main`. GitHub Pages should use branch `main` and folder `/docs`. The game is then at `https://prs45d2y5t-boop.github.io/Test1/`. `docs/.nojekyll` keeps Jekyll from processing the page. Everything is inlined, so the `/Test1/` subpath does not need extra asset URLs.

After a game change, refresh the hosted file:

```bash
npm run build:pages
```

That runs `build:single`, then copies `dist-single/index.html` to `docs/index.html`. Commit `docs/index.html` (and `docs/.nojekyll`, if it is new) and push `main`.

## Controls

Keyboard and mouse:

- A / D or arrow keys: sail. While diving, W / S move up and down.
- Space, or a click in the water: cast, strike, and hold to reel.
- 1 / 2 / 3: fishing depth.
- E: moor at the pier.
- I: cargo hold. J: journal. R: rotate the fish in hand. Esc: close. M: mute.

Touch:

- The large arrow buttons sail (and, while diving, Auf / Ab).
- Auswerfen, Anhauen and Einholen are the same big button. Hold Einholen to raise the green bar; release to let it fall.
- Flach, Mittel and Tief pick the depth. Tapping the water casts at that depth.
- Laderaum, Tagebuch and Anlegen are on screen. Drag a fish in the hold, or tap to pick it up and tap a cell to place it.

## Loop

Start at the pier on the morning of day 1. Sail east into the bay, catch fish, fit them in the hold, and sail back. Sell the catch and buy a motor to open the reef. A longer line opens deeper water and, at level 2 together with the motor, the trench. After 20:00 the open sea raises an unease meter. A lantern slows it. Night fish, including two aberrations, live in the trench. The harbor is safe. Sleep there until morning, or wait until evening and go out on purpose.

The first catch in the bay is a gentle tutorial herring. Hints stay on screen until each step is done.

## Tests

```bash
npm run test:logic
```

That checks the hold, the reel math, prices, zone gates and the clock without a browser.

`scripts/playthrough.mjs` drives a full trip in Chrome (catch, sell, buy a motor, reach the reef, survive a night). It needs Playwright, installed separately, and Google Chrome:

```bash
npm install --no-save playwright
npx vite --host 127.0.0.1 --port 4173
node scripts/playthrough.mjs
```

## Credits

- Code, pixel sprites, terrain and synthesized audio are original.
- The side-view sprites (boat, harbor, lighthouse, kelp, reef, trench, every fish) are hand-built pixel art in this repo. Silhouettes and palettes follow the project concept paintings. Nothing was traced from another game.
- Concept paintings in `src/assets` (day harbor, night trench, fish chart) were supplied for this project and are used as the title, the night crossfade and the journal banner.
- No assets from Dredge, Dave the Diver, or other games. No CC0 or third-party art packs are included.
- UI type uses the system font stack (Avenir Next on iPad, Segoe UI / system-ui elsewhere).

## Save data

The save key is `tiefenfang-save-v1`. Mute is stored separately as `tiefenfang-settings`. Clearing the save is in the pause menu.
