import type { SfxName } from '../core/types';
import dayUrl from '../assets/audio/day.wav';
import nightUrl from '../assets/audio/night.wav';
import tensionUrl from '../assets/audio/tension.wav';
import castUrl from '../assets/audio/cast.wav';
import biteUrl from '../assets/audio/bite.wav';
import catchUrl from '../assets/audio/catch.wav';
import escapeUrl from '../assets/audio/escape.wav';
import sellUrl from '../assets/audio/sell.wav';
import buyUrl from '../assets/audio/buy.wav';
import bumpUrl from '../assets/audio/bump.wav';
import nightStingUrl from '../assets/audio/night-sting.wav';
import harborUrl from '../assets/audio/harbor.wav';
import splashUrl from '../assets/audio/splash.wav';
import heartUrl from '../assets/audio/heart.wav';
import tickUrl from '../assets/audio/tick.wav';
import uiUrl from '../assets/audio/ui.wav';

const SETTINGS = 'tiefenfang-settings';

// The files are normalized hot. These gains keep the bed under the German UI
// and the reel minigame, while the effects still read as events.
const DAY_LEVEL = 0.34;
const NIGHT_LEVEL = 0.3;
const HARBOR_DUCK = 0.66;

const SFX_URL: Record<SfxName, string> = {
  cast: castUrl,
  bite: biteUrl,
  catch: catchUrl,
  escape: escapeUrl,
  sell: sellUrl,
  buy: buyUrl,
  bump: bumpUrl,
  night: nightStingUrl,
  harbor: harborUrl,
  splash: splashUrl,
  heart: heartUrl,
  tick: tickUrl,
  ui: uiUrl,
};

const SFX_GAIN: Record<SfxName, number> = {
  cast: 0.42,
  bite: 0.4,
  catch: 0.36,
  escape: 0.32,
  sell: 0.34,
  buy: 0.3,
  bump: 0.42,
  night: 0.34,
  harbor: 0.24,
  splash: 0.32,
  heart: 0.4,
  tick: 0.13,
  ui: 0.2,
};

const MUSIC_URL = { day: dayUrl, night: nightUrl, tension: tensionUrl };

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function decodeBuffer(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    try {
      const result = ctx.decodeAudioData(data.slice(0), resolve, reject);
      if (result && typeof result.then === 'function') result.then(resolve, reject);
    } catch (error) {
      reject(error);
    }
  });
}

