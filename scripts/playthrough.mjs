import { chromium } from 'playwright';
import { mkdir, rename } from 'node:fs/promises';

const base = process.env.GAME_URL ?? 'http://127.0.0.1:4173';
const shots = 'artifacts/screenshots';
await mkdir(shots, { recursive: true });

const errors = [];

function watch(page) {
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
}

async function state(page) {
  return page.evaluate(() => {
    const api = window.__tiefenfang;
    return api
      ? {
          phase: api.phase,
          boatX: Math.round(api.boatX),
          money: api.money,
          zone: api.zone,
          inventory: api.inventory,
          species: api.species,
          journal: api.journal,
          panic: Math.round(api.panic),
          minutes: Math.round(api.minutes),
          nights: api.nights,
          upgrades: api.upgrades,
          modal: api.modal,
          diving: api.diving,
          oxygen: Math.round(api.oxygen),
          action: document.getElementById('btn-action')?.textContent ?? '',
          banner: document.getElementById('banner')?.textContent ?? '',
          toast: document.getElementById('toast')?.textContent ?? '',
        }
      : null;
  });
}

async function boot(page) {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#btn-new', { timeout: 15000 });
}

async function newGame(page) {
  await page.click('#btn-new');
  const confirm = page.locator('#btn-overwrite');
  if (await confirm.isVisible().catch(() => false)) await confirm.click();
  await page.waitForFunction(() => window.__tiefenfang && window.__tiefenfang.phase === 'idle', { timeout: 15000 });
}

async function sailKey(page, key, until) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(until, null, { timeout: 25000 });
  } finally {
    await page.keyboard.up(key);
  }
}

async function pressAction(page) {
  await page.evaluate(() => {
    const el = document.getElementById('btn-action');
    const down = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', down));
    el.dispatchEvent(new PointerEvent('pointerup', down));
  });
}

