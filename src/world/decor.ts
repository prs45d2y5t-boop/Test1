import { VIEW_H, WATERLINE, WORLD_WIDTH } from '../data/zones';

export interface DecorItem {
  key: string;
  x: number;
  y: number;
  scale: number;
  originY: number;
  flip: boolean;
  depth: number;
  sway: boolean;
}

export function decorList(): DecorItem[] {
  const items: DecorItem[] = [];
  items.push({ key: 'tree', x: 210, y: 196, scale: 2, originY: 1, flip: false, depth: 4, sway: false });
  items.push({ key: 'tree', x: 470, y: 188, scale: 1.7, originY: 1, flip: true, depth: 4, sway: false });
  items.push({ key: 'tree', x: 760, y: 198, scale: 1.85, originY: 1, flip: false, depth: 4, sway: false });

  const houses: Array<[number, string, number]> = [
    [250, 'house-0', 2],
    [340, 'house-1', 1.85],
    [430, 'house-2', 2],
    [530, 'house-3', 1.9],
    [620, 'house-4', 2.05],
    [720, 'house-5', 1.85],
    [810, 'house-2', 1.7],
  ];
  for (const [x, key, scale] of houses) {
    items.push({ key, x, y: 198, scale, originY: 1, flip: false, depth: 4, sway: false });
  }
  items.push({ key: 'lighthouse', x: 132, y: 210, scale: 2, originY: 1, flip: false, depth: 5, sway: false });
  for (const x of [300, 560, 690, 860]) {
    items.push({ key: 'bush', x, y: 206, scale: 2, originY: 1, flip: false, depth: 5, sway: false });
  }

  const kelpSpots = [1860, 2020, 2200, 2400, 2620, 2860, 3100, 3360, 3620, 3900, 4180, 4460, 4740, 5480, 6100, 6900, 7700, 8400];
  kelpSpots.forEach((x, index) => {
    items.push({
      key: `kelp-${index % 3}`,
      x,
      y: 704,
      scale: 2 + (index % 3) * 0.35,
      originY: 1,
      flip: index % 2 === 0,
      depth: 8,
      sway: true,
    });
  });

  const coralSpots = [5120, 5340, 5580, 5820, 6080, 6340, 6600, 6880, 7160, 7440, 7720, 8020, 8300, 8580];
  coralSpots.forEach((x, index) => {
    items.push({
      key: `coral-${index % 6}`,
      x,
      y: 648 - (index % 4) * 12,
      scale: 2,
      originY: 1,
      flip: index % 2 === 1,
      depth: 7,
      sway: false,
    });
    items.push({
      key: index % 2 ? 'rock-1' : 'rock-0',
      x: x + 28,
      y: 692,
      scale: 1.8,
      originY: 1,
      flip: false,
      depth: 6,
      sway: false,
    });
  });

  [2100, 2800, 3500, 4300].forEach((x, index) => {
    items.push({
      key: index % 2 ? 'rock-0' : 'rock-1',
      x,
      y: 700,
      scale: 2.1,
      originY: 1,
      flip: false,
      depth: 6,
      sway: false,
    });
  });

  const trenchKelp = slopeProps();
  for (const spot of trenchKelp) {
    items.push({
      key: `kelp-t${spot.index % 3}`,
      x: spot.x,
      y: spot.y,
      scale: 1.7 + (spot.index % 3) * 0.25,
      originY: 1,
      flip: spot.flip,
      depth: 8,
      sway: true,
    });
    items.push({
      key: spot.index % 2 ? 'rock-t1' : 'rock-t0',
      x: spot.x + (spot.flip ? 24 : -24),
      y: spot.y + 8,
      scale: 1.7,
      originY: 1,
      flip: false,
      depth: 6,
      sway: false,
    });
  }

  return items;
}

function slopeProps(): Array<{ x: number; y: number; index: number; flip: boolean }> {
  const spots: Array<{ x: number; y: number; index: number; flip: boolean }> = [];
  const levels = [500, 580, 660, 708];
  levels.forEach((y, index) => {
    const leftT = (y - (WATERLINE + 30)) / (VIEW_H - (WATERLINE + 30));
    const rightT = (y - (WATERLINE + 40)) / (VIEW_H - (WATERLINE + 40));
    const left = 8800 + 1100 * Math.max(0, Math.min(1, leftT));
    const right = WORLD_WIDTH - 1100 * Math.max(0, Math.min(1, rightT));
    spots.push({ x: left - 10, y, index, flip: false });
    spots.push({ x: right + 10, y, index: index + 4, flip: true });
  });
  return spots;
}
