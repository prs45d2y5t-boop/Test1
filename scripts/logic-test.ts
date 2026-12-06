import assert from 'node:assert/strict';
import { newGame } from '../src/core/state';
import { allDialogLines, presence, spotLabel, NPCS } from '../src/data/npcs';
import { SPECIES } from '../src/data/species';
import { sellAll, tryBuy } from '../src/economy/economy';
import { makeReel, stepReel, tuningFor } from '../src/fishing/reel';
import { rollSpecies } from '../src/fishing/roll';
import { canPlace, findSpot, holdDims, rotateShape } from '../src/inventory/hold';
import { netInReach } from '../src/diving/diving';
import { isNight } from '../src/time/clock';
import { swimAmbient } from '../src/world/ambient';
import { nextBoatX } from '../src/world/boat';
import type { Shape } from '../src/core/types';

const shape: Shape = [
  [1, 1, 1],
  [1, 0, 0],
];
let turned = shape;
for (let i = 0; i < 4; i += 1) turned = rotateShape(turned);
assert.deepEqual(turned, shape);

const state = newGame();
const spot = findSpot(state, 'hering');
assert.ok(spot);
state.inventory.push({ uid: 'a', speciesId: 'hering', x: spot!.x, y: spot!.y, rot: spot!.rot, caughtAtNight: false });
const dims = holdDims(0);
assert.equal(canPlace(dims.cols, dims.rows, state.inventory, 'hering', 0, spot!.x, spot!.y), false);
assert.equal(canPlace(dims.cols, dims.rows, state.inventory, 'hering', 0, spot!.x + 2, spot!.y), true);

let guard = 0;
while (findSpot(state, 'krake') && guard < 30) {
  const next = findSpot(state, 'krake')!;
  state.inventory.push({ uid: `k${guard}`, speciesId: 'krake', ...next, caughtAtNight: false });
  guard += 1;
}
assert.ok(guard > 0);
assert.equal(findSpot(state, 'krake'), null);

for (const rarity of ['common', 'uncommon', 'rare', 'aberrant'] as const) {
  const reel = makeReel(tuningFor(rarity, 0, false));
  for (let frame = 0; frame < 2400 && reel.done === 'none'; frame += 1) {
    stepReel(reel, reel.fishY < reel.zoneY - 0.01, 1 / 60);
  }
  assert.equal(reel.done, 'caught', rarity);
}

const sleepy = makeReel(tuningFor('common', 0, false));
for (let frame = 0; frame < 900 && sleepy.done === 'none'; frame += 1) stepReel(sleepy, false, 1 / 60);
assert.equal(sleepy.done, 'lost');

const shop = newGame();
shop.inventory.push({ uid: 's', speciesId: 'hering', x: 0, y: 0, rot: 0, caughtAtNight: false });
assert.equal(sellAll(shop), 18);
assert.equal(tryBuy(shop, 'engine').ok, false);
shop.money = 40;
assert.equal(tryBuy(shop, 'engine').ok, true);
assert.equal(shop.upgrades.engine, 1);
assert.equal(nextBoatX(4900, 5200, 0, 0).hit, 'reef');
assert.equal(nextBoatX(4900, 5200, 1, 0).hit, undefined);
assert.equal(nextBoatX(8700, 9000, 1, 1).hit, 'trench');
assert.equal(nextBoatX(8700, 9000, 1, 2).hit, undefined);
assert.equal(isNight(21 * 60), true);
assert.equal(isNight(12 * 60), false);

const bay = newGame();
const rolled = rollSpecies(bay, 'bay', 'shallow', false, () => 0);
assert.ok(rolled);
assert.equal(rolled?.zone, 'bay');
assert.equal(rollSpecies(bay, 'trench', 'deep', false, () => 0.99)?.when === 'night', false);

const ids = [
  'hering', 'sandaal', 'flunder', 'barsch', 'krabbe', 'clown', 'kaiser', 'kugel', 'krake', 'seepferd', 'laterne', 'viper', 'schlund', 'glasmond', 'augenkrake',
];
assert.deepEqual(SPECIES.map((species) => species.id), ids);
const names: Record<string, string> = {
  hering: 'Streifenmakrele',
  flunder: 'Punktflunder',
  barsch: 'Fleckendorsch',
  krabbe: 'Rostkrabbe',
  clown: 'Anemonenfisch',
  kaiser: 'Riffkaiser',
  kugel: 'Igelfisch',
  krake: 'Purpurkrake',
  laterne: 'Sternenangler',
  viper: 'Reißzahn',
  glasmond: 'Glimmader',
  augenkrake: 'Stieläugler',
  sandaal: 'Sandaal',
  seepferd: 'Seepferdchen',
  schlund: 'Schlundmaul',
};
for (const species of SPECIES) assert.equal(species.name, names[species.id], species.id);

assert.equal(NPCS[0].lines[0], 'Frisch vom Haken? Dann rüber damit. Ich zahle fair – nachts sogar besser.');
assert.equal(NPCS[1].lines[1], 'Die Rinne ist nachts kein Wasser mehr. Sie ist ein Mund.');
assert.equal(NPCS[2].lines[0], "Makrele bei Sonne, Dorsch wenn's zieht. So einfach war's mal.");
assert.equal(NPCS[3].lines[2], 'Wenn die Augen dich ansehen … wirf die Leine ab.');
for (const line of allDialogLines()) assert.ok(line.length <= 120, `${line.length}: ${line}`);
for (const npc of NPCS) {
  for (const night of [false, true]) {
    assert.ok(presence(npc.id, night).length <= 120, presence(npc.id, night));
    assert.ok(spotLabel(npc.id, night).length <= 24);
  }
}

const drawn = { id: 1, speciesId: 'viper', x: 9000, y: 400, vx: -10, depth: 0.7, aberrant: false };
for (let step = 0; step < 360; step += 1) swimAmbient(drawn, 1 / 60, step / 60, { x: 10640, depth: 0.9 });
assert.ok(drawn.x > 9100, `trench fish should drift toward the light, x=${drawn.x}`);
assert.ok(drawn.depth > 0.73, `trench fish should sink toward the light, depth=${drawn.depth}`);

const bayFish = { id: 2, speciesId: 'hering', x: 2500, y: 400, vx: -40, depth: 0.2, aberrant: false };
for (let step = 0; step < 120; step += 1) swimAmbient(bayFish, 1 / 60, step / 60, { x: 10640, depth: 0.9 });
assert.ok(bayFish.x < 2500);
assert.ok(bayFish.depth < 0.3);

assert.equal(netInReach(0, 0), true);
assert.equal(netInReach(78, 0), true);
assert.equal(netInReach(150, 20), true);
assert.equal(netInReach(160, 0), true);
assert.equal(netInReach(161, 0), false);
assert.equal(netInReach(0, 108), true);
assert.equal(netInReach(0, 133), false);
assert.equal(netInReach(640, 200), false);

console.log('logic tests passed');
