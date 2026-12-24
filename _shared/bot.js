'use strict';
(function () {
/* ذكاء اصطناعي بسيط وشاطر للألعاب الثلاثة — يعمل في السيرفر والمتصفح */

const E = (typeof module !== 'undefined' && module.exports) ? require('./engine') : window.Engine;
const WORDS = (typeof module !== 'undefined' && module.exports) ? require('./content/words') : window.BOT_WORDS;

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function xoEval(s, me) {
  if (s.winner === me) return 1e6;
  if (s.winner !== null) return -1e6;
  let score = 0;
  for (let b = 0; b < 9; b++) {
    if (s.bigWins[b] === me) score += 120;
    else if (s.bigWins[b] !== null && s.bigWins[b] !== 'draw') score -= 120;
  }
  for (const l of LINES) {
    const v = l.map((i) => s.bigWins[i]);
    const mine = v.filter((x) => x === me).length;
    const theirs = v.filter((x) => x !== null && x !== 'draw' && x !== me).length;
    const empty = v.filter((x) => x === null).length;
    if (mine === 2 && empty === 1) score += 60;
    if (theirs === 2 && empty === 1) score -= 85;
    if (mine === 1 && empty === 2) score += 8;
    if (theirs === 1 && empty === 2) score -= 10;
  }
  /* مركز اللوحة الكبيرة ومركز الخانات الصغيرة أفضل قليلاً */
  if (s.bigWins[4] === null) score += 4;
  return score;
}

const Bot = {
  /* إكس أو: نجرب كل نقلة، نقيس الموقف، ونعاقب أي نقلة تفتح للخصم فوزاً مباشراً */
  xoAction(state, player, rng) {
    const r = rng || Math.random;
    const legal = E.legal(state);
    if (!legal.length) return null;
    let best = [];
    let bestScore = -Infinity;
    for (const mv of legal) {
      const res = E.act(state, player, { type: 'move', b: mv.b, c: mv.c });
      const s1 = res.state;
      let sc = xoEval(s1, player);
      if (s1.winner === null) {
        const opp = s1.turn;
        const oppMoves = E.legal(s1);
        let oppWins = false;
        for (const om of oppMoves) {
          const r2 = E.act(s1, opp, { type: 'move', b: om.b, c: om.c });
          if (r2.state.winner === opp) { oppWins = true; break; }
        }
        if (oppWins) sc -= 5000;
        else {
          /* ميزة الخانة اللي بتوديه للوحة ميتة */
          const forced = s1.forced;
          if (forced !== null && s1.boards[forced].winner) sc += 12;
        }
      }
      if (sc > bestScore + 0.001) { bestScore = sc; best = [mv]; }
      else if (Math.abs(sc - bestScore) <= 0.001) best.push(mv);
    }
    const mv = best[Math.floor(r() * best.length)] || legal[0];
    return { type: 'move', b: mv.b, c: mv.c };
  },

  snakesAction() {
    return { type: 'roll' };
  },

  /* أتوبيس: يملأ خانة كل نداء، وبعد ما يخلص (أو يكمل 4) يقول ستوب */
  autobusAction(state, player, rng) {
    const r = rng || Math.random;
    if (state.phase !== 'playing' || state.stopped !== null) return null;
    const bank = WORDS[state.letter] || {};
    const mine = state.answers[player];
    const empty = state.fields.filter((f) => !mine[f]);
    const filled = state.fields.length - empty.length;

    if (empty.length && (filled < 5 || r() < 0.5)) {
      const field = empty[Math.floor(r() * empty.length)];
      const options = (bank[field] || []).filter(
        (w) => E.startsWithLetter(w, state.letter) && !state.fields.some((f) => mine[f] === w),
      );
      const answers = { ...mine };
      answers[field] = options.length ? options[Math.floor(r() * options.length)] : '';
      if (!answers[field]) return null;
      return { type: 'answers', answers };
    }
    if (filled >= 5) return { type: 'stop' };
    if (filled >= 4 && r() < 0.55) return { type: 'stop' };
    return null;
  },

  step(state, player, rng) {
    if (state.game === 'xo') return this.xoAction(state, player, rng);
    if (state.game === 'snakes') return this.snakesAction(state, player, rng);
    if (state.game === 'autobus') return this.autobusAction(state, player, rng);
    return null;
  },
};

if (typeof module !== 'undefined' && module.exports) module.exports = Bot;
if (typeof window !== 'undefined') window.Bot = Bot;
})();
