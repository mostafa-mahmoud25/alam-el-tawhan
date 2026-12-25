'use strict';
/* اختبار انحدار لقاعدة الفوز في السلم والتعبان:
   اللي يوصل 100 أو يعديها يكسب على طول، والقطعة بتقف على 100 (مش 101+، ومش
   رجوع لورا)، والدور ما بيعديش والخصم ما بيرميش بعد الفوز.
   1) 96 + 5 = 101 → فوز والقطعة على 100.
   2) 99 + 1 = 100 بالظبط → فوز.
   3) سلم بيوصل لـ 100 (أو يعديها) → فوز والقطعة على 100.
   4) تعبان قريب من النهاية مش بيكسب حد.
   5) بعد الفوز: رمية الخصم مرفوضة والحالة ما بتتغيرش.
   6) لعبة كاملة: مفيش خانة أكبر من 100، واللعبة بتنتهي بفايز.
   + في المتصفح: القطعة بتوصل 100 قبل ما كارت الفوز يظهر. */

const path = require('path');
const { spawn } = require('child_process');
const E = require('../games/snakes/src/engine');

let pass = 0;
const fails = [];
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fails.push(name + (extra ? ' — ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}
function eq(a, b, name) {
  ok(JSON.stringify(a) === JSON.stringify(b), name, 'متوقع ' + JSON.stringify(b) + ' وجاء ' + JSON.stringify(a));
}
/* قيمة rng اللي بتطلع وش زهر معين */
function dieRng(v) {
  return (v - 0.5) / 6;
}
function roll(pos, die, rngState) {
  const s = (rngState || E.create('snakes', ['أ', 'ب'], {}, Date.now()));
  s.pos = [pos, 0];
  s.turn = 0;
  return E.act(s, 0, { type: 'roll' }, { rng: () => dieRng(die) });
}

console.log('\n[1] 96 + 5 = 101 → فوز فورًا');
{
  const r = roll(96, 5);
  eq(r.state.die, 5, 'الزهر 5');
  eq(r.state.pos[0], 100, 'القطعة على 100 مش 101 ولا 96');
  eq(r.state.winner, 0, 'اللي عدّى 100 كسب');
  eq(r.state.turn, 0, 'الدور ما عدّاش');
  eq(r.state.move.kind, 'overshoot', 'النقلة متسجلة كتعدية');
  eq(r.state.move.land, 100, 'الهبوط اتقفل على 100');
  eq(r.state.move.path, [97, 98, 99, 100], 'الحركة المرئية بتنتهي على 100');
  eq(r.state.log.length, 1, 'سطر واحد في السجل');
  ok(r.state.pos.every((p) => p <= 100), 'مفيش قطعة برة اللوحة');
}

console.log('\n[2] 99 + 1 = 100 بالظبط → فوز');
{
  const r = roll(99, 1);
  eq(r.state.pos[0], 100, 'القطعة على 100');
  eq(r.state.winner, 0, 'فوز');
  eq(r.state.turn, 0, 'الدور ما عدّاش');
  const r2 = roll(96, 4);
  eq(r2.state.pos[0], 100, '96 + 4 = 100 برضه فوز');
  eq(r2.state.winner, 0, 'فوز بالوصول بالظبط');
  const r3 = roll(95, 6);
  eq(r3.state.pos[0], 100, '95 + 6 = 101 → 100');
  eq(r3.state.winner, 0, 'فوز بالتعدية من 95');
}

console.log('\n[3] سلم بيوصل لـ 100 أو يعديها');
{
  /* مفيش سلم في اللوحة بيعدي 100، فبنحقن واحد عشان نتأكد إن القاعدة سليمة */
  E.LADDERS[95] = 104;
  try {
    const r = roll(92, 3);
    eq(r.state.move.kind, 'ladder', 'طلع سلم');
    eq(r.state.move.land, 95, 'هبط على 95');
    eq(r.state.pos[0], 100, 'السلم قفل على 100');
    eq(r.state.winner, 0, 'السلم اللي بيعدي 100 فوز');
    eq(r.state.move.path, [93, 94, 95], 'الحركة المرئية للخانة اللي عليها السلم');
  } finally {
    delete E.LADDERS[95];
  }
  E.LADDERS[97] = 100;
  try {
    const r = roll(96, 1);
    eq(r.state.pos[0], 100, 'سلم بيوصل 100 بالظبط → 100');
    eq(r.state.winner, 0, 'وسلم بيوصل 100 فوز');
  } finally {
    delete E.LADDERS[97];
  }
  /* سلم عادي قريب من النهاية لسه شغال زي ما هو */
  const r = roll(68, 3);
  eq(r.state.move.kind, 'ladder', '68 + 3 = 71 → سلم');
  eq(r.state.pos[0], 91, 'السلم وصله 91');
  eq(r.state.winner, null, 'السلم العادي مش فوز');
}

console.log('\n[4] تعبان قريب من النهاية مش بيكسب حد');
{
  const r = roll(94, 4);
  eq(r.state.move.kind, 'snake', '94 + 4 = 98 → تعبان');
  eq(r.state.pos[0], 79, 'التعبان نزّله 79');
  eq(r.state.winner, null, 'مفيش فوز');
  eq(r.state.turn, 1, 'الدور عدّى عادي');
}

console.log('\n[5] بعد الفوز: الخصم ما بيرميش');
{
  const r = roll(96, 5);
  const s = r.state;
  const after = E.act(s, 1, { type: 'roll' }, { rng: () => dieRng(6) });
  eq(after.state.pos, s.pos, 'المراكز ما اتغيرتش');
  eq(after.state.winner, 0, 'الفايز زي ما هو');
  eq(after.state.rolls, s.rolls, 'مفيش رمية جديدة');
  eq(after.events.length, 0, 'مفيش أحداث');
  const again = E.act(s, 0, { type: 'roll' }, { rng: () => dieRng(6) });
  eq(again.state.rolls, s.rolls, 'الفايز نفسه ما يقدرش يرمي تاني');
}

console.log('\n[6] لعبة كاملة: مفيش خانة > 100 واللعبة بتخلص بفايز');
{
  let s = E.create('snakes', ['أ', 'ب', 'ج'], {}, Date.now());
  let turns = 0;
  let bad = null;
  while (s.winner === null && turns < 4000) {
    const p = s.turn;
    const r = E.act(s, p, { type: 'roll' }, { rng: Math.random });
    s = r.state;
    turns++;
    if (s.pos.some((x) => x > 100 || x < 0)) { bad = 'خانة برة اللوحة: ' + JSON.stringify(s.pos); break; }
    if (s.move && s.move.to > 100) { bad = 'الهبوط ' + s.move.to; break; }
  }
  ok(!bad, 'مفيش خانة أكبر من 100 في ' + turns + ' رمية', bad);
  ok(s.winner !== null, 'اللعبة خلصت بفايز بعد ' + turns + ' رمية');
  ok(s.pos[s.winner] === 100, 'الفايز واقف على 100 بالظبط', String(s.pos[s.winner]));
  ok(s.log.length === turns, 'كل رمية سطر واحد في السجل');
  const last = s.log[s.log.length - 1];
  ok(last.player === s.winner && last.to === 100, 'آخر رمية هي رمية الفوز');
}

/* ------------------------- في المتصفح: ترتيب الظهور ------------------------- */
(async () => {
  const { chromium } = require('playwright-core');
  const PORT = 3413;
  const BASE = 'http://127.0.0.1:' + PORT + '/';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '../games/snakes'),
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  let browser;
  try {
    await sleep(1400);
    browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG',
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fails.push('pageerror: ' + e.message));
    console.log('\n[7] في المتصفح: القطعة بتوصل 100 قبل كارت الفوز');
    await page.goto(BASE);
    await page.click('text=ضد صديق');
    await page.click('#btn-start');
    await page.waitForSelector('#sn-roll');

    /* بنقرا المراكز من شريط اللاعبين وبنسوق الرمية عشان نقرّب اللاعب من 100 */
    const state = () => page.evaluate(() => ({
      strip: [...document.querySelectorAll('#players-strip .pl')].map((d) => ({
        name: d.querySelector('b').innerText,
        pos: Number((d.querySelector('span').innerText.match(/خانة (\d+)/) || [0, 0])[1]),
      })),
      turn: (document.getElementById('sn-roll').textContent.match(/— (.+)$/) || [])[1] || '',
      over: !!document.querySelector('.over'),
      title: document.querySelector('.over h3') ? document.querySelector('.over h3').innerText : '',
      pieces: [...document.querySelectorAll('.sn-piece')].map((p) => p.style.right + '|' + p.style.bottom),
      log: [...document.querySelectorAll('#sn-log div')].map((d) => d.innerText),
    }));

    const LADDERS = E.LADDERS;
    const SNAKES = E.SNAKES;
    function pickDie(pos) {
      /* وش يكسب لو ممكن، وإلا يقرّب من 100 من غير تعبان */
      let best = null;
      for (let d = 1; d <= 6; d++) {
        const land = pos + d;
        if (land >= 100) return d;
        if (SNAKES[land]) continue;
        const to = LADDERS[land] || land;
        if (to >= 100) return d;
        if (!best || to > best.to) best = { d, to };
      }
      return best ? best.d : 6;
    }

    let winTap = null;
    for (let i = 0; i < 200 && !winTap; i++) {
      const st = await state();
      if (st.over) break;
      const idx = Number((st.turn.match(/\d+/) || [0, 1])[0]) - 1;
      const pos = st.strip[idx] ? st.strip[idx].pos : 0;
      const die = pickDie(pos);
      const wins = pos + die >= 100 || (LADDERS[pos + die] || 0) >= 100;
      await page.evaluate((d) => {
        let n = 0;
        Math.random = () => { n++; return n === 1 ? (d - 0.5) / 6 : 0.3 + (n % 6) * 0.1; };
      }, die);
      await page.click('#sn-roll');
      if (wins) {
        /* من لحظة رمية الفوز: الكارت ما يظهرش والقطعة لسه بتتمشي */
        const watch = await page.evaluate(async () => {
          const out = [];
          for (let i = 0; i < 100; i++) {
            await new Promise((r) => setTimeout(r, 80));
            out.push({
              t: (i + 1) * 80,
              over: !!document.querySelector('.over'),
              busy: !!(window.GAMES_UI && window.GAMES_UI.snakes && window.GAMES_UI.snakes.busyNow && window.GAMES_UI.snakes.busyNow()),
            });
            if (out[out.length - 1].over) break;
          }
          return out;
        });
        winTap = { pos, die, watch };
      } else {
        await page.waitForFunction(() => {
          const b = document.getElementById('sn-roll');
          return b && !b.disabled;
        }, null, { timeout: 15000 });
      }
    }

    ok(!!winTap, 'اللعبة وصلت لرمية الفوز');
    if (winTap) {
      console.log('  · رمية الفوز: من ' + winTap.pos + ' بزهر ' + winTap.die);
      const firstOver = winTap.watch.find((w) => w.over);
      ok(!!firstOver, 'كارت الفوز ظهر');
      ok(!winTap.watch.some((w) => w.over && w.busy), 'الكارت ما ظهرش والقطعة لسه بتتمشي');
      ok(winTap.watch.some((w) => w.busy && !w.over), 'فيه لحظة حركة اترسمت قبل الكارت');
      const s2 = await state();
      const at = s2.pieces.map((p) => p.split('|').map((x) => Number((x.match(/calc\(([-\d.]+)%/) || [0, 0])[1])));
      const onCell100 = at.some(([r, b]) => Math.abs(r) < 1.5 && Math.abs(b - 90) < 1.5);
      ok(onCell100, 'القطعة مرسومة جوه خانة 100 (مش 101 ولا 99)', JSON.stringify(at));
      ok(/خانة 100/.test(await page.evaluate(() => document.getElementById('players-strip').innerText)), 'الفايز على خانة 100');
      ok(/كسب/.test(s2.title), 'الكارت بيقول مين كسب', s2.title);
      ok(/كسب/.test(s2.log[0] || ''), 'السجل بيقول كسب', s2.log[0]);
      ok(s2.log.filter((t) => /كسب/.test(t)).length === 1, 'سطر واحد بس في السجل بيقول كسب', JSON.stringify(s2.log));
      ok(await page.evaluate(() => document.getElementById('sn-roll').disabled), 'الزرار مقفول بعد الفوز');
      await page.screenshot({ path: path.join(__dirname, '../win-local.png') });
    }
  } catch (e) {
    fails.push('browser: ' + e.message);
    console.log('  ✗ ' + e.message);
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
  console.log('\n' + pass + ' نجح، ' + fails.length + ' فشل');
  if (fails.length) { fails.forEach((f) => console.log(' - ' + f)); process.exit(1); }
})();
