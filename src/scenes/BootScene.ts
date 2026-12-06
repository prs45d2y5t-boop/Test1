import Phaser from 'phaser';
import { buildSpriteCanvases } from '../art/sprites';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    const sprites = buildSpriteCanvases();
    for (const [key, canvas] of Object.entries(sprites)) {
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.addCanvas(key, canvas);
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
}
