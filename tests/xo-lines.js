'use strict';
/* خط الفوز في إكس أو: أفقي ورأسي وقطري + الخط الكبير — كلهم على الخانات بالظبط */
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/../games/xo', env: { ...process.env, PORT: '3611' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await sleep(1300);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ar-EG' })).newPage();
  let pass = 0;
  const fails = [];
  const ok = (c, n, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fails.push(n + ' ' + (extra || '')); console.log('  ✗ ' + n + ' ' + (extra || '')); } };

  try {
    await page.goto('http://127.0.0.1:3611/?fast=1', { waitUntil: 'load' });
    await page.click('#btn-start');
    await page.waitForSelector('#screen-game.on');
    await sleep(300);

    const cases = [
      { name: 'أفقي', board: 4, line: [0, 1, 2], cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null] },
      { name: 'رأسي', board: 4, line: [1, 4, 7], cells: ['O', 'X', 'O', 'O', 'X', null, null, 'X', null] },
      { name: 'قطري', board: 4, line: [0, 4, 8], cells: ['X', 'O', null, 'O', 'X', null, null, null, 'X'] },
      { name: 'قطري معكوس', board: 2, line: [2, 4, 6], cells: ['O', null, 'X', null, 'X', null, 'X', null, 'O'] },
    ];

    for (const c of cases) {
      const geo = await page.evaluate((cs) => {
        const st = Engine.create('xo', ['أ', 'ب'], {}, Date.now());
        st.boards[cs.board] = { cells: cs.cells.slice(), winner: 0, line: cs.line.slice() };
        st.bigWins[cs.board] = 0;
        st.turn = 1;
        st.last = null;
        S.state = st;
        GAMES_UI.xo.mount(document.querySelector('#board'), ctx());
        GAMES_UI.xo.update(st, ctx());
        const b = document.querySelectorAll('.xo-bigboard')[cs.board];
        const paths = b.querySelectorAll('.xo-line path');
        const winCells = cs.line.map((i) => b.querySelector('.xo-cell[data-c="' + i + '"]'));
        const r0 = winCells[0].getBoundingClientRect();
        const r1 = winCells[winCells.length - 1].getBoundingClientRect();
        const ax = r0.left + r0.width / 2, ay = r0.top + r0.height / 2;
        const bx = r1.left + r1.width / 2, by = r1.top + r1.height / 2;
        let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
        paths.forEach((p) => {
          const r = p.getBoundingClientRect();
          x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top);
          x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom);
        });
        return { paths: paths.length, dx: Math.round(Math.abs((x1 + x2) / 2 - (ax + bx) / 2)), dy: Math.round(Math.abs((y1 + y2) / 2 - (ay + by) / 2)), w: Math.round(Math.abs(x2 - x1)), h: Math.round(Math.abs(y2 - y1)) };
      }, c);
      ok(geo.paths >= 3, 'خط ' + c.name + ' اتـرسم (' + geo.paths + ' طبقة)');
      ok(geo.dx <= 16 && geo.dy <= 16, 'خط ' + c.name + ' في مكانه', JSON.stringify(geo));
    }

    /* الخط الكبير بين ثلاث لوحات */
    const bigGeo = await page.evaluate(() => {
      const st = Engine.create('xo', ['أ', 'ب'], {}, Date.now());
      [0, 3, 6].forEach((i) => {
        st.boards[i] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
        st.bigWins[i] = 0;
      });
      st.bigLine = [0, 3, 6];
      st.winner = 0;
      S.state = st;
      GAMES_UI.xo.mount(document.querySelector('#board'), ctx());
      GAMES_UI.xo.update(st, ctx());
      const big = document.querySelector('.xo-big');
      const svg = big.querySelector('.xo-line-big');
      const paths = svg.querySelectorAll('path');
      const boards = document.querySelectorAll('.xo-bigboard');
      const r0 = boards[0].getBoundingClientRect();
      const r1 = boards[6].getBoundingClientRect();
      const ax = r0.left + r0.width / 2, ay = r0.top + r0.height / 2;
      const bx = r1.left + r1.width / 2, by = r1.top + r1.height / 2;
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      paths.forEach((p) => {
        const r = p.getBoundingClientRect();
        x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top);
        x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom);
      });
      return { paths: paths.length, dx: Math.round(Math.abs((x1 + x2) / 2 - (ax + bx) / 2)), dy: Math.round(Math.abs((y1 + y2) / 2 - (ay + by) / 2)) };
    });
    ok(bigGeo.paths >= 3, 'خط اللوحات الكبير اتـرسم');
    ok(bigGeo.dx <= 18 && bigGeo.dy <= 18, 'خط اللوحات الكبير في مكانه', JSON.stringify(bigGeo));
  } catch (e) {
    fails.push('استثناء ' + e.message);
    console.log('  ✗ استثناء ' + e.message);
  } finally {
    await browser.close().catch(() => {});
    srv.kill();
  }
  console.log('\n' + (fails.length ? 'فشل ' + fails.length + ' من ' + (pass + fails.length) : 'نجح (' + pass + ')'));
  if (fails.length) process.exit(1);
})();