async function armReelBot(page) {
  await page.evaluate(() => {
    if (window.__reelBotArmed) return;
    window.__reelBotArmed = true;
    const loop = () => {
      const api = window.__tiefenfang;
      if (api?.phase === 'reeling' && api.reel && api.reel.done === 'none') {
        api.setHolding(api.reel.fishY < api.reel.zoneY - 0.012);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

async function catchOne(page, shot) {
  const before = await page.evaluate(() => window.__tiefenfang.inventory + (window.__tiefenfang.hand ? 1 : 0));
  await armReelBot(page);
  await page.click('#depth-shallow');
  await pressAction(page);
  try {
    await page.waitForFunction(() => window.__tiefenfang.phase !== 'idle', null, { timeout: 2000 });
  } catch {
    console.log('cast did not start', await state(page));
    return false;
  }
  try {
    await page.waitForFunction(() => window.__tiefenfang.phase === 'bite', null, { timeout: 8000 });
  } catch {
    console.log('no bite', await state(page));
    return false;
  }
  await pressAction(page);
  await page.waitForFunction(() => window.__tiefenfang.phase === 'reeling' || window.__tiefenfang.phase === 'idle', null, { timeout: 2000 });
  if ((await page.evaluate(() => window.__tiefenfang.phase)) !== 'reeling') {
    console.log('missed hook', await state(page));
    return false;
  }
  if (shot) await page.screenshot({ path: shot });
  await page.waitForFunction(() => window.__tiefenfang.phase === 'idle', null, { timeout: 12000 });
  const after = await page.evaluate(() => window.__tiefenfang.inventory + (window.__tiefenfang.hand ? 1 : 0));
  return after > before;
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await desktop.newPage();
watch(page);

await boot(page);
await page.screenshot({ path: `${shots}/01-title-desktop.png` });
await newGame(page);
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/02-harbor-morning.png` });

await sailKey(page, 'ArrowRight', () => window.__tiefenfang.boatX > 2100);
await page.waitForTimeout(300);
await page.screenshot({ path: `${shots}/03-bay-day.png` });

let caught = 0;
for (let i = 0; i < 8 && caught < 4; i += 1) {
  await page.waitForTimeout(280);
  const ok = await catchOne(page, i === 0 ? `${shots}/04-reel.png` : '');
  console.log('catch', i, ok, await state(page));
  if (ok) caught += 1;
}
if (caught < 2) throw new Error(`only caught ${caught}`);

await page.click('#btn-hold');
await page.waitForSelector('#hold');
await page.screenshot({ path: `${shots}/05-inventory.png` });
await page.click('[data-act="close"]');

await sailKey(page, 'ArrowLeft', () => window.__tiefenfang.boatX < 1200);
await page.click('#btn-action');
await page.waitForSelector('[data-act="sell"]');
await page.screenshot({ path: `${shots}/06-harbor-shop.png` });
await page.click('[data-act="sell"]');
await page.waitForTimeout(200);
const money = await page.evaluate(() => window.__tiefenfang.money);
console.log('money after sell', money, await state(page));
if (money < 40) throw new Error(`not enough money: ${money}`);
await page.click('[data-act="buy"][data-arg="engine"]');
await page.waitForFunction(() => window.__tiefenfang.upgrades.engine >= 1);
await page.click('[data-act="close"]');

await sailKey(page, 'ArrowRight', () => window.__tiefenfang.boatX > 5400);
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/07-reef.png` });
const zone = await page.evaluate(() => window.__tiefenfang.zone);
if (zone !== 'reef') throw new Error(`expected reef, got ${zone}`);

await page.evaluate(() => window.__tiefenfang.debug.setMinutes(20 * 60 + 8));
await page.waitForTimeout(600);
await page.screenshot({ path: `${shots}/08-night-reef.png` });
await sailKey(page, 'ArrowLeft', () => window.__tiefenfang.boatX < 1200);
await page.waitForTimeout(400);
const nights = await page.evaluate(() => window.__tiefenfang.nights);
console.log('nights', nights, await state(page));
if (nights < 1) throw new Error('night was not survived');

await page.click('#btn-action');
await page.waitForSelector('[data-act="buy"][data-arg="mask"]');
await page.evaluate(() => window.__tiefenfang.debug.addMoney(400));
await page.click('[data-act="buy"][data-arg="mask"]');
await page.click('[data-act="close"]');
await sailKey(page, 'ArrowRight', () => window.__tiefenfang.boatX > 5600);
await page.click('#btn-dive');
await page.waitForFunction(() => window.__tiefenfang.diving);
await page.keyboard.down('ArrowDown');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowDown');
await page.click('#btn-action');
await page.waitForTimeout(300);
await page.screenshot({ path: `${shots}/09-dive.png` });
await page.click('#btn-surface');
await page.waitForFunction(() => !window.__tiefenfang.diving);

await page.click('#btn-journal');
await page.waitForSelector('.journal-grid');
await page.screenshot({ path: `${shots}/10-journal.png` });
await page.click('[data-act="close"]');

console.log('desktop loop ok', await state(page));
await desktop.close();

const ipad = await browser.newContext({
  viewport: { width: 1180, height: 820 },
  hasTouch: true,
  isMobile: true,
  userAgent:
    'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
});
const touch = await ipad.newPage();
watch(touch);
await boot(touch);
await touch.screenshot({ path: `${shots}/11-title-ipad.png` });
await newGame(touch);
await touch.evaluate(() => {
  document.getElementById('btn-right').dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true }),
  );
});
await touch.waitForFunction(() => window.__tiefenfang.boatX > 2000, null, { timeout: 20000 });
await touch.evaluate(() => {
  document.getElementById('btn-right').dispatchEvent(
    new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true }),
  );
});
const touchCatch = await catchOne(touch, '');
console.log('ipad catch', touchCatch, await state(touch));
if (!touchCatch) throw new Error('ipad catch failed');
await touch.screenshot({ path: `${shots}/12-ipad-bay.png` });
const box = await touch.locator('#btn-action').boundingBox();
if (!box || box.height < 48) throw new Error(`action button too small: ${JSON.stringify(box)}`);
await ipad.close();

const videoContext = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: 'artifacts', size: { width: 1280, height: 720 } },
});
const videoPage = await videoContext.newPage();
watch(videoPage);
await boot(videoPage);
await videoPage.screenshot({ path: `${shots}/13-video-title.png` });
await newGame(videoPage);
await videoPage.waitForTimeout(600);
await sailKey(videoPage, 'ArrowRight', () => window.__tiefenfang.boatX > 2000);
await catchOne(videoPage, `${shots}/14-video-reel.png`);
await videoPage.click('#btn-hold');
await videoPage.waitForTimeout(800);
await videoPage.click('[data-act="close"]');
await videoPage.waitForTimeout(400);
const video = videoPage.video();
await videoContext.close();
if (video) {
  const saved = await video.path();
  await rename(saved, 'artifacts/gameplay.webm');
  console.log('video', saved);
}

await browser.close();
if (errors.length) {
  console.log('PAGE ERRORS');
  for (const error of errors) console.log(error);
  process.exit(1);
}
console.log('playthrough ok');
