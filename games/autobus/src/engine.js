'use strict';
(function () {
/* =========================================================================
   عالم التوهان — محرك الألعاب المشترك
   ملف واحد يعمل في السيرفر (أونلاين) وفي المتصفح (لعب محلي ضد الكمبيوتر أو
   بالتمرير). كل لعبة عبارة عن آلة حالة نقية: create / act / tick / view.
   ========================================================================= */

const FIELDS = ['ولد', 'بنت', 'نبات', 'جماد', 'حيوان', 'بلاد'];

const MARKS = ['X', 'O', '▲', '■'];

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const LADDERS = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 };
const SNAKES = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 79 };

/* حروف أتوبيس — بدون الحروف الصعبة (ظ، ذ) */
const LETTERS = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
];

const ROUND_MS = 50000;
const REVIEW_MS = 25000;

function rnd(rng) {
  return Math.max(0, Math.min(0.999999, rng()));
}
function pick(rng, arr) {
  return arr[Math.floor(rnd(rng) * arr.length)];
}
function clone(x) {
  return typeof structuredClone === 'function'
    ? structuredClone(x)
    : JSON.parse(JSON.stringify(x));
}

function lineIn(cells) {
  for (const l of LINES) {
    const [a, b, c] = l;
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return l;
  }
  return null;
}

