export interface Tone {
  outline: string;
  shadow: string;
  mid: string;
  light: string;
  belly?: string;
}

/** Small nearest-neighbor canvas. One unit is one texel; Phaser scales it up. */
export class Pix {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas nicht verfügbar');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  dot(x: number, y: number, color: string): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.w || py >= this.h) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(px, py, 1, 1);
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  hline(x: number, y: number, w: number, color: string): void {
    this.rect(x, y, w, 1, color);
  }

  vline(x: number, y: number, h: number, color: string): void {
    this.rect(x, y, 1, h, color);
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string): void {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const tx = Math.round(x1);
    const ty = Math.round(y1);
    const dx = Math.abs(tx - x);
    const dy = Math.abs(ty - y);
    const sx = x < tx ? 1 : -1;
    const sy = y < ty ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      this.dot(x, y, color);
      if (x === tx && y === ty) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  poly(points: Array<[number, number]>, color: string): void {
    if (points.length < 3) return;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const point of points) {
      minY = Math.min(minY, point[1]);
      maxY = Math.max(maxY, point[1]);
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    for (let y = y0; y <= y1; y += 1) {
      const xs: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const cross = (a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y);
        if (!cross) continue;
        const t = (y + 0.5 - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const from = Math.max(0, Math.floor(xs[i]));
        const to = Math.min(this.w - 1, Math.ceil(xs[i + 1]));
        for (let x = from; x <= to; x += 1) this.dot(x, y, color);
      }
    }
  }

  strokePoly(points: Array<[number, number]>, color: string): void {
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      this.line(a[0], a[1], b[0], b[1], color);
    }
  }

  disc(cx: number, cy: number, rx: number, ry: number, color: string): void {
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.dot(x, y, color);
      }
    }
  }

  /** Shaded ellipse. Light comes from the upper left, with a faint scale dither. */
  blob(cx: number, cy: number, rx: number, ry: number, tone: Tone): void {
    this.disc(cx, cy, rx + 0.85, ry + 0.85, tone.outline);
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        const light = -0.62 * nx - 0.78 * ny;
        let color = tone.mid;
        if (tone.belly && ny > 0.2) color = tone.belly;
        if (light > 0.36) color = tone.light;
        else if (light < -0.2) color = tone.shadow;
        else if ((x + y) % 2 === 0 && light > 0.05) color = tone.light;
        this.dot(x, y, color);
      }
    }
  }

  eye(x: number, y: number, r: number, iris = '#1c140e'): void {
    this.blob(x, y, r, r, { outline: '#1a120e', shadow: '#c5ced6', mid: '#f4f7fb', light: '#ffffff' });
    this.disc(x + r * 0.2, y + r * 0.1, Math.max(0.7, r * 0.42), Math.max(0.7, r * 0.42), iris);
    this.dot(x - r * 0.32, y - r * 0.34, '#ffffff');
  }

  /** Vertical stripe clipped to an ellipse, for bands and masks. */
  column(cx: number, cy: number, rx: number, ry: number, xStart: number, width: number, color: string): void {
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = Math.floor(xStart); x < xStart + width; x += 1) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 0.86) this.dot(x, y, color);
      }
    }
  }

  spots(cx: number, cy: number, rx: number, ry: number, color: string, count: number, seed: number): void {
    let state = seed || 1;
    const next = () => {
      state = (state * 16807 + 13) % 2147483647;
      return state / 2147483647;
    };
    for (let i = 0; i < count; i += 1) {
      const px = cx + (next() - 0.5) * rx * 1.6;
      const py = cy + (next() - 0.5) * ry * 1.5;
      const nx = (px - cx) / rx;
      const ny = (py - cy) / ry;
      if (nx * nx + ny * ny > 0.62) continue;
      this.disc(px, py, 0.9 + next() * 0.8, 0.8 + next() * 0.5, color);
    }
  }

  quad(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, color: string, radius = 1.2): void {
    const steps = 16;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      this.disc(x, y, radius, radius, color);
    }
  }

  /** Trim transparent margins so UI icons fill their frame. World scale is per texel, so size stays. */
  crop(pad = 1): HTMLCanvasElement {
    const image = this.ctx.getImageData(0, 0, this.w, this.h);
    const data = image.data;
    let minX = this.w;
    let minY = this.h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        if (data[(y * this.w + x) * 4 + 3] <= 24) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < 0) return this.canvas;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(this.w - 1, maxX + pad);
    maxY = Math.min(this.h - 1, maxY + pad);
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return this.canvas;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, minX, minY, width, height, 0, 0, width, height);
    return canvas;
  }

  /** Recolor texels that are already opaque. The snapshot ignores writes from this pass. */
  paintMasked(fn: (x: number, y: number) => string | null): void {
    const image = this.ctx.getImageData(0, 0, this.w, this.h);
    const data = image.data;
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        if (data[(y * this.w + x) * 4 + 3] < 40) continue;
        const color = fn(x, y);
        if (color) this.dot(x, y, color);
      }
    }
  }
}
