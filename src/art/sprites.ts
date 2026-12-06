import { SPECIES } from '../data/species';
import { Pix, type Tone } from './pixels';

const iconCache = new Map<string, string>();

const INK = '#1a140f';

export function buildSpriteCanvases(): Record<string, HTMLCanvasElement> {
  const sprites: Record<string, HTMLCanvasElement> = {
    boat: drawBoat(false),
    'boat-night': drawBoat(true),
    lamp: drawLamp(),
    diver: drawDiver(),
    cloud: drawCloud(false),
    'cloud-b': drawCloud(true),
    bubble: drawBubble(),
    star: drawStar(),
    gull: drawGull(),
    lighthouse: drawLighthouse(),
    tree: drawTree(),
    bush: drawBush(),
  };
  for (let i = 0; i < 3; i += 1) {
    sprites[`kelp-${i}`] = drawKelp(i, false);
    sprites[`kelp-t${i}`] = drawKelp(i, true);
  }
  for (let i = 0; i < 6; i += 1) sprites[`coral-${i}`] = drawCoral(i);
  sprites['rock-0'] = drawRock(false, false);
  sprites['rock-1'] = drawRock(true, false);
  sprites['rock-t0'] = drawRock(false, true);
  sprites['rock-t1'] = drawRock(true, true);
  for (let i = 0; i < 6; i += 1) sprites[`house-${i}`] = drawHouse(i);
  for (const species of SPECIES) sprites[`fish-${species.id}`] = drawFish(species.id);
  return sprites;
}

export function fishIcon(id: string): string {
  const cached = iconCache.get(id);
  if (cached) return cached;
  const url = drawFish(id).toDataURL();
  iconCache.set(id, url);
  return url;
}

function drawBoat(night: boolean): HTMLCanvasElement {
  const pix = new Pix(120, 70);
  const hull: Tone = night
    ? { outline: '#140e0c', shadow: '#2a1c16', mid: '#3d2c22', light: '#6a5140', belly: '#1a120e' }
    : { outline: '#2a160e', shadow: '#6b3a22', mid: '#8f5230', light: '#d09458', belly: '#4e3018' };
  const cabin = night ? '#241c18' : '#c44738';
  const cabinHi = night ? '#3a2c26' : '#e86a52';
  const cabinLo = night ? '#16110e' : '#8a2c24';
  const roof = night ? '#16120e' : '#7a241e';
  const roofHi = night ? '#4a3a30' : '#c45a48';
  const glass = night ? '#ffb347' : '#c9f2ff';
  const trim = night ? '#8a7564' : '#f3e6c8';
  const wood = night ? '#2c2218' : '#4e3824';
  const hullPts: Array<[number, number]> = [
    [6, 44],
    [18, 39],
    [104, 39],
    [114, 46],
    [110, 56],
    [76, 63],
    [34, 62],
    [12, 52],
  ];
  pix.poly(hullPts, hull.mid);
  pix.poly(
    [
      [14, 52],
      [108, 55],
      [100, 60],
      [40, 60],
    ],
    hull.shadow,
  );
  pix.strokePoly(hullPts, hull.outline);
  pix.rect(18, 38, 88, 3, hull.light);
  pix.hline(20, 38, 84, trim);
  pix.paintMasked((x, y) => {
    if (y >= 46 && y <= 58 && y % 4 === 0 && x > 18 && x < 106) return hull.shadow;
    if (y === 50 && x > 24 && x < 100 && x % 7 === 0) return trim;
    return null;
  });
  for (let x = 24; x <= 100; x += 12) pix.rect(x, 35, 2, 5, wood);
  pix.rect(66, 22, 32, 17, cabin);
  pix.rect(66, 22, 32, 3, cabinHi);
  pix.rect(66, 36, 32, 3, cabinLo);
  pix.poly(
    [
      [64, 22],
      [82, 14],
      [100, 22],
    ],
    roof,
  );
  pix.line(64, 22, 82, 14, roofHi);
  pix.line(82, 14, 100, 22, roofHi);
  if (night) pix.rect(76, 24, 16, 11, 'rgba(255, 160, 48, 0.35)');
  pix.rect(78, 26, 12, 8, glass);
  pix.rect(79, 27, 4, 3, night ? '#fff1c8' : '#ffffff');
  pix.vline(84, 26, 8, night ? '#8a5a20' : '#245060');
  pix.hline(78, 30, 12, night ? '#8a5a20' : '#245060');
  pix.rect(68, 28, 6, 11, night ? '#1a120e' : '#6a2e28');
  pix.blob(44, 48, 3.1, 3.1, { outline: INK, shadow: glass, mid: glass, light: '#ffffff' });
  pix.rect(48, 6, 3, 34, wood);
  pix.rect(18, 14, 46, 2, wood);
  pix.line(49, 6, 10, 40, wood);
  pix.line(51, 6, 98, 36, wood);
  pix.line(50, 8, 64, 16, wood);
  pix.poly(
    [
      [51, 6],
      [66, 9],
      [51, 13],
    ],
    night ? '#6a3030' : '#d64538',
  );
  pix.line(8, 43, 20, 38, wood);
  pix.rect(108, 44, 3, 10, wood);
  return pix.canvas;
}

