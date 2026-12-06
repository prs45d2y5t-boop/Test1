import { SPECIES } from '../data/species';
import { createCanvas, eye, fillEllipse, outlinedEllipse } from './pixels';

const iconCache = new Map<string, string>();

export function buildSpriteCanvases(): Record<string, HTMLCanvasElement> {
  const sprites: Record<string, HTMLCanvasElement> = {
    boat: drawBoat(),
    lamp: drawLamp(),
    diver: drawDiver(),
    cloud: drawCloud(),
    bubble: drawBubble(),
    lighthouse: drawLighthouse(),
  };
  for (let i = 0; i < 3; i += 1) sprites[`kelp-${i}`] = drawKelp(i);
  for (let i = 0; i < 4; i += 1) sprites[`coral-${i}`] = drawCoral(i);
  sprites['rock-0'] = drawRock(false);
  sprites['rock-1'] = drawRock(true);
  const walls = ['#c4533a', '#d9834a', '#4f8fbe', '#e6d3a1', '#7d6bb5', '#de6b7a'];
  const roofs = ['#8d3228', '#a85a28', '#2d5578', '#b4534a', '#4c3d78', '#a33b48'];
  for (let i = 0; i < walls.length; i += 1) sprites[`house-${i}`] = drawHouse(walls[i], roofs[i], 46 + (i % 3) * 6, 34 + (i % 2) * 8);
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

function drawBoat(): HTMLCanvasElement {
  const canvas = createCanvas(112, 64);
  const ctx = canvas.getContext('2d')!;
  outlinedEllipse(ctx, 54, 40, 40, 12, '#6b3a28');
  fillEllipse(ctx, 50, 38, 34, 8, '#8a4b32');
  ctx.fillStyle = '#c24b3a';
  ctx.fillRect(58, 18, 28, 18);
  ctx.fillStyle = '#8d3228';
  ctx.fillRect(56, 14, 32, 6);
  ctx.fillStyle = '#9fd7e8';
  ctx.fillRect(70, 22, 10, 8);
  ctx.fillStyle = '#4a3428';
  ctx.fillRect(40, 8, 3, 30);
  ctx.fillStyle = '#e8d7b0';
  ctx.fillRect(28, 36, 50, 3);
  return canvas;
}

function drawLamp(): HTMLCanvasElement {
  const canvas = createCanvas(24, 32);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(11, 0, 2, 10);
  fillEllipse(ctx, 12, 18, 7, 8, '#ffb347');
  fillEllipse(ctx, 12, 18, 3, 4, '#fff1c4');
  return canvas;
}

function drawDiver(): HTMLCanvasElement {
  const canvas = createCanvas(36, 28);
  const ctx = canvas.getContext('2d')!;
  outlinedEllipse(ctx, 16, 14, 8, 6, '#d7b48a');
  fillEllipse(ctx, 12, 13, 5, 3, '#7ec8e3');
  ctx.fillStyle = '#234e70';
  ctx.fillRect(18, 12, 12, 5);
  ctx.fillRect(8, 16, 8, 3);
  return canvas;
}

function drawCloud(): HTMLCanvasElement {
  const canvas = createCanvas(64, 28);
  const ctx = canvas.getContext('2d')!;
  fillEllipse(ctx, 24, 16, 16, 8, '#f4f7fb');
  fillEllipse(ctx, 38, 14, 14, 9, '#f4f7fb');
  fillEllipse(ctx, 16, 16, 10, 7, '#f4f7fb');
  return canvas;
}

function drawBubble(): HTMLCanvasElement {
  const canvas = createCanvas(8, 8);
  const ctx = canvas.getContext('2d')!;
  fillEllipse(ctx, 4, 4, 3, 3, 'rgba(210,236,255,0.85)');
  return canvas;
}

function drawLighthouse(): HTMLCanvasElement {
  const canvas = createCanvas(36, 78);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#efe6d4';
  ctx.fillRect(12, 18, 12, 52);
  ctx.fillStyle = '#c4533a';
  ctx.fillRect(12, 28, 12, 6);
  ctx.fillRect(12, 44, 12, 6);
  ctx.fillStyle = '#f0c14a';
  ctx.fillRect(10, 12, 16, 8);
  ctx.fillStyle = '#8d3228';
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.lineTo(18, 2);
  ctx.lineTo(28, 14);
  ctx.fill();
  ctx.fillStyle = '#6b4a30';
  ctx.fillRect(6, 68, 24, 8);
  return canvas;
}

function drawHouse(wall: string, roof: string, width: number, height: number): HTMLCanvasElement {
  const canvas = createCanvas(width + 8, height + 18);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(2, height - 4);
  ctx.lineTo((width + 8) / 2, 2);
  ctx.lineTo(width + 6, height - 4);
  ctx.fill();
  ctx.fillStyle = wall;
  ctx.fillRect(6, height - 6, width - 4, height - 6);
  ctx.fillStyle = '#f4e2b0';
  const windows = width > 52 ? 3 : 2;
  for (let i = 0; i < windows; i += 1) ctx.fillRect(12 + i * 12, height + 2, 6, 7);
  ctx.fillStyle = '#5a3a28';
  ctx.fillRect(width / 2, height + 4, 7, 12);
  return canvas;
}

function drawKelp(variant: number): HTMLCanvasElement {
  const canvas = createCanvas(32, 84);
  const ctx = canvas.getContext('2d')!;
  const colors = ['#2f8a45', '#49a85a', '#1f6d38'];
  const color = colors[variant % colors.length];
  for (let i = 0; i < 8; i += 1) {
    const y = 78 - i * 9;
    const x = 16 + Math.sin(i * 0.9 + variant) * 7;
    fillEllipse(ctx, x, y, 5, 8, color);
    fillEllipse(ctx, x + (i % 2 === 0 ? 4 : -4), y + 2, 3, 5, '#8dcc6a');
  }
  return canvas;
}

function drawCoral(variant: number): HTMLCanvasElement {
  const canvas = createCanvas(36, 32);
  const ctx = canvas.getContext('2d')!;
  const colors = ['#e07a5f', '#b388eb', '#f2cc8f', '#81b29a'];
  const color = colors[variant % colors.length];
  outlinedEllipse(ctx, 18, 22, 8, 6, color);
  outlinedEllipse(ctx, 10, 14, 5, 7, color);
  outlinedEllipse(ctx, 24, 12, 5, 8, color);
  if (variant % 2 === 0) outlinedEllipse(ctx, 18, 10, 4, 5, color);
  return canvas;
}

function drawRock(wide: boolean): HTMLCanvasElement {
  const canvas = createCanvas(wide ? 48 : 28, 20);
  const ctx = canvas.getContext('2d')!;
  outlinedEllipse(ctx, canvas.width / 2, 12, canvas.width / 2 - 2, 7, wide ? '#6d6258' : '#514c55');
  return canvas;
}

function drawFish(id: string): HTMLCanvasElement {
  const canvas = createCanvas(80, 48);
  const ctx = canvas.getContext('2d')!;
  const body = (fill: string, rx = 18, ry = 10, cx = 30, cy = 24) => outlinedEllipse(ctx, cx, cy, rx, ry, fill);
  const tail = (color: string, x = 50, y = 24) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 16, y - 10);
    ctx.lineTo(x + 16, y + 10);
    ctx.fill();
  };
  switch (id) {
    case 'hering':
      body('#d5deea');
      body('#4a7eb5', 16, 8);
      tail('#3d6ea3');
      for (let i = 0; i < 4; i += 1) ctx.fillRect(20, 18 + i * 3, 22, 1);
      eye(ctx, 18, 22);
      break;
    case 'sandaal':
      outlinedEllipse(ctx, 34, 24, 24, 4, '#d9d3c4');
      tail('#b7b09f', 56, 24);
      eye(ctx, 14, 23, 2);
      break;
    case 'flunder':
      body('#c4a574', 22, 12, 34, 26);
      for (let i = 0; i < 5; i += 1) fillEllipse(ctx, 22 + i * 6, 22 + (i % 2) * 6, 2, 2, '#6b4a2a');
      eye(ctx, 18, 22);
      break;
    case 'barsch':
      body('#8d9a62');
      tail('#6d7a45');
      ctx.fillStyle = '#6d7a45';
      ctx.fillRect(28, 12, 3, 8);
      eye(ctx, 18, 22);
      break;
    case 'krabbe':
      outlinedEllipse(ctx, 40, 26, 12, 8, '#c4623a');
      outlinedEllipse(ctx, 24, 20, 6, 4, '#d97848');
      outlinedEllipse(ctx, 56, 20, 6, 4, '#d97848');
      ctx.strokeStyle = '#8a3d24';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(40, 28);
          ctx.lineTo(40 + side * (14 + i * 2), 34 + i * 2);
          ctx.stroke();
        }
      }
      eye(ctx, 36, 22, 2);
      eye(ctx, 44, 22, 2);
      break;
    case 'clown':
      body('#e36a2d', 16, 10);
      tail('#e36a2d', 46);
      ctx.fillStyle = '#f4f7fb';
      ctx.fillRect(24, 16, 4, 16);
      ctx.fillRect(34, 16, 4, 16);
      eye(ctx, 18, 22);
      break;
    case 'kaiser':
      body('#e2a23a', 16, 12);
      tail('#3a4f9a', 46);
      ctx.fillStyle = '#3a4f9a';
      ctx.fillRect(26, 14, 5, 20);
      eye(ctx, 16, 22);
      break;
    case 'kugel':
      outlinedEllipse(ctx, 34, 24, 16, 14, '#e6d3b0');
      tail('#c2ad88', 50, 24);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        fillEllipse(ctx, 34 + Math.cos(a) * 16, 24 + Math.sin(a) * 13, 2, 2, '#8a7048');
      }
      eye(ctx, 24, 22, 3);
      break;
    case 'krake':
      outlinedEllipse(ctx, 36, 18, 12, 10, '#8d4ea8');
      eye(ctx, 30, 16, 4);
      ctx.strokeStyle = '#6d3488';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(28 + i * 3, 26);
        ctx.quadraticCurveTo(18 + i * 8, 36, 16 + i * 9, 44);
        ctx.stroke();
      }
      break;
    case 'seepferd':
      outlinedEllipse(ctx, 34, 16, 6, 7, '#d7a441');
      outlinedEllipse(ctx, 32, 28, 5, 7, '#e0b454');
      ctx.fillStyle = '#d7a441';
      ctx.fillRect(30, 34, 4, 8);
      eye(ctx, 30, 14, 2);
      ctx.fillStyle = '#b8862e';
      ctx.fillRect(22, 16, 8, 2);
      break;
    case 'laterne':
      body('#163246', 16, 9);
      tail('#0e2434');
      eye(ctx, 18, 22);
      ctx.strokeStyle = '#9be7ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, 18);
      ctx.quadraticCurveTo(8, 8, 6, 6);
      ctx.stroke();
      fillEllipse(ctx, 6, 5, 3, 3, '#bff6ff');
      for (let i = 0; i < 4; i += 1) fillEllipse(ctx, 24 + i * 5, 22, 1.2, 1.2, '#7ee0ff');
      break;
    case 'viper':
      outlinedEllipse(ctx, 36, 26, 26, 6, '#3a2a22');
      tail('#2a1c16', 60, 26);
      ctx.fillStyle = '#f4f7fb';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(16 + i * 3, 28, 2, 5);
      eye(ctx, 14, 24, 2);
      break;
    case 'schlund':
      body('#3a322c', 18, 12);
      tail('#241c18', 50);
      ctx.fillStyle = '#1b1412';
      ctx.fillRect(12, 20, 14, 10);
      ctx.fillStyle = '#f4f7fb';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(14 + i * 3, 20, 2, 3);
      eye(ctx, 30, 18, 3);
      break;
    case 'glasmond':
      body('#d5e2ea', 16, 11);
      tail('#b7c9d4');
      for (let i = 0; i < 4; i += 1) fillEllipse(ctx, 24 + i * 5, 22 + (i % 2) * 4, 2, 2, '#7ee0ff');
      eye(ctx, 18, 22, 4);
      break;
    case 'augenkrake':
      outlinedEllipse(ctx, 40, 24, 12, 10, '#6a3d86');
      eye(ctx, 36, 24, 5);
      for (const [x, y] of [
        [24, 12],
        [52, 10],
        [58, 22],
        [22, 28],
      ] as const) {
        ctx.strokeStyle = '#c9b4e0';
        ctx.beginPath();
        ctx.moveTo(40, 22);
        ctx.lineTo(x, y);
        ctx.stroke();
        eye(ctx, x, y, 3);
      }
      ctx.strokeStyle = '#4e2a66';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(34 + i * 3, 32);
        ctx.lineTo(30 + i * 5, 44);
        ctx.stroke();
      }
      break;
    default:
      body('#9bb');
      eye(ctx, 18, 22);
  }
  return canvas;
}
