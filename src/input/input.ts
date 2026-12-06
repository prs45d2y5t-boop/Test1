export const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  holding: false,
  spaceDown: false,
  actionQueued: false,
};

export function consumeAction(): boolean {
  const queued = keys.actionQueued;
  keys.actionQueued = false;
  return queued;
}

export function releaseHeld(): void {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  keys.holding = false;
  keys.spaceDown = false;
}

type Command = (cmd: string) => void;

export function attachKeyboard(onCommand: Command): void {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) {
        keys.spaceDown = true;
        keys.actionQueued = true;
      }
      return;
    }
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    if (key === 'arrowleft' || key === 'a') keys.left = true;
    else if (key === 'arrowright' || key === 'd') keys.right = true;
    else if (key === 'arrowup' || key === 'w') keys.up = true;
    else if (key === 'arrowdown' || key === 's') keys.down = true;
    else if (key === '1') onCommand('band:shallow');
    else if (key === '2') onCommand('band:mid');
    else if (key === '3') onCommand('band:deep');
    else if (key === 'e') onCommand('harbor');
    else if (key === 'i') onCommand('inventory');
    else if (key === 'j') onCommand('journal');
    else if (key === 'r') onCommand('rotate');
    else if (key === 'escape') onCommand('close');
    else if (key === 'm') onCommand('mute');
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (event.code === 'Space') {
      keys.spaceDown = false;
      keys.holding = false;
    }
    if (key === 'arrowleft' || key === 'a') keys.left = false;
    if (key === 'arrowright' || key === 'd') keys.right = false;
    if (key === 'arrowup' || key === 'w') keys.up = false;
    if (key === 'arrowdown' || key === 's') keys.down = false;
  });
  window.addEventListener('pointerup', () => {
    keys.holding = false;
  });
  window.addEventListener('pointercancel', () => {
    keys.holding = false;
  });
  window.addEventListener('blur', releaseHeld);
}

export function holdButton(el: HTMLElement, onDown: () => void, onUp: () => void): void {
  let pointerId: number | null = null;
  const end = (event: PointerEvent) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    pointerId = null;
    onUp();
  };
  el.addEventListener('pointerdown', (event) => {
    if (pointerId !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    onDown();
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic events and a few mobile browsers */
    }
  });
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
