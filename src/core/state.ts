import type { GameState } from './types';

export function newGame(): GameState {
  return {
    version: 1,
    money: 0,
    day: 1,
    minutes: 7 * 60,
    boatX: 1180,
    panic: 0,
    upgrades: { rod: 0, line: 0, hold: 0, engine: 0, lantern: 0, mask: 0 },
    inventory: [],
    journal: {},
    stats: { caught: 0, sold: 0, earned: 0, nights: 0, escaped: 0, dives: 0 },
    tutorialStep: 0,
    flags: {},
  };
}

export function objective(state: GameState): string {
  if (state.tutorialStep < 5) return 'Ziel: Fang einen Fisch in der Bucht.';
  if (state.tutorialStep < 99) return 'Ziel: Zurück zum Steg, verkaufen, einen Motor kaufen.';
  if (state.upgrades.engine < 1) return 'Ziel: Leiste dir einen Motor und erreiche das Riff.';
  if (!state.flags.seenReef) return 'Ziel: Segle nach Osten bis zum Riff.';
  if (state.stats.nights < 1) return 'Ziel: Übersteh eine Nacht auf See.';
  if (state.upgrades.line < 2) return 'Ziel: Verstärke die Leine und such den Graben.';
  if (!state.flags.seenTrench) return 'Ziel: Der Graben liegt ganz im Osten.';
  const found = Object.keys(state.journal).length;
  return `Ziel: Das Tagebuch kennt ${found} von 15 Arten.`;
}
