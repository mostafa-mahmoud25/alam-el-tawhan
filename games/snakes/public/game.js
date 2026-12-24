'use strict';
/* السلم والتعبان — لوحة مطبوعة 100 خانة، زهر بيتقلب، وقطع بتنط خانة خانة */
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
  let busy = false;
  let rolling = false;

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
      <linearGradient id="ladderWood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e8b866"/><stop offset="0.5" stop-color="#b9822f"/><stop offset="1" stop-color="#8a5c1b"/>
      </linearGradient>
      <linearGradient id="snakeSkin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#4fd6a0"/><stop offset="0.55" stop-color="#1f9e7a"/><stop offset="1" stop-color="#0f6b56"/>
      </linearGradient>
      <linearGradient id="snakeSkin2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff9d5c"/><stop offset="1" stop-color="#c0472a"/>
      </linearGradient>
      <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0.5" dy="0.9" stdDeviation="0.7" flood-color="#000" flood-opacity="0.45"/>
      </filter>`;
    svg.appendChild(defs);

    const ladders = {};
    const snakes = {};

    Object.entries(LADDERS).forEach(([from, to], i) => {
      const a = center(Number(from));
      const b = center(Number(to));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ox = (-dy / len) * 2.2;
      const oy = (dx / len) * 2.2;
      const g = svgEl('g', { filter: 'url(#softShadow)' });
      g.appendChild(svgEl('line', { x1: a.x + ox, y1: a.y + oy, x2: b.x + ox, y2: b.y + oy, stroke: 'url(#ladderWood)', 'stroke-width': 1.15, 'stroke-linecap': 'round' }));
      g.appendChild(svgEl('line', { x1: a.x - ox, y1: a.y - oy, x2: b.x - ox, y2: b.y - oy, stroke: 'url(#ladderWood)', 'stroke-width': 1.15, 'stroke-linecap': 'round' }));
      const rungs = Math.max(2, Math.round(len / 4));
      for (let r = 1; r < rungs; r++) {
        const t = r / rungs;
        const px = a.x + dx * t;
        const py = a.y + dy * t;
        g.appendChild(svgEl('line', { x1: px + ox, y1: py + oy, x2: px - ox, y2: py - oy, stroke: '#f0cd8d', 'stroke-width': 0.62, 'stroke-linecap': 'round', opacity: 0.95 }));
      }
      svg.appendChild(g);
      ladders[from] = { a, b };
    });

    Object.entries(SNAKES).forEach(([from, to], i) => {
      const a = center(Number(from));
      const b = center(Number(to));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const cx1 = a.x + dx * 0.25 + dy * 0.42;
      const cy1 = a.y + dy * 0.25 - dx * 0.42;
      const cx2 = a.x + dx * 0.75 - dy * 0.34;
      const cy2 = a.y + dy * 0.75 + dx * 0.34;
      const d = `M${a.x} ${a.y} C${cx1} ${cy1} ${cx2} ${cy2} ${b.x} ${b.y}`;
      const g = svgEl('g', { filter: 'url(#softShadow)' });
      const body = svgEl('path', {
        d, stroke: i % 2 ? 'url(#snakeSkin2)' : 'url(#snakeSkin)', 'stroke-width': 3.1,
        fill: 'none', 'stroke-linecap': 'round',
      });
      g.appendChild(body);
      g.appendChild(svgEl('path', { d, stroke: '#ffffff', 'stroke-width': 0.6, fill: 'none', opacity: 0.22, 'stroke-linecap': 'round' }));
      /* راس التعبان عند الخانة اللي بتبلع */
      g.appendChild(svgEl('circle', { cx: a.x, cy: a.y, r: 2.1, fill: i % 2 ? '#e0653a' : '#1f9e7a', stroke: '#060a12', 'stroke-width': 0.4 }));
      g.appendChild(svgEl('circle', { cx: a.x - 0.7, cy: a.y - 0.7, r: 0.42, fill: '#060a12' }));
      g.appendChild(svgEl('circle', { cx: a.x + 0.7, cy: a.y - 0.7, r: 0.42, fill: '#060a12' }));
      svg.appendChild(g);
      snakes[from] = { el: body, a, b };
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
    for (let i = 0; i < 9; i++) die.appendChild(document.createElement('i'));
    wrap.appendChild(die);
    const cap = document.createElement('div');
    cap.className = 'die-cap';
    cap.id = 'sn-die-cap';
    cap.textContent = 'ارمي';
    wrap.appendChild(cap);
    return { wrap, die, cap, value: null };
  }

  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  function setFace(dice, v) {
    const pips = PIPS[v] || PIPS[1];
    Array.from(dice.die.children).forEach((d, i) => d.classList.toggle('on', pips.includes(i)));
    dice.value = v;
    if (dice.cap) dice.cap.textContent = String(v);
  }

  /* الزهر: مربع ثابت والنقط بتتغير بسرعة وتبطأ لحد ما تستقر على الرمية */
  function rollSequence(dice, finalValue, cb) {
    const steps = FAST ? 2 : 10;
    let i = 0;
    const tick = () => {
      const v = 1 + Math.floor(Math.random() * 6);
      setFace(dice, v);
      dice.die.classList.remove('tick');
      void dice.die.offsetWidth;
      dice.die.classList.add('tick');
      i++;
      if (i < steps) {
        setTimeout(tick, 55 + Math.pow(i / steps, 2.1) * 230);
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

  /* ------------------------- القطع ------------------------- */
  function pieceEl(i) {
    const p = document.createElement('div');
    p.className = 'sn-piece';
    p.dataset.player = String(i);
    p.style.setProperty('--pc', PIECE_COLORS[i % 4]);
    p.innerHTML = `<span>${i + 1}</span>`;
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
    function frame(now) {
      const raw = Math.min(1, (now - t0) / dur);
      const e = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const right = a.right + (b.right - a.right) * e;
      const bottom = a.bottom + (b.bottom - a.bottom) * e;
      token.style.right = `calc(${right}% + 1%)`;
      token.style.bottom = `calc(${bottom}% + 1%)`;
      token.style.transform = `translateY(${-Math.sin(Math.PI * raw) * arc}px)`;
      if (raw < 1) requestAnimationFrame(frame);
      else { token.style.transform = ''; if (done) done(); }
    }
    requestAnimationFrame(frame);
  }

  /* التمرير جوه التعبان أو على السلم: القطعة بتتحرك على المسار نفسه */
  function slideAlong(token, info, kind, done) {
    if (!info) return done && done();
    const dur = FAST ? 10 : kind === 'snake' ? 900 : 780;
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
      token.style.transform = `rotate(${kind === 'snake' ? Math.sin(p * Math.PI * 3) * 18 : 0}deg)`;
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
    const stepNext = () => {
      if (i < path.length) {
        const from = i === 0 ? move.from : path[i - 1];
        const to = path[i];
        i++;
        hop(token, from, to, FAST ? 8 : 190, FAST ? 0 : 20, stepNext);
      } else if (move.kind === 'ladder' || move.kind === 'snake') {
        const info = move.kind === 'ladder' ? refs.ladders[move.land] : refs.snakes[move.land];
        slideAlong(token, info, move.kind, () => { busy = false; cb && cb(); });
      } else {
        busy = false;
        cb && cb();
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
          rollSequence(refs.dice, state.die, () => {
            /* وقفة عشان يشوف الرقم قبل ما القطعة تتحرك */
            setTimeout(() => {
              playMove(state, state.move, () => {
                rolling = false;
                layoutPieces(state, false);
                if (boundCtx) update(boundCtx.state, boundCtx);
              });
            }, FAST ? 10 : 450);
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

    if (refs.log) {
      const rows = state.log.slice(-6).reverse().map((m) => {
        const name = state.names[m.player];
        if (m.kind === 'ladder') return `<div><b>${name}</b> رمى ${m.die} — سلم من ${m.land} لـ ${m.to}</div>`;
        if (m.kind === 'snake') return `<div><b>${name}</b> رمى ${m.die} — تعبان من ${m.land} لـ ${m.to}</div>`;
        if (m.kind === 'overshoot') return `<div><b>${name}</b> رمى ${m.die} وعدّى 100 — فضل مكانه</div>`;
        return `<div><b>${name}</b> رمى ${m.die} ووصل ${m.to}</div>`;
      });
      refs.log.innerHTML = rows.join('') || '<div>لسه مفيش رميات — لازم 100 بالظبط</div>';
    }
  }

  function status(state, i) {
    return PIECE_NAMES[i % 4] + ' · خانة ' + state.pos[i];
  }

  function tick(state, ctx, now) {
    if (!refs || !refs.piecesList.length) return;
    if (busy) return;
    layoutPieces(state, false);
  }

  function celebrate() {
    if (!refs) return;
    const board = refs.board;
    for (let i = 0; i < 20; i++) {
      const p = document.createElement('i');
      p.className = 'spark';
      const a = (Math.PI * 2 * i) / 20;
      p.style.setProperty('--dx', Math.cos(a) * (50 + Math.random() * 80) + 'px');
      p.style.setProperty('--dy', Math.sin(a) * (50 + Math.random() * 80) + 'px');
      p.style.left = '50%';
      p.style.top = '40%';
      p.style.background = PIECE_COLORS[i % 4];
      board.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }

  window.GAMES_UI.snakes = {
    title: 'السلم والتعبان',
    mount: build,
    update,
    status,
    tick,
    celebrate,
    destroy() { refs = null; boundCtx = null; },
  };
})();
