import Phaser from 'phaser';
import { buildSpriteCanvases } from '../art/sprites';
import { audio } from '../audio/audio';
import { keys } from '../input/input';
import { activeSession, type Session } from '../session/session';
import { syncUi, uiEvent } from '../ui/ui';
import { REEF_GATE, SUNKEN_LIGHT, TRENCH_GATE, VIEW_H, VIEW_W, WATERLINE, WORLD_WIDTH, depthToY, yToDepth } from '../data/zones';
import { isNight, moonSpot, sampleSky, sunSpot } from '../time/clock';
import { decorList } from '../world/decor';
import type { AmbientFish } from '../world/ambient';

interface Mote {
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  r: number;
}

interface Drifter {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  baseY: number;
}

export class SeaScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.Graphics;
  private sea!: Phaser.GameObjects.Graphics;
  private fog!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.Graphics;
  private rays!: Phaser.GameObjects.Graphics;
  private caustics!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Graphics;
  private keel!: Phaser.GameObjects.Graphics;
  private line!: Phaser.GameObjects.Graphics;
  private fx!: Phaser.GameObjects.Graphics;
  private boat!: Phaser.GameObjects.Image;
  private boatNight!: Phaser.GameObjects.Image;
  private reflection!: Phaser.GameObjects.Image;
  private lamp!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Arc;
  private diverSprite!: Phaser.GameObjects.Image;
  private hookFish!: Phaser.GameObjects.Image;
  private orbs!: Phaser.GameObjects.Graphics;
  private sunkenLight!: Phaser.GameObjects.Graphics;
  private stars: Phaser.GameObjects.Image[] = [];
  private clouds: Drifter[] = [];
  private gulls: Drifter[] = [];
  private mists: Drifter[] = [];
  private bubbles: { sprite: Phaser.GameObjects.Image; speed: number }[] = [];
  private kelp: Phaser.GameObjects.Image[] = [];
  private coldProps: Phaser.GameObjects.Image[] = [];
  private fishSprites = new Map<number, Phaser.GameObjects.Image>();
  private signReef!: Phaser.GameObjects.Text;
  private signTrench!: Phaser.GameObjects.Text;
  private camX = 0;
  private motes: Mote[] = [];
  private tickAcc = 0;

  constructor() {
    super('sea');
  }

  create(): void {
    ensureTextures(this);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, VIEW_H);
    this.cameras.main.roundPixels = true;
    this.sky = this.add.graphics().setScrollFactor(0).setDepth(0);
    this.sea = this.add.graphics().setScrollFactor(0).setDepth(1);
    this.drawTerrain();
    for (const item of decorList()) {
      const sprite = this.add.image(item.x, item.y, item.key).setOrigin(0.5, item.originY).setScale(item.scale).setDepth(item.depth);
      if (item.flip) sprite.setFlipX(true);
      if (item.sway) this.kelp.push(sprite);
      if (item.key.startsWith('kelp') || item.key.startsWith('coral') || item.key.startsWith('rock')) this.coldProps.push(sprite);
    }
    this.signReef = this.add.text(REEF_GATE - 20, WATERLINE - 78, '', signStyle()).setOrigin(0.5).setDepth(20);
    this.signTrench = this.add.text(TRENCH_GATE - 20, WATERLINE - 78, '', signStyle()).setOrigin(0.5).setDepth(20);
    this.add.text(1180, WATERLINE - 78, 'Steg', signStyle()).setOrigin(0.5).setDepth(20);
    this.boat = this.add.image(1180, WATERLINE, 'boat').setOrigin(0.5, 0.7).setScale(2).setDepth(50);
    this.boatNight = this.add.image(1180, WATERLINE, 'boat-night').setOrigin(0.5, 0.7).setScale(2).setDepth(51);
    this.reflection = this.add.image(1180, WATERLINE, 'boat').setOrigin(0.5, 0.22).setScale(2, 1.35).setFlipY(true).setDepth(45).setAlpha(0.18);
    this.keel = this.add.graphics().setDepth(44);
    this.lamp = this.add.image(0, 0, 'lamp').setScale(2).setDepth(52);
    this.glow = this.add.circle(0, 0, 78, 0xffb347, 0.18).setDepth(49).setBlendMode(Phaser.BlendModes.ADD);
    this.diverSprite = this.add.image(0, 0, 'diver').setScale(3).setDepth(45).setVisible(false);
    this.hookFish = this.add.image(0, 0, 'fish-hering').setScale(1.35).setDepth(55).setVisible(false);
    this.line = this.add.graphics().setDepth(54);
    this.caustics = this.add.graphics().setDepth(9);
    this.rays = this.add.graphics().setScrollFactor(0).setDepth(10);
    this.sparks = this.add.graphics().setDepth(11);
    this.waves = this.add.graphics().setDepth(70);
    this.fx = this.add.graphics().setDepth(80);
    this.fog = this.add.graphics().setScrollFactor(0).setDepth(120);
    this.sunkenLight = this.add.graphics().setDepth(130).setBlendMode(Phaser.BlendModes.ADD);
    this.orbs = this.add.graphics().setScrollFactor(0).setDepth(0);
    for (let i = 0; i < 48; i += 1) {
      this.stars.push(
        this.add
          .image(Math.random() * VIEW_W, 8 + Math.random() * 150, 'star')
          .setScrollFactor(0)
          .setDepth(0)
          .setScale(0.7 + Math.random() * 1.1)
          .setTint(i % 5 === 0 ? 0xd6f6ff : 0xfff8ea),
      );
    }
    for (let i = 0; i < 6; i += 1) {
      const sprite = this.add
        .image(120 + i * 230, 28 + (i % 3) * 26, i % 2 === 0 ? 'cloud' : 'cloud-b')
        .setScrollFactor(0)
        .setDepth(0)
        .setScale(1.55)
        .setAlpha(0.94);
      this.clouds.push({ sprite, speed: 6 + i * 2.4, baseY: sprite.y });
    }
    for (let i = 0; i < 4; i += 1) {
      const baseY = 48 + (i % 3) * 22;
      const sprite = this.add.image(200 + i * 320, baseY, 'gull').setScrollFactor(0).setDepth(0).setScale(2);
      this.gulls.push({ sprite, speed: 18 + i * 6, baseY });
    }
    for (let i = 0; i < 3; i += 1) {
      const sprite = this.add
        .image(160 + i * 420, WATERLINE - 18, 'cloud-b')
        .setScrollFactor(0)
        .setDepth(47)
        .setScale(2.4, 1.1)
        .setTint(0xc5d5de);
      this.mists.push({ sprite, speed: 10 + i * 4, baseY: WATERLINE - 24 - i * 8 });
    }
    for (let i = 0; i < 18; i += 1) {
      const sprite = this.add
        .image(200 + ((i * 337) % (WORLD_WIDTH - 400)), WATERLINE + 40 + ((i * 97) % 380), 'bubble')
        .setDepth(11)
        .setScale(0.8 + (i % 4) * 0.35)
        .setAlpha(0.65);
      this.bubbles.push({ sprite, speed: 12 + (i % 5) * 4 });
    }
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onPointer(pointer));
  }

  update(_time: number, delta: number): void {
    const session = activeSession;
    if (!session) return;
    const dt = Math.min(0.05, delta / 1000);
    session.update(dt);
    syncUi(session);
    for (const event of session.drain()) {
      uiEvent(event);
      if (event.type === 'sfx' && event.name) audio.play(event.name);
      if (event.type === 'shake' && event.ms) this.cameras.main.shake(event.ms, 0.0045);
      if (event.type === 'splash' && event.x !== undefined && event.y !== undefined) this.splash(event.x, event.y);
      if (event.type === 'banner') this.splash(session.state.boatX, WATERLINE + 10);
    }
    this.drawWorld(session, dt);
    const skyNow = sampleSky(session.state.minutes);
    audio.setMood(skyNow.night, session.state.boatX < 1450, session.state.panic / 100);
    if (session.fishing.phase === 'reeling' && (keys.holding || keys.spaceDown)) {
      this.tickAcc += dt;
      if (this.tickAcc > 0.16) {
        this.tickAcc = 0;
        audio.play('tick');
      }
    }
  }

  private onPointer(pointer: Phaser.Input.Pointer): void {
    const session = activeSession;
    if (!session || session.modal || session.diver) return;
    if (session.fishing.phase === 'reeling') {
      keys.holding = true;
      return;
    }
    if (session.fishing.phase === 'bite') {
      keys.actionQueued = true;
      keys.holding = true;
      return;
    }
    if (session.fishing.phase === 'idle' && pointer.worldY > WATERLINE + 12) {
      session.setBandFromDepth(yToDepth(pointer.worldY));
      keys.actionQueued = true;
    }
  }

  private drawWorld(session: Session, dt: number): void {
    const sky = sampleSky(session.state.minutes);
    this.paintBands(this.sky, 0, WATERLINE, sky.top, sky.horizon);
    this.paintBands(this.sea, WATERLINE, VIEW_H - WATERLINE, sky.seaTop, sky.seaDeep);
    const sun = sunSpot(session.state.minutes);
    const moon = moonSpot(session.state.minutes);
    this.paintOrbs(sun, moon);
    this.stars.forEach((star, index) => {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(session.time * 1.4 + index * 1.7));
      star.setAlpha(sky.night * twinkle);
    });
    for (const cloud of this.clouds) {
      cloud.sprite.x -= cloud.speed * dt;
      if (cloud.sprite.x < -140) cloud.sprite.x = VIEW_W + 120;
      cloud.sprite.setAlpha(0.96 - sky.night * 0.62);
      cloud.sprite.setTint(sky.night > 0.45 ? 0x9aabba : 0xffffff);
    }
    for (const gull of this.gulls) {
      gull.sprite.x += gull.speed * dt;
      if (gull.sprite.x > VIEW_W + 40) gull.sprite.x = -40;
      gull.sprite.y = gull.baseY + Math.sin(session.time * 1.6 + gull.baseY) * 4;
      gull.sprite.setAlpha(1 - sky.night);
    }
    for (const mist of this.mists) {
      mist.sprite.x -= mist.speed * dt;
      if (mist.sprite.x < -180) mist.sprite.x = VIEW_W + 160;
      mist.sprite.setAlpha(Math.min(0.55, sky.fog * 0.9 + sky.night * 0.12));
    }
    const focus = session.diver?.x ?? session.state.boatX + 70;
    const target = Phaser.Math.Clamp(focus - VIEW_W * 0.42, 0, WORLD_WIDTH - VIEW_W);
    this.camX += (target - this.camX) * Math.min(1, dt * 3.2);
    this.cameras.main.scrollX = this.camX;

    const bob = Math.sin(session.time * 1.7) * 2.4;
    const boatX = session.state.boatX;
    const boatY = WATERLINE + bob;
    this.boat.setPosition(boatX, boatY);
    this.boatNight.setPosition(boatX, boatY);
    const tilt = Phaser.Math.Clamp(session.boatVx / 900, -0.08, 0.08);
    this.boat.rotation = tilt;
    this.boatNight.rotation = tilt;
    const nightBoat = Math.max(0, Math.min(1, (sky.night - 0.28) / 0.5));
    this.boatNight.setAlpha(nightBoat);
    this.reflection.setTexture(nightBoat > 0.6 ? 'boat-night' : 'boat');
    this.reflection.setPosition(boatX, WATERLINE + 8 + bob * 0.25);
    this.reflection.rotation = -tilt * 0.6;
    this.reflection.setAlpha(0.1 + (1 - sky.night) * 0.1);
    this.keel.clear();
    this.keel.fillStyle(sky.night > 0.5 ? 0x041820 : 0x083048, 0.28);
    this.keel.fillEllipse(boatX, WATERLINE + 12 + bob * 0.2, 150, 16);

    const showLamp = session.state.upgrades.lantern > 0;
    this.lamp.setVisible(showLamp);
    this.glow.setVisible(showLamp && sky.night > 0.2);
    this.lamp.setPosition(boatX - 46, WATERLINE - 58 + bob);
    this.glow.setPosition(boatX - 46, WATERLINE - 46 + bob);
    this.glow.setAlpha(0.1 + sky.night * 0.28);

    if (session.diver) {
      this.diverSprite.setVisible(true);
      this.diverSprite.setPosition(session.diver.x, session.diver.y);
      this.diverSprite.setFlipX(session.diver.vx > 0);
    } else this.diverSprite.setVisible(false);

    const cold = lerpColor(0xffffff, 0x6a8496, Math.min(1, sky.night * 0.9));
    for (const prop of this.coldProps) prop.setTint(cold);
    this.syncFish(session.ambient, sky.night);
    for (const kelp of this.kelp) kelp.rotation = Math.sin(session.time * 1.3 + kelp.x * 0.01) * 0.06;
    this.driftBubbles(dt, sky.night);

    this.signReef.setText(session.state.upgrades.engine < 1 ? 'Riff\nMotor nötig' : 'Riff');
    this.signTrench.setText(session.state.upgrades.engine < 1 || session.state.upgrades.line < 2 ? 'Rinne\nnoch zu' : 'Rinne');

    this.drawLine(session);
    this.drawCaustics(session.time, sky.night);
    this.drawRays(sun.alpha, sun.x);
    this.drawSparks(session.time, sky.night);
    this.drawWaves(session.time, sky.night, moon);
    this.drawFog(sky.fog + session.state.panic * 0.0035, sky.night);
    this.drawSunkenLight(session.time, isNight(session.state.minutes) ? sky.night : 0);
    this.drawMotes(dt);
  }

  private paintOrbs(
    sun: { x: number; y: number; alpha: number },
    moon: { x: number; y: number; alpha: number },
  ): void {
    this.orbs.clear();
    if (sun.alpha > 0) {
      this.orbs.fillStyle(0xfff1c2, sun.alpha * 0.2);
      this.orbs.fillCircle(sun.x, sun.y, 74);
      this.orbs.fillStyle(0xffd56a, sun.alpha * 0.95);
      this.orbs.fillCircle(sun.x, sun.y, 24);
      this.orbs.fillStyle(0xfff6d2, sun.alpha);
      this.orbs.fillCircle(sun.x, sun.y, 12);
    }
    if (moon.alpha > 0) {
      this.orbs.fillStyle(0xb7cfe6, moon.alpha * 0.22);
      this.orbs.fillCircle(moon.x, moon.y, 46);
      this.orbs.fillStyle(0xf7f6f1, moon.alpha);
      this.orbs.fillCircle(moon.x, moon.y, 15);
      this.orbs.fillStyle(0xd5dde8, moon.alpha * 0.9);
      this.orbs.fillCircle(moon.x - 5, moon.y - 3, 4);
      this.orbs.fillStyle(0xc9d4e2, moon.alpha * 0.7);
      this.orbs.fillCircle(moon.x + 4, moon.y + 3, 2.4);
    }
  }

  private driftBubbles(dt: number, night: number): void {
    for (const bubble of this.bubbles) {
      bubble.sprite.y -= bubble.speed * dt;
      bubble.sprite.x += Math.sin(bubble.sprite.y * 0.04) * 0.15;
      if (bubble.sprite.y < WATERLINE + 8) {
        bubble.sprite.y = VIEW_H - 16;
        bubble.sprite.x = this.camX + Math.random() * VIEW_W;
      }
      bubble.sprite.setAlpha(night > 0.55 ? 0.28 : 0.7);
    }
  }

  private syncFish(fish: AmbientFish[], night: number): void {
    const seen = new Set<number>();
    for (const entry of fish) {
      seen.add(entry.id);
      let sprite = this.fishSprites.get(entry.id);
      if (!sprite) {
        sprite = this.add.image(entry.x, entry.y, `fish-${entry.speciesId}`).setDepth(12);
        this.fishSprites.set(entry.id, sprite);
      }
      if (sprite.texture.key !== `fish-${entry.speciesId}`) sprite.setTexture(`fish-${entry.speciesId}`);
      const aberrant = entry.aberrant;
      const scale = aberrant ? 2.35 : 2;
      sprite.setPosition(entry.x, entry.y).setScale(scale).setFlipX(entry.vx > 0).setAlpha(aberrant ? 0.8 + night * 0.2 : 1);
    }
    for (const [id, sprite] of this.fishSprites) {
      if (!seen.has(id)) {
        sprite.destroy();
        this.fishSprites.delete(id);
      }
    }
  }

  private drawLine(session: Session): void {
    this.line.clear();
    const phase = session.fishing.phase;
    if (phase === 'idle' || session.diver) {
      this.hookFish.setVisible(false);
      return;
    }
    const x0 = session.state.boatX + 6;
    const y0 = WATERLINE - 28;
    const y1 = depthToY(session.fishing.visualDepth);
    const sway = Math.sin(session.time * 3.2) * 8;
    const hx = x0 + sway;
    this.line.lineStyle(1.5, 0xf7f1e4, 0.92);
    this.line.beginPath();
    this.line.moveTo(x0, y0);
    this.line.lineTo(hx, y1);
    this.line.strokePath();
    this.line.lineStyle(2, 0xd5dde4, 1);
    this.line.beginPath();
    this.line.moveTo(hx, y1);
    this.line.lineTo(hx + 6, y1 + 7);
    this.line.lineTo(hx + 1, y1 + 9);
    this.line.strokePath();
    this.line.fillStyle(phase === 'bite' ? 0xe15a4a : 0xf0a04b, 1);
    this.line.fillCircle(hx, y1, phase === 'bite' ? 6 : 3.5);
    if (phase === 'reeling' && session.fishing.species) {
      this.hookFish.setVisible(true);
      this.hookFish.setTexture(`fish-${session.fishing.species.id}`);
      this.hookFish.setPosition(hx, y1 + 18);
      this.hookFish.rotation = Math.sin(session.time * 9) * 0.35;
    } else this.hookFish.setVisible(false);
  }

  private drawRays(sunAlpha: number, sunX: number): void {
    this.rays.clear();
    if (sunAlpha < 0.08) return;
    for (let i = -3; i <= 3; i += 1) {
      const x = sunX + i * 84;
      const lean = i * 42;
      this.rays.fillStyle(0xfff4d4, 0.05 * sunAlpha);
      this.rays.fillTriangle(x - 16, WATERLINE, x + 26, WATERLINE, x + lean, VIEW_H);
    }
  }

  private drawCaustics(time: number, night: number): void {
    this.caustics.clear();
    if (night > 0.72) return;
    const cam = this.cameras.main.scrollX;
    const trench = cam > 8600 ? 0.25 : 1;
    const alpha = 0.16 * (1 - night) * trench;
    this.caustics.lineStyle(2, 0xdff6ff, alpha);
    for (let row = 0; row < 5; row += 1) {
      const y = 500 + row * 40;
      this.caustics.beginPath();
      for (let x = 0; x <= VIEW_W; x += 14) {
        const wx = cam + x;
        const yy = y + Math.sin(wx * 0.02 + time * 0.8 + row) * 6;
        if (x === 0) this.caustics.moveTo(wx, yy);
        else this.caustics.lineTo(wx, yy);
      }
      this.caustics.strokePath();
    }
  }

  private drawSparks(time: number, night: number): void {
    this.sparks.clear();
    if (night < 0.2) return;
    for (let i = 0; i < 32; i += 1) {
      const x = 9050 + ((i * 137) % 3000);
      const y = 340 + ((i * 89) % 340);
      const pulse = 0.25 + 0.75 * Math.abs(Math.sin(time * 1.5 + i));
      this.sparks.fillStyle(i % 3 === 0 ? 0xd8fbff : 0x3ec8c8, pulse * night * 0.85);
      this.sparks.fillCircle(x, y, i % 4 === 0 ? 2.4 : 1.3);
    }
  }

  private drawWaves(
    time: number,
    night: number,
    moon: { x: number; y: number; alpha: number },
  ): void {
    const cam = this.cameras.main.scrollX;
    this.waves.clear();
    this.waves.fillStyle(night > 0.4 ? 0x123842 : 0x8fd4ef, night > 0.4 ? 0.32 : 0.22);
    this.waves.fillRect(cam, WATERLINE, VIEW_W, 8);
    const crest = night > 0.45 ? 0x8eb4c0 : 0xf7fcff;
    this.waves.lineStyle(3, crest, night > 0.45 ? 0.55 : 0.82);
    this.waves.beginPath();
    this.waves.moveTo(cam, WATERLINE);
    for (let x = 0; x <= VIEW_W; x += 8) {
      const wx = cam + x;
      const y = WATERLINE + Math.sin(wx * 0.02 + time * 1.4) * 3 + Math.sin(wx * 0.047 - time) * 2;
      this.waves.lineTo(wx, y);
    }
    this.waves.strokePath();
    this.waves.lineStyle(2, night > 0.45 ? 0x1a4e5c : 0x1a78b0, 0.4);
    this.waves.beginPath();
    for (let x = 0; x <= VIEW_W; x += 10) {
      const wx = cam + x;
      const y = WATERLINE + 7 + Math.sin(wx * 0.03 - time * 0.8) * 2;
      if (x === 0) this.waves.moveTo(wx, y);
      else this.waves.lineTo(wx, y);
    }
    this.waves.strokePath();
    this.waves.fillStyle(0xffffff, night > 0.5 ? 0.2 : 0.7);
    for (let x = 0; x <= VIEW_W; x += 18) {
      const wx = cam + x;
      const wave = Math.sin(wx * 0.02 + time * 1.4);
      if (wave > 0.55) this.waves.fillRect(wx, WATERLINE + wave * 3 - 1, 5, 2);
    }
    if (moon.alpha > 0.2 && night > 0.35) {
      this.waves.fillStyle(0xb7fff2, 0.14 * moon.alpha);
      this.waves.fillRect(cam + moon.x - 10, WATERLINE, 20, 90);
    }
  }

  private drawFog(amount: number, night: number): void {
    this.fog.clear();
    const alpha = Math.max(0, Math.min(0.85, amount));
    if (alpha < 0.015) return;
    const cold = night > 0.35;
    const mist = cold ? 0x1c3344 : 0xd9cbb8;
    for (let i = 0; i < 6; i += 1) {
      const band = alpha * (0.22 - i * 0.028) * (cold ? 1.2 : 0.5);
      if (band <= 0) continue;
      this.fog.fillStyle(mist, band);
      this.fog.fillRect(0, i * 34, VIEW_W, 48);
    }
    this.fog.fillStyle(cold ? 0x6e96a4 : 0xf0e2cc, alpha * (cold ? 0.16 : 0.08));
    this.fog.fillRect(0, WATERLINE - 30, VIEW_W, 52);
    if (alpha > 0.36) {
      this.fog.fillStyle(0x070d16, (alpha - 0.36) * (cold ? 0.7 : 0.4));
      this.fog.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  private drawSunkenLight(time: number, night: number): void {
    this.sunkenLight.clear();
    if (night < 0.2) return;
    const pulse = 0.62 + 0.38 * Math.sin(time * 2.4);
    const x = SUNKEN_LIGHT.x;
    const y = depthToY(SUNKEN_LIGHT.depth);
    this.sunkenLight.fillStyle(0x7ee7ff, night * 0.28 * pulse);
    this.sunkenLight.fillCircle(x, y, 22 + pulse * 10);
    this.sunkenLight.fillStyle(0xbff6ff, night * 0.62 * pulse);
    this.sunkenLight.fillCircle(x, y, 9);
    this.sunkenLight.fillStyle(0xf4fdff, night * (0.8 + 0.2 * pulse));
    this.sunkenLight.fillCircle(x, y, 4);
  }

  private drawMotes(dt: number): void {
    this.fx.clear();
    this.motes = this.motes.filter((mote) => {
      mote.y += mote.vy * dt;
      mote.life -= dt;
      if (mote.life <= 0) return false;
      this.fx.fillStyle(0xd7f3ff, Math.max(0, mote.life / mote.max));
      this.fx.fillCircle(mote.x, mote.y, mote.r);
      return true;
    });
  }

  private splash(x: number, y: number): void {
    for (let i = 0; i < 14; i += 1) {
      this.motes.push({
        x: x + (Math.random() - 0.5) * 30,
        y,
        vy: -20 - Math.random() * 50,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        r: 2 + Math.random() * 2,
      });
    }
  }

  private paintBands(graphics: Phaser.GameObjects.Graphics, y: number, height: number, from: number, to: number): void {
    graphics.clear();
    const rows = Math.max(2, Math.ceil(height));
    for (let i = 0; i < rows; i += 2) {
      const t = i / (rows - 1);
      graphics.fillStyle(lerpColor(from, to, t), 1);
      graphics.fillRect(0, y + i, VIEW_W, 2);
    }
  }

  private drawTerrain(): void {
    const hills = this.add.graphics().setDepth(2);
    hills.fillStyle(0x8eafd0, 1);
    hills.fillTriangle(20, 176, 180, 92, 360, 176);
    hills.fillStyle(0xb7cce2, 1);
    hills.fillTriangle(220, 178, 420, 78, 640, 176);
    hills.fillStyle(0x7ea4c4, 1);
    hills.fillTriangle(520, 176, 760, 108, 980, 176);
    hills.fillStyle(0xd7e6c8, 0.55);
    hills.fillTriangle(300, 176, 420, 130, 540, 176);

    const land = this.add.graphics().setDepth(3);
    for (let x = 0; x < 1040; x += 4) {
      const jag = Math.round(Math.sin(x * 0.02) * 7 + Math.sin(x * 0.07) * 4);
      const slope = x > 860 ? (x - 860) * 0.62 : 0;
      const top = 150 + jag + slope;
      land.fillStyle(0x6a5344, 1);
      land.fillRect(x, top, 4, WATERLINE - top + 8);
      land.fillStyle(0x3f6e3a, 1);
      land.fillRect(x, top, 4, 6);
      if (x % 36 === 0) {
        land.fillStyle(0x8dcea0, 1);
        land.fillRect(x + 1, top - 5, 2, 6);
      }
    }
    speckle(land, 40, 180, 820, 90, [0x7d6856, 0x514438, 0x8d7866, 0x3e342c], 3, 900, 4);
    for (const [x, y, w, h] of [
      [120, 220, 70, 28],
      [380, 236, 90, 26],
      [640, 228, 64, 24],
    ] as const) {
      land.fillStyle(0x5c4c40, 1);
      land.fillEllipse(x, y, w, h);
      land.fillStyle(0x8a7868, 1);
      land.fillEllipse(x - 6, y - 4, w * 0.45, h * 0.4);
    }
    land.fillStyle(0x5a6a62, 1);
    land.fillEllipse(940, WATERLINE + 8, 70, 28);
    land.fillStyle(0x3e4a52, 1);
    land.fillEllipse(1020, WATERLINE + 16, 46, 22);
    land.fillStyle(0xcbb98a, 0.9);
    land.fillRect(80, VIEW_H - 28, 1500, 28);
    speckle(land, 80, VIEW_H - 26, 1500, 24, [0xe6d3a4, 0xb7a27a, 0x8a939c], 9, 180, 2);

    const pier = this.add.graphics().setDepth(40);
    pier.fillStyle(0x6a452c, 1);
    pier.fillRect(860, WATERLINE - 18, 520, 12);
    pier.fillStyle(0x8b6240, 1);
    pier.fillRect(860, WATERLINE - 18, 520, 3);
    pier.fillStyle(0x4a301c, 1);
    for (let x = 868; x < 1370; x += 14) pier.fillRect(x, WATERLINE - 16, 2, 10);
    for (let x = 890; x <= 1340; x += 46) {
      pier.fillStyle(0x5a3824, 1);
      pier.fillRect(x, WATERLINE - 6, 8, 40);
      pier.fillStyle(0x3a2418, 1);
      pier.fillRect(x - 6, WATERLINE + 22, 20, 3);
    }
    pier.fillStyle(0xcbb48a, 1);
    pier.fillRect(1148, WATERLINE - 34, 4, 18);
    pier.fillStyle(0xe6d3a4, 1);
    pier.fillRect(1152, WATERLINE - 32, 16, 10);

    const shelf = this.add.graphics().setDepth(4);
    shelf.fillStyle(0xd2c09a, 1);
    shelf.beginPath();
    shelf.moveTo(1680, VIEW_H);
    for (let x = 1680; x <= 5000; x += 20) {
      shelf.lineTo(x, 692 + Math.sin(x * 0.01) * 6);
    }
    shelf.lineTo(5000, VIEW_H);
    shelf.closePath();
    shelf.fillPath();
    speckle(shelf, 1700, 694, 3200, 24, [0xe6d3a8, 0xb7a27c, 0x8d97a0], 4, 280, 2);

    shelf.fillStyle(0xcbb48e, 1);
    shelf.beginPath();
    shelf.moveTo(5000, VIEW_H);
    for (let x = 5000; x <= 8800; x += 16) {
      const y = 656 + Math.sin(x * 0.018) * 12 + Math.sin(x * 0.005) * 8;
      shelf.lineTo(x, y);
    }
    shelf.lineTo(8800, VIEW_H);
    shelf.closePath();
    shelf.fillPath();
    speckle(shelf, 5080, 688, 3600, 30, [0xe7c9a4, 0xdf7a68, 0x9a6ab8, 0x4a98c4, 0xf0d48a, 0x7a8c9a], 6, 360, 3);

    const wall = this.add.graphics().setDepth(5);
    const leftLip = WATERLINE + 30;
    const rightLip = WATERLINE + 40;
    wall.fillStyle(0x071018, 1);
    wall.fillTriangle(8800, leftLip, 9900, VIEW_H, 8800, VIEW_H);
    wall.fillTriangle(WORLD_WIDTH, rightLip, WORLD_WIDTH - 1100, VIEW_H, WORLD_WIDTH, VIEW_H);
    speckleSlope(wall, 8800, leftLip, 9900, VIEW_H, true, [0x16303c, 0x2a4e5c, 0x102028, 0x3d6874], 2, 700);
    speckleSlope(wall, WORLD_WIDTH, rightLip, WORLD_WIDTH - 1100, VIEW_H, false, [0x16303c, 0x2a4e5c, 0x102028, 0x3d6874], 5, 560);
    for (let i = 0; i < 7; i += 1) {
      const y = leftLip + 36 + i * 52;
      const t = (y - leftLip) / (VIEW_H - leftLip);
      const edge = 8800 + 1100 * t;
      wall.lineStyle(2, i % 2 === 0 ? 0x2f6e78 : 0x122830, 0.85);
      wall.lineBetween(edge - 210, y + 6, edge - 12, y);
      const y2 = rightLip + 48 + i * 50;
      const t2 = (y2 - rightLip) / (VIEW_H - rightLip);
      const edge2 = WORLD_WIDTH - 1100 * t2;
      wall.lineBetween(edge2 + 12, y2, edge2 + 200, y2 + 8);
    }
    wall.lineStyle(4, 0x1f6e74, 0.95);
    wall.lineBetween(8800, leftLip, 9900, VIEW_H);
    wall.lineBetween(WORLD_WIDTH, rightLip, WORLD_WIDTH - 1100, VIEW_H);
    wall.lineStyle(2, 0x8ef0e4, 0.55);
    wall.lineBetween(8864, leftLip + 28, 9840, VIEW_H - 8);
    wall.lineBetween(WORLD_WIDTH - 48, rightLip + 26, WORLD_WIDTH - 1040, VIEW_H - 8);
    wall.fillStyle(0x031018, 0.16);
    wall.fillRect(10000, WATERLINE + 80, 1500, VIEW_H - WATERLINE - 80);

    const shallows = this.add.graphics().setDepth(2);
    shallows.fillStyle(0x5ec8e4, 0.1);
    shallows.fillRect(0, WATERLINE, 5000, 64);
    shallows.fillStyle(0x3a8ec8, 0.06);
    shallows.fillRect(5000, WATERLINE, 3800, 48);
  }
}

function ensureTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('boat')) return;
  const sprites = buildSpriteCanvases();
  for (const [key, canvas] of Object.entries(sprites)) {
    scene.textures.addCanvas(key, canvas);
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

function signStyle(): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: 'Georgia, serif',
    fontSize: '16px',
    color: '#3a2a18',
    backgroundColor: '#e6d3a4',
    align: 'center',
    padding: { x: 6, y: 4 },
  };
}

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

