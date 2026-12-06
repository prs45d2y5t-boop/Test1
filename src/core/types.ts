export type ZoneId = 'harbor' | 'bay' | 'reef' | 'trench';
export type FishZone = Exclude<ZoneId, 'harbor'>;
export type Band = 'shallow' | 'mid' | 'deep';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'aberrant';
export type TimeWindow = 'day' | 'night' | 'any';
export type UpgradeId = 'rod' | 'line' | 'hold' | 'engine' | 'lantern' | 'mask';
export type ModalId = 'inventory' | 'journal' | 'harbor' | 'pause' | 'controls' | 'confirm-new';
export type SfxName =
  | 'cast'
  | 'bite'
  | 'catch'
  | 'escape'
  | 'sell'
  | 'buy'
  | 'bump'
  | 'night'
  | 'harbor'
  | 'splash'
  | 'heart'
  | 'tick'
  | 'ui';

export type Shape = number[][];

export interface Species {
  id: string;
  name: string;
  zone: FishZone;
  band: Band;
  when: TimeWindow;
  rarity: Rarity;
  value: number;
  weight: number;
  shape: Shape;
  flavor: string;
}

export interface PlacedFish {
  uid: string;
  speciesId: string;
  x: number;
  y: number;
  rot: number;
  caughtAtNight: boolean;
}

export interface GameStats {
  caught: number;
  sold: number;
  earned: number;
  nights: number;
  escaped: number;
  dives: number;
}

export interface GameState {
  version: 1;
  money: number;
  day: number;
  minutes: number;
  boatX: number;
  panic: number;
  upgrades: Record<UpgradeId, number>;
  inventory: PlacedFish[];
  journal: Record<string, { caught: number; best: number }>;
  stats: GameStats;
  tutorialStep: number;
  flags: Record<string, boolean>;
}

export interface GameEvent {
  type: 'toast' | 'banner' | 'sfx' | 'shake' | 'splash';
  text?: string;
  name?: SfxName;
  ms?: number;
  x?: number;
  y?: number;
}
