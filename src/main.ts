import './ui/style.css';
import { audio } from './audio/audio';
import { attachKeyboard } from './input/input';
import { createGame } from './game';
import { handleCommand, mountUi } from './ui/ui';

function unlockAudio(): void {
  audio.unlockFromGesture();
}

window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });
window.addEventListener('touchstart', unlockAudio, { capture: true, passive: true });
window.addEventListener('touchend', unlockAudio, { capture: true, passive: true });

function blockGestureZoom(event: Event): void {
  event.preventDefault();
}
for (const name of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(name, blockGestureZoom, { passive: false });
}

const game = createGame();
mountUi(game);
attachKeyboard(handleCommand);
