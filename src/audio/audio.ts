import type { SfxName } from '../core/types';

const SETTINGS = 'tiefenfang-settings';

class AudioBus {
  muted = false;
  private ctx: AudioContext | null = null;
  private ambience: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private drone: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private started = false;

  constructor() {
    try {
      const raw = localStorage.getItem(SETTINGS);
      if (raw) this.muted = Boolean((JSON.parse(raw) as { muted?: boolean }).muted);
    } catch {
      this.muted = false;
    }
  }

  toggle(): boolean {
    this.muted = !this.muted;
    this.applyMute();
    try {
      localStorage.setItem(SETTINGS, JSON.stringify({ muted: this.muted }));
    } catch {
      /* ignore */
    }
    return this.muted;
  }

  ensure(): void {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!this.ctx) {
      try {
        this.ctx = new Ctx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    if (!this.started) this.startAmbience();
  }

  play(name: SfxName): void {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    switch (name) {
      case 'cast':
        this.noise(0.18, 0.05, 900, 240);
        break;
      case 'bite':
        this.tone(now, 880, 0.08, 'square', 0.05);
        this.tone(now + 0.09, 1320, 0.1, 'square', 0.05);
        break;
      case 'catch':
        [523, 659, 784, 1046].forEach((freq, i) => this.tone(now + i * 0.08, freq, 0.18, 'triangle', 0.06));
        break;
      case 'escape':
        this.tone(now, 320, 0.22, 'sawtooth', 0.04, 90);
        break;
      case 'sell':
        [988, 1318, 1568].forEach((freq, i) => this.tone(now + i * 0.07, freq, 0.12, 'square', 0.04));
        break;
      case 'buy':
        this.tone(now, 440, 0.12, 'triangle', 0.05);
        this.tone(now + 0.1, 660, 0.16, 'triangle', 0.05);
        break;
      case 'bump':
        this.noise(0.28, 0.08, 180, 80);
        this.tone(now, 70, 0.3, 'sine', 0.07);
        break;
      case 'night':
        this.tone(now, 196, 0.6, 'sine', 0.04);
        this.tone(now + 0.2, 146, 0.8, 'sine', 0.03);
        break;
      case 'harbor':
        this.tone(now, 523, 0.4, 'sine', 0.04);
        this.tone(now + 0.18, 392, 0.5, 'sine', 0.03);
        break;
      case 'splash':
        this.noise(0.2, 0.05, 1200, 400);
        break;
      case 'heart':
        this.tone(now, 58, 0.12, 'sine', 0.05);
        break;
      case 'tick':
        this.tone(now, 220, 0.04, 'square', 0.02);
        break;
      default:
        break;
    }
  }

  setMood(night: number, harbor: boolean): void {
    if (!this.filter || !this.ambience || !this.droneGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freq = harbor ? 700 : 420 - night * 220;
    this.filter.frequency.setTargetAtTime(freq, now, 0.4);
    const gain = this.muted ? 0 : harbor ? 0.018 : 0.03;
    this.ambience.gain.setTargetAtTime(gain, now, 0.3);
    this.droneGain.gain.setTargetAtTime(this.muted ? 0 : night * 0.02, now, 0.4);
  }

  private startAmbience(): void {
    if (!this.ctx || this.started) return;
    this.started = true;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 480;
    this.ambience = ctx.createGain();
    this.ambience.gain.value = this.muted ? 0 : 0.028;
    source.connect(this.filter);
    this.filter.connect(this.ambience);
    this.ambience.connect(ctx.destination);
    source.start();
    this.drone = ctx.createOscillator();
    this.drone.type = 'sine';
    this.drone.frequency.value = 55;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    this.drone.connect(this.droneGain);
    this.droneGain.connect(ctx.destination);
    this.drone.start();
  }

  private applyMute(): void {
    if (!this.ambience || !this.droneGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.ambience.gain.setTargetAtTime(0, now, 0.05);
      this.droneGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  private tone(when: number, freq: number, dur: number, type: OscillatorType, volume: number, slideTo?: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), when + dur);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private noise(dur: number, volume: number, from: number, to: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), ctx.currentTime + dur);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }
}

export const audio = new AudioBus();
