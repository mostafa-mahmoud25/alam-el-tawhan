'use strict';
/* اختبارات منطق الألعاب والمصحح — من غير متصفح */

const fs = require('fs');
const path = require('path');
const E = require('../games/xo/src/engine');
const Bot = require('../games/xo/src/bot');
const E2 = require('../games/snakes/src/engine');
const E3 = require('../games/autobus/src/engine');
const Bot3 = require('../games/autobus/src/bot');
const { repair, checkCountry, rulesCheck } = require('../games/autobus/src/checker');

let pass = 0;
const fails = [];
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fails.push(name + (extra ? ' — ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}
function eq(a, b, name) {
  ok(JSON.stringify(a) === JSON.stringify(b), name, 'متوقع ' + JSON.stringify(b) + ' وجاء ' + JSON.stringify(a));
}
function seq(vals) {
  let i = 0;
  return () => vals[Math.min(i++, vals.length - 1)];
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('\n[نسخ المحرك في التطبيقات الثلاثة]');
{
  const a = fs.readFileSync(path.join(__dirname, '../games/xo/src/engine.js'), 'utf8');
  const b = fs.readFileSync(path.join(__dirname, '../games/snakes/src/engine.js'), 'utf8');
  const c = fs.readFileSync(path.join(__dirname, '../games/autobus/src/engine.js'), 'utf8');
  ok(a === b && b === c, 'محرك اللعبة نسخة واحدة في التطبيقات الثلاثة');
  eq(E3.FIELDS, ['ولد', 'بنت', 'نبات', 'جماد', 'حيوان', 'بلاد'], 'خانات أتوبيس الستة بالترتيب');
}

/* ============================== إكس أو ============================== */
console.log('\n[إكس أو المتطورة]');
{
  let s = E.create('xo', ['أنا', 'الكمبيوتر'], {}, Date.now());
  ok(s.forced === null, 'أول نقلة حرة');
  let r = E.act(s, 0, { type: 'move', b: 4, c: 0 });
  s = r.state;
  eq(s.forced, 0, 'الخانة 0 بترمي الخصم على اللوحة 0');
  ok(E.legal(s).every((m) => m.b === 0), 'كل النقلات في اللوحة المفروضة');
  ok(E.act(s, 1, { type: 'move', b: 5, c: 5 }).state === s, 'نقلة برة اللوحة المفروضة مرفوضة');

  s.boards[1] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
  s.bigWins[1] = 0;
  s.forced = 1;
  ok(E.legal(s).some((m) => m.b !== 1), 'لو اللوحة المفروضة محسومة → أي مكان');

  let t = E.create('xo', ['أ', 'ب'], {}, Date.now());
  t.boards[0] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
  t.bigWins[0] = 0;
  t.boards[3] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
  t.bigWins[3] = 0;
  t.boards[6] = { cells: ['O', 'O', null, 'X', 'X', null, null, null, null], winner: null, line: null };
  t.forced = 6;
  t.turn = 0;
  const res = E.act(t, 0, { type: 'move', b: 6, c: 5 });
  ok(res.state !== t, 'النقلة اتنفذت');
  eq(res.state.winner, 0, '3 لوحات على خط = فوز');
  eq(res.state.bigLine, [0, 3, 6], 'خط الفوز الكبير اتسجل للرسم');

  /* 3 و 4 لاعبين */
  let q = E.create('xo', ['أ', 'ب', 'ج'], {}, Date.now());
  eq(q.n, 3, '3 لاعبين');
  let q2 = E.act(q, 0, { type: 'move', b: 4, c: 4 }).state;
  eq(q2.turn, 1, 'الدور بيلف للاعب التاني');
  let q3 = E.act(q2, 1, { type: 'move', b: 4, c: 0 }).state;
  eq(q3.turn, 2, 'وبعدين للتالت');
  ok(q3.marks.length === 3, 'لكل لاعب علامة مختلفة');
}

/* ============================== السلم والتعبان ============================== */
console.log('\n[السلم والتعبان]');
{
  let s = E2.create('snakes', ['أ', 'ب'], {}, Date.now());
  s.pos = [3, 0]; s.turn = 0;
  let r = E2.act(s, 0, { type: 'roll' }, { rng: seq([0.0]) });
  eq(r.state.die, 1, 'الزهر 1');
  eq(r.state.pos[0], 14, '3 + 1 = 4 → سلم لـ 14');
  eq(r.state.move.kind, 'ladder', 'سلم');

  let t = E2.create('snakes', ['أ', 'ب'], {}, Date.now());
  t.pos = [15, 0]; t.turn = 0;
  let r2 = E2.act(t, 0, { type: 'roll' }, { rng: seq([0.25]) });
  eq(r2.state.pos[0], 7, '15 + 2 = 17 → تعبان لـ 7');
  eq(r2.state.move.kind, 'snake', 'تعبان');

  let u = E2.create('snakes', ['أ', 'ب'], {}, Date.now());
  u.pos = [97, 0]; u.turn = 0;
  let r3 = E2.act(u, 0, { type: 'roll' }, { rng: seq([0.9]) });
  eq(r3.state.pos[0], 100, '97 + 6 = 103 → يقف على 100');
  eq(r3.state.move.kind, 'overshoot', 'تجاوز');
  eq(r3.state.winner, 0, 'تعدية 100 فوز');

  let v = E2.create('snakes', ['أ', 'ب'], {}, Date.now());
  v.pos = [96, 0]; v.turn = 0;
  let r4 = E2.act(v, 0, { type: 'roll' }, { rng: seq([0.5]) });
  eq(r4.state.pos[0], 100, '96 + 4 = 100');
  eq(r4.state.winner, 0, 'فوز بالوصول بالظبط');

  let w = E2.create('snakes', ['أ', 'ب', 'ج', 'د'], {}, Date.now());
  eq(w.n, 4, '4 لاعبين');
  let r5 = E2.act(w, 0, { type: 'roll' }, { rng: seq([0.0]) });
  eq(r5.state.turn, 1, 'الدور بيلف');
  ok(r5.state.move.path.length === 1, 'مسار الحركة خطوة خطوة للرسم');
}

/* ============================== أتوبيس ============================== */
console.log('\n[أتوبيس كومبليت]');
{
  ok(E3.startsWithLetter('أحمد', 'ا'), 'أحمد = ا');
  ok(E3.startsWithLetter('إيمان', 'ا'), 'إيمان = ا');
  ok(E3.startsWithLetter('آية', 'ا'), 'آية = ا');
  ok(E3.startsWithLetter('القاهرة', 'ق'), '"ال" التعريف بتتشال');
  ok(E3.startsWithLetter('سلمى', 'س'), 'سلمى = س');
  ok(!E3.startsWithLetter('محمد', 'س'), 'محمد ≠ س');
  eq(E3.answerKey('سلمى'), E3.answerKey('سلمي'), 'ة/ى بتتطبع');

  let s = E3.create('autobus', ['أنا', 'الكمبيوتر'], { maxRounds: 1 }, Date.now());
  s.letter = 'س';
  s.phase = 'playing';
  s.stopped = null;
  s.answers = [
    { ولد: 'سامي', بنت: 'سارة', نبات: 'سرو', جماد: 'سيارة', حيوان: 'سمكة', بلاد: 'سوريا' },
    { ولد: 'سامي', بنت: 'سلمى', نبات: 'سرو', جماد: 'سرير', حيوان: 'سمكة', بلاد: '' },
  ];
  let r = E3.act(s, 0, { type: 'stop' });
  eq(r.state.phase, 'review', 'ستوب بيوقف الجولة للكل');
  const preview = E3.scoreRound(r.state);
  eq(preview[0], [5, 5], 'إجابة مكررة = 5 لكل واحد');
  eq(preview[1], [10, 10], 'إجابتين مختلفتين = 10');
  eq(preview[5], [10, 0], 'فاضي = 0');

  let d = E3.act(r.state, 1, { type: 'dispute', player: 0, field: 'بنت', on: true });
  eq(E3.scoreRound(d.state)[1][0], 0, 'الإجابة المعترض عليها = 0');

  /* المصحح: تصحيح خطأ سريع + خانة بلد */
  const fixed = repair('اسيارة', 'س');
  ok(fixed.ok && fixed.value.startsWith('س'), 'حرف زيادة قبل الحرف بتتصحح', fixed.value);
  ok(repair('ممحمد', 'م').ok, 'حرف مكرر في الأول مقبول');
  ok(repair('العراق', 'ع').ok, '"ال" التعريف بتتشال قبل الفحص');
  ok(!repair('ززز', 'س').ok, 'حرف غلط بيفضل غلط');
  ok(checkCountry('مصر').ok, 'مصر دولة');
  ok(checkCountry('السعودية').ok, 'السعودية دولة');
  ok(!checkCountry('القاهرة').ok, 'القاهرة مش دولة');
  ok(!checkCountry('الجيزة').ok, 'الجيزة مش دولة');

  const rules = rulesCheck('س', [{ ولد: 'سسيارة', بنت: 'سارة', نبات: 'سرو', جماد: 'قلم', حيوان: 'سمكة', بلاد: 'سويسرا' }], E3.FIELDS);
  eq(rules.find((x) => x.field === 'ولد').ok, true, 'القواعد بتقبل الخطأ السريع');
  eq(rules.find((x) => x.field === 'جماد').ok, false, 'القواعد بترفض الحرف الغلط');
  eq(rules.find((x) => x.field === 'بلاد').ok, true, 'سويسرا دولة');

  /* نتيجة الفحص بتتحفظ في الحالة */
  let c = E3.act(r.state, 0, {
    type: 'check',
    results: [
      { p: 0, field: 'بلاد', value: 'سوريا', ok: true },
      { p: 1, field: 'بنت', value: 'سلمى', ok: false, why: 'مش بنت' },
    ],
  }).state;
  ok(c.checked, 'الفحص اتسجل');
  eq(E3.scoreRound(c)[1][1], 0, 'إجابة رفضها المصحح = 0');

  /* جولة كاملة: لازم الكل يقول تم */
  let f = E3.act(r.state, 0, { type: 'ready' }).state;
  eq(f.phase, 'review', 'لاعب واحد قال تم → لسه مراجعة');
  let h = E3.act(f, 1, { type: 'ready' }).state;
  eq(h.phase, 'done', 'الكل قال تم → خلصت');
  eq(h.totals[0], 5 + 10 + 5 + 10 + 5 + 10, 'مجموع اللاعب 1');
  eq(h.winner, 0, 'الفايز');

  let t = E3.create('autobus', ['أ', 'ب'], {}, 1000);
  let tk = E3.tick(t, 1000 + E3.ROUND_MS + 10, { rng: Math.random });
  eq(tk.state.phase, 'review', 'الوقت لما يخلص يفتح المراجعة');
  eq(tk.state.stopped, null, 'من غير ستوب');

  ok(!E3.LETTERS.includes('ظ') && !E3.LETTERS.includes('ذ'), 'ظ و ذ مستبعدين');
  eq(E3.ROUND_MS, 50000, 'وقت الجولة 50 ثانية');
}

/* ============================== الكمبيوتر ============================== */
console.log('\n[الكمبيوتر]');
{
  let s = E.create('xo', ['بوت', 'خصم'], {}, Date.now());
  s.boards[0] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
  s.bigWins[0] = 0;
  s.boards[3] = { cells: ['X', 'X', 'X', 'O', 'O', null, null, null, null], winner: 0, line: [0, 1, 2] };
  s.bigWins[3] = 0;
  s.boards[6] = { cells: ['O', 'O', null, 'X', 'X', null, null, null, null], winner: null, line: null };
  s.forced = 6; s.turn = 0;
  const mv = Bot.step(s, 0, mulberry32(7));
  eq([mv.b, mv.c], [6, 5], 'البوت بياخد الفوز المباشر');

  let a = E3.create('autobus', ['بوت', 'أنا'], { maxRounds: 1 }, Date.now());
  a.letter = 'م';
  const act = Bot3.step(a, 0, mulberry32(3));
  ok(act && act.type === 'answers', 'بوت أتوبيس بيرد');
  const val = act.answers[Object.keys(act.answers).find((f) => act.answers[f])];
  ok(E3.startsWithLetter(val, 'م'), 'إجابة البوت بحرف الجولة', val);

  let g = E.create('xo', ['بوت1', 'بوت2'], {}, Date.now());
  const rng = mulberry32(11);
  let guard = 0;
  while (g.winner === null && guard++ < 400) {
    const a2 = Bot.step(g, g.turn, rng);
    if (!a2) break;
    g = E.act(g, g.turn, a2).state;
  }
  ok(g.winner !== null, 'مباراة بوت ضد بوت خلصت', 'نقلات: ' + g.moves);

  let ab = E3.create('autobus', ['بوت1', 'بوت2'], { maxRounds: 5 }, Date.now());
  const r2 = mulberry32(21);
  let now = Date.now();
  let guard2 = 0;
  while (ab.phase !== 'done' && guard2++ < 8000) {
    if (ab.phase === 'playing') {
      for (let p = 0; p < 2; p++) {
        const a2 = Bot3.step(ab, p, r2);
        if (a2) ab = E3.act(ab, p, a2, { now, rng: r2 }).state;
        if (ab.phase !== 'playing') break;
      }
      now += 1000;
      if (now > ab.deadline) ab = E3.tick(ab, now, { rng: r2 }).state;
    } else if (ab.phase === 'review') {
      ab = E3.act(ab, 0, { type: 'ready' }, { now, rng: r2 }).state;
      ab = E3.act(ab, 1, { type: 'ready' }, { now, rng: r2 }).state;
      now += 1000;
    }
  }
  eq(ab.phase, 'done', 'أتوبيس بوت ضد بوت خلص 5 جولات');
  ok(ab.totals[0] + ab.totals[1] > 0, 'فيه نقاط', JSON.stringify(ab.totals));
}

console.log('\n' + (fails.length ? 'فشل ' + fails.length + ' اختبار من ' + (pass + fails.length) : 'نجح كل الاختبارات (' + pass + ')'));
if (fails.length) { fails.forEach((f) => console.log(' - ' + f)); process.exit(1); }
