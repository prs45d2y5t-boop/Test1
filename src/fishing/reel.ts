import type { Rarity } from '../core/types';

export interface ReelModel {
  fishY: number;
  fishV: number;
  zoneY: number;
  zoneH: number;
  progress: number;
  line: number;
  elapsed: number;
  speed: number;
  drain: number;
  fill: number;
  seed: number;
  done: 'none' | 'caught' | 'lost';
}

export interface ReelTuning {
  zoneH: number;
  speed: number;
  drain: number;
  fill: number;
  seed?: number;
}

export function makeReel(tuning: ReelTuning): ReelModel {
  return {
    fishY: 0.48,
    fishV: 0,
    zoneY: 0.5,
    zoneH: tuning.zoneH,
    progress: 0,
    line: 100,
    elapsed: 0,
    speed: tuning.speed,
    drain: tuning.drain,
    fill: tuning.fill,
    seed: tuning.seed ?? 1,
    done: 'none',
  };
}

export function stepReel(reel: ReelModel, holding: boolean, dt: number): void {
  if (reel.done !== 'none') return;
  const step = Math.min(Math.max(dt, 0), 0.05);
  reel.elapsed += step;
  const wander =
    Math.sin(reel.elapsed * (1.25 + reel.speed / 200) + reel.seed) * 0.55 +
    Math.sin(reel.elapsed * (2.5 + reel.speed / 110) + reel.seed * 1.7) * 0.32;
  const burst = Math.sin(reel.elapsed * (3.1 + (reel.seed % 4))) > 0.94 ? (reel.seed % 2 === 0 ? 1.3 : -1.3) : 0;
  reel.fishV += (wander - (reel.fishY - 0.5) * 1.7 + burst) * step;
  reel.fishV *= Math.pow(0.18, step);
  reel.fishY += reel.fishV * step * (0.2 + reel.speed / 980);
  if (reel.fishY < 0.08) {
    reel.fishY = 0.08;
    reel.fishV = Math.abs(reel.fishV);
  }
  if (reel.fishY > 0.92) {
    reel.fishY = 0.92;
    reel.fishV = -Math.abs(reel.fishV);
  }

  const margin = reel.zoneH / 2 + 0.02;
  reel.zoneY += (holding ? -1.4 : 1.4) * step;
  if (reel.zoneY < margin) reel.zoneY = margin;
  if (reel.zoneY > 1 - margin) reel.zoneY = 1 - margin;

  const inside = Math.abs(reel.fishY - reel.zoneY) <= reel.zoneH / 2;
  if (inside) {
    reel.progress = Math.min(100, reel.progress + reel.fill * step);
    reel.line = Math.min(100, reel.line + 12 * step);
  } else {
    reel.progress = Math.max(0, reel.progress - reel.drain * 0.2 * step);
    reel.line = Math.max(0, reel.line - reel.drain * step);
  }
  if (reel.progress >= 100) reel.done = 'caught';
  else if (reel.line <= 0 && reel.elapsed > 0.4) reel.done = 'lost';
}

export function tuningFor(rarity: Rarity, rod: number, easy: boolean): ReelTuning {
  if (easy) return { zoneH: 0.52, speed: 26, drain: 8, fill: 48, seed: 2 };
  const table: Record<Rarity, ReelTuning> = {
    common: { zoneH: 0.36, speed: 55, drain: 18, fill: 40 },
    uncommon: { zoneH: 0.3, speed: 95, drain: 28, fill: 34 },
    rare: { zoneH: 0.24, speed: 140, drain: 40, fill: 30 },
    aberrant: { zoneH: 0.2, speed: 180, drain: 50, fill: 27 },
  };
  const tuning = { ...table[rarity] };
  tuning.zoneH = Math.min(0.56, tuning.zoneH + rod * 0.035);
  tuning.drain *= 1 - rod * 0.1;
  tuning.fill *= 1 + rod * 0.08;
  tuning.speed *= 1 - rod * 0.06;
  tuning.seed = 1 + rarity.length + rod;
  return tuning;
}
