import type { FishZone } from '../core/types';
import { clamp } from '../core/rng';
import { SPECIES, getSpecies } from '../data/species';
import { BAND_DEPTH, ZONE_BOUNDS, depthToY } from '../data/zones';

export interface AmbientFish {
  id: number;
  speciesId: string;
  x: number;
  y: number;
  vx: number;
  depth: number;
  aberrant: boolean;
}

const TARGET: Record<FishZone, number> = { bay: 12, reef: 10, trench: 7 };

export function createAmbient(rng: () => number, startId = 1): { fish: AmbientFish[]; nextId: number } {
  const fish: AmbientFish[] = [];
  let id = startId;
  (Object.keys(TARGET) as FishZone[]).forEach((zone) => {
    for (let i = 0; i < TARGET[zone]; i += 1) {
      fish.push(spawnAmbient(zone, id, rng, false));
      id += 1;
    }
  });
  return { fish, nextId: id };
}

export function spawnAmbient(zone: FishZone, id: number, rng: () => number, aberrant: boolean): AmbientFish {
  const pool = SPECIES.filter((species) => species.zone === zone && (aberrant ? species.rarity === 'aberrant' : species.rarity !== 'aberrant'));
  const species = pool[Math.floor(rng() * pool.length)] ?? SPECIES[0];
  const bounds = ZONE_BOUNDS[zone];
  const depth = clamp(BAND_DEPTH[species.band] + (rng() - 0.5) * 0.1, 0.08, 0.94);
  const direction = rng() < 0.5 ? -1 : 1;
  return {
    id,
    speciesId: species.id,
    x: bounds.from + 90 + rng() * Math.max(120, bounds.to - bounds.from - 180),
    y: depthToY(depth),
    vx: direction * (26 + rng() * 36),
    depth,
    aberrant,
  };
}

export function swimAmbient(
  fish: AmbientFish,
  dt: number,
  time: number,
  attract: { x: number; depth: number } | null = null,
): void {
  const species = getSpecies(fish.speciesId);
  const bounds = ZONE_BOUNDS[species.zone];
  if (attract && species.zone === 'trench') {
    const dx = attract.x - fish.x;
    const dist = Math.abs(dx);
    if (dist > 24) {
      const pull = Math.sign(dx) * (dist > 280 ? 78 : 36);
      fish.vx += (pull - fish.vx) * Math.min(1, dt * 1.1);
    }
    fish.depth += (attract.depth - fish.depth) * Math.min(1, dt * 0.12);
    fish.depth = clamp(fish.depth, 0.58, 0.94);
  }
  fish.x += fish.vx * dt;
  if (fish.x < bounds.from + 50) {
    fish.x = bounds.from + 50;
    fish.vx = Math.abs(fish.vx);
  }
  if (fish.x > bounds.to - 50) {
    fish.x = bounds.to - 50;
    fish.vx = -Math.abs(fish.vx);
  }
  const wobble = Math.sin(time * 0.9 + fish.id) * 0.025;
  fish.y = depthToY(clamp(fish.depth + wobble, 0.06, 0.96));
}

export function zoneCount(fish: AmbientFish[], zone: FishZone, aberrant = false): number {
  return fish.filter((entry) => getSpecies(entry.speciesId).zone === zone && entry.aberrant === aberrant).length;
}

export { TARGET };
