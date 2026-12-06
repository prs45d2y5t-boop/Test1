export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas nicht verfügbar');
  ctx.imageSmoothingEnabled = false;
  return canvas;
}

export function fillEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y += 1) {
    const ny = ry === 0 ? 0 : (y + 0.5 - cy) / ry;
    if (ny * ny > 1) continue;
    const w = rx * Math.sqrt(Math.max(0, 1 - ny * ny));
    const x0 = Math.round(cx - w);
    const x1 = Math.round(cx + w);
    ctx.fillRect(x0, y, Math.max(1, x1 - x0), 1);
  }
}

export function eye(ctx: CanvasRenderingContext2D, x: number, y: number, r = 3): void {
  fillEllipse(ctx, x, y, r, r, '#f4f7fb');
  fillEllipse(ctx, x + 1, y, Math.max(1, r * 0.45), Math.max(1, r * 0.45), '#1b1a17');
}

export function outlinedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  outline = '#1b242c',
): void {
  fillEllipse(ctx, cx, cy, rx + 1.2, ry + 1.2, outline);
  fillEllipse(ctx, cx, cy, rx, ry, fill);
}