function drawLamp(): HTMLCanvasElement {
  const pix = new Pix(18, 26);
  pix.rect(8, 0, 2, 5, '#5c4632');
  pix.rect(6, 5, 6, 2, '#6a5438');
  pix.blob(9, 13, 5.2, 6, { outline: '#6a3a10', shadow: '#e08a28', mid: '#ffb347', light: '#fff1c0' });
  pix.disc(8, 11, 1.4, 1.6, '#fffce8');
  pix.rect(5, 18, 8, 2, '#5c4632');
  pix.dot(9, 21, '#ffd27a');
  return pix.canvas;
}

function drawDiver(): HTMLCanvasElement {
  const pix = new Pix(34, 22);
  const suit: Tone = { outline: '#0c2030', shadow: '#14324e', mid: '#1d527c', light: '#3d86b8' };
  pix.rect(20, 5, 6, 9, '#9aabb4');
  pix.rect(21, 6, 2, 7, '#d5e2e8');
  pix.blob(15, 12, 8, 5, suit);
  pix.blob(8, 10, 4.6, 3.8, { outline: '#6a4630', shadow: '#c4946c', mid: '#f0c8a4', light: '#ffe4cc' });
  pix.rect(4, 8, 7, 4, '#16324a');
  pix.rect(5, 9, 5, 2, '#9ee4f4');
  pix.rect(5, 9, 2, 1, '#ffffff');
  pix.line(12, 14, 4, 18, '#1d527c');
  pix.line(16, 15, 22, 18, '#1d527c');
  pix.poly(
    [
      [22, 13],
      [32, 10],
      [32, 16],
      [24, 16],
    ],
    '#f0c14a',
  );
  pix.line(22, 13, 32, 10, '#a87820');
  return pix.canvas;
}

function drawCloud(wide: boolean): HTMLCanvasElement {
  const pix = new Pix(wide ? 78 : 58, wide ? 30 : 26);
  const tone: Tone = { outline: '#d5e0ea', shadow: '#c5d0dc', mid: '#f4f8fc', light: '#fffdf8', belly: '#e7eef4' };
  const y = wide ? 16 : 14;
  pix.blob(22, y, 14, 8, tone);
  pix.blob(wide ? 46 : 36, y - 2, wide ? 18 : 14, 9, tone);
  pix.blob(wide ? 62 : 48, y + 1, 10, 7, tone);
  pix.blob(14, y + 2, 8, 6, tone);
  return pix.canvas;
}

function drawBubble(): HTMLCanvasElement {
  const pix = new Pix(9, 9);
  for (let i = 0; i < 14; i += 1) {
    const t = (i / 14) * Math.PI * 2;
    pix.dot(4 + Math.cos(t) * 3, 4 + Math.sin(t) * 3, 'rgba(226, 244, 255, 0.95)');
  }
  pix.dot(3, 3, '#ffffff');
  pix.dot(3, 2, '#ffffff');
  return pix.canvas;
}

function drawStar(): HTMLCanvasElement {
  const pix = new Pix(7, 7);
  pix.rect(3, 0, 1, 7, '#fff8e8');
  pix.rect(0, 3, 7, 1, '#fff8e8');
  pix.dot(3, 3, '#ffffff');
  pix.dot(2, 2, 'rgba(255, 248, 232, 0.8)');
  pix.dot(4, 2, 'rgba(255, 248, 232, 0.8)');
  return pix.canvas;
}

function drawGull(): HTMLCanvasElement {
  const pix = new Pix(16, 8);
  pix.poly(
    [
      [0, 5],
      [6, 1],
      [8, 5],
    ],
    '#f7f4ea',
  );
  pix.poly(
    [
      [8, 5],
      [15, 1],
      [14, 5],
    ],
    '#f7f4ea',
  );
  pix.line(0, 5, 6, 1, '#d9d3c6');
  pix.line(8, 5, 15, 1, '#d9d3c6');
  pix.dot(7, 5, '#4a4038');
  return pix.canvas;
}

