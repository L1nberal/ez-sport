// Saves reference pictures of the untouched prototype. Needs internet for its CDN scripts.
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = pathToFileURL(resolve(root, 'original-code/racket_campus_3d_ui_design_system.html')).href;
const out = resolve(root, '.planning/phases/01-walkable-campus/reference');
const PRESETS = ['day', 'sunset', 'night'];

// Yaw 0 looks north (-z); the camera sits behind the avatar.
const VIEWS = [
  { name: 'arena-badminton', x: 5, z: -10, yaw: 0.4 },
  { name: 'arena-pickleball', x: -13, z: 0, yaw: Math.PI / 2 },
  { name: 'arena-tabletennis', x: 13, z: 0, yaw: -Math.PI / 2 },
  { name: 'stalls', x: 0, z: 17, yaw: 0, distance: 17 },
  { name: 'gate-south', x: 0, z: 27, yaw: Math.PI },
  { name: 'gate-north', x: 0, z: -43, yaw: Math.PI },
];

async function open(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.error('prototype error:', e.message));
  await page.goto(source, { waitUntil: 'load' });
  await page.waitForSelector('#canvas-container canvas');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  return page;
}
const save = (page, name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 });

async function captureSpawn(browser, width, height) {
  const page = await open(browser, width, height);
  for (const preset of PRESETS) {
    await page.waitForTimeout(3200); // let the toast fade
    await save(page, `spawn-${preset}-${width}x${height}`);
    await page.evaluate(() => cycleTimeOfDay());
  }
  await page.close();
}

async function captureViews(browser) {
  const page = await open(browser, 1440, 900);
  await page.addStyleTag({ content: '#hud-layer, #toast-box, .fixed:has(#nav-campus), div:has(> #nav-campus) { visibility: hidden !important; }' });
  for (const view of VIEWS) {
    await page.evaluate(({ x, z, yaw, distance }) => {
      playerGroup.position.set(x, 0, z);
      GAME_STATE.cameraAngleY = yaw;
      GAME_STATE.cameraDistance = distance ?? 13.5;
    }, view);
    await page.waitForTimeout(1800); // camera eases into place
    await save(page, `${view.name}-1440x900`);
  }
  await page.close();
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
});
try {
  await Promise.all([captureSpawn(browser, 1440, 900), captureSpawn(browser, 844, 390), captureViews(browser)]);
} finally {
  await browser.close();
}
