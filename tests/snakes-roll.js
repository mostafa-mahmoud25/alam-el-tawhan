'use strict';
/* اختبار انحدار للسلم والتعبان:
   1) الرمية بتتحل مرة واحدة: القطعة تمشي، السجل يزيد سطر واحد، والدور يعدي.
   2) القطعة ما تتقفزش للخانة الأخيرة قبل الحركة (الحالة بتتحل على طول،
      فالرسم المبكر كان بينقلها للخانة الجديدة وترجع تنط خانة خانة).
   3) الضغط الزيادة أثناء حركة الزهر يتتجاهل ومش بيبلع الدور.
   4) مفيش ليبل تحت الزهر — الوش لوحده هو اللي بيقول الرمية. */

const { spawn } = require('child_process');
const { chromium } = require('playwright-core');

const PORT = 3412;
const BASE = 'http://127.0.0.1:' + PORT + '/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
const fails = [];
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fails.push(name); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}

const HELPERS = `
  window.__h = {
    entries: () => [...document.querySelectorAll('#sn-log div')].map(d => d.innerText).filter(t => !t.includes('لسه مفيش')),
    pos: () => [...document.querySelectorAll('.sn-piece')].map(p => p.style.right + '|' + p.style.bottom),
    face: () => { const s = document.querySelector('.die svg'); return s ? s.dataset.face : null; },
    btn: () => document.getElementById('sn-roll'),
  };
`;

async function startGame(page, url) {
  await page.goto(url);
  await page.click('text=ضد صديق');
  await page.click('#btn-start');
  await page.waitForSelector('#sn-roll');
  await page.evaluate(HELPERS);
}

/* رمية واحدة مع مراقبة القطع كل 100ms أثناء حركة الزهر */
async function tapAndWatch(page) {
  return page.evaluate(async () => {
    const H = window.__h;
    const btn = H.btn();
    const before = { pos: H.pos(), logs: H.entries().length, btn: btn.textContent, dis: btn.disabled, face: H.face() };
    btn.click();
    const samples = [];
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 100));
      samples.push({ t: (i + 1) * 100, pos: H.pos(), dis: btn.disabled, face: H.face() });
    }
    const t0 = Date.now();
    while (btn.disabled && Date.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 80));
    await new Promise((r) => setTimeout(r, 200));
    return {
      before,
      samples,
      after: { pos: H.pos(), logs: H.entries().length, btn: btn.textContent, dis: btn.disabled, top: H.entries()[0] },
      cap: !!document.getElementById('sn-die-cap'),
    };
  });
}

function checkRoll(label, r, expectMove) {
  ok(r.before.dis === false, label + ': الزرار شغال قبل الرمية');
  const frozen = r.samples.every((s) => JSON.stringify(s.pos) === JSON.stringify(r.before.pos));
  ok(frozen, label + ': القطع ما اتقفزتش للخانة الأخيرة قبل الحركة', JSON.stringify(r.samples.map((s) => s.pos)));
  const faces = new Set(r.samples.map((s) => s.face));
  ok(faces.size > 1, label + ': الزهر لعب (' + faces.size + ' وش)');
  ok(r.after.logs === r.before.logs + 1, label + ': سطر واحد بس في السجل', r.before.logs + '→' + r.after.logs);
  ok(r.after.dis === false, label + ': الرمية اتحلت والدور عدّى', r.after.btn);
  if (expectMove) ok(JSON.stringify(r.after.pos) !== JSON.stringify(r.before.pos), label + ': القطعة اتحركت فعلاً');
  ok(r.cap === false, label + ': مفيش ليبل تحت الزهر');
}

(async () => {
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: __dirname + '/../games/snakes',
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
    await startGame(page, BASE);

    /* ---- الجزء الأول: زهر محدد عشان نضمن سلم وتعبان ونقيس التقفزة ---- */
    console.log('\n[1] رمية عادية + سلم + تعبان (زهر محدد)');
    /* زهر محدد: أول نداء في الدور هو الرمية، والباقي أوجه عشوائية للحركة */
    await page.evaluate(() => {
      window.__r = 0.55; window.__n = 0;
      Math.random = () => { window.__n++; return window.__n === 1 ? window.__r : (0.05 + (window.__n % 6) * 0.16); };
    });
    const r1 = await tapAndWatch(page);
    checkRoll('رمية 1', r1, true);
    ok(/سلم/.test(r1.after.top || ''), 'رمية 1: طلع سلم من 4', r1.after.top);

    const r2 = await tapAndWatch(page);
    checkRoll('رمية 2', r2, true);

    await page.evaluate(() => { window.__r = 0.4; window.__n = 0; }); /* نرد = 3 → 14+3=17 تعبان */
    const r3 = await tapAndWatch(page);
    checkRoll('رمية 3', r3, true);
    ok(/تعبان/.test(r3.after.top || ''), 'رمية 3: طلع تعبان من 17', r3.after.top);

    /* ---- الجزء الثاني: ضغط زيادة أثناء الحركة ---- */
    console.log('\n[2] ضغط زيادة أثناء حركة الزهر');
    const dbl = await page.evaluate(async () => {
      const H = window.__h;
      const btn = H.btn();
      const before = H.entries().length;
      btn.click(); btn.click(); btn.click();
      await new Promise((r) => setTimeout(r, 4500));
      return { before, after: H.entries().length, dis: btn.disabled, btn: btn.textContent, top: H.entries()[0] };
    });
    ok(dbl.after === dbl.before + 1, 'تلات ضغطات = رمية واحدة بس', dbl.before + '→' + dbl.after);
    ok(dbl.dis === false, 'اللعبة رجعت شغالة بعد الضغط الزيادة', dbl.btn);

    /* ---- الجزء الثالث: 25 دور متتابعين بأقصى سرعة ---- */
    console.log('\n[3] 25 دور متتابعين (fast)');
    await startGame(page, BASE + '?fast=1');
    let stuck = 0;
    for (let i = 0; i < 25; i++) {
      const r = await page.evaluate(async () => {
        const H = window.__h;
        const btn = H.btn();
        const t0 = Date.now();
        while (btn.disabled && Date.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 40));
        if (btn.disabled) return { stuck: true, btn: btn.textContent };
        const before = H.entries().length;
        const beforeTop = H.entries()[0];
        btn.click();
        await new Promise((r) => setTimeout(r, 30));
        btn.click();
        const t1 = Date.now();
        while (btn.disabled && Date.now() - t1 < 6000) await new Promise((r) => setTimeout(r, 40));
        await new Promise((r) => setTimeout(r, 60));
        return { stuck: btn.disabled, grew: H.entries().length - before, newTop: H.entries()[0] !== beforeTop, btn: btn.textContent, top: H.entries()[0] };
      });
      if (r.stuck) { stuck++; ok(false, 'دور ' + (i + 1) + ' علّق', JSON.stringify(r)); break; }
      if (!r.newTop) { ok(false, 'دور ' + (i + 1) + ': مفيش سطر جديد في السجل', JSON.stringify(r)); break; }
      if (/خلصت/.test(r.btn)) { console.log('  · اللعبة خلصت عند الدور ' + (i + 1) + ': ' + r.top); break; }
    }
    ok(stuck === 0, 'مفيش دور علّق في 25 دور');
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
  console.log('\n' + pass + ' نجح، ' + fails.length + ' فشل');
  if (fails.length) { fails.forEach((f) => console.log(' - ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
