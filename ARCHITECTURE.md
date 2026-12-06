# Architecture

Tiefenfang is a static Phaser 3 + TypeScript game built with Vite. Phaser draws the sea. HTML draws the interface. Game rules live in plain TypeScript modules that do not import Phaser, so they can be tested with `tsx` and extended without touching the renderer.

## Runtime

`src/main.ts` boots Phaser and the DOM UI. `BootScene` (and `SeaScene`, if the player starts before boot finishes) uploads procedural canvases as textures. `SeaScene` is the only gameplay scene. It calls `session.update`, then draws.

`Session` (`src/session/session.ts`) owns the current trip: boat velocity, fishing state, diver, ambient fish, panic, the open modal, and the fish in hand. It emits short-lived events (`toast`, `banner`, `sfx`, `shake`, `splash`). The scene and the UI consume them. Rules mutate `GameState`, which is what gets saved.

Time does not advance while a modal is open or while the boat is idle at the pier. On the water it runs at about six game-minutes per real second, slower while a line is out. Night is 20:00–05:00.

## Modules

| Path | Responsibility |
| --- | --- |
| `src/data/species.ts` | The 15 species: zone, depth, time of day, shape, price, journal text. Display names follow the Leuchtholm fishbook; save ids do not. |
| `src/data/npcs.ts` | Harbor dialog for Hanne, Arne, Piet and Silke. Lines stay at or under 120 characters. |
| `src/data/upgrades.ts` | Rod, line, hold, engine, lantern, mask. Prices and level text. |
| `src/data/zones.ts` | World width, waterline, zone gates, depth bands, and the sunken-light point. |
| `src/world/boat.ts` | Acceleration and the reef / trench gates. |
| `src/world/ambient.ts` | Decorative fish that also supply the dive net. |
| `src/world/decor.ts` | Static prop placements. |
| `src/fishing/roll.ts` | Weighted species roll. |
| `src/fishing/fishing.ts` | Cast, wait, bite window, hand-off to the reel. |
| `src/fishing/reel.ts` | The tension minigame. Pure and frame-stepped. |
| `src/inventory/hold.ts` | Grid shapes, rotation, placement. |
| `src/economy/economy.ts` | Sale value and purchases. |
| `src/time/clock.ts` | Clock, day phase, sky colors. Day is a clear blue with a warm horizon. Night is navy with a cyan sea and mist. |
| `src/diving/diving.ts` | Oxygen, swim limits, and the 160×108 dive-net ellipse. |
| `src/save/save.ts` | `localStorage` key `tiefenfang-save-v1`. |
| `src/art/pixels.ts` | `Pix`, the nearest-neighbor canvas used by every sprite. |
| `src/art/sprites.ts` | Pixel canvases. Keys include `boat`, `boat-night`, houses, lighthouse, `kelp-*`, `kelp-t*`, `coral-0`…`5`, rocks, and `fish-${id}`. `fishIcon()` for the DOM. |
| `src/audio/audio.ts` | Day and night loops, the night-tension bed, and effects. Web Audio, unlocked on the first tap or key. |
| `src/ui/ui.ts` | German HUD, touch controls, hold, harbor conversations, journal. |
| `src/scenes/SeaScene.ts` | Camera, boat, line, day/night paint, light shafts, caustics, trench glow, and the small night pulse in the trench. |

`window.__tiefenfang` exposes read-only getters for debugging. `debug.setMinutes` and `debug.addMoney` exist for automated playthroughs. They are not shown in the UI. `?test=1` adds the diver position, the live net reach, and the ambient fish to that same object.

## Story

The place is Leuchtholm. The harbor zone is labeled Hafen von Leuchtholm, and the trench is die Rinne. Docking opens the harbor modal on Hanne Reep: she buys the catch and sells every upgrade except the lantern. Arne Lucht, at the lighthouse, sells the lantern and speaks the day and night warnings. Piet Kimm, on the pier, gives the fishing tips. Silke Grauwasser, on the outer pier, is the one who talks about the trench; at night her button reads Nebel. Dialog text lives in `src/data/npcs.ts`.

The twelve fishbook names are display names on the closest existing species. `id` is what the journal and the hold store, and those ids are unchanged, so `tiefenfang-save-v1` needs no migration. Three species keep their old names and have journal lines in the same voice: Sandaal, Seepferdchen, Schlundmaul. Zone, depth, time of day and rarity stay with the species, so the roll table does not move.

At night a cold light pulses at `SUNKEN_LIGHT` in the trench. It is a small additive circle drawn above the fog, not a new background. Trench fish drift toward that point while it is night. The first night cast or net swing in the trench sets `flags.witnessedLight`. The next time the harbor opens, `flags.lightBySilke` is pinned from the clock and Arne or Silke have a line about das versunkene Licht, shown at the top of the harbor and again in their dialog.

## Adding a species

