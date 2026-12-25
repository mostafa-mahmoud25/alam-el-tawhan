'use strict';
/* السلم والتعبان — لوحة مطبوعة 100 خانة، زهر مرسوم، وقطع بتنط خانة خانة */
window.GAMES_UI = window.GAMES_UI || {};

(function () {
  const LADDERS = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 };
  const SNAKES = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 79 };
  const PIECE_COLORS = ['#e5484d', '#3b82f6', '#f5b942', '#4ade80'];
  const PIECE_NAMES = ['أحمر', 'أزرق', 'أصفر', 'أخضر'];
  const FAST = /[?&]fast=1/.test(location.search);

  let refs = null;
  let boundCtx = null;
  let lastRolls = -1;
  let busy = false;      /* القطعة بتمشي دلوقتي */
  let rolling = false;   /* الزهر بيلف دلوقتي */
  let moving = -1;       /* اللاعب اللي قطعته بتتحرك — مش بتترسم من الحالة */
  let watchdog = 0;

  function cellPos(n) {
    const i = Math.max(0, Math.min(99, n - 1));
    const row = Math.floor(i / 10);
    const idx = i % 10;
    const col = row % 2 === 0 ? idx : 9 - idx;
    return { right: col * 10, bottom: row * 10 };
  }
  function center(n) {
    const p = cellPos(n);
    return { x: 100 - (p.right + 5), y: 100 - (p.bottom + 5) };
  }

  function svgEl(tag, attrs) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* ------------------------- السلم (خشب مرسوم) ------------------------- */
  function ladderArt(a, b, idx) {
    const g = svgEl('g', { filter: 'url(#snShadow)' });
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const gap = 2.35;
    const l1 = { x: a.x + nx * gap, y: a.y + ny * gap };
    const l2 = { x: b.x + nx * gap, y: b.y + ny * gap };
    const r1 = { x: a.x - nx * gap, y: a.y - ny * gap };
    const r2 = { x: b.x - nx * gap, y: b.y - ny * gap };

    /* ظل خفيف تحت السلم */
    g.appendChild(svgEl('path', {
      d: `M${l1.x + 0.7} ${l1.y + 0.9} L${l2.x + 0.7} ${l2.y + 0.9} M${r1.x + 0.7} ${r1.y + 0.9} L${r2.x + 0.7} ${r2.y + 0.9}`,
      stroke: '#000', 'stroke-opacity': .35, 'stroke-width': 2.4, 'stroke-linecap': 'round',
    }));
    /* القوائم */
    [l1, l2].forEach((p, i) => {
      const q = i ? r2 : l2;
      const s = i ? r1 : l1;
      g.appendChild(svgEl('line', {
        x1: s.x, y1: s.y, x2: q.x, y2: q.y,
        stroke: 'url(#snWood)', 'stroke-width': 2.1, 'stroke-linecap': 'round',
      }));
      g.appendChild(svgEl('line', {
        x1: s.x + nx * 0.35, y1: s.y + ny * 0.35, x2: q.x + nx * 0.35, y2: q.y + ny * 0.35,
        stroke: '#ffe9bd', 'stroke-opacity': .5, 'stroke-width': .55, 'stroke-linecap': 'round',
      }));
    });
    /* الدرجات */
    const rungs = Math.max(3, Math.round(len / 4.4));
    for (let r = 1; r < rungs; r++) {
      const t = r / rungs;
      const px = l1.x + (l2.x - l1.x) * t;
      const py = l1.y + (l2.y - l1.y) * t;
      const qx = r1.x + (r2.x - r1.x) * t;
      const qy = r1.y + (r2.y - r1.y) * t;
      g.appendChild(svgEl('line', {
        x1: px, y1: py, x2: qx, y2: qy, stroke: 'url(#snWood)', 'stroke-width': 1.9, 'stroke-linecap': 'round',
      }));
      g.appendChild(svgEl('line', {
        x1: px, y1: py - 0.35, x2: qx, y2: qy - 0.35, stroke: '#ffeecb', 'stroke-opacity': .45,
        'stroke-width': .45, 'stroke-linecap': 'round',
      }));
    }
    /* كوابح معدنية عند الطرفين */
    [[l1, r1], [l2, r2]].forEach(([p, q]) => {
      g.appendChild(svgEl('line', {
        x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: '#8fb6cf', 'stroke-opacity': .55,
        'stroke-width': 1.1, 'stroke-linecap': 'round',
      }));
    });
    return g;
  }

  /* ------------------------- التعبان (جسم متعرج وسمك بيتغير) ------------------------- */
  function snakeArt(from, to, idx) {
    const a = center(from);
    const b = center(to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = (idx % 2 ? 1 : -1) * Math.min(26, len * 0.34);
    const nx = -dy / len;
    const ny = dx / len;
    const c1 = { x: a.x + dx * 0.28 + nx * bend, y: a.y + dy * 0.28 + ny * bend };
    const c2 = { x: a.x + dx * 0.72 - nx * bend * 0.75, y: a.y + dy * 0.72 - ny * bend * 0.75 };
    const pts = ART.cubic(a, c1, c2, b, 40);
    const body = ART.taper(pts, (t) => 2.0 - 1.35 * t + Math.sin(t * 11) * 0.1);
    const belly = ART.taper(pts, (t) => 0.85 - 0.6 * t);
    const skin = idx % 2 ? 'snSkin2' : 'snSkin';
    const g = svgEl('g', { filter: 'url(#snShadow)' });
    g.appendChild(svgEl('path', { d: body, fill: `url(#${skin})` }));
    g.appendChild(svgEl('path', { d: belly, fill: '#ffffff', 'fill-opacity': .14 }));
    /* حراشف */
    const scales = svgEl('g', { stroke: '#06322c', 'stroke-opacity': .3, 'stroke-width': .38, fill: 'none' });
    for (let i = 3; i < pts.length - 3; i += 3) {
      const p = pts[i];
      const q = pts[i + 1];
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      const r = 0.9;
      scales.appendChild(svgEl('path', {
        d: `M${p.x - Math.cos(ang) * r} ${p.y - Math.sin(ang) * r} q${Math.cos(ang + 1.4) * r} ${Math.sin(ang + 1.4) * r} ${Math.cos(ang) * r * 2} ${Math.sin(ang) * r * 2}`,
      }));
    }
    g.appendChild(scales);
    /* الراس عند خانة البلو */
    const head = center(from);
    const ang = Math.atan2(pts[2].y - head.y, pts[2].x - head.x);
    g.appendChild(svgEl('ellipse', {
      cx: head.x, cy: head.y, rx: 2.9, ry: 2.2, fill: `url(#${skin})`,
      transform: `rotate(${(ang * 180) / Math.PI} ${head.x} ${head.y})`,
      stroke: '#06231f', 'stroke-opacity': .5, 'stroke-width': .35,
    }));
    const ex = head.x + Math.cos(ang - 0.5) * 1.1;
    const ey = head.y + Math.sin(ang - 0.5) * 1.1;
    g.appendChild(svgEl('circle', { cx: ex, cy: ey, r: .62, fill: '#06121e' }));
    g.appendChild(svgEl('circle', { cx: ex + .2, cy: ey - .2, r: .22, fill: '#f3ffff' }));
    const tx = head.x + Math.cos(ang) * 3.4;
    const ty = head.y + Math.sin(ang) * 3.4;
    g.appendChild(svgEl('path', {
      d: `M${tx} ${ty} l${Math.cos(ang) * 1.6} ${Math.sin(ang) * 1.6}`,
      stroke: '#ff5d6c', 'stroke-width': .55, 'stroke-linecap': 'round', fill: 'none',
    }));
    return { g, path: g.firstChild };
  }

  /* ------------------------- اللوحة ------------------------- */
  function buildBoard(board) {
    const cells = {};
    for (let n = 1; n <= 100; n++) {
      const p = cellPos(n);
      const cell = document.createElement('div');
      cell.className = 'sn-cell' + ((p.right / 10 + p.bottom / 10) % 2 ? ' odd' : '') + (n === 100 ? ' fin' : '');
      cell.style.right = p.right + '%';
      cell.style.bottom = p.bottom + '%';
      cell.innerHTML = `<span>${n}</span>`;
      board.appendChild(cell);
      cells[n] = cell;
    }

    const svg = svgEl('svg', { class: 'sn-svg', viewBox: '0 0 100 100', preserveAspectRatio: 'none' });
    const defs = svgEl('defs', {});
    defs.innerHTML = `
      <linearGradient id="snWood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f7d9a4"/><stop offset=".45" stop-color="#cf9848"/><stop offset="1" stop-color="#8a5a22"/>
      </linearGradient>
      <linearGradient id="snSkin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6fe6b0"/><stop offset=".5" stop-color="#22a97e"/><stop offset="1" stop-color="#0b5f4c"/>
      </linearGradient>
      <linearGradient id="snSkin2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffb27a"/><stop offset=".5" stop-color="#d95f33"/><stop offset="1" stop-color="#8c3418"/>
      </linearGradient>
      <filter id="snShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0.5" dy="0.9" stdDeviation="0.65" flood-color="#000" flood-opacity="0.45"/>
      </filter>`;
    svg.appendChild(defs);

    const ladders = {};
    const snakes = {};

    Object.entries(LADDERS).forEach(([from, to], i) => {
      const g = ladderArt(center(Number(from)), center(Number(to)), i);
      svg.appendChild(g);
      ladders[from] = { el: null, a: center(Number(from)), b: center(Number(to)) };
    });

    Object.entries(SNAKES).forEach(([from, to], i) => {
      const art = snakeArt(Number(from), Number(to), i);
      svg.appendChild(art.g);
      snakes[from] = { el: art.path, a: center(Number(from)), b: center(Number(to)) };
    });

    board.appendChild(svg);
    /* طبقة أرقام فوق الرسم عشان تفضل مقروءة */
    const nums = document.createElement('div');
    nums.className = 'sn-nums';
    for (let n = 1; n <= 100; n++) {
      const p = cellPos(n);
      const d = document.createElement('span');
      d.className = 'sn-num' + (n === 100 ? ' fin' : '');
      d.style.right = p.right + '%';
      d.style.bottom = p.bottom + '%';
      d.textContent = String(n);
      nums.appendChild(d);
    }
    board.appendChild(nums);
    return { cells, svg, ladders, snakes };
  }

  /* ------------------------- الزهر ------------------------- */
  function buildDice() {
    const wrap = document.createElement('div');
    wrap.className = 'die-wrap';
    const die = document.createElement('div');
    die.className = 'die';
    die.id = 'sn-die';
    die.innerHTML = ART.die(1);
    wrap.appendChild(die);
    return { wrap, die, value: 1 };
  }

  /* وش الزهر لوحده هو اللي بيقول الرمية — مفيش أي ليبل تحته */
  function setFace(dice, v) {
    dice.value = v;
    dice.die.innerHTML = ART.die(v);
  }

  /* الزهر: مربع ثابت والنقط بتتغير بسرعة وتبطأ لحد ما تستقر على الرمية */
  function rollSequence(dice, finalValue, cb) {
    const steps = FAST ? 2 : 11;
    let i = 0;
    const tick = () => {
      setFace(dice, 1 + Math.floor(Math.random() * 6));
      dice.die.classList.remove('tick');
      void dice.die.offsetWidth;
      dice.die.classList.add('tick');
      i++;
      if (i < steps) {
        setTimeout(tick, 52 + Math.pow(i / steps, 2.2) * 240);
      } else {
        setFace(dice, finalValue);
        dice.die.classList.remove('tick');
        dice.die.classList.add('settle');
        setTimeout(() => dice.die.classList.remove('settle'), 340);
        if (cb) cb();
      }
    };
    tick();
  }

  /* شبكة أمان: لو أي حركة اتقطعت (تاب في الخلفية، استثناء في الرسم، رندرة
     اتلغت) اللعبة ما تفضلش مستنية للأبد — بنفك القفل ونعيد الرسم من الحالة */
  function startWatchdog() {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (!rolling && !busy) return;
      rolling = false;
      busy = false;
      moving = -1;
      if (!refs || !boundCtx) return;
      layoutPieces(boundCtx.state, false);
      update(boundCtx.state, boundCtx);
    }, 9000);
  }

  /* ------------------------- القطع ------------------------- */
  function pieceEl(i) {
    const p = document.createElement('div');
    p.className = 'sn-piece';
    p.dataset.player = String(i);
    p.style.setProperty('--pc', PIECE_COLORS[i % 4]);
    p.innerHTML = ART.token(PIECE_COLORS[i % 4], i + 1);
    return p;
  }

  function layoutPieces(state, animate) {
    if (!refs) return;
    const byCell = {};
    for (let i = 0; i < state.n; i++) {
      const c = Math.max(1, state.pos[i]);
      (byCell[c] = byCell[c] || []).push(i);
    }
    for (const cell in byCell) {
      const list = byCell[cell];
      const shrink = list.length > 1;
      list.forEach((i, k) => {
        const t = refs.pieces[i];
        if (!t) return;
        if (i === moving) return;
        const p = cellPos(Number(cell));
        const spread = shrink ? (k - (list.length - 1) / 2) * 2.6 : 0;
        const off = shrink ? 1.2 : 0.6 + i * 0.9;
        t.classList.toggle('sm', shrink);
        t.style.zIndex = String(10 + k + (shrink ? 5 : 0));
        if (!animate) {
          t.style.right = `calc(${p.right}% + ${off + spread}%)`;
          t.style.bottom = `calc(${p.bottom}% + ${off}%)`;
        }
      });
    }
  }

  function hop(token, fromCell, toCell, dur, arc, done) {
    const a = cellPos(fromCell);
    const b = cellPos(toCell);
    const t0 = performance.now();
    token.classList.add('hop');
    function frame(now) {
      const raw = Math.min(1, (now - t0) / dur);
      const e = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const right = a.right + (b.right - a.right) * e;
      const bottom = a.bottom + (b.bottom - a.bottom) * e;
      token.style.right = `calc(${right}% + 1%)`;
      token.style.bottom = `calc(${bottom}% + 1%)`;
      token.style.transform = `translateY(${-Math.sin(Math.PI * raw) * arc}px)`;
      if (raw < 1) requestAnimationFrame(frame);
      else {
        token.style.transform = '';
        token.classList.remove('hop');
        if (done) done();
      }
    }
    requestAnimationFrame(frame);
  }

  /* التمرير جوه التعبان أو على السلم: القطعة بتتحرك على المسار نفسه */
  function slideAlong(token, info, kind, done) {
    if (!info) return done && done();
    const dur = FAST ? 10 : kind === 'snake' ? 950 : 820;
    const t0 = performance.now();
    const pathEl = info.el;
    const total = pathEl ? pathEl.getTotalLength() : 0;
    function frame(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      let pt;
      if (pathEl && total) {
        const q = pathEl.getPointAtLength(total * e);
        pt = { x: q.x, y: q.y };
      } else {
        pt = { x: info.a.x + (info.b.x - info.a.x) * e, y: info.a.y + (info.b.y - info.a.y) * e };
      }
      token.style.right = `calc(${100 - pt.x - 5}% + 1%)`;
      token.style.bottom = `calc(${100 - pt.y - 5}% + 1%)`;
      token.style.transform = `rotate(${kind === 'snake' ? Math.sin(p * Math.PI * 3) * 16 : 0}deg)`;
      if (p < 1) requestAnimationFrame(frame);
      else { token.style.transform = ''; if (done) done(); }
    }
    requestAnimationFrame(frame);
  }

  function playMove(state, move, cb) {
    const token = refs.pieces[move.player];
    if (!token) return cb && cb();
    const path = move.path && move.path.length ? move.path : [];
    let i = 0;
    busy = true;
    moving = move.player;
    const finish = () => {
      busy = false;
      moving = -1;
      cb && cb();
    };
    const stepNext = () => {
      if (i < path.length) {
        const from = i === 0 ? move.from : path[i - 1];
        const to = path[i];
        i++;
        hop(token, from, to, FAST ? 8 : 190, FAST ? 0 : 20, stepNext);
      } else if (move.kind === 'ladder' || move.kind === 'snake') {
        const info = move.kind === 'ladder' ? refs.ladders[move.land] : refs.snakes[move.land];
        slideAlong(token, info, move.kind, finish);
      } else {
        finish();
      }
    };
    stepNext();
  }

  /* ------------------------- البناء ------------------------- */
  function build(root, ctx) {
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'sn-wrap';
    const board = document.createElement('div');
    board.className = 'sn-board';
    const art = buildBoard(board);
    const pieces = document.createElement('div');
    pieces.className = 'sn-pieces';
    board.appendChild(pieces);
    wrap.appendChild(board);

    const dice = buildDice();
    const rollBtn = document.createElement('button');
    rollBtn.className = 'primary roll-btn';
    rollBtn.id = 'sn-roll';
    rollBtn.textContent = 'ارمي النرد';
    const controls = document.createElement('div');
    controls.className = 'sn-controls';
    controls.appendChild(dice.wrap);
    controls.appendChild(rollBtn);
    wrap.appendChild(controls);

    const log = document.createElement('div');
    log.className = 'sn-log';
    log.id = 'sn-log';
    wrap.appendChild(log);

    root.appendChild(wrap);
    refs = { board, art, pieces, dice, rollBtn, log, ladders: art.ladders, snakes: art.snakes, piecesList: [] };
    lastRolls = -1;
    busy = false;
    rolling = false;
    moving = -1;
    clearTimeout(watchdog);

    rollBtn.onclick = () => {
      if (!boundCtx || busy || rolling) return;
      const st = boundCtx.state;
      const player = boundCtx.local ? st.turn : boundCtx.seat;
      if (st.winner !== null || !boundCtx.human(player)) return;
      boundCtx.act(player, { type: 'roll' });
    };
  }

  function makePieces(state) {
    refs.pieces.innerHTML = '';
    refs.piecesList = [];
    for (let i = 0; i < state.n; i++) {
      const p = pieceEl(i);
      refs.pieces.appendChild(p);
      refs.piecesList.push(p);
    }
    refs.pieces = refs.piecesList;
    refs.pieces.forEach((p, i) => {
      const pos = cellPos(Math.max(1, state.pos[i]));
      p.style.right = `calc(${pos.right}% + ${0.6 + i * 0.9}%)`;
      p.style.bottom = `calc(${pos.bottom}% + ${0.6 + i * 0.9}%)`;
    });
  }

  function update(state, ctx) {
    boundCtx = ctx;
    if (!refs) return;
    if (refs.piecesList.length !== state.n) {
      const holder = refs.board.querySelector('.sn-pieces');
      refs.pieces = holder;
      makePieces(state);
    }

    if (state.rolls !== lastRolls) {
      const first = lastRolls === -1;
      lastRolls = state.rolls;
      if (state.move) {
        if (first) {
      setFace(refs.dice, state.die);
          layoutPieces(state, false);
        } else {
          rolling = true;
          startWatchdog();
          rollSequence(refs.dice, state.die, () => {
            /* وقفة عشان يشوف الرقم قبل ما القطعة تتحرك */
            setTimeout(() => {
              playMove(state, state.move, () => {
                rolling = false;
                layoutPieces(state, false);
                if (boundCtx) update(boundCtx.state, boundCtx);
              });
            }, FAST ? 10 : 520);
          });
        }
      }
    }

    const human = ctx.local ? !ctx.bots[state.turn] : true;
    const canRoll = state.winner === null && human && (ctx.local ? true : state.turn === ctx.seat);
    refs.rollBtn.disabled = !canRoll || busy || rolling;
    refs.rollBtn.textContent = state.winner !== null
      ? 'خلصت اللعبة'
      : canRoll ? 'ارمي النرد — ' + state.names[state.turn] : 'دور ' + state.names[state.turn] + '...';

    if (state.winner !== null && state.winner !== 'draw' && refs.piecesList[state.winner]) {
      refs.piecesList[state.winner].classList.add('win');
    }

    if (refs.log) {
      const rows = state.log.slice(-6).reverse().map((m) => {
        const name = state.names[m.player];
        /* "وكسب" على سطر الفوز بس — مش على كل سطور الفايز */
        const won = state.winner !== null && m === state.log[state.log.length - 1] && state.winner === m.player ? ' وكسب' : '';
        if (m.kind === 'ladder') return `<div><b>${name}</b> رمى ${m.die} — سلم من ${m.land} لـ ${m.to}${won}</div>`;
        if (m.kind === 'snake') return `<div><b>${name}</b> رمى ${m.die} — تعبان من ${m.land} لـ ${m.to}${won}</div>`;
        if (m.kind === 'overshoot') return `<div><b>${name}</b> رمى ${m.die} وعدّى 100 — وقف على 100${won}</div>`;
        return `<div><b>${name}</b> رمى ${m.die} ووصل ${m.to}${won}</div>`;
      });
      refs.log.innerHTML = rows.join('') || '<div>لسه مفيش رميات — اللي يوصل 100 أو يعديها يكسب</div>';
    }
  }

  function status(state, i) {
    return PIECE_NAMES[i % 4] + ' · خانة ' + state.pos[i];
  }

  function tick(state, ctx, now) {
    if (!refs || !refs.piecesList.length) return;
    /* ممنوع نرسم القطع من الحالة والزهر بيلف أو القطعة بتمشي. الحالة بتتحل
       على طول (الخانة الجديدة والدور والسجل)، فالرسم المبكر كان بينقل القطعة
       للخانة الأخيرة فورًا وبعدين ترجع تنط خانة خانة */
    if (busy || rolling) return;
    layoutPieces(state, false);
  }

  function celebrate() {
    if (!refs) return;
    ART.sparks(refs.board, PIECE_COLORS, 24);
  }

  window.GAMES_UI.snakes = {
    title: 'السلم والتعبان',
    mount: build,
    update,
    status,
    tick,
    celebrate,
    /* الغلاف بيسأل ده قبل ما يعرض كارت الفوز: ما نظهرهوش والزهر بيلف أو
       القطعة بتتمشي، عشان يشوف القطعة وهي بتوصل 100 */
    busyNow() { return rolling || busy || moving >= 0; },
    destroy() { refs = null; boundCtx = null; clearTimeout(watchdog); },
  };
})();