function normAr(s) {
  return String(s || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىي]/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* حرف البداية بعد تجاهل "ال" التعريف */
function startsWithLetter(s, letter) {
  let n = normAr(s);
  if (!n) return false;
  n = n.replace(/^ال/, '');
  return n.charAt(0) === letter;
}

function answerKey(s) {
  return normAr(s).replace(/\s+/g, '');
}

/* ============================ إكس أو المتطورة ============================ */
const xo = {
  create(names, opts) {
    const n = Math.max(2, Math.min(4, names.length));
    return {
      game: 'xo',
      n,
      names: names.slice(0, n),
      marks: MARKS.slice(0, n),
      boards: Array.from({ length: 9 }, () => ({ cells: Array(9).fill(null), winner: null, line: null })),
      bigWins: Array(9).fill(null),
      bigLine: null,
      turn: 0,
      forced: null,
      winner: null,
      moves: 0,
      last: null,
      log: [],
    };
  },

  legal(state) {
    if (state.winner !== null) return [];
    const out = [];
    const boards = state.forced === null
      ? state.boards.map((b, i) => i).filter((i) => state.boards[i].winner === null)
      : (state.boards[state.forced].winner !== null ? state.boards.map((b, i) => i).filter((i) => state.boards[i].winner === null) : [state.forced]);
    for (const b of boards) {
      for (let c = 0; c < 9; c++) if (!state.boards[b].cells[c]) out.push({ b, c });
    }
    return out;
  },

  act(state, player, action) {
    if (state.winner !== null) return { state, events: [] };
    if (player !== state.turn) return { state, events: [] };
    if (!action || action.type !== 'move') return { state, events: [] };
    const { b, c } = action;
    if (!(b >= 0 && b < 9) || !(c >= 0 && c < 9)) return { state, events: [] };
    if (!this.legal(state).some((m) => m.b === b && m.c === c)) return { state, events: [] };

    const s = clone(state);
    const mark = s.marks[player];
    const board = s.boards[b];
    board.cells[c] = mark;
    const small = lineIn(board.cells);
    if (small) {
      board.winner = player;
      board.line = small;
      s.bigWins[b] = player;
      const big = lineIn(s.bigWins.map((w) => (w === null ? null : String(w))));
      if (big) {
        s.bigLine = big;
        s.winner = player;
      }
    } else if (board.cells.every((v) => v)) {
      board.winner = 'draw';
      s.bigWins[b] = 'draw';
    }

    s.moves += 1;
    s.last = { b, c, player };

    if (s.winner === null) {
      const target = s.boards[c];
      s.forced = target.winner !== null ? null : c;
      if (this.legal(s).length === 0) s.winner = 'draw';
    }
    if (s.winner === null && s.bigWins.every((w) => w !== null)) s.winner = 'draw';

    s.turn = (player + 1) % s.n;
    return { state: s, events: [{ type: 'move', player, b, c }] };
  },

  tick(state) {
    return { state, events: [] };
  },
};

/* ============================ السلم والتعبان ============================ */
const snakes = {
  create(names, opts) {
    const n = Math.max(2, Math.min(4, names.length));
    return {
      game: 'snakes',
      n,
      names: names.slice(0, n),
      pos: Array(n).fill(0),
      turn: 0,
      die: null,
      winner: null,
      move: null,
      rolls: 0,
      log: [],
    };
  },

  /* نقلة كاملة: الرقم ثم المشي ثم السلم/التعبان. المسار للحركة المرئية */
  act(state, player, action, ctx) {
    if (state.winner !== null) return { state, events: [] };
    if (player !== state.turn) return { state, events: [] };
    if (!action || action.type !== 'roll') return { state, events: [] };
    const rng = (ctx && ctx.rng) || Math.random;

    const s = clone(state);
    const die = 1 + Math.floor(rnd(rng) * 6);
    const from = s.pos[player];
    let land = from + die;
    /* اللي يوصل 100 أو يعديها يكسب على طول — مفيش رجوع ولا وقوف مكانه.
       الخانة بتتقفل على 100 عشان القطعة ما تطلعش برة اللوحة (101+). */
    const overshoot = land > 100;
    if (overshoot) land = 100;
    let jumpTo = LADDERS[land] || SNAKES[land] || null;
    if (jumpTo !== null && jumpTo >= 100) jumpTo = 100;
    const to = jumpTo || land;

    const path = [];
    for (let i = from + 1; i <= land; i++) path.push(i);

    s.die = die;
    s.rolls += 1;
    s.pos[player] = to;
    s.move = {
      player, die, from, land, to, path,
      kind: overshoot ? 'overshoot' : jumpTo ? (LADDERS[land] ? 'ladder' : 'snake') : 'walk',
    };
    s.log.push(s.move);
    /* الفوز بالوصول لـ 100 أو تعديها، والدور بيقف على الفايز */
    if (to >= 100) s.winner = player;
    else s.turn = (player + 1) % s.n;
    return { state: s, events: [{ type: 'roll', move: s.move }] };
  },

  tick(state) {
    return { state, events: [] };
  },
};

/* ============================ أتوبيس كومبليت ============================ */
const autobus = {
  create(names, opts, now) {
    const n = Math.max(2, Math.min(4, names.length));
    const t = now || Date.now();
    const rng = (opts && opts.rng) || Math.random;
    return {
      game: 'autobus',
      n,
      names: names.slice(0, n),
      fields: FIELDS.slice(),
      letter: pick(rng, LETTERS),
      round: 1,
      maxRounds: (opts && opts.maxRounds) || 5,
      phase: 'playing',
      answers: Array.from({ length: n }, () => FIELDS.reduce((o, f) => ((o[f] = ''), o), {})),
      stopped: null,
      deadline: t + ROUND_MS,
      reviewDeadline: null,
      disputes: {},
      ready: Array(n).fill(false),
      totals: Array(n).fill(0),
      lastRound: null,
      winner: null,
      usedLetters: [],
      checked: false,
      checks: {},
      log: [],
    };
  },

  act(state, player, action, ctx) {
    if (!action) return { state, events: [] };
    const now = (ctx && ctx.now) || Date.now();
    const rng = (ctx && ctx.rng) || Math.random;
    const s = clone(state);
    if (s.phase === 'done') return { state, events: [] };

    if (action.type === 'answers') {
      if (s.phase !== 'playing' || s.stopped !== null) return { state, events: [] };
      const a = s.answers[player];
      for (const f of s.fields) {
        if (typeof action.answers[f] === 'string') a[f] = action.answers[f].slice(0, 40);
      }
      return { state: s, events: [{ type: 'answers', player }] };
    }

    if (action.type === 'stop') {
      if (s.phase !== 'playing' || s.stopped !== null) return { state, events: [] };
      s.phase = 'review';
      s.stopped = player;
      s.reviewDeadline = now + REVIEW_MS;
      return { state: s, events: [{ type: 'stop', player }] };
    }

    if (action.type === 'check') {
      if (s.phase !== 'review') return { state, events: [] };
      s.checked = true;
      s.checks = s.checks || {};
      for (const r of action.results || []) {
        if (!r || r.p == null || !s.fields.includes(r.field)) continue;
        if (typeof r.value === 'string' && r.value.trim()) s.answers[r.p][r.field] = r.value.trim().slice(0, 40);
        s.checks[r.p + ':' + r.field] = { ok: r.ok !== false, why: r.why || '' };
      }
      return { state: s, events: [{ type: 'check' }] };
    }

    if (action.type === 'dispute') {
      if (s.phase !== 'review') return { state, events: [] };
      const key = action.player + ':' + action.field;
      if (!s.fields.includes(action.field)) return { state, events: [] };
      if (action.on) s.disputes[key] = true;
      else delete s.disputes[key];
      return { state: s, events: [{ type: 'dispute', key, on: !!action.on }] };
    }

    if (action.type === 'ready') {
      if (s.phase !== 'review') return { state, events: [] };
      s.ready[player] = true;
      if (s.ready.every(Boolean)) return this.finish(s, now, rng);
      return { state: s, events: [{ type: 'ready', player }] };
    }

    return { state: s, events: [] };
  },

  /* حساب الجولة ثم الانتقال للجولة التالية أو النهاية */
  finish(s, now, rng) {
    const roundScores = Array.from({ length: s.n }, () => s.fields.reduce((o, f) => ((o[f] = 0), o), {}));
    const detail = [];
    for (const f of s.fields) {
      const valid = [];
      for (let p = 0; p < s.n; p++) {
        const raw = s.answers[p][f];
        const disputed = !!s.disputes[p + ':' + f];
        const chk = s.checks[p + ':' + f];
        const ok = !disputed && (!chk || chk.ok !== false) && !!raw && startsWithLetter(raw, s.letter);
        valid.push(ok ? answerKey(raw) : null);
      }
      const counts = {};
      valid.forEach((k) => { if (k) counts[k] = (counts[k] || 0) + 1; });
      for (let p = 0; p < s.n; p++) {
        if (!valid[p]) { roundScores[p][f] = 0; continue; }
        roundScores[p][f] = counts[valid[p]] > 1 ? 5 : 10;
        s.totals[p] += roundScores[p][f];
      }
      detail.push({ field: f, keys: valid });
    }

    s.lastRound = {
      round: s.round,
      letter: s.letter,
      answers: clone(s.answers),
      disputes: clone(s.disputes),
      scores: roundScores,
    };
    s.log.push(s.lastRound);

    if (s.round >= s.maxRounds) {
      s.phase = 'done';
      s.winner = bestPlayer(s.totals);
      s.deadline = null;
      s.reviewDeadline = null;
      return { state: s, events: [{ type: 'round', detail }, { type: 'done', winner: s.winner }] };
    }

    s.round += 1;
    s.usedLetters.push(s.letter);
    let next = pick(rng, LETTERS);
    let guard = 0;
    while (s.usedLetters.includes(next) && guard++ < 60) next = pick(rng, LETTERS);
    s.letter = next;
    s.phase = 'playing';
    s.answers = Array.from({ length: s.n }, () => s.fields.reduce((o, f) => ((o[f] = ''), o), {}));
    s.disputes = {};
    s.checks = {};
    s.checked = false;
    s.ready = Array(s.n).fill(false);
    s.stopped = null;
    s.deadline = now + ROUND_MS;
    s.reviewDeadline = null;
    return { state: s, events: [{ type: 'round', detail }, { type: 'next', letter: s.letter, round: s.round }] };
  },

  tick(state, now, ctx) {
    if (state.phase === 'playing' && state.deadline && now >= state.deadline) {
      const s = clone(state);
      s.phase = 'review';
      s.stopped = null;
      s.reviewDeadline = now + REVIEW_MS;
      return { state: s, events: [{ type: 'timeup' }] };
    }
    if (state.phase === 'review' && state.reviewDeadline && now >= state.reviewDeadline) {
      return this.finish(clone(state), now, (ctx && ctx.rng) || Math.random);
    }
    return { state, events: [] };
  },
};

function bestPlayer(totals) {
  let best = 0;
  for (let i = 1; i < totals.length; i++) if (totals[i] > totals[best]) best = i;
  const tie = totals.filter((t) => t === totals[best]).length > 1;
  return tie ? 'draw' : best;
}

/* ============================ واجهة موحدة ============================ */
const GAMES = { xo, snakes, autobus };

const Engine = {
  FIELDS,
  LETTERS,
  LADDERS,
  SNAKES,
  MARKS,
  ROUND_MS,
  REVIEW_MS,
  normAr,
  startsWithLetter,
  answerKey,
  clone,

  create(game, names, opts, now) {
    return GAMES[game].create(names, opts || {}, now);
  },

  act(state, player, action, ctx) {
    return GAMES[state.game].act(state, player, action, ctx || {});
  },

  tick(state, now, ctx) {
    return GAMES[state.game].tick(state, now, ctx || {});
  },

  legal(state) {
    return GAMES[state.game].legal ? GAMES[state.game].legal(state) : [];
  },

  /* حالة كل لاعب يراها: في أتوبيس وقت اللعب لا يرى إجابات الآخرين (أونلاين) */
  view(state, viewer, opts) {
    if (state.game !== 'autobus') return state;
    const local = opts && opts.local;
    if (state.phase !== 'playing' || local) return state;
    const s = clone(state);
    s.answers = state.answers.map((a, i) => {
      if (i === viewer) return a;
      return FIELDS.reduce((o, f) => ((o[f] = a[f] ? '•' : ''), o), {});
    });
    s.hidden = true;
    return s;
  },

  scoreRound(state) {
    /* للعرض فقط: نفس منطق finish بدون تعديل الحالة */
    const out = [];
    for (const f of state.fields) {
      const valid = [];
      for (let p = 0; p < state.n; p++) {
        const raw = state.answers[p][f];
        const chk = state.checks[p + ':' + f];
        const ok = !state.disputes[p + ':' + f] && (!chk || chk.ok !== false) && !!raw && startsWithLetter(raw, state.letter);
        valid.push(ok ? answerKey(raw) : null);
      }
      const counts = {};
      valid.forEach((k) => { if (k) counts[k] = (counts[k] || 0) + 1; });
      out.push(valid.map((k) => (k ? (counts[k] > 1 ? 5 : 10) : 0)));
    }
    return out;
  },
};

if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
if (typeof window !== 'undefined') window.Engine = Engine;
})();
