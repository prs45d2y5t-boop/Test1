import type { Band, GameState, Species, ZoneId } from '../core/types';
import { SPECIES } from '../data/species';

export function rollSpecies(
  state: GameState,
  zone: ZoneId,
  band: Band,
  night: boolean,
  rng: () => number = Math.random,
): Species | null {
  if (zone === 'harbor') return null;
  const pool = SPECIES.filter((species) => {
    if (species.zone !== zone || species.band !== band) return false;
    if (species.when === 'night' && !night) return false;
    if (species.when === 'day' && night) return false;
    return true;
  });
  if (!pool.length) return null;
  const weights = pool.map((species) => {
    let weight = species.weight;
    if (species.rarity === 'rare' || species.rarity === 'aberrant') {
      weight *= 1 + state.upgrades.rod * 0.22;
    }
    if (species.rarity === 'aberrant') weight *= state.upgrades.lantern > 0 ? 2.4 : 0.4;
    return weight;
  });
  let pick = rng() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let i = 0; i < pool.length; i += 1) {
    pick -= weights[i];
    if (pick <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
