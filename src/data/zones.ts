import type { Band, ZoneId } from '../core/types';
import { clamp } from '../core/rng';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WATERLINE = 272;
export const WORLD_WIDTH = 12400;
export const DOCK_X = 1450;
export const FISH_MIN_X = 1680;
export const REEF_GATE = 5000;
export const TRENCH_GATE = 8800;

/** Cold pulse of the sunken light, deep in the trench. */
export const SUNKEN_LIGHT = { x: 10640, depth: 0.82 };

export const ZONE_BOUNDS: Record<ZoneId, { from: number; to: number; name: string }> = {
  harbor: { from: 0, to: 1700, name: 'Hafen von Leuchtholm' },
  bay: { from: 1700, to: 5000, name: 'Die Bucht' },
  reef: { from: 5000, to: 8800, name: 'Das Riff' },
  trench: { from: 8800, to: WORLD_WIDTH, name: 'Die Rinne' },
};

export function zoneAt(x: number): ZoneId {
  if (x < 1700) return 'harbor';
  if (x < REEF_GATE) return 'bay';
  if (x < TRENCH_GATE) return 'reef';
  return 'trench';
}

export function zoneName(zone: ZoneId): string {
  return ZONE_BOUNDS[zone].name;
}

export function depthToY(depth: number): number {
  const top = WATERLINE + 30;
  const bottom = VIEW_H - 34;
  return top + clamp(depth, 0, 1) * (bottom - top);
}

export function yToDepth(y: number): number {
  const top = WATERLINE + 30;
  const bottom = VIEW_H - 34;
  return clamp((y - top) / (bottom - top), 0, 1);
}

export function bandOfDepth(depth: number): Band {
  if (depth < 0.34) return 'shallow';
  if (depth < 0.67) return 'mid';
  return 'deep';
}

export function bandAllowed(band: Band, line: number): boolean {
  if (band === 'shallow') return true;
  if (band === 'mid') return line >= 1;
  return line >= 2;
}

export const BAND_DEPTH: Record<Band, number> = {
  shallow: 0.18,
  mid: 0.5,
  deep: 0.84,
};

export const BAND_LABEL: Record<Band, string> = {
  shallow: 'Flach',
  mid: 'Mittel',
  deep: 'Tief',
};