function drawLighthouse(): HTMLCanvasElement {
  const pix = new Pix(36, 92);
  pix.poly(
    [
      [2, 84],
      [8, 76],
      [28, 76],
      [34, 86],
      [30, 91],
      [4, 91],
    ],
    '#6a6158',
  );
  pix.strokePoly(
    [
      [2, 84],
      [8, 76],
      [28, 76],
      [34, 86],
      [30, 91],
      [4, 91],
    ],
    '#3a342e',
  );
  pix.spots(18, 84, 12, 6, '#8a8178', 8, 4);
  for (let y = 24; y < 78; y += 1) {
    const half = 5 + Math.floor((y - 24) / 16);
    const cream = y % 2 === 0 ? '#f4ead8' : '#e7dcc6';
    pix.hline(18 - half, y, half * 2, cream);
    pix.dot(18 - half, y, '#c8bfae');
    pix.dot(18 + half - 1, y, '#b7ad9c');
  }
  pix.rect(11, 36, 14, 6, '#c44536');
  pix.rect(10, 54, 16, 6, '#c44536');
  pix.rect(12, 37, 12, 1, '#e07062');
  pix.rect(11, 55, 14, 1, '#e07062');
  pix.rect(15, 66, 6, 12, '#5a4034');
  pix.rect(16, 68, 2, 3, '#f0d090');
  pix.rect(8, 20, 20, 3, '#8d8378');
  for (let x = 9; x < 28; x += 3) pix.vline(x, 18, 3, '#6a6158');
  pix.rect(10, 10, 16, 10, '#f6e7b0');
  pix.rect(12, 12, 12, 6, '#ffe98a');
  pix.rect(15, 13, 4, 4, '#fffce4');
  pix.rect(11, 10, 14, 1, '#fff4c4');
  pix.poly(
    [
      [8, 12],
      [18, 1],
      [28, 12],
    ],
    '#8d2e28',
  );
  pix.line(8, 12, 18, 1, '#c45a48');
  pix.line(18, 1, 28, 12, '#6a221c');
  pix.rect(17, 0, 2, 3, '#5a4034');
  for (let i = 0; i < 5; i += 1) pix.dot(29 + i, 14, `rgba(255, 226, 140, ${0.45 - i * 0.08})`);
  return pix.canvas;
}

const HOUSES: Tone[] = [
  { outline: '#6a241c', shadow: '#a33b32', mid: '#d85a48', light: '#f09a78', belly: '#f4e2c4' },
  { outline: '#8a4a18', shadow: '#c46a28', mid: '#e08a3c', light: '#f6c48a', belly: '#f8e6c8' },
  { outline: '#1e3e66', shadow: '#2d5e90', mid: '#4f86c8', light: '#8eb8e4', belly: '#e4eef8' },
  { outline: '#8a7040', shadow: '#c4a36a', mid: '#f0d7a8', light: '#fff2d4', belly: '#fffaf0' },
  { outline: '#3a2a58', shadow: '#5a4488', mid: '#7d62b0', light: '#b49ad4', belly: '#e6d8f4' },
  { outline: '#8a3048', shadow: '#b44a68', mid: '#d46b8a', light: '#f0a0b4', belly: '#f8e0e8' },
];

function drawHouse(index: number): HTMLCanvasElement {
  const pal = HOUSES[index] ?? HOUSES[0];
  const tall = index % 2 === 0;
  const pix = new Pix(54, tall ? 64 : 56);
  const base = pix.h - 7;
  const wallH = tall ? 26 : 22;
  const wallY = base - wallH;
  const peak = tall ? 5 : 11;
  pix.rect(4, base, 46, 7, '#6a6158');
  pix.hline(4, base, 46, '#8a8178');
  pix.rect(8, wallY, 38, wallH, pal.mid);
  pix.rect(8, wallY, 38, 3, pal.light);
  pix.rect(8, base - 3, 38, 3, pal.shadow);
  pix.vline(8, wallY, wallH, pal.outline);
  pix.vline(45, wallY, wallH, pal.outline);
  pix.poly(
    [
      [4, wallY + 1],
      [27, peak],
      [50, wallY + 1],
    ],
    index % 3 === 2 ? '#3a3a42' : pal.outline,
  );
  pix.line(4, wallY + 1, 27, peak, pal.light);
  pix.line(27, peak, 50, wallY + 1, pal.shadow);
  const chimneyX = index % 2 === 0 ? 36 : 12;
  pix.rect(chimneyX, peak + 2, 6, wallY - peak, '#7a4038');
  pix.rect(chimneyX, peak + 2, 6, 2, '#a86858');
  pix.rect(22, base - 12, 8, 12, '#4a2e24');
  pix.rect(25, base - 7, 2, 2, '#e6c878');
  const wins = [12, 36];
  for (const wx of wins) {
    pix.rect(wx, wallY + 6, 8, 8, '#4a3428');
    pix.rect(wx + 1, wallY + 7, 6, 6, '#ffe3a8');
    pix.vline(wx + 4, wallY + 7, 6, '#4a3428');
    pix.hline(wx + 1, wallY + 10, 6, '#4a3428');
    pix.rect(wx + 1, wallY + 7, 2, 2, '#fffaf0');
  }
  if (index % 2 === 1) {
    pix.rect(12, wallY + 15, 10, 3, '#5a4030');
    pix.rect(13, wallY + 14, 8, 2, '#3f8a48');
    pix.dot(14, wallY + 13, '#e07070');
    pix.dot(18, wallY + 13, '#f0d060');
  }
  return pix.canvas;
}

function drawTree(): HTMLCanvasElement {
  const pix = new Pix(32, 40);
  const leaf: Tone = { outline: '#14381c', shadow: '#1d5a28', mid: '#2f8a3c', light: '#7ec85a' };
  pix.rect(14, 24, 4, 15, '#5a3a24');
  pix.rect(15, 26, 1, 12, '#7a5434');
  pix.blob(16, 16, 11, 9, leaf);
  pix.blob(10, 18, 6, 5, leaf);
  pix.blob(22, 17, 6, 5, leaf);
  pix.blob(16, 12, 6, 4, { ...leaf, mid: '#8ed36a', light: '#d4f0a0' });
  return pix.canvas;
}

