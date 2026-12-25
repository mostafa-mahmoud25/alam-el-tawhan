'use strict';
/* إكس أو المتطورة — لوحة 9×9 مع رسم الخط بالفرشاة */
window.GAMES_UI = window.GAMES_UI || {};

(function () {
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  const COLORS = ['#ff8a5c', '#7af0f4', '#a78bfa', '#f5b942'];
  const FAST = /[?&]fast=1/.test(location.search);

  let refs = null;
  let boundCtx = null;
  const drawn = new Set();

  /* مركز كل خانة بالبكسل نسبة للوحة — عشان RTL والمسافات والحواف */
  function cellCenter(boardEl, index) {
    const cell = boardEl.querySelector('.xo-cell[data-c="' + index + '"]');
    const br = boardEl.getBoundingClientRect();
    const cr = cell.getBoundingClientRect();
    return { x: cr.left - br.left + cr.width / 2, y: cr.top - br.top + cr.height / 2 };
  }

  function makeSvg(cls, color) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('viewBox', '0 0 3 3');
    svg.setAttribute('preserveAspectRatio', 'none');
    return svg;
  }

  function bigCenter(container, boardIndex) {
    const boardEl = refs.boards[boardIndex];
    const cr = container.getBoundingClientRect();
    const br = boardEl.getBoundingClientRect();
    return { x: br.left - cr.left + br.width / 2, y: br.top - cr.top + br.height / 2 };
  }

  function drawBrush(svg, boardEl, line, color, big) {
    const a = big ? bigCenter(boardEl, line[0]) : cellCenter(boardEl, line[0]);
    const c = big ? bigCenter(boardEl, line[2]) : cellCenter(boardEl, line[2]);
    const br = boardEl.getBoundingClientRect();
    svg.setAttribute('viewBox', '0 0 ' + br.width + ' ' + br.height);
    svg.removeAttribute('preserveAspectRatio');
    const x1 = a.x;
    const y1 = a.y;
    const x2 = c.x;
    const y2 = c.y;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const p1 = { x: x1 - ux * 8, y: y1 - uy * 8 };
    const p2 = { x: x2 + ux * 8, y: y2 + uy * 8 };

    const mk = (w, op, dash) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', `M${p1.x} ${p1.y} L${p2.x} ${p2.y}`);
      p.setAttribute('stroke', color);
      p.setAttribute('stroke-width', String(w));
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('fill', 'none');
      p.setAttribute('opacity', String(op));
      p.setAttribute('pathLength', '1');
      p.setAttribute('stroke-dasharray', '1');
      p.setAttribute('stroke-dashoffset', '1');
      p.style.transition = 'stroke-dashoffset ' + (FAST ? '0.01s' : '.42s cubic-bezier(.3,.8,.3,1)') + '';
      if (dash) p.setAttribute('stroke-dasharray', '0.22 0.08');
      svg.appendChild(p);
      return p;
    };
    /* فرشاة: طبقة عريضة شفافة + قلب رفيع لامع */
    const back = mk(8.5, 0.22);
    const mid = mk(4.6, 0.88);
    const hi = mk(1.6, 0.9);
    requestAnimationFrame(() => {
      back.style.strokeDashoffset = '0';
      setTimeout(() => { mid.style.strokeDashoffset = '0'; }, 60);
      setTimeout(() => { hi.style.strokeDashoffset = '0'; }, 130);
    });
  }

  function build(root, ctx) {
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'xo-wrap';
    const big = document.createElement('div');
    big.className = 'xo-big';
    refs = { cells: [], boards: [], overlays: [], svgs: [], bigSvg: null };
    drawn.clear();

    for (let b = 0; b < 9; b++) {
      const bb = document.createElement('div');
      bb.className = 'xo-bigboard';
      bb.dataset.b = String(b);
      const cells = [];
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('button');
        cell.className = 'xo-cell';
        cell.dataset.b = String(b);
        cell.dataset.c = String(c);
        bb.appendChild(cell);
        cells.push(cell);
      }
      const svg = makeSvg('xo-line');
      bb.appendChild(svg);
      const ov = document.createElement('div');
      ov.className = 'xo-overlay';
      ov.style.display = 'none';
      bb.appendChild(ov);
      big.appendChild(bb);
      refs.cells.push(cells);
      refs.boards.push(bb);
      refs.svgs.push(svg);
      refs.overlays.push(ov);
    }

    const bigSvg = makeSvg('xo-line xo-line-big');
    big.appendChild(bigSvg);
    refs.bigSvg = bigSvg;

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.id = 'xo-hint';
    wrap.appendChild(big);
    wrap.appendChild(hint);
    root.appendChild(wrap);

    big.addEventListener('click', (e) => {
      const cell = e.target.closest('.xo-cell');
      if (!cell || !boundCtx) return;
      const st = boundCtx.state;
      const player = boundCtx.local ? st.turn : boundCtx.seat;
      if (!boundCtx.human(player) || st.winner !== null) return;
      boundCtx.act(player, { type: 'move', b: Number(cell.dataset.b), c: Number(cell.dataset.c) });
    });
  }

  function update(state, ctx) {
    if (!refs) return;
    boundCtx = ctx;
    const legal = Engine.legal(state);
    const legalSet = new Set(legal.map((m) => m.b + ':' + m.c));
    const human = ctx.local ? !ctx.bots[state.turn] : true;
    const canPlay = state.winner === null && human && (ctx.local ? true : state.turn === ctx.seat);
    const last = state.last;

    for (let b = 0; b < 9; b++) {
      const board = state.boards[b];
      const bb = refs.boards[b];
      bb.classList.toggle('forced', state.forced === b && state.winner === null);
      bb.classList.toggle('done', board.winner !== null);

      for (let c = 0; c < 9; c++) {
        const cell = refs.cells[b][c];
        const v = board.cells[c];
        if (cell.dataset.v !== (v || '')) {
          cell.dataset.v = v || '';
          const mi = v ? state.marks.indexOf(v) : -1;
          cell.innerHTML = v ? ART.glyph(v, COLORS[mi < 0 ? 0 : mi]) : '';
        }
        cell.className = 'xo-cell';
        if (v) {
          const idx = state.marks.indexOf(v);
          cell.classList.add('m' + (idx < 0 ? 0 : idx));
          if (last && last.b === b && last.c === c) cell.classList.add('pop');
        }
        if (!v && canPlay && legalSet.has(b + ':' + c)) cell.classList.add('free');
        if (board.line && board.line.includes(c)) cell.classList.add('win');
      }

      if (board.line && !drawn.has('b' + b)) {
        drawn.add('b' + b);
        const idx = state.marks.indexOf(state.boards[b].cells[board.line[0]]);
        drawBrush(refs.svgs[b], refs.boards[b], board.line, COLORS[idx < 0 ? 0 : idx]);
      }

      const ov = refs.overlays[b];
      if (board.winner !== null && board.winner !== 'draw') {
        ov.className = 'xo-overlay soft m' + (state.marks.indexOf(board.winner) < 0 ? 0 : state.marks.indexOf(board.winner));
        ov.textContent = state.marks[state.marks.indexOf(board.winner) < 0 ? 0 : state.marks.indexOf(board.winner)];
        ov.style.display = 'flex';
      } else if (board.winner === 'draw') {
        ov.className = 'xo-overlay draw';
        ov.textContent = 'تعادل';
        ov.style.display = 'flex';
      } else {
        ov.style.display = 'none';
      }
    }

    if (state.bigLine && !drawn.has('big')) {
      drawn.add('big');
      const winner = state.winner;
      drawBrush(refs.bigSvg, refs.boards[0].parentElement, state.bigLine, COLORS[winner < 0 ? 0 : winner] || '#f5b942', true);
    }

    const hint = document.getElementById('xo-hint');
    if (hint) {
      if (state.winner !== null) hint.textContent = state.winner === 'draw' ? 'تعادل — اضغط العب تاني' : 'خلصت اللعبة — اضغط العب تاني';
      else if (state.forced === null) hint.textContent = 'أول نقلة حرة: العب في أي خانة. الخانة اللي تلعبها هي اللوحة اللي خصمك يلعب فيها.';
      else hint.textContent = 'اللوحة المفروضة: ' + (state.forced + 1) + ' (بتقابل الخانة اللي اتلعبت).';
    }
  }

  function status(state, i) {
    return state.marks[i] + ' · لوحات: ' + state.bigWins.filter((w) => w === i).length;
  }

  function celebrate() {
    if (!refs) return;
    const bb = refs.boards[4] || refs.boards[0];
    ART.sparks(bb, COLORS, 26);
    if (state_bigline_board()) {
      const b = state_bigline_board();
      const el = refs.boards[b];
      if (el) el.classList.add('flash');
      setTimeout(() => el && el.classList.remove('flash'), 900);
    }
  }

  /* لوحة وسط خط الفوز الكبير — عشان تلمع في الاحتفال */
  function state_bigline_board() {
    if (!boundCtx || !boundCtx.state || !boundCtx.state.bigLine) return null;
    return boundCtx.state.bigLine[1];
  }

  window.GAMES_UI.xo = {
    title: 'إكس أو المتطورة',
    mount: build,
    update,
    status,
    celebrate,
    tick() {},
    destroy() { refs = null; boundCtx = null; drawn.clear(); },
  };
})();