1. Add an entry to `SPECIES` in `src/data/species.ts`. `id` must be unique. `shape` is a grid of 0/1, rows of equal length. Keep it inside the starting 6×4 hold if it should be catchable on day one.
2. Draw it in `drawFish()` in `src/art/sprites.ts`. The texture key is `fish-${id}`. Keep the head on the left. The scene flips the sprite when it swims right and scales a normal fish at 2 and an aberration at 2.35.
3. Do not change the save version unless stored fields change. Old saves simply lack the new journal entry until the fish is caught.

Zone and depth already gate the roll. `when: 'night'` hides the fish during the day. `rarity: 'aberrant'` is boosted by the lantern and only makes sense with `when: 'night'`. Ambient fish ignore aberrations until `Session` spawns them after dark.

## Adding a zone or an upgrade

Zones are ranges in `src/data/zones.ts` plus a branch in `zoneAt`. Gates are explicit in `nextBoatX`: reef needs engine ≥ 1, trench needs engine ≥ 1 and line ≥ 2. Say so in the pier copy if the rule changes.

An upgrade needs an `UpgradeId`, a definition in `upgrades.ts`, a default of `0` in `newGame()`, and a line in `save.ts` so old saves keep a number. Apply the effect where the rule lives (reel tuning, `bandAllowed`, panic rate, `canDive`), not in the UI. The shop renders `UPGRADES` automatically.

## Save and UI conventions

- Player-facing strings stay in German. Code identifiers stay in English.
- Keep Phaser imports inside `src/scenes`, `src/game.ts` and `src/art` upload paths. `src/ui` may import Phaser only for the game instance type.
- Touch targets stay at least 44px, primary actions at least 56px. Do not hide a required action behind hover.
- Pause the clock while a modal is open.
- Call `session.persist()` after catches, sales and purchases. The five-second autosave covers movement.

## Touch

The dive net is an ellipse of 160×108 world pixels (`NET_REACH_X` and `NET_REACH_Y` in `src/diving/diving.ts`). A net catch removes only that fish. A line catch still clears the nearest matching sprite by the boat, and that cleanup does not run again for a net catch, so landing one fish cannot delete a second nearby fish of the same species.

iOS gesture zoom is cancelled on `gesturestart`, `gesturechange`, and `gestureend`. The viewport locks the scale. HUD insets use `env(safe-area-inset-*)` with a `0px` fallback. Sail, dive, and reel buttons release when the pointer ends outside the control: `holdButton` listens for `pointerup` and `pointercancel` on the element and on `window`, and it ignores a lift from a different pointer.

## Audio

`src/assets/audio` holds original wav files from `scripts/render-audio.py`. Phaser's own audio stays off (`audio: { noAudio: true }`) so this one graph is the only one running.

Nothing is created until the first tap or key. `play()` does not construct an `AudioContext`, so scene updates and effects stay silent before that gesture. `unlockFromGesture()` then resumes the context and plays a one-sample silent buffer, which is the unlock iPad Safari requires. `pointerdown`, `keydown`, `touchstart`, and `touchend` are the listeners that call it. Music does not start before that, even if a scene is already updating.

The day loop and the night loop crossfade with `sampleSky().night`, so dusk and dawn follow the sky. At the dock the bed ducks and the lowpass closes a little. Out on the water after dark, `tension.wav` sits quietly underneath and grows with the unease meter. Effects cover the cast, the bite, landing a fish, a sale, interface taps, the reel, and the moment night falls. Mute lives in `tiefenfang-settings` and closes the master gain.

Both builds inline the wav files. The normal build does it with `assetsInlineLimit`. `vite-plugin-singlefile` then folds that bundle into `artifacts/tiefenfang.html`.

## Look

Sprites are original pixel canvases, not imported game art. `Pix` in `src/art/pixels.ts` draws them at 1 texel per unit. The scene scales the boat at 2, fish at 2 (aberrations at 2.35), and the lighthouse and houses at about 2, with nearest filtering.

Day water is a bright blue with a warm horizon, white clouds, and pale light shafts. Night keeps the playfield readable: a cold cyan sea, moon, mist bands, and a dark wash that only thickens when the fog value (including unease) climbs. The trench walls are rocky with a cyan rim and a few drifting sparks. Kelp in the bay and reef is green; trench kelp uses `kelp-t*`. The reef floor holds six coral shapes. `boat-night` fades in over the red day boat after dusk. The lantern sprite still appears only when that upgrade is owned.

Zone gates, fish ids, and the clock rules stay as they are. Sky colors and the fog painting are presentation. The cold pulse in the trench is drawn on top of this fog.

## Builds

`npm run build` emits a normal static site in `dist/` (`base: './'`). `npm run build:single` uses `vite-plugin-singlefile` and copies the result to `artifacts/tiefenfang.html`. Concept JPEGs and the wav files are imported from TypeScript so the single file inlines them.
