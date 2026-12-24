'use strict';
/* فحص اللينكات الحقيقية على Render + صور */
const { chromium } = require('playwright-core');
const fs = require('fs');

const OUT = '/downloads/alam-live';
const URLS = {
  hub: 'https://alam-el-tawhan.onrender.com',
  xo: 'https://alam-xo.onrender.com',
  snakes: 'https://alam-snakes.onrender.com',
  autobus: 'https://alam-autobus.onrender.com',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('err: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  try {
    await page.goto(URLS.hub, { waitUntil: 'load', timeout: 60000 });
    await sleep(800);
    console.log('hub title:', await page.title());
    const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('.card')).map((c) => c.getAttribute('href')));
    console.log('cards:', hrefs.join(' '));
    await page.screenshot({ path: OUT + '/01-hub.png', fullPage: true });

    await page.goto(URLS.xo + '/?fast=1', { waitUntil: 'load', timeout: 60000 });
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    for (let i = 0; i < 12; i++) {
      const free = page.locator('.xo-cell.free');
      if ((await free.count()) === 0) break;
      await free.first().click();
      await sleep(220);
    }
    await sleep(500);
    await page.screenshot({ path: OUT + '/02-xo.png' });

    await page.goto(URLS.snakes + '/?fast=1', { waitUntil: 'load', timeout: 60000 });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.locator('.chip', { hasText: '4' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    for (let i = 0; i < 24; i++) {
      const b = page.locator('#sn-roll');
      if (await b.isDisabled()) { await sleep(120); continue; }
      await b.click();
      await sleep(160);
    }
    await sleep(500);
    await page.screenshot({ path: OUT + '/03-snakes.png' });

    await page.goto(URLS.autobus + '/?fast=1', { waitUntil: 'load', timeout: 60000 });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.locator('.chip', { hasText: '2' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    const letter = (await page.locator('#ab-letter').innerText()).trim();
    console.log('letter:', letter);
    const i1 = page.locator('.ab-block').nth(0).locator('input');
    const i2 = page.locator('.ab-block').nth(1).locator('input');
    const words = { 'م': ['محمد', 'محمود', 'منى', 'مكتب', 'ماعز', 'مصر'] }[letter] || null;
    const w = words || ['ولد1', 'ولد2', 'بنت1', 'جماد1', 'حيوان1', 'بلد1'];
    for (let i = 0; i < 6; i++) {
      await i1.nth(i).fill(w[i]);
      await i2.nth(i).fill(i === 5 ? w[5] : w[i] + 'ه');
    }
    await sleep(400);
    await page.screenshot({ path: OUT + '/04-autobus.png', fullPage: true });
    await page.click('#ab-stop');
    await page.waitForSelector('#ab-review .review-row');
    await sleep(1500);
    await page.screenshot({ path: OUT + '/05-autobus-review.png', fullPage: true });

    console.log('errors:', errs.length ? errs.slice(0, 5).join(' | ') : 'none');
  } catch (e) {
    console.log('FAILED: ' + e.message);
  } finally {
    await browser.close().catch(() => {});
  }
})();