function drawBush(): HTMLCanvasElement {
  const pix = new Pix(22, 14);
  const leaf: Tone = { outline: '#14381c', shadow: '#1d5a28', mid: '#348a44', light: '#8ed36a' };
  pix.blob(8, 8, 6, 4, leaf);
  pix.blob(14, 9, 6, 4, leaf);
  pix.blob(11, 6, 4, 3, { ...leaf, mid: '#6aaa48' });
  return pix.canvas;
}

function drawKelp(variant: number, trench: boolean): HTMLCanvasElement {
  const pix = new Pix(30, 104);
  const dark = trench ? '#062824' : '#143d22';
  const mid = trench ? '#0e4e48' : '#1f7a38';
  const leaf = trench ? '#178078' : '#3aaa55';
  const tip = trench ? '#9af0e4' : '#c6ee7a';
  for (let s = 0; s < 3; s += 1) {
    const base = 7 + s * 7;
    for (let y = 6; y < 104; y += 1) {
      const sway = Math.sin(y * 0.15 + variant * 1.3 + s) * (2.1 + s * 0.25);
      const x = Math.round(base + sway);
      pix.dot(x, y, y > 78 ? dark : mid);
      pix.dot(x + 1, y, dark);
      if ((y + s * 2) % 5 === 0) {
        const dir = Math.floor(y / 5 + s) % 2 === 0 ? 1 : -1;
        const len = 4 + ((y + variant) % 3);
        for (let i = 1; i <= len; i += 1) {
          const ly = y - Math.round(i * 0.5);
          const lx = x + dir * i;
          pix.dot(lx, ly, i > len - 2 ? tip : leaf);
          if (i < len - 1) pix.dot(lx, ly + 1, mid);
        }
      }
    }
  }
  return pix.canvas;
}

function drawCoral(variant: number): HTMLCanvasElement {
  const pix = new Pix(44, 40);
  const palettes: Tone[] = [
    { outline: '#8a3018', shadow: '#c45a38', mid: '#e87848', light: '#f6b088' },
    { outline: '#4a2068', shadow: '#6a3a90', mid: '#9a62c4', light: '#d4b0ea' },
    { outline: '#8a2858', shadow: '#c45078', mid: '#e888a8', light: '#f6c8d8' },
    { outline: '#1a4878', shadow: '#2a6a9a', mid: '#4a98c8', light: '#b8e4f4' },
    { outline: '#8a6840', shadow: '#c4a070', mid: '#f0d8a8', light: '#fff2d4' },
    { outline: '#8a2828', shadow: '#c44848', mid: '#e86858', light: '#f6b0a0' },
  ];
  const tone = palettes[variant % palettes.length];
  if (variant === 1) {
    pix.blob(22, 26, 14, 12, tone);
    for (let i = -3; i <= 3; i += 1) pix.line(22, 28, 22 + i * 4, 12, tone.light);
    pix.line(10, 24, 34, 18, tone.outline);
  } else if (variant === 2) {
    for (const [x, h] of [
      [8, 22],
      [16, 28],
      [24, 18],
      [32, 26],
    ] as const) {
      pix.rect(x, 36 - h, 6, h, tone.mid);
      pix.vline(x, 36 - h, h, tone.outline);
      pix.blob(x + 3, 36 - h, 4, 3, tone);
    }
  } else if (variant === 4) {
    pix.blob(22, 24, 14, 10, tone);
    pix.spots(22, 24, 12, 8, tone.shadow, 10, 9);
    pix.blob(16, 20, 4, 3, tone);
    pix.blob(28, 18, 4, 3, tone);
  } else {
    pix.blob(22, 30, 8, 6, tone);
    pix.quad(22, 26, 10, 18, 8, 8, tone.mid, 3.2);
    pix.quad(22, 26, 22, 12, 22, 4, tone.light, 2.8);
    pix.quad(22, 26, 34, 16, 38, 8, tone.mid, 3);
    pix.blob(8, 8, 3.2, 3, tone);
    pix.blob(22, 4, 3, 2.6, tone);
    pix.blob(38, 8, 3.2, 3, tone);
    if (variant === 5) {
      pix.dot(8, 6, '#ffe08a');
      pix.dot(22, 2, '#ffe08a');
      pix.dot(38, 6, '#ffe08a');
    }
    if (variant === 3) {
      pix.disc(14, 16, 1.2, 1.2, '#f2d26a');
      pix.disc(30, 14, 1.2, 1.2, '#f2d26a');
    }
  }
  return pix.canvas;
}

