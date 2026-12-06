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
  const houses: Array<[number, string]> = [
    [250, 'house-0'],
    [330, 'house-1'],
    [420, 'house-2'],
    [520, 'house-3'],
    [610, 'house-4'],
    [710, 'house-5'],
    [800, 'house-2'],
  ];
  for (const [x, key] of houses) {
    items.push({ key, x, y: 196, scale: 2, originY: 1, flip: false, depth: 4, sway: false });
  }
  items.push({ key: 'lighthouse', x: 150, y: 206, scale: 2, originY: 1, flip: false, depth: 5, sway: false });

  const kelpSpots = [1900, 2200, 2500, 2900, 3300, 3700, 4100, 4500, 5400, 6000, 6900, 7600, 8300, 9100, 10400, 11600];
  kelpSpots.forEach((x, index) => {
    items.push({
      key: `kelp-${index % 3}`,
      x,
      y: 700,
      scale: 2 + (index % 3) * 0.4,
      originY: 1,
      flip: index % 2 === 0,
      depth: 8,
      sway: true,
    });
  });

  const coralSpots = [5300, 5550, 5900, 6300, 6700, 7100, 7500, 8000, 8450];
  coralSpots.forEach((x, index) => {
    items.push({
      key: `coral-${index % 4}`,
      x,
      y: 640 - (index % 3) * 18,
      scale: 2.2,
      originY: 1,
      flip: index % 2 === 1,
      depth: 7,
      sway: false,
    });
    items.push({
      key: index % 2 ? 'rock-1' : 'rock-0',
      x: x + 36,
      y: 688,
      scale: 2,
      originY: 1,
      flip: false,
      depth: 6,
      sway: false,
    });
  });

  [2000, 2800, 3600, 4400, 9800, 10800, 11800].forEach((x, index) => {
    items.push({
      key: index % 2 ? 'rock-0' : 'rock-1',
      x,
      y: 690,
      scale: 2.4,
      originY: 1,
      flip: false,
      depth: 6,
      sway: false,
    });
  });

  return items;
}
