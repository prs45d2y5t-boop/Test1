import { newGame } from '../core/state';
import type { GameState, UpgradeId } from '../core/types';

const KEY = 'tiefenfang-save-v1';
const UPGRADES: UpgradeId[] = ['rod', 'line', 'hold', 'engine', 'lantern', 'mask'];

export function hasSave(): boolean {
  try {
    return Boolean(localStorage.getItem(KEY));
  } catch {
    return false;
  }
}

export function saveGame(state: GameState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (parsed.version !== 1) return null;
    return sanitize(parsed);
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}

function sanitize(parsed: Partial<GameState>): GameState {
  const base = newGame();
  const upgrades = { ...base.upgrades };
  for (const id of UPGRADES) {
    const value = parsed.upgrades?.[id];
    upgrades[id] = typeof value === 'number' && value >= 0 ? Math.floor(value) : 0;
  }
  return {
    ...base,
    ...parsed,
    version: 1,
    money: numberOr(parsed.money, 0),
    day: Math.max(1, numberOr(parsed.day, 1)),
    minutes: numberOr(parsed.minutes, base.minutes),
    boatX: numberOr(parsed.boatX, base.boatX),
    panic: numberOr(parsed.panic, 0),
    upgrades,
    inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
    journal: parsed.journal && typeof parsed.journal === 'object' ? parsed.journal : {},
    stats: { ...base.stats, ...(parsed.stats ?? {}) },
    tutorialStep: numberOr(parsed.tutorialStep, 0),
    flags: parsed.flags && typeof parsed.flags === 'object' ? parsed.flags : {},
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