function drawRock(wide: boolean, trench: boolean): HTMLCanvasElement {
  const w = wide ? 52 : 34;
  const h = wide ? 26 : 20;
  const pix = new Pix(w, h);
  const tone: Tone = trench
    ? { outline: '#060e14', shadow: '#121a22', mid: '#1c2832', light: '#3a5562' }
    : { outline: '#2a261f', shadow: '#4a453c', mid: '#6e675c', light: '#a39b8e' };
  pix.blob(w * 0.5, h * 0.62, w * 0.4, h * 0.32, tone);
  pix.blob(w * 0.3, h * 0.7, w * 0.2, h * 0.24, tone);
  pix.blob(w * 0.72, h * 0.68, w * 0.18, h * 0.22, tone);
  if (trench) {
    pix.paintMasked((x, y) => (y < h * 0.5 && (x * 3 + y) % 5 === 0 ? '#7ee8dc' : null));
  } else {
    pix.spots(w * 0.5, h * 0.6, w * 0.3, h * 0.2, tone.shadow, 5, wide ? 2 : 6);
  }
  return pix.canvas;
}

function tail(pix: Pix, x: number, y: number, fill: string, edge: string, len = 11, spread = 7): void {
  pix.poly(
    [
      [x, y],
      [x + len, y - spread],
      [x + len - 4, y],
    ],
    fill,
  );
  pix.poly(
    [
      [x, y],
      [x + len, y + spread],
      [x + len - 4, y],
    ],
    fill,
  );
  pix.line(x, y, x + len, y - spread, edge);
  pix.line(x, y, x + len, y + spread, edge);
  pix.line(x + len, y - spread, x + len - 4, y, edge);
  pix.line(x + len, y + spread, x + len - 4, y, edge);
}

function pectoral(pix: Pix, x: number, y: number, fill: string, edge: string): void {
  pix.poly(
    [
      [x, y],
      [x + 7, y + 3],
      [x + 1, y + 6],
    ],
    fill,
  );
  pix.line(x, y, x + 7, y + 3, edge);
}

function drawFish(id: string): HTMLCanvasElement {
  const pix = new Pix(64, 48);
  switch (id) {
    case 'hering':
      drawHering(pix);
      break;
    case 'sandaal':
      drawSandaal(pix);
      break;
    case 'flunder':
      drawFlunder(pix);
      break;
    case 'barsch':
      drawBarsch(pix);
      break;
    case 'krabbe':
      drawKrabbe(pix);
      break;
    case 'clown':
      drawClown(pix);
      break;
    case 'kaiser':
      drawKaiser(pix);
      break;
    case 'kugel':
      drawKugel(pix);
      break;
    case 'krake':
      drawKrake(pix);
      break;
    case 'seepferd':
      drawSeepferd(pix);
      break;
    case 'laterne':
      drawLaterne(pix);
      break;
    case 'viper':
      drawViper(pix);
      break;
    case 'schlund':
      drawSchlund(pix);
      break;
    case 'glasmond':
      drawGlasmond(pix);
      break;
    case 'augenkrake':
      drawAugenkrake(pix);
      break;
    default:
      pix.blob(30, 24, 16, 8, { outline: INK, shadow: '#4a6a72', mid: '#7aa0a8', light: '#d5e8ec' });
      pix.eye(18, 22, 2.2);
  }
  return pix.crop(1);
}

function drawHering(pix: Pix): void {
  const tone: Tone = { outline: '#102033', shadow: '#1c4e86', mid: '#3c78b4', light: '#d5e6f2', belly: '#f7fbfe' };
  pix.blob(30, 26, 20, 7.2, tone);
  pix.poly(
    [
      [24, 19],
      [36, 16],
      [38, 22],
    ],
    '#2a629c',
  );
  pix.line(24, 19, 36, 16, '#163e72');
  tail(pix, 48, 26, '#2a629c', '#102033', 12, 7);
  pectoral(pix, 20, 27, '#d5e6f2', '#1c4e86');
  for (let i = 0; i < 6; i += 1) {
    const x = 18 + i * 4;
    pix.line(x, 21, x + 3, 31, '#163a68');
  }
  pix.hline(16, 26, 28, 'rgba(255,255,255,0.55)');
  pix.eye(15, 24, 2.3, '#142033');
  pix.hline(8, 26, 4, '#1c4e86');
}

function drawSandaal(pix: Pix): void {
  const tone: Tone = { outline: '#5a4630', shadow: '#b09770', mid: '#e4d2a6', light: '#fff6e0', belly: '#f8efd8' };
  pix.blob(32, 26, 26, 3.1, tone);
  pix.hline(10, 24, 40, '#8a7048');
  tail(pix, 56, 26, '#cbb892', '#5a4630', 6, 3);
  pix.eye(10, 25, 1.5, '#2a2018');
  pix.dot(7, 26, '#5a4630');
}

function drawFlunder(pix: Pix): void {
  const tone: Tone = { outline: '#4a3418', shadow: '#8a6840', mid: '#c4a574', light: '#f0ddb4', belly: '#e8d2a4' };
  pix.blob(32, 26, 18, 11, tone);
  pix.spots(32, 26, 15, 9, '#5a3c20', 9, 11);
  for (let i = 0; i < 8; i += 1) {
    const t = (i / 7) * Math.PI;
    const x = 32 + Math.cos(t) * 16;
    const y = 26 + Math.sin(t) * 10;
    pix.line(x, y, x + Math.cos(t) * 3, y + Math.sin(t) * 2, '#a08058');
  }
  tail(pix, 48, 27, '#b89464', '#4a3418', 8, 5);
  pix.eye(22, 20, 2.2);
  pix.eye(29, 18, 1.8);
  pix.hline(16, 28, 5, '#6a4c28');
}

