import type { GameState, Shape } from '../core/types';
import { getSpecies } from '../data/species';

export function holdDims(level: number): { cols: number; rows: number } {
  if (level <= 0) return { cols: 6, rows: 4 };
  if (level === 1) return { cols: 8, rows: 4 };
  return { cols: 8, rows: 5 };
}

export function rotateShape(shape: Shape): Shape {
  const height = shape.length;
  const width = shape[0]?.length ?? 0;
  const next: Shape = [];
  for (let x = 0; x < width; x += 1) {
    const row: number[] = [];
    for (let y = height - 1; y >= 0; y -= 1) row.push(shape[y][x] ?? 0);
    next.push(row);
  }
  return next;
}

export function oriented(shape: Shape, rot: number): Shape {
  let current = shape;
  const turns = ((rot % 4) + 4) % 4;
  for (let i = 0; i < turns; i += 1) current = rotateShape(current);
  return current;
}

export interface Occupant {
  uid: string;
  speciesId: string;
  x: number;
  y: number;
  rot: number;
}

export function shapeOf(speciesId: string, rot: number): Shape {
  return oriented(getSpecies(speciesId).shape, rot);
}

export function canPlace(
  cols: number,
  rows: number,
  placed: Occupant[],
  speciesId: string,
  rot: number,
  x: number,
  y: number,
  ignoreUid?: string,
): boolean {
  const shape = shapeOf(speciesId, rot);
  const height = shape.length;
  const width = shape[0].length;
  if (x < 0 || y < 0 || x + width > cols || y + height > rows) return false;
  const occupied = new Set<string>();
  for (const fish of placed) {
    if (fish.uid === ignoreUid) continue;
    const fishShape = shapeOf(fish.speciesId, fish.rot);
    for (let yy = 0; yy < fishShape.length; yy += 1) {
      for (let xx = 0; xx < fishShape[0].length; xx += 1) {
        if (fishShape[yy][xx]) occupied.add(`${fish.x + xx},${fish.y + yy}`);
      }
    }
  }
  for (let yy = 0; yy < height; yy += 1) {
    for (let xx = 0; xx < width; xx += 1) {
      if (shape[yy][xx] && occupied.has(`${x + xx},${y + yy}`)) return false;
    }
  }
  return true;
}

export function findSpot(
  state: GameState,
  speciesId: string,
): { x: number; y: number; rot: number } | null {
  const { cols, rows } = holdDims(state.upgrades.hold);
  for (let rot = 0; rot < 4; rot += 1) {
    const shape = shapeOf(speciesId, rot);
    for (let y = 0; y <= rows - shape.length; y += 1) {
      for (let x = 0; x <= cols - shape[0].length; x += 1) {
        if (canPlace(cols, rows, state.inventory, speciesId, rot, x, y)) return { x, y, rot };
      }
    }
  }
  return null;
}
