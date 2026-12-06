import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { SeaScene } from './scenes/SeaScene';
import { VIEW_H, VIEW_W } from './data/zones';

export function createGame(): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#071018',
    banner: false,
    audio: { noAudio: true },
    input: { activePointers: 3 },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: VIEW_W,
      height: VIEW_H,
    },
    render: { pixelArt: true, antialias: false, roundPixels: true },
    scene: [BootScene, SeaScene],
  });
}
