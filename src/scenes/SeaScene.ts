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

export class SeaScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.Graphics;
  private sea!: Phaser.GameObjects.Graphics;
  private fog!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.Graphics;
  private line!: Phaser.GameObjects.Graphics;
  private fx!: Phaser.GameObjects.Graphics;
  private boat!: Phaser.GameObjects.Image;
  private lamp!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Arc;
  private diverSprite!: Phaser.GameObjects.Image;
  private hookFish!: Phaser.GameObjects.Image;
  private orbs!: Phaser.GameObjects.Graphics;
  private sunkenLight!: Phaser.GameObjects.Graphics;
  private stars: Phaser.GameObjects.Image[] = [];
  private clouds: { sprite: Phaser.GameObjects.Image; speed: number }[] = [];
  private kelp: Phaser.GameObjects.Image[] = [];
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
    }
    this.signReef = this.add.text(REEF_GATE - 20, WATERLINE - 78, '', signStyle()).setOrigin(0.5).setDepth(20);
    this.signTrench = this.add.text(TRENCH_GATE - 20, WATERLINE - 78, '', signStyle()).setOrigin(0.5).setDepth(20);
    this.add.text(1180, WATERLINE - 78, 'Steg', signStyle()).setOrigin(0.5).setDepth(20);
    this.boat = this.add.image(1180, WATERLINE, 'boat').setOrigin(0.48, 0.7).setScale(2.15).setDepth(50);
    this.lamp = this.add.image(0, 0, 'lamp').setScale(1.6).setDepth(52);
    this.glow = this.add.circle(0, 0, 70, 0xffb347, 0.18).setDepth(49).setBlendMode(Phaser.BlendModes.ADD);
    this.diverSprite = this.add.image(0, 0, 'diver').setScale(2.6).setDepth(45).setVisible(false);
    this.hookFish = this.add.image(0, 0, 'fish-hering').setScale(1.15).setDepth(55).setVisible(false);
    this.line = this.add.graphics().setDepth(54);
    this.waves = this.add.graphics().setDepth(70);
    this.fx = this.add.graphics().setDepth(80);
    this.fog = this.add.graphics().setScrollFactor(0).setDepth(120);
    this.sunkenLight = this.add.graphics().setDepth(130).setBlendMode(Phaser.BlendModes.ADD);
    this.orbs = this.add.graphics().setScrollFactor(0).setDepth(0);
    for (let i = 0; i < 32; i += 1) {
      this.stars.push(
        this.add
          .image(Math.random() * VIEW_W, 12 + Math.random() * 170, 'bubble')
          .setScrollFactor(0)
          .setDepth(0)
          .setScale(0.45 + Math.random() * 0.5)
          .setTint(0xf7f4ea),
      );
    }
    for (let i = 0; i < 5; i += 1) {
      const sprite = this.add.image(180 + i * 280, 36 + (i % 3) * 22, 'cloud').setScrollFactor(0).setDepth(0).setAlpha(0.92);
      this.clouds.push({ sprite, speed: 8 + i * 3 });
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
    this.orbs.clear();
    if (sun.alpha > 0) {
      this.orbs.fillStyle(0xfff1c2, sun.alpha * 0.35);
      this.orbs.fillCircle(sun.x, sun.y, 48);
      this.orbs.fillStyle(0xffd36a, sun.alpha);
      this.orbs.fillCircle(sun.x, sun.y, 22);
    }
    if (moon.alpha > 0) {
      this.orbs.fillStyle(0xd7e4f5, moon.alpha * 0.25);
      this.orbs.fillCircle(moon.x, moon.y, 36);
      this.orbs.fillStyle(0xf7f4ea, moon.alpha);
      this.orbs.fillCircle(moon.x, moon.y, 16);
    }
    for (const star of this.stars) star.setAlpha(sky.night * 0.9);
    for (const cloud of this.clouds) {
      cloud.sprite.x -= cloud.speed * dt;
      if (cloud.sprite.x < -80) cloud.sprite.x = VIEW_W + 80;
      cloud.sprite.setAlpha(0.95 - sky.night * 0.55);
    }
    const focus = session.diver?.x ?? session.state.boatX + 70;
    const target = Phaser.Math.Clamp(focus - VIEW_W * 0.42, 0, WORLD_WIDTH - VIEW_W);
    this.camX += (target - this.camX) * Math.min(1, dt * 3.2);
    this.cameras.main.scrollX = this.camX;

    const bob = Math.sin(session.time * 1.7) * 2.4;
    this.boat.setPosition(session.state.boatX, WATERLINE + bob);
    this.boat.rotation = Phaser.Math.Clamp(session.boatVx / 900, -0.08, 0.08);
    const showLamp = session.state.upgrades.lantern > 0;
    this.lamp.setVisible(showLamp);
    this.glow.setVisible(showLamp && sky.night > 0.2);
    this.lamp.setPosition(session.state.boatX - 18, WATERLINE - 46 + bob);
    this.glow.setPosition(session.state.boatX - 18, WATERLINE - 34 + bob);
    this.glow.setAlpha(0.12 + sky.night * 0.22);

    if (session.diver) {
      this.diverSprite.setVisible(true);
      this.diverSprite.setPosition(session.diver.x, session.diver.y);
      this.diverSprite.setFlipX(session.diver.vx > 0);
    } else this.diverSprite.setVisible(false);

    this.syncFish(session.ambient, sky.night);
    for (const kelp of this.kelp) kelp.rotation = Math.sin(session.time * 1.3 + kelp.x) * 0.08;

    this.signReef.setText(session.state.upgrades.engine < 1 ? 'Riff\nMotor nötig' : 'Riff');
    this.signTrench.setText(session.state.upgrades.engine < 1 || session.state.upgrades.line < 2 ? 'Rinne\nnoch zu' : 'Rinne');

    this.drawLine(session);
    this.drawWaves(session.time);
    this.drawFog(sky.fog + session.state.panic * 0.0035, sky.night);
    this.drawSunkenLight(session.time, isNight(session.state.minutes) ? sky.night : 0);
    this.drawMotes(dt);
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
      const scale = aberrant ? 1.7 : 1.45;
      sprite.setPosition(entry.x, entry.y).setScale(scale).setFlipX(entry.vx > 0).setAlpha(aberrant ? 0.75 + night * 0.25 : 1);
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
    const x0 = session.state.boatX + 8;
    const y0 = WATERLINE - 34;
    const y1 = depthToY(session.fishing.visualDepth);
    const sway = Math.sin(session.time * 3.2) * 8;
    this.line.lineStyle(2, 0xf3ead7, 0.9);
    this.line.beginPath();
    this.line.moveTo(x0, y0);
    this.line.lineTo(x0 + sway, y1);
    this.line.strokePath();
    this.line.fillStyle(phase === 'bite' ? 0xe15a4a : 0xf0a04b, 1);
    this.line.fillCircle(x0 + sway, y1, phase === 'bite' ? 6 : 4);
    if (phase === 'reeling' && session.fishing.species) {
      this.hookFish.setVisible(true);
      this.hookFish.setTexture(`fish-${session.fishing.species.id}`);
      this.hookFish.setPosition(x0 + sway, y1 + 16);
      this.hookFish.rotation = Math.sin(session.time * 9) * 0.35;
    } else this.hookFish.setVisible(false);
  }

  private drawWaves(time: number): void {
    const cam = this.cameras.main.scrollX;
    this.waves.clear();
    this.waves.lineStyle(3, 0xe7f6ff, 0.55);
    this.waves.beginPath();
    this.waves.moveTo(cam, WATERLINE);
    for (let x = 0; x <= VIEW_W; x += 10) {
      const wx = cam + x;
      const y = WATERLINE + Math.sin(wx * 0.02 + time * 1.4) * 3 + Math.sin(wx * 0.047 - time) * 2;
      this.waves.lineTo(wx, y);
    }
    this.waves.strokePath();
  }

  private drawFog(amount: number, night: number): void {
    this.fog.clear();
    const alpha = Math.max(0, Math.min(0.72, amount));
    if (alpha < 0.02) return;
    this.fog.fillStyle(0x0b1020, alpha * (0.45 + night * 0.55));
    this.fog.fillRect(0, 0, VIEW_W, VIEW_H);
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
    const land = this.add.graphics().setDepth(3);
    land.fillStyle(0x5c4a3a, 1);
    land.fillRect(0, 156, 900, WATERLINE - 156);
    land.fillStyle(0x3e6b38, 1);
    land.fillRect(0, 146, 860, 16);
    land.fillTriangle(840, 156, 1020, WATERLINE, 840, WATERLINE);
    land.fillStyle(0x6e5a3a, 1);
    land.fillRect(0, WATERLINE - 8, 1020, 10);

    const pier = this.add.graphics().setDepth(40);
    pier.fillStyle(0x6a452c, 1);
    pier.fillRect(860, WATERLINE - 16, 520, 11);
    for (let x = 890; x <= 1340; x += 46) pier.fillRect(x, WATERLINE - 4, 8, 34);

    const tint = this.add.graphics().setDepth(2);
    tint.fillStyle(0x0e4a55, 0.18);
    tint.fillRect(5000, WATERLINE, 3800, VIEW_H - WATERLINE);
    tint.fillStyle(0x02060e, 0.42);
    tint.fillRect(8800, WATERLINE, WORLD_WIDTH - 8800, VIEW_H - WATERLINE);
    tint.fillStyle(0x071018, 1);
    tint.fillTriangle(8800, WATERLINE + 30, 9900, VIEW_H, 8800, VIEW_H);
    tint.fillTriangle(WORLD_WIDTH, WATERLINE + 40, WORLD_WIDTH - 1100, VIEW_H, WORLD_WIDTH, VIEW_H);
    tint.fillStyle(0xc2b48a, 0.18);
    tint.fillRect(1700, VIEW_H - 48, 3200, 48);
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
