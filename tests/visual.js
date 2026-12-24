'use strict';
/* صور لكل الشاشات — للمراجعة البصرية */
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const fs = require('fs');

const APPS = { hub: 3500, xo: 3501, snakes: 3502, autobus: 3503 };
const OUT = '/downloads/alam-tawhan-shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const procs = [];
  for (const k of Object.keys(APPS)) {
    const p = spawn(process.execPath, ['server.js'], {
      cwd: __dirname + '/../' + (k === 'hub' ? 'hub' : 'games/' + k),
      env: { ...process.env, PORT: String(APPS[k]) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    p.stderr.on('data', (d) => process.stderr.write('[' + k + '] ' + d));
    procs.push(p);
  }
  await sleep(1500);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const shot = async (name, full) => {
    await page.screenshot({ path: OUT + '/' + name + '.png', fullPage: !!full });
    console.log('📸 ' + name);
  };

  try {
    await page.goto('http://127.0.0.1:' + APPS.hub + '/?fast=1', { waitUntil: 'load' });
    await sleep(500);
    await shot('01-hub', true);

    /* إكس أو */
    await page.goto('http://127.0.0.1:' + APPS.xo + '/?fast=1', { waitUntil: 'load' });
    await sleep(300);
    await shot('02-xo-setup', true);
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(300);
    await shot('03-xo-start');
    /* نلعب شوية لحد ما لوحة تتقفل وخط يترسم */
    for (let i = 0; i < 40; i++) {
      const free = page.locator('.xo-cell.free');
      if ((await free.count()) === 0) break;
      if (await page.locator('.xo-overlay').first().isVisible()) break;
      await free.first().click();
      await sleep(160);
      const overlays = await page.evaluate(() => Array.from(document.querySelectorAll('.xo-overlay')).filter((o) => o.style.display !== 'none').length);
      if (overlays >= 1) break;
    }
    await sleep(600);
    await shot('04-xo-line');
    for (let i = 0; i < 120; i++) {
      if (await page.locator('.over').count()) break;
      const free = page.locator('.xo-cell.free');
      if ((await free.count()) === 0) { await sleep(200); continue; }
      await free.first().click();
      await sleep(180);
    }
    await sleep(500);
    await shot('05-xo-win');

    /* أونلاين */
    await page.goto('http://127.0.0.1:' + APPS.xo + '/?fast=1', { waitUntil: 'load' });
    await page.locator('.opt', { hasText: 'غرفة أونلاين' }).click();
    await page.fill('#in-name', 'مصطفى');
    await page.click('#btn-start');
    await page.waitForSelector('#screen-lobby.on');
    await sleep(500);
    await shot('06-lobby', true);

    /* السلم والتعبان */
    await page.goto('http://127.0.0.1:' + APPS.snakes + '/?fast=1', { waitUntil: 'load' });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.locator('.chip', { hasText: '4' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(400);
    await shot('07-snakes-start');
    for (let i = 0; i < 30; i++) {
      const btn = page.locator('#sn-roll');
      if (await btn.isDisabled()) { await sleep(120); continue; }
      await btn.click();
      await sleep(150);
    }
    await sleep(400);
    await shot('08-snakes-mid');

    /* أتوبيس */
    await page.goto('http://127.0.0.1:' + APPS.autobus + '/?fast=1', { waitUntil: 'load' });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.locator('.chip', { hasText: '2' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(300);
    const letter = (await page.locator('#ab-letter').innerText()).trim();
    const inputs1 = page.locator('.ab-block').nth(0).locator('input');
    const inputs2 = page.locator('.ab-block').nth(1).locator('input');
    const words = ['محمد', 'محمود', 'منى', 'مكتب', 'ماعز', 'مصر'];
    for (let i = 0; i < 6; i++) {
      await inputs1.nth(i).fill(words[i]);
      await inputs2.nth(i).fill(i === 2 ? 'مريم' : words[i]);
    }
    await sleep(300);
    await shot('09-autobus-play', true);
    await page.click('#ab-stop');
    await page.waitForSelector('#ab-review .review-row');
    await sleep(900);
    await shot('10-autobus-review', true);
  } catch (e) {
    console.log('ERR ' + e.message);
  } finally {
    await browser.close().catch(() => {});
    procs.forEach((p) => p.kill());
  }
})();
