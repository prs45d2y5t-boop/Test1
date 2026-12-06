import { VIEW_W, WATERLINE } from '../data/zones';

export function isNight(minutes: number): boolean {
  const m = normalize(minutes);
  return m >= 20 * 60 || m < 5 * 60;
}

export function formatClock(minutes: number): string {
  const m = normalize(minutes);
  const h = Math.floor(m / 60);
  const min = Math.floor(m % 60);
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function dayPhase(minutes: number): string {
  const m = normalize(minutes);
  if (m < 5 * 60 || m >= 20 * 60) return 'Nacht';
  if (m < 10 * 60) return 'Morgen';
  if (m < 17 * 60) return 'Tag';
  return 'Abend';
}

export interface SkySample {
  top: number;
  horizon: number;
  seaTop: number;
  seaDeep: number;
  fog: number;
  night: number;
}

interface SkyKey {
  m: number;
  top: string;
  hor: string;
  sea: string;
  deep: string;
  fog: number;
}

const KEYS: SkyKey[] = [
  { m: 0, top: '#070c18', hor: '#1a4060', sea: '#14586c', deep: '#071820', fog: 0.4 },
  { m: 300, top: '#161c34', hor: '#3a4c68', sea: '#103e54', deep: '#081820', fog: 0.26 },
  { m: 360, top: '#f2a06a', hor: '#ffe0b0', sea: '#1d7eaa', deep: '#0c4870', fog: 0.05 },
  { m: 430, top: '#4ea6e4', hor: '#fff0c8', sea: '#1c92c8', deep: '#0d4f86', fog: 0 },
  { m: 960, top: '#3f98dc', hor: '#fff3d4', sea: '#1788c0', deep: '#0c4a80', fog: 0 },
  { m: 1080, top: '#e88858', hor: '#ffc898', sea: '#166898', deep: '#0a3858', fog: 0.05 },
  { m: 1200, top: '#10182c', hor: '#243a58', sea: '#124858', deep: '#071820', fog: 0.24 },
  { m: 1320, top: '#070c18', hor: '#1a4060', sea: '#14586c', deep: '#071820', fog: 0.38 },
  { m: 1440, top: '#070c18', hor: '#1a4060', sea: '#14586c', deep: '#071820', fog: 0.4 },
];

export function sampleSky(minutes: number): SkySample {
  const m = normalize(minutes);
  let index = 0;
  while (index < KEYS.length - 2 && KEYS[index + 1].m <= m) index += 1;
  const a = KEYS[index];
  const b = KEYS[index + 1];
  const t = b.m === a.m ? 0 : (m - a.m) / (b.m - a.m);
  let night = 0;
  if (isNight(m)) night = 1;
  else if (m >= 18 * 60) night = (m - 18 * 60) / 120;
  else if (m < 6 * 60) night = (6 * 60 - m) / 60;
  return {
    top: mix(a.top, b.top, t),
    horizon: mix(a.hor, b.hor, t),
    seaTop: mix(a.sea, b.sea, t),
    seaDeep: mix(a.deep, b.deep, t),
    fog: a.fog + (b.fog - a.fog) * t,
    night: Math.max(0, Math.min(1, night)),
  };
}

export function sunSpot(minutes: number): { x: number; y: number; alpha: number } {
  const m = normalize(minutes);
  const t = (m - 6 * 60) / (12 * 60);
  if (t <= 0 || t >= 1) return { x: 180, y: WATERLINE, alpha: 0 };
  return {
    x: 140 + t * (VIEW_W - 280),
    y: WATERLINE - 40 - Math.sin(t * Math.PI) * 190,
    alpha: t < 0.08 || t > 0.92 ? 0.45 : 1,
  };
}

export function moonSpot(minutes: number): { x: number; y: number; alpha: number } {
  const m = normalize(minutes);
  let t = -1;
  if (m >= 18 * 60) t = (m - 18 * 60) / (12 * 60);
  else if (m < 6 * 60) t = (m + 6 * 60) / (12 * 60);
  if (t < 0 || t > 1) return { x: 200, y: 80, alpha: 0 };
  return {
    x: 180 + t * (VIEW_W - 360),
    y: 78 + (1 - Math.sin(t * Math.PI)) * 70,
    alpha: 0.95,
  };
}

function normalize(minutes: number): number {
  return ((minutes % 1440) + 1440) % 1440;
}

function mix(a: string, b: string, t: number): number {
  const ca = rgb(a);
  const cb = rgb(b);
  const c = ca.map((channel, i) => Math.round(channel + (cb[i] - channel) * t));
  return (c[0] << 16) | (c[1] << 8) | c[2];
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
