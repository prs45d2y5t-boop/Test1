import type { GameState, Species, UpgradeId } from '../core/types';
import { getSpecies } from '../data/species';
import { upgradeDef } from '../data/upgrades';

export function fishValue(species: Species, night: boolean): number {
  if (night && species.rarity === 'aberrant') return Math.round(species.value * 1.35);
  if (night) return Math.round(species.value * 1.1);
  return species.value;
}

export function cargoValue(state: GameState): number {
  return state.inventory.reduce(
    (sum, fish) => sum + fishValue(getSpecies(fish.speciesId), fish.caughtAtNight),
    0,
  );
}

export function sellAll(state: GameState): number {
  const total = cargoValue(state);
  const count = state.inventory.length;
  state.money += total;
  state.stats.earned += total;
  state.stats.sold += count;
  state.inventory = [];
  return total;
}

export function tryBuy(state: GameState, id: UpgradeId): { ok: boolean; reason?: string } {
  const def = upgradeDef(id);
  const level = state.upgrades[id];
  if (level >= def.max) return { ok: false, reason: 'Schon auf der höchsten Stufe.' };
  const price = def.prices[level];
  if (state.money < price) return { ok: false, reason: 'Nicht genug Taler.' };
  state.money -= price;
  state.upgrades[id] += 1;
  return { ok: true };
}
