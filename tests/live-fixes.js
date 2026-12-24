'use strict';
/* تحقق من الإصلاحات على اللينك الحقيقي */
const { chromium } = require('playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
const fails = [];
const ok = (c, n, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fails.push(n + ' ' + (extra || '')); console.log('  ✗ ' + n + ' ' + (extra || '')); } };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));

  try {
    /* السلم والتعبان: الزهر بيتقلب + الإيقاع */
    await page.goto('https://alam-snakes.onrender.com/', { waitUntil: 'load', timeout: 60000 });
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(400);
    const before = await page.evaluate(() => document.querySelector('#sn-roll').textContent);
    await page.click('#sn-roll');
    /* نجمع عدد النقط كل 80ms — لازم يتغير أكتر من مرة */
    const faces = [];
    for (let i = 0; i < 22; i++) {
      faces.push(await page.evaluate(() => document.querySelectorAll('.die i.on').length));
      await sleep(80);
    }
    const distinct = new Set(faces).size;
    ok(distinct >= 3, 'النقط بتتغير أثناء الرمي (زهر بيتقلب)', 'أشكال مختلفة: ' + distinct + ' -> ' + faces.join(','));
    await sleep(1800);
    const pos = await page.evaluate(() => S.state.pos[0]);
    ok(pos > 0, 'القطعة اتحركت بعد الزهر', 'خانة ' + pos);
    const logTxt = await page.locator('#sn-log').innerText();
    ok(/رمى/.test(logTxt), 'الرمية مسجلة', logTxt.split('\n')[0]);

    /* إكس أو: خط الفوز على الخانات */
    await page.goto('https://alam-xo.onrender.com/', { waitUntil: 'load', timeout: 60000 });
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    const geo = await page.evaluate(() => {
      const st = Engine.create('xo', ['أ', 'ب'], {}, Date.now());
      st.boards[4] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
      st.bigWins[4] = 0;
      st.turn = 1;
      S.state = st;
      GAMES_UI.xo.mount(document.querySelector('#board'), ctx());
      GAMES_UI.xo.update(st, ctx());
      const b = document.querySelectorAll('.xo-bigboard')[4];
      const paths = b.querySelectorAll('.xo-line path');
      const cs = [0, 1, 2].map((i) => b.querySelector('.xo-cell[data-c="' + i + '"]').getBoundingClientRect());
      const ax = cs[0].left + cs[0].width / 2, ay = cs[0].top + cs[0].height / 2;
      const bx = cs[2].left + cs[2].width / 2, by = cs[2].top + cs[2].height / 2;
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      paths.forEach((p) => { const r = p.getBoundingClientRect(); x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top); x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom); });
      return { n: paths.length, dx: Math.round(Math.abs((x1 + x2) / 2 - (ax + bx) / 2)), dy: Math.round(Math.abs((y1 + y2) / 2 - (ay + by) / 2)) };
    });
    ok(geo.n >= 3 && geo.dx <= 16 && geo.dy <= 16, 'خط الفوز على الخانات على اللينك الحقيقي', JSON.stringify(geo));

    /* أتوبيس: مفيش كمبيوتر + 6 خانات + 50 ثانية */
    await page.goto('https://alam-autobus.onrender.com/', { waitUntil: 'load', timeout: 60000 });
    const modes = await page.locator('.opt').allInnerTexts();
    ok(!modes.join(' ').includes('الكمبيوتر'), 'مفيش وضع ضد الكمبيوتر في أتوبيس', modes.join(' | '));
    await page.locator('.opt', { hasText: 'ضد صديق' }).click();
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(300);
    const labels = await page.locator('.ab-block').nth(0).locator('.ab-row label').allInnerTexts();
    ok(labels.join('|') === 'ولد|بنت|نبات|جماد|حيوان|بلاد', 'الخانات الستة الجديدة', labels.join('|'));
    const t = Number(await page.locator('#ab-time').innerText());
    ok(t >= 48 && t <= 50, 'الوقت 50 ثانية', String(t));

    ok(errs.length === 0, 'مفيش أخطاء', errs.slice(0, 3).join(' | '));
  } catch (e) {
    fails.push('استثناء: ' + e.message);
    console.log('  ✗ استثناء: ' + e.message);
  } finally {
    await browser.close().catch(() => {});
  }
  console.log('\n' + (fails.length ? 'فشل ' + fails.length + ' من ' + (pass + fails.length) : 'نجح (' + pass + ')'));
  if (fails.length) process.exit(1);
})();
