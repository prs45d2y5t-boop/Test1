import type { Species } from '../core/types';
import { makeReel, stepReel, type ReelModel, type ReelTuning } from './reel';

export type FishPhase = 'idle' | 'dropping' | 'waiting' | 'bite' | 'reeling';

export interface FishUpdate {
  bite?: boolean;
  reel?: boolean;
  empty?: boolean;
  escaped?: boolean;
  reason?: 'late' | 'line';
  caught?: Species;
}

export class Fishing {
  phase: FishPhase = 'idle';
  species: Species | null = null;
  castDepth = 0;
  lineT = 0;
  wait = 0;
  biteLeft = 0;
  biteWindow = 0.75;
  easy = false;
  tuning: ReelTuning = { zoneH: 0.36, speed: 55, drain: 18, fill: 40 };
  reel: ReelModel | null = null;

  get visualDepth(): number {
    if (this.phase === 'idle') return 0;
    if (this.phase === 'dropping') return this.castDepth * Math.min(1, this.lineT);
    return this.castDepth;
  }

  cast(species: Species | null, depth: number, biteWindow: number, tuning: ReelTuning, easy: boolean): void {
    this.phase = 'dropping';
    this.species = species;
    this.castDepth = depth;
    this.lineT = 0;
    this.biteWindow = biteWindow;
    this.tuning = tuning;
    this.easy = easy;
    this.reel = null;
    this.wait = 0;
    this.biteLeft = 0;
  }

  update(dt: number, action: boolean, holding: boolean): FishUpdate {
    const event: FishUpdate = {};
    if (this.phase === 'dropping') {
      this.lineT += dt / (0.24 + this.castDepth * 0.2);
      if (this.lineT >= 1) {
        this.lineT = 1;
        this.phase = 'waiting';
        this.wait = this.species ? (this.easy ? 0.4 : 0.55 + Math.random() * 1.15) : 1.45;
      }
    } else if (this.phase === 'waiting') {
      this.wait -= dt;
      if (this.wait <= 0) {
        if (!this.species) {
          this.phase = 'idle';
          event.empty = true;
        } else {
          this.phase = 'bite';
          this.biteLeft = this.biteWindow;
          event.bite = true;
        }
      }
    } else if (this.phase === 'bite') {
      if (action) {
        this.reel = makeReel(this.tuning);
        this.phase = 'reeling';
        event.reel = true;
      } else {
        this.biteLeft -= dt;
        if (this.biteLeft <= 0) {
          this.clear();
          event.escaped = true;
          event.reason = 'late';
        }
      }
    } else if (this.phase === 'reeling' && this.reel) {
      stepReel(this.reel, holding, dt);
      if (this.reel.done === 'caught' && this.species) {
        event.caught = this.species;
        this.clear();
      } else if (this.reel.done === 'lost') {
        this.clear();
        event.escaped = true;
        event.reason = 'line';
      }
    }
    return event;
  }

  private clear(): void {
    this.phase = 'idle';
    this.species = null;
    this.reel = null;
    this.lineT = 0;
  }
}