function drawBarsch(pix: Pix): void {
  const tone: Tone = { outline: '#243018', shadow: '#4a5a30', mid: '#8a9360', light: '#e4e6c8', belly: '#f4f2e4' };
  pix.blob(30, 26, 18, 8, tone);
  pix.poly(
    [
      [22, 18],
      [26, 10],
      [30, 18],
    ],
    '#6a7848',
  );
  pix.poly(
    [
      [30, 18],
      [36, 12],
      [38, 20],
    ],
    '#8a9360',
  );
  pix.line(22, 18, 26, 10, '#243018');
  pix.line(30, 18, 36, 12, '#243018');
  for (const x of [24, 32, 40]) pix.column(30, 26, 18, 8, x, 3, '#3a4424');
  tail(pix, 46, 26, '#6a7844', '#243018', 11, 7);
  pectoral(pix, 20, 28, '#f0e2b0', '#4a5a30');
  pix.poly(
    [
      [24, 32],
      [30, 36],
      [28, 32],
    ],
    '#c45a48',
  );
  pix.eye(16, 24, 2.4);
  pix.hline(10, 27, 4, '#4a5a30');
}

function drawKrabbe(pix: Pix): void {
  const tone: Tone = { outline: '#6a2e18', shadow: '#a34828', mid: '#d4653a', light: '#f2a878', belly: '#f6d2b4' };
  const leg = '#a34828';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const y = 28 + i * 3;
      pix.line(32, 30, 32 + side * (14 + i), y + 6, leg);
      pix.line(32 + side * (14 + i), y + 6, 32 + side * (18 + i), y + 4, '#6a2e18');
    }
  }
  pix.blob(18, 16, 6, 4.2, tone);
  pix.blob(46, 16, 6, 4.2, tone);
  pix.line(14, 14, 20, 18, '#6a2e18');
  pix.line(50, 14, 44, 18, '#6a2e18');
  pix.blob(32, 26, 11, 8, tone);
  pix.spots(32, 25, 8, 5, '#8a3a22', 5, 3);
  pix.hline(26, 28, 12, '#f6d2b4');
  pix.line(28, 18, 28, 14, '#6a2e18');
  pix.line(36, 18, 36, 14, '#6a2e18');
  pix.eye(28, 13, 1.7);
  pix.eye(36, 13, 1.7);
}

function drawClown(pix: Pix): void {
  const tone: Tone = { outline: '#6a240e', shadow: '#c45020', mid: '#ee6a2c', light: '#ffb088', belly: '#f8c8a4' };
  pix.blob(30, 26, 15, 9, tone);
  pix.poly(
    [
      [26, 17],
      [34, 12],
      [36, 20],
    ],
    '#ee6a2c',
  );
  pix.line(26, 17, 34, 12, INK);
  tail(pix, 44, 26, '#ee6a2c', INK, 12, 8);
  pix.line(52, 18, 56, 22, INK);
  pix.line(52, 34, 56, 30, INK);
  for (const x of [20, 29, 38]) {
    pix.column(30, 26, 15, 9, x - 1, 1, INK);
    pix.column(30, 26, 15, 9, x, 3, '#f7f4ea');
    pix.column(30, 26, 15, 9, x + 3, 1, INK);
  }
  pectoral(pix, 22, 28, '#f0a070', INK);
  pix.eye(16, 24, 2.3);
  pix.hline(10, 27, 3, '#6a240e');
}

function drawKaiser(pix: Pix): void {
  const tone: Tone = { outline: '#1a2458', shadow: '#d48818', mid: '#f0b429', light: '#ffe08a', belly: '#fff0c4' };
  const blue = '#2a3d9e';
  const purple = '#6a3d9a';
  pix.poly(
    [
      [18, 10],
      [34, 4],
      [42, 16],
    ],
    '#f0b429',
  );
  pix.poly(
    [
      [18, 38],
      [36, 44],
      [42, 32],
    ],
    '#e09a20',
  );
  pix.line(18, 10, 34, 4, blue);
  pix.line(18, 38, 36, 44, purple);
  pix.blob(30, 24, 13, 14, tone);
  for (const x of [22, 30, 38]) pix.column(30, 24, 13, 14, x, 3, blue);
  pix.column(30, 24, 13, 14, 16, 5, '#24368c');
  tail(pix, 42, 24, blue, '#1a2458', 12, 8);
  pix.poly(
    [
      [48, 16],
      [56, 20],
      [46, 24],
    ],
    '#f0b429',
  );
  pix.line(48, 16, 56, 20, purple);
  pix.eye(18, 22, 2.5);
  pix.hline(12, 26, 3, blue);
}

