import { chromium } from 'playwright';
import { mkdir, rename } from 'node:fs/promises';

await mkdir('artifacts/screenshots', { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: 'artifacts', size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#btn-new');
await page.click('#btn-new');
await page.waitForFunction(() => window.__tiefenfang?.phase === 'idle');
await page.waitForTimeout(500);
await page.keyboard.down('ArrowRight');
await page.waitForFunction(() => window.__tiefenfang.boatX > 2000);
await page.keyboard.up('ArrowRight');
await page.evaluate(() => {
  const loop = () => {
    const api = window.__tiefenfang;
    if (api?.phase === 'reeling' && api.reel && api.reel.done === 'none') {
      api.setHolding(api.reel.fishY < api.reel.zoneY - 0.012);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
const press = () => page.evaluate(() => {
  const el = document.getElementById('btn-action');
  const init = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', init));
  el.dispatchEvent(new PointerEvent('pointerup', init));
});
await press();
await page.waitForFunction(() => window.__tiefenfang.phase === 'bite');
await page.waitForTimeout(250);
await press();
await page.waitForFunction(() => window.__tiefenfang.phase === 'reeling');
await page.waitForTimeout(700);
await page.screenshot({ path: 'artifacts/screenshots/04-reel.png' });
await page.waitForFunction(() => window.__tiefenfang.phase === 'idle' && window.__tiefenfang.inventory > 0);
await page.waitForTimeout(600);
await page.click('#btn-hold');
await page.waitForTimeout(900);
await page.screenshot({ path: 'artifacts/screenshots/05-inventory.png' });
const video = page.video();
await context.close();
const saved = await video.path();
await rename(saved, 'artifacts/gameplay.webm');
await browser.close();
if (errors.length) {
  console.log(errors.join('\n'));
  process.exit(1);
}
console.log('recorded artifacts/gameplay.webm');
