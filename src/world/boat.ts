import { REEF_GATE, TRENCH_GATE, WORLD_WIDTH } from '../data/zones';

export const ENGINE_SPEED = [260, 410, 570];

export function stepVelocity(vx: number, dir: number, engine: number, locked: boolean, dt: number): number {
  const max = ENGINE_SPEED[Math.max(0, Math.min(2, engine))] ?? ENGINE_SPEED[0];
  if (locked) return vx * Math.pow(0.015, dt);
  let next = vx + dir * max * 2.5 * dt;
  const drag = dir === 0 ? 2.6 : 0.4;
  next -= next * Math.min(1, drag * dt);
  return Math.max(-max, Math.min(max, next));
}

export function nextBoatX(
  current: number,
  proposed: number,
  engine: number,
  line: number,
): { x: number; hit?: 'reef' | 'trench' } {
  let x = proposed;
  let hit: 'reef' | 'trench' | undefined;
  if (current < REEF_GATE && proposed >= REEF_GATE && engine < 1) {
    x = REEF_GATE - 6;
    hit = 'reef';
  } else if (current < TRENCH_GATE && proposed >= TRENCH_GATE && (engine < 1 || line < 2)) {
    x = TRENCH_GATE - 6;
    hit = 'trench';
  }
  x = Math.max(160, Math.min(WORLD_WIDTH - 180, x));
  return { x, hit };
}
