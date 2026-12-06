import { VIEW_H, WATERLINE } from '../data/zones';
import { clamp } from '../core/rng';

export interface Diver {
  x: number;
  y: number;
  vx: number;
  vy: number;
  oxygen: number;
  anchorX: number;
}

export function createDiver(boatX: number): Diver {
  return {
    x: boatX + 36,
    y: WATERLINE + 64,
    vx: 0,
    vy: 30,
    oxygen: 100,
    anchorX: boatX,
  };
}

export function stepDiver(
  diver: Diver,
  dirX: number,
  dirY: number,
  dt: number,
  night: boolean,
  trench: boolean,
): void {
  const accel = 540;
  diver.vx += dirX * accel * dt;
  diver.vy += dirY * accel * dt;
  const drag = 3.1;
  diver.vx -= diver.vx * Math.min(1, drag * dt);
  diver.vy -= diver.vy * Math.min(1, drag * dt);
  diver.x += diver.vx * dt;
  diver.y += diver.vy * dt;
  diver.x = clamp(diver.x, diver.anchorX - 360, diver.anchorX + 520);
  diver.y = clamp(diver.y, WATERLINE + 22, VIEW_H - 28);
  let drain = 5.1;
  if (night) drain += 2.5;
  if (trench) drain += 1.8;
  diver.oxygen = Math.max(0, diver.oxygen - drain * dt);
}

/** World-pixel catch ellipse. Sprite bodies meet near 105×71; the extra room is a finger of slack on an iPad, not a screen-wide grab. */
export const NET_REACH_X = 160;
export const NET_REACH_Y = 108;

export function netScore(dx: number, dy: number): number {
  const x = dx / NET_REACH_X;
  const y = dy / NET_REACH_Y;
  return x * x + y * y;
}

export function netInReach(dx: number, dy: number): boolean {
  return netScore(dx, dy) <= 1;
}