function drawKugel(pix: Pix): void {
  const tone: Tone = { outline: '#6a5434', shadow: '#b89a68', mid: '#e6d3b0', light: '#fff4dc', belly: '#f4e6c8' };
  pix.blob(32, 25, 13, 12, tone);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const x = 32 + Math.cos(a) * 13;
    const y = 25 + Math.sin(a) * 12;
    pix.line(x, y, x + Math.cos(a) * 3, y + Math.sin(a) * 3, '#8a7048');
  }
  pix.spots(32, 25, 10, 9, '#6a5434', 8, 5);
  tail(pix, 44, 25, '#c4aa78', '#6a5434', 8, 5);
  pix.poly(
    [
      [28, 14],
      [34, 12],
      [32, 18],
    ],
    '#e6d3b0',
  );
  pix.eye(24, 23, 3.1);
  pix.hline(16, 28, 4, '#8a7048');
}

function drawKrake(pix: Pix): void {
  const tone: Tone = { outline: '#3a1848', shadow: '#5c2878', mid: '#8d4ea8', light: '#d09ae0', belly: '#e6c4ee' };
  const arms: Array<[number, number, number, number, number, number]> = [
    [26, 24, 8, 30, 6, 44],
    [28, 26, 14, 36, 12, 46],
    [32, 28, 22, 40, 20, 47],
    [36, 28, 34, 42, 32, 47],
    [38, 26, 46, 38, 48, 46],
    [40, 24, 54, 32, 58, 42],
    [24, 22, 10, 20, 4, 30],
    [42, 20, 56, 18, 60, 26],
  ];
  for (const arm of arms) pix.quad(arm[0], arm[1], arm[2], arm[3], arm[4], arm[5], '#6d3488', 1.7);
  for (const arm of arms) {
    for (let i = 1; i <= 3; i += 1) {
      const t = i / 4;
      const u = 1 - t;
      const x = u * u * arm[0] + 2 * u * t * arm[2] + t * t * arm[4];
      const y = u * u * arm[1] + 2 * u * t * arm[3] + t * t * arm[5];
      pix.disc(x, y + 1.2, 0.7, 0.7, '#e6c4ee');
    }
  }
  pix.blob(34, 16, 12, 10, tone);
  pix.eye(27, 16, 4.2, '#1a1020');
  pix.hline(22, 20, 4, '#3a1848');
}

function drawSeepferd(pix: Pix): void {
  const tone: Tone = { outline: '#7a5418', shadow: '#c48a28', mid: '#e6b04a', light: '#ffe09a', belly: '#fff0c8' };
  pix.quad(32, 34, 18, 40, 26, 46, '#c48a28', 1.6);
  pix.quad(26, 46, 34, 46, 36, 40, '#e6b04a', 1.3);
  pix.blob(32, 28, 5, 7, tone);
  pix.blob(33, 16, 5.5, 5, tone);
  pix.line(30, 16, 20, 18, '#7a5418');
  pix.blob(21, 18, 2.2, 1.4, tone);
  pix.poly(
    [
      [30, 12],
      [33, 6],
      [36, 12],
    ],
    '#c48a28',
  );
  pix.poly(
    [
      [28, 10],
      [30, 4],
      [32, 11],
    ],
    '#e6b04a',
  );
  pix.line(28, 10, 30, 4, '#7a5418');
  for (let y = 14; y <= 30; y += 3) pix.line(37, y, 44, y - 2, '#f0c868');
  pix.spots(32, 26, 4, 8, '#a87420', 5, 8);
  pix.eye(31, 15, 1.8);
}

function drawLaterne(pix: Pix): void {
  const tone: Tone = { outline: '#061820', shadow: '#0c2c36', mid: '#143e4a', light: '#1e6070', belly: '#0a242c' };
  pix.blob(34, 27, 16, 8, tone);
  pix.blob(20, 26, 10, 9, { ...tone, mid: '#102e38', light: '#1a4a58' });
  tail(pix, 48, 27, '#0e303c', '#061820', 10, 8);
  pix.poly(
    [
      [28, 20],
      [36, 14],
      [38, 22],
    ],
    '#143e4a',
  );
  pix.line(16, 20, 8, 8, '#9be7ff');
  pix.line(17, 20, 9, 9, '#67c8e0');
  pix.blob(7, 7, 2.6, 2.6, { outline: '#063040', shadow: '#7ad8ee', mid: '#c8fbff', light: '#ffffff' });
  pix.disc(7, 7, 4, 4, 'rgba(150, 240, 255, 0.35)');
  pix.blob(7, 7, 1.4, 1.4, { outline: '#ffffff', shadow: '#ffffff', mid: '#ffffff', light: '#ffffff' });
  for (let i = 0; i < 5; i += 1) pix.disc(26 + i * 5, 25, 1.1, 1.1, '#7ee8ff');
  pix.rect(12, 28, 10, 5, '#06141c');
  for (let i = 0; i < 4; i += 1) pix.vline(13 + i * 2, 28, 3, '#f4f7fb');
  pix.eye(16, 23, 2.6, '#062028');
}