class AudioBus {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private dayGain: GainNode | null = null;
  private nightGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private music = new Map<string, AudioBuffer>();
  private sfx = new Map<SfxName, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private unlocked = false;
  private pending: SfxName[] = [];
  private mood = { night: 0, harbor: false, tension: 0 };
  private appliedNight = -1;
  private appliedTension = -1;
  private appliedHarbor = false;
  private appliedMuted = false;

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
    this.appliedNight = -1;
    this.applyMood();
    try {
      localStorage.setItem(SETTINGS, JSON.stringify({ muted: this.muted }));
    } catch {
      /* ignore */
    }
    return this.muted;
  }

  private gesture = false;

  /** Arm audio from a tap or key, then create the context inside that gesture. */
  unlockFromGesture(): void {
    this.gesture = true;
    this.ensure();
  }

  /** Create and resume the context. No-op until the first tap or key. */
  ensure(): void {
    if (!this.gesture) return;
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
    if (!this.unlocked) {
      this.unlocked = true;
      // A silent buffer in the gesture is what lets iPad Safari play later.
      const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      try {
        source.start(0);
      } catch {
        /* already running */
      }
    }
    if (!this.loading) this.loading = this.load();
  }

  play(name: SfxName): void {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    if (!this.sfx.has(name) || !this.master) {
      if (this.pending.length < 4) this.pending.push(name);
      return;
    }
    this.spawn(name);
  }

  setMood(night: number, harbor: boolean, tension = 0): void {
    this.mood.night = clamp01(night);
    this.mood.harbor = harbor;
    this.mood.tension = clamp01(tension);
    this.applyMood();
  }

  private async load(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      const musicJobs = Object.entries(MUSIC_URL).map(async ([name, url]) => {
        const buffer = await this.fetchBuffer(ctx, url);
        return [name, buffer] as const;
      });
      const sfxJobs = (Object.entries(SFX_URL) as [SfxName, string][]).map(async ([name, url]) => {
        const buffer = await this.fetchBuffer(ctx, url);
        return [name, buffer] as const;
      });
      const [music, sfx] = await Promise.all([Promise.all(musicJobs), Promise.all(sfxJobs)]);
      if (this.ctx !== ctx) return;
      for (const [name, buffer] of music) this.music.set(name, buffer);
      for (const [name, buffer] of sfx) this.sfx.set(name, buffer);
      this.startMusic();
    } catch (error) {
      console.warn('Tiefenfang audio failed to load', error);
    }
  }

  private async fetchBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`audio ${response.status}`);
    return decodeBuffer(ctx, await response.arrayBuffer());
  }

  private startMusic(): void {
    const ctx = this.ctx;
    const day = this.music.get('day');
    const night = this.music.get('night');
    const tension = this.music.get('tension');
    if (!ctx || !day || !night || !tension || this.master) return;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 8200;
    const musicBus = ctx.createGain();
    musicBus.connect(this.filter);
    this.filter.connect(this.master);
    this.master.connect(ctx.destination);
    this.dayGain = this.loop(day, musicBus);
    this.nightGain = this.loop(night, musicBus);
    this.tensionGain = this.loop(tension, musicBus);
    this.appliedNight = -1;
    this.applyMood();
    this.flush();
  }

  private loop(buffer: AudioBuffer, bus: GainNode): GainNode {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(bus);
    source.start();
    return gain;
  }

  private flush(): void {
    const queued = this.pending.splice(0, this.pending.length);
    if (this.muted) return;
    for (const name of queued) this.spawn(name);
  }

  private spawn(name: SfxName): void {
    const ctx = this.ctx;
    const buffer = this.sfx.get(name);
    const master = this.master;
    if (!ctx || !buffer || !master) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = SFX_GAIN[name];
    source.connect(gain);
    gain.connect(master);
    source.start();
  }

  private applyMood(): void {
    if (!this.dayGain || !this.nightGain || !this.tensionGain || !this.master || !this.filter || !this.ctx) return;
    const { night, harbor, tension } = this.mood;
    if (
      Math.abs(night - this.appliedNight) < 0.004
      && Math.abs(tension - this.appliedTension) < 0.012
      && harbor === this.appliedHarbor
      && this.muted === this.appliedMuted
    ) {
      return;
    }
    this.appliedNight = night;
    this.appliedTension = tension;
    this.appliedHarbor = harbor;
    this.appliedMuted = this.muted;
    const now = this.ctx.currentTime;
    const duck = harbor ? HARBOR_DUCK : 1;
    const ease = 1 - tension * night * 0.12;
    this.dayGain.gain.setTargetAtTime((1 - night) * duck * ease * DAY_LEVEL, now, 0.7);
    this.nightGain.gain.setTargetAtTime(night * duck * ease * NIGHT_LEVEL, now, 0.7);
    const bed = harbor ? 0 : night * (0.045 + tension * 0.18);
    this.tensionGain.gain.setTargetAtTime(bed, now, 0.45);
    const open = 8200 - night * 3600;
    this.filter.frequency.setTargetAtTime(harbor ? Math.min(open, 2800) : open, now, 0.6);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, now, this.muted ? 0.04 : 0.12);
  }
}

export const audio = new AudioBus();

if (typeof window !== 'undefined') {
  const unlock = (): void => audio.unlockFromGesture();
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true });
  window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  window.addEventListener('touchend', unlock, { capture: true, passive: true });
}
