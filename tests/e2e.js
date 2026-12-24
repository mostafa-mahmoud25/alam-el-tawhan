'use strict';
/* اختبار حقيقي في المتصفح: كل تطبيق على بورت، وجولة كاملة في كل لعبة */

const { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const WORDS = require('../games/autobus/src/content/words');

const APPS = {
  hub: { dir: 'hub', port: 3400 },
  xo: { dir: 'games/xo', port: 3401 },
  snakes: { dir: 'games/snakes', port: 3402 },
  autobus: { dir: 'games/autobus', port: 3403 },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
const fails = [];
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fails.push(name + (extra ? ' — ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}

(async () => {
  const procs = [];
  for (const k of Object.keys(APPS)) {
    const a = APPS[k];
    const p = spawn(process.execPath, ['server.js'], {
      cwd: __dirname + '/../' + a.dir,
      env: { ...process.env, PORT: String(a.port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    p.stderr.on('data', (d) => process.stderr.write('[' + k + '] ' + d));
    procs.push(p);
  }
  await sleep(1600);
  const url = (k) => 'http://127.0.0.1:' + APPS[k].port + '/?fast=1';

  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' };
  const ctxA = await browser.newContext(phone);
  const page = await ctxA.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('page: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  try {
    /* ------------------------------ الهاب ------------------------------ */
    console.log('\n[الهاب]');
    await page.goto(url('hub'), { waitUntil: 'load' });
    await sleep(250);
    ok((await page.locator('.card').count()) === 5, '5 كروت في الهاب');
    const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('.card')).map((c) => c.getAttribute('href')));
    ok(hrefs.includes('https://alam-xo.onrender.com'), 'كارت إكس أو على لينكه');
    ok(hrefs.includes('https://alam-snakes.onrender.com'), 'كارت السلم والتعبان');
    ok(hrefs.includes('https://alam-autobus.onrender.com'), 'كارت أتوبيس');
    ok(hrefs.includes('https://dey-el-maarefa.onrender.com'), 'كارت ضي المعرفة');
    ok(hrefs.includes('https://mubaraza.onrender.com'), 'كارت معركة عالم التوهان');
    ok((await page.getAttribute('#app', 'dir')) === 'rtl', 'الهاب RTL');

    /* ------------------------------ إكس أو ------------------------------ */
    console.log('\n[إكس أو — ضد الكمبيوتر]');
    await page.goto(url('xo'), { waitUntil: 'load' });
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    ok((await page.locator('.xo-bigboard').count()) === 9, '9 لوحات');
    ok((await page.locator('.xo-cell').count()) === 81, '81 خانة');
    await page.locator('.xo-cell.free').first().click();
    await sleep(700);
    const filled = await page.evaluate(() => Array.from(document.querySelectorAll('.xo-cell')).filter((c) => c.textContent.trim()).length);
    ok(filled === 2, 'الكمبيوتر ردّ على نقلتي', 'filled=' + filled);
    ok((await page.locator('.xo-bigboard.forced').count()) === 1, 'اللوحة المفروضة ظاهرة');

    for (let i = 0; i < 120; i++) {
      if (await page.locator('.over').count()) break;
      const free = page.locator('.xo-cell.free');
      if ((await free.count()) === 0) { await sleep(400); continue; }
      await free.first().click();
      await sleep(230);
    }
    await sleep(700);
    ok((await page.locator('.over').count()) === 1, 'مباراة إكس أو خلصت');
    const lineCount = await page.evaluate(() => document.querySelectorAll('.xo-line path').length);
    ok(lineCount > 0, 'خط الفوز اتـرسم', 'paths=' + lineCount);
    const lineGeo = await page.evaluate(() => {
      const boards = Array.from(document.querySelectorAll('.xo-bigboard'));
      for (const b of boards) {
        const paths = b.querySelectorAll('.xo-line path');
        if (!paths.length) continue;
        const winCells = Array.from(b.querySelectorAll('.xo-cell.win'));
        if (!winCells.length) return { error: 'no win cells' };
        const rects = winCells.map((c) => c.getBoundingClientRect());
        const first = rects[0];
        const last = rects[rects.length - 1];
        const ax = first.left + first.width / 2;
        const ay = first.top + first.height / 2;
        const bx = last.left + last.width / 2;
        const by = last.top + last.height / 2;
        let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
        paths.forEach((p) => {
          const r = p.getBoundingClientRect();
          x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top);
          x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom);
        });
        return {
          dx: Math.round(Math.abs((x1 + x2) / 2 - (ax + bx) / 2)),
          dy: Math.round(Math.abs((y1 + y2) / 2 - (ay + by) / 2)),
          cells: winCells.length,
        };
      }
      return null;
    });
    ok(lineGeo && lineGeo.dx < 18 && lineGeo.dy < 18, 'خط الفوز على الخانات اللي كسبت بالظبط', JSON.stringify(lineGeo));
    const overTxt = await page.locator('.over h3').innerText();
    ok(/كسب|تعادل/.test(overTxt), 'شاشة النتيجة', overTxt);

    /* --------------------- إكس أو أونلاين + لينك الدعوة --------------------- */
    console.log('\n[إكس أو — غرفة أونلاين]');
    const ctxB = await browser.newContext(phone);
    const p2 = await ctxB.newPage();
    p2.on('pageerror', (e) => errs.push('p2: ' + e.message));

    await page.goto(url('xo'), { waitUntil: 'load' });
    await page.locator('.opt', { hasText: 'غرفة أونلاين' }).click();
    await page.fill('#in-name', 'مصطفى');
    await page.click('#btn-start');
    await page.waitForSelector('#screen-lobby.on');
    await page.waitForFunction(() => /^[A-Z0-9]{4}$/.test((document.querySelector('.code-box .code') || {}).textContent || ''));
    const code = (await page.locator('.code-box .code').innerText()).trim();
    const shareLink = (await page.locator('#share-link').innerText()).trim();
    ok(shareLink.endsWith('/r/' + code), 'لينك الدعوة فيه كود الغرفة', shareLink);

    await p2.goto(shareLink.replace(/^https?:\/\/[^/]+/, 'http://127.0.0.1:' + APPS.xo.port) + '?fast=1', { waitUntil: 'load' });
    await p2.waitForSelector('#screen-setup.on');
    const preCode = await p2.inputValue('#in-code');
    ok(preCode === code, 'الكود بيتقرأ من اللينك', preCode);
    await p2.fill('#in-name', 'منة');
    await p2.click('#btn-start');
    await p2.waitForSelector('#screen-lobby.on');
    await sleep(800);
    const lobby = await page.locator('.lobby-list').innerText();
    ok(lobby.includes('منة'), 'التاني دخل الغرفة', lobby.replace(/\n/g, ' '));

    await page.click('#btn-lobby-start');
    await page.waitForSelector('#screen-game.on');
    await p2.waitForSelector('#screen-game.on');
    await sleep(700);
    await page.locator('.xo-cell.free').first().click();
    await sleep(900);
    const f1 = await page.evaluate(() => document.querySelectorAll('.xo-cell:not(:empty)').length);
    const f2 = await p2.evaluate(() => Array.from(document.querySelectorAll('.xo-cell')).filter((c) => c.textContent.trim()).length);
    ok(f1 === 1 && f2 === 1, 'النقلة وصلت للتليفون التاني', f1 + '/' + f2);
    await p2.locator('.xo-cell.free').first().click();
    await sleep(900);
    const f3 = await page.evaluate(() => Array.from(document.querySelectorAll('.xo-cell')).filter((c) => c.textContent.trim()).length);
    ok(f3 === 2, 'نقلة التاني رجعت للأول', 'filled=' + f3);

    /* ------------------------------ السلم والتعبان ------------------------------ */
    console.log('\n[السلم والتعبان — ضد صديق]');
    await page.goto(url('snakes'), { waitUntil: 'load' });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.locator('.chip', { hasText: '2' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(300);
    ok((await page.locator('.sn-cell').count()) === 100, '100 خانة');
    ok((await page.locator('.sn-piece').count()) === 2, 'قطعتين');
    const colors = await page.evaluate(() => Array.from(document.querySelectorAll('.sn-piece')).map((p) => getComputedStyle(p).getPropertyValue('--pc').trim()));
    ok(new Set(colors).size === 2, 'كل قطعة لون مختلف', colors.join(','));
    ok((await page.locator('.sn-svg path').count()) >= 8, 'التعابين مرسومة', 'paths=' + (await page.locator('.sn-svg path').count()));
    ok((await page.locator('.sn-svg line').count()) >= 16, 'السلالم مرسومة');
    ok((await page.locator('.die i').count()) === 9, 'الزهر مربع بـ9 نقط');

    let sawLadder = false, sawSnake = false, rolls = 0;
    for (let i = 0; i < 160; i++) {
      if (await page.locator('.over').count()) break;
      const btn = page.locator('#sn-roll');
      if (await btn.isDisabled()) { await sleep(140); continue; }
      await btn.click();
      rolls++;
      await sleep(190);
      const log = await page.locator('#sn-log').innerText().catch(() => '');
      if (log.includes('سلم')) sawLadder = true;
      if (log.includes('تعبان')) sawSnake = true;
    }
    await sleep(800);
    ok(rolls > 5, 'الزهر اترمي كتير', 'rolls=' + rolls);
    ok(sawLadder || sawSnake, 'سلم/تعبان اشتغلوا فعلاً', 'ladder=' + sawLadder + ' snake=' + sawSnake);
    ok((await page.locator('.over').count()) === 1, 'حد وصل 100 واللعبة خلصت');
    const snOver = await page.locator('.over h3').innerText().catch(() => '');
    ok(/كسب/.test(snOver), 'فايز في السلم والتعبان', snOver);

    /* ------------------------------ أتوبيس ------------------------------ */
    console.log('\n[أتوبيس كومبليت — ضد صديق]');
    await page.goto(url('autobus'), { waitUntil: 'load' });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.locator('.chip', { hasText: '2' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(400);
    const letter = (await page.locator('#ab-letter').innerText()).trim();
    ok(letter.length === 1, 'الحرف ظهر', letter);
    const rows1 = await page.locator('.ab-block').nth(0).locator('.ab-row').count();
    const rows2 = await page.locator('.ab-block').nth(1).locator('.ab-row').count();
    ok(rows1 === 6 && rows2 === 6, '6 خانات لكل لاعب', rows1 + '/' + rows2);
    const labels = await page.locator('.ab-block').nth(0).locator('.ab-row label').allInnerTexts();
    ok(labels.join('|') === 'ولد|بنت|نبات|جماد|حيوان|بلاد', 'الخانات الستة بالترتيب', labels.join('|'));

    const bank = WORDS[letter] || {};
    const w = (f) => (bank[f] && bank[f][0]) || letter + 'ا';
    const dup = w('بلاد');
    const inputs1 = page.locator('.ab-block').nth(0).locator('input');
    const inputs2 = page.locator('.ab-block').nth(1).locator('input');
    const a1 = [w('ولد'), w('بنت'), w('نبات'), w('جماد'), w('حيوان'), dup];
    const a2 = [w('ولد'), w('بنت') + 'ه', w('نبات') + 'ه', w('جماد') + 'ه', w('حيوان') + 'ه', dup];
    for (let i = 0; i < 6; i++) {
      await inputs1.nth(i).fill(a1[i]);
      await inputs2.nth(i).fill(a2[i]);
    }
    await inputs2.nth(0).fill('زززز');
    await sleep(500);
    await page.click('#ab-stop');
    await page.waitForSelector('#ab-review .review-row');
    await sleep(1200);
    const reviewRows = await page.locator('.review-row').count();
    ok(reviewRows === 12, '12 صف مراجعة (6 خانات × لاعبين)', 'rows=' + reviewRows);
    const reviewTxt = await page.locator('#ab-review').innerText();
    ok(reviewTxt.includes('اعتراض'), 'زر الاعتراض موجود');
    ok((await page.locator('.review-row .pts.zero').count()) >= 1, 'فيه صفر (غلط أو مكرر أو فاضي)');
    await page.locator('.review-row button.d').first().click();
    await sleep(400);
    ok((await page.locator('.review-row.disputed').count()) >= 1, 'الاعتراض بيشطب');
    const readyBtn = page.locator('#ab-ready');
    ok(!(await readyBtn.isDisabled()), 'زر تم شغال بعد الفحص');
    await readyBtn.click();
    await sleep(1000);
    const roundTxt = await page.locator('#ab-round').innerText();
    ok(roundTxt.includes('2'), 'الجولة التانية بدأت', roundTxt);

    ok(errs.length === 0, 'مفيش أخطاء جافاسكريبت', errs.slice(0, 4).join(' | '));
  } catch (e) {
    fails.push('استثناء: ' + e.message);
    console.log('  ✗ استثناء: ' + e.message);
  } finally {
    await browser.close().catch(() => {});
    procs.forEach((p) => p.kill());
  }

  console.log('\n' + (fails.length ? 'فشل ' + fails.length + ' اختبار من ' + (pass + fails.length) : 'نجح كل اختبارات المتصفح (' + pass + ')'));
  if (fails.length) { fails.forEach((f) => console.log(' - ' + f)); process.exit(1); }
})();