function drawViper(pix: Pix): void {
  for (let i = 0; i < 30; i += 1) {
    const x = 8 + i * 1.6;
    const y = 27 + Math.sin(i * 0.45) * 3.2;
    const head = i < 7;
    pix.disc(x, y, head ? 3.4 : 2.6, head ? 2.8 : 2.1, '#1a120e');
    pix.disc(x, y - 0.4, head ? 2.4 : 1.7, head ? 1.8 : 1.2, i % 2 === 0 ? '#3a2e28' : '#2a221c');
  }
  pix.rect(8, 28, 12, 4, '#140e0c');
  for (let i = 0; i < 5; i += 1) pix.vline(9 + i * 2, 31, 4, '#f7f4ea');
  pix.eye(12, 24, 1.8, '#c8f6ff');
  for (let i = 0; i < 6; i += 1) {
    const x = 20 + i * 6;
    const y = 29 + Math.sin(i) * 2;
    pix.disc(x, y, 0.9, 0.9, '#7ee8ff');
  }
  tail(pix, 54, 28, '#2a221c', '#1a120e', 7, 4);
}

function drawSchlund(pix: Pix): void {
  const tone: Tone = { outline: '#1a100c', shadow: '#3a2a22', mid: '#5a4034', light: '#8a6a52', belly: '#2a1c16' };
  pix.blob(40, 28, 12, 7, tone);
  tail(pix, 50, 28, '#3a2a22', '#1a100c', 9, 6);
  pix.poly(
    [
      [8, 16],
      [28, 18],
      [26, 26],
      [10, 24],
    ],
    '#4a3428',
  );
  pix.poly(
    [
      [8, 36],
      [28, 34],
      [26, 28],
      [10, 30],
    ],
    '#3a2820',
  );
  pix.strokePoly(
    [
      [8, 16],
      [28, 18],
      [26, 26],
      [26, 28],
      [28, 34],
      [8, 36],
      [10, 30],
      [10, 24],
    ],
    '#1a100c',
  );
  pix.rect(12, 24, 12, 8, '#120c0a');
  for (let i = 0; i < 5; i += 1) {
    pix.vline(13 + i * 2, 22, 3, '#f4f7fb');
    pix.vline(13 + i * 2, 32, 3, '#f4f7fb');
  }
  pix.line(18, 14, 12, 6, '#c8f4ff');
  pix.blob(11, 5, 2.2, 2.2, { outline: '#063040', shadow: '#7ad8ee', mid: '#d8fbff', light: '#ffffff' });
  pix.eye(24, 18, 2.4, '#1a100c');
  pix.spots(40, 27, 8, 5, '#2a1c16', 4, 2);
}

function drawGlasmond(pix: Pix): void {
  const tone: Tone = { outline: '#243038', shadow: '#8aa0ae', mid: '#d5e2ea', light: '#f7fbfe', belly: '#eef4f8' };
  pix.blob(32, 26, 15, 11, tone);
  pix.poly(
    [
      [28, 16],
      [36, 12],
      [38, 20],
    ],
    '#c5d6e0',
  );
  tail(pix, 46, 26, '#b7c9d4', '#243038', 10, 7);
  const cracks = [
    [24, 20, 30, 28],
    [30, 28, 36, 22],
    [28, 30, 34, 34],
    [22, 28, 26, 34],
  ] as const;
  for (const crack of cracks) pix.line(crack[0], crack[1], crack[2], crack[3], '#6ad4ea');
  pix.disc(26, 24, 1.1, 1.1, '#9ae8f8');
  pix.disc(34, 30, 1.1, 1.1, '#9ae8f8');
  pix.eye(22, 24, 4.2, '#1a2830');
  pix.eye(34, 22, 2.6, '#1a2830');
  pix.hline(16, 30, 5, '#6a7a84');
  pix.line(18, 31, 20, 33, '#6a7a84');
  pectoral(pix, 28, 30, '#eef4f8', '#8aa0ae');
}

function drawAugenkrake(pix: Pix): void {
  const tone: Tone = { outline: '#2a1438', shadow: '#4e2a66', mid: '#7a4a96', light: '#c9a6e0', belly: '#b48ccc' };
  const stalks: Array<[number, number]> = [
    [18, 10],
    [30, 6],
    [46, 8],
    [54, 18],
    [14, 22],
  ];
  for (const stalk of stalks) {
    pix.line(32, 24, stalk[0], stalk[1], '#c9b4e0');
    pix.eye(stalk[0], stalk[1], 2.3, '#1a1024');
  }
  for (let i = 0; i < 4; i += 1) {
    pix.quad(28 + i * 3, 32, 22 + i * 6, 40, 18 + i * 8, 46, '#4e2a66', 1.15);
    pix.disc(20 + i * 7, 42, 0.6, 0.6, '#e4d2f4');
  }
  pix.blob(32, 26, 12, 9, tone);
  pix.spots(32, 26, 9, 6, '#c9a6e0', 6, 7);
  pix.eye(26, 25, 3.6, '#1a1024');
  pix.hline(20, 30, 5, '#2a1438');
  tail(pix, 42, 26, '#6a3d86', '#2a1438', 8, 5);
}