function speckleSlope(
  graphics: Phaser.GameObjects.Graphics,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  keepLeft: boolean,
  colors: number[],
  seed: number,
  count: number,
): void {
  let n = seed || 1;
  const rand = () => {
    n = (n * 16807 + 11) % 2147483647;
    return n / 2147483647;
  };
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  for (let i = 0; i < count; i += 1) {
    const y = y0 + rand() * (y1 - y0);
    const edge = x0 + ((y - y0) / (y1 - y0)) * (x1 - x0);
    const x = keepLeft ? minX + rand() * Math.max(8, edge - minX) : edge + rand() * Math.max(8, maxX - edge);
    graphics.fillStyle(colors[Math.floor(rand() * colors.length)] ?? colors[0], 1);
    graphics.fillRect(x, y, 4, 3);
  }
}

function speckle(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: number[],
  seed: number,
  count: number,
  size: number,
): void {
  let n = seed || 1;
  const rand = () => {
    n = (n * 16807 + 11) % 2147483647;
    return n / 2147483647;
  };
  for (let i = 0; i < count; i += 1) {
    graphics.fillStyle(colors[Math.floor(rand() * colors.length)] ?? colors[0], 1);
    graphics.fillRect(x + Math.floor(rand() * w), y + Math.floor(rand() * h), size, Math.max(2, size - 1));
  }
}
