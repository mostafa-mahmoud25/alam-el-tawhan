'use strict';
/* أتوبيس كومبليت — 6 خانات، مؤقت، ستوب، ومراجعة بمصحح ذكي */
window.GAMES_UI = window.GAMES_UI || {};

(function () {
  const FIELDS = ['ولد', 'بنت', 'نبات', 'جماد', 'حيوان', 'بلاد'];
  let refs = null;
  let boundCtx = null;
  let lastTypist = 0;
  const debounce = {};

  function build(root, ctx) {
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'ab-wrap';

    const head = document.createElement('div');
    head.className = 'ab-head';
    head.innerHTML = `
      <div class="ab-letter-wrap">
        <span class="ab-letter-cap">الحرف</span>
        <div class="ab-letter" id="ab-letter">؟</div>
      </div>
      <div class="ab-timer">
        <div class="t" id="ab-time">50</div>
        <div class="bar"><i id="ab-bar" style="width:100%"></i></div>
        <div class="hint" id="ab-round" style="margin-top:5px"></div>
      </div>`;
    wrap.appendChild(head);

    const cols = document.createElement('div');
    cols.className = 'ab-blocks';
    cols.id = 'ab-blocks';
    wrap.appendChild(cols);

    const stop = document.createElement('button');
    stop.className = 'stop-btn';
    stop.id = 'ab-stop';
    stop.textContent = 'ستوب';
    stop.onclick = () => {
      if (!boundCtx) return;
      const st = boundCtx.state;
      if (st.phase !== 'playing') return;
      const player = boundCtx.local ? lastTypist : boundCtx.seat;
      if (!boundCtx.human(player)) return;
      boundCtx.act(player, { type: 'stop' });
    };
    wrap.appendChild(stop);

    const review = document.createElement('div');
    review.id = 'ab-review';
    wrap.appendChild(review);

    const scores = document.createElement('div');
    scores.id = 'ab-scores';
    wrap.appendChild(scores);

    root.appendChild(wrap);
    refs = { wrap, cols, stop, review, scores, inputs: [], phase: null, letter: null, round: null };
    lastTypist = ctx.seat || 0;
  }

  /* ختم الجولة: الحرف بينزل في وش اللاعب قبل ما الوقت يبدأ */
  function stampRound(letter, round) {
    const old = document.querySelector('.round-stamp');
    if (old) old.remove();
    const box = document.createElement('div');
    box.className = 'round-stamp';
    box.innerHTML = `<div class="stamp"><b>${letter}</b><small>الجولة ${round}</small></div>`;
    document.body.appendChild(box);
    setTimeout(() => box.classList.add('out'), 880);
    setTimeout(() => box.remove(), 1240);
  }

  function editable(ctx, i) {
    if (ctx.local) return !ctx.bots[i];
    return i === ctx.seat;
  }

  function renderPlaying(state, ctx) {
    refs.cols.style.display = 'flex';
    refs.stop.style.display = '';
    refs.review.innerHTML = '';
    refs.scores.innerHTML = '';
    refs.cols.innerHTML = '';
    refs.inputs = [];

    for (let p = 0; p < state.n; p++) {
      const canType = editable(ctx, p) && state.stopped === null;
      const col = document.createElement('div');
      col.className = 'ab-block' + (canType ? ' you' : '');
      const h = document.createElement('h5');
      h.innerHTML = `${state.names[p]}${ctx.bots[p] ? ' 🤖' : ''}${canType ? ' <span class="tag-you">بتكتب</span>' : ''}`;
      col.appendChild(h);

      const rowInputs = [];
      for (const f of FIELDS) {
        const row = document.createElement('div');
        row.className = 'ab-row';
        const lab = document.createElement('label');
        lab.textContent = f;
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = state.answers[p][f] || '';
        inp.maxLength = 40;
        inp.dataset.p = String(p);
        inp.dataset.f = f;
        inp.autocomplete = 'off';
        inp.spellcheck = false;
        inp.placeholder = f === 'بلاد' ? 'دولة بس' : '';
        inp.disabled = !canType;
        inp.addEventListener('input', () => {
          lastTypist = p;
          const vals = {};
          rowInputs.forEach((x) => { vals[x.dataset.f] = x.value; });
          inp.classList.remove('ok', 'bad');
          if (inp.value.trim()) inp.classList.add(Engine.startsWithLetter(inp.value, state.letter) ? 'ok' : 'bad');
          clearTimeout(debounce[p]);
          debounce[p] = setTimeout(() => {
            if (boundCtx) boundCtx.act(p, { type: 'answers', answers: vals });
          }, 180);
        });
        row.appendChild(lab);
        row.appendChild(inp);
        col.appendChild(row);
        rowInputs.push(inp);
      }
      refs.inputs.push(rowInputs);
      refs.cols.appendChild(col);
    }
    refs.phase = 'playing';
    refs.letter = state.letter;
    refs.round = state.round;
    const rn = document.getElementById('ab-round');
    if (rn) rn.textContent = 'الجولة ' + state.round + ' من ' + state.maxRounds + ' — حرف «' + state.letter + '»';
  }

  function renderReview(state, ctx) {
    refs.cols.style.display = 'none';
    refs.stop.style.display = 'none';
    const preview = Engine.scoreRound(state);
    refs.review.innerHTML = '';
    refs.scores.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'hint';
    if (!state.checked) {
      head.innerHTML = 'بنتأكد من الإجابات... <span class="spin">⏳</span>';
    } else if (state.stopped === null) {
      head.innerHTML = `خلص الوقت على حرف «${state.letter}» — راجعوا الإجابات`;
    } else {
      head.innerHTML = `<b>${state.names[state.stopped]}</b> قال ستوب على حرف «${state.letter}» — راجعوا الإجابات`;
    }
    refs.review.appendChild(head);

    const list = document.createElement('div');
    list.className = 'review-list';
    for (const f of FIELDS) {
      const fi = FIELDS.indexOf(f);
      for (let p = 0; p < state.n; p++) {
        const ans = (state.answers[p][f] || '').trim();
        const disputed = !!state.disputes[p + ':' + f];
        const chk = state.checks[p + ':' + f];
        const row = document.createElement('div');
        row.className = 'review-row' + (disputed ? ' disputed' : '') + (chk && chk.ok === false ? ' wrong' : '');
        const pts = disputed || (chk && chk.ok === false) ? 0 : preview[fi][p];
        const why = disputed ? 'معترض عليها' : chk && chk.ok === false ? (chk.why || 'غلط') : '';
        row.innerHTML = `<span class="who">${state.names[p]}</span>
          <span class="ans${ans ? '' : ' empty'}">${f}: ${ans || '—'}${why && ans ? ` <em>${why}</em>` : ''}</span>
          <span class="pts${pts ? '' : ' zero'}">${pts}</span>`;
        const btn = document.createElement('button');
        btn.className = 'd' + (disputed ? ' on' : '');
        btn.textContent = disputed ? 'مرجوع' : 'اعتراض';
        btn.onclick = () => {
          if (!boundCtx) return;
          const player = boundCtx.local ? lastTypist : boundCtx.seat;
          boundCtx.act(player, { type: 'dispute', player: p, field: f, on: !disputed });
        };
        row.appendChild(btn);
        row.style.animationDelay = (list.children.length * 28) + 'ms';
        list.appendChild(row);
      }
    }
    refs.review.appendChild(list);

    const readyCount = state.ready.filter(Boolean).length;
    const me = ctx.local ? lastTypist : ctx.seat;
    const b = document.createElement('button');
    b.className = 'primary';
    b.id = 'ab-ready';
    b.textContent = state.ready[me] ? `مستنيين الباقي (${readyCount}/${state.n})` : 'تم — الجولة اللي بعدها';
    b.disabled = !!state.ready[me] || !state.checked;
    b.onclick = () => {
      if (!boundCtx) return;
      if (boundCtx.local) {
        for (let p = 0; p < state.n; p++) if (!boundCtx.bots[p]) boundCtx.act(p, { type: 'ready' });
      } else {
        boundCtx.act(me, { type: 'ready' });
      }
    };
    refs.review.appendChild(b);
    refs.phase = 'review';
  }

  function renderDone(state) {
    refs.cols.style.display = 'none';
    refs.stop.style.display = 'none';
    refs.review.innerHTML = '';
    refs.scores.innerHTML = '';
    refs.scores.appendChild(document.createElement('div')).className = 'hint';
    refs.scores.firstChild.textContent = 'خلصت اللعبة — المجاميع النهائية';
    const box = document.createElement('div');
    box.className = 'scores';
    const order = state.totals.map((t, i) => ({ t, i })).sort((a, b) => b.t - a.t);
    const rows = [];
    order.forEach((o, k) => {
      const r = document.createElement('div');
      r.className = 'score-row';
      r.style.animationDelay = (k * 90) + 'ms';
      r.innerHTML = `<span class="nm">${state.names[o.i]}</span><span class="val">0 نقطة</span>`;
      box.appendChild(r);
      rows.push({ el: r.querySelector('.val'), total: o.t, delay: 160 + k * 90 });
    });
    refs.scores.appendChild(box);
    rows.forEach((row) => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, Math.max(0, (now - t0 - row.delay) / 700));
        const e = 1 - Math.pow(1 - p, 3);
        row.el.textContent = Math.round(row.total * e) + ' نقطة';
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    refs.phase = 'done';
  }

  function update(state, ctx) {
    boundCtx = ctx;
    if (!refs) return;
    const letterEl = document.getElementById('ab-letter');
    if (letterEl) letterEl.textContent = state.letter;

    if (state.phase === 'playing') {
      const need = refs.phase !== 'playing' || refs.letter !== state.letter || refs.round !== state.round || refs.inputs.length !== state.n;
      const newRound = refs.phase === 'playing' && refs.round !== state.round;
      if (need) renderPlaying(state, ctx);
      if (newRound) stampRound(state.letter, state.round);
      else {
        for (let p = 0; p < state.n; p++) {
          for (const inp of refs.inputs[p]) {
            const v = state.answers[p][inp.dataset.f] || '';
            if (document.activeElement !== inp && inp.value !== v) inp.value = v;
            inp.disabled = !editable(ctx, p) || state.stopped !== null;
          }
        }
      }
      const human = ctx.local ? !ctx.bots[lastTypist] : true;
      refs.stop.disabled = state.stopped !== null || !human;
    } else if (state.phase === 'review') {
      renderReview(state, ctx);
      refs.round = state.round;
    } else if (refs.phase !== 'done') {
      renderDone(state);
    }
    tick(state, ctx, Date.now());
  }

  function tick(state, ctx, now) {
    if (!refs) return;
    const t = document.getElementById('ab-time');
    const bar = document.getElementById('ab-bar');
    if (!t || !bar) return;
    if (state.phase === 'playing') {
      const left = Math.max(0, Math.ceil((state.deadline - now) / 1000));
      t.textContent = String(left);
      bar.style.width = Math.max(0, Math.min(100, ((state.deadline - now) / Engine.ROUND_MS) * 100)) + '%';
      bar.classList.toggle('low', left <= 10);
    } else if (state.phase === 'review') {
      const left = Math.max(0, Math.ceil((state.reviewDeadline - now) / 1000));
      t.textContent = String(left);
      bar.style.width = Math.max(0, Math.min(100, ((state.reviewDeadline - now) / Engine.REVIEW_MS) * 100)) + '%';
      bar.classList.add('low');
    } else {
      t.textContent = '—';
      bar.style.width = '0%';
    }
  }

  function status(state, i) {
    return state.totals[i] + ' نقطة';
  }

  function celebrate() {
    const host = document.querySelector('.board-wrap');
    if (!host) return;
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('i');
      p.className = 'spark';
      const a = (Math.PI * 2 * i) / 18;
      p.style.setProperty('--dx', Math.cos(a) * (40 + Math.random() * 70) + 'px');
      p.style.setProperty('--dy', Math.sin(a) * (40 + Math.random() * 70) + 'px');
      p.style.left = '50%';
      p.style.top = '45%';
      p.style.background = ['#f5b942', '#38e1e8', '#a78bfa', '#4ade80'][i % 4];
      host.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }

  window.GAMES_UI.autobus = {
    title: 'أتوبيس كومبليت',
    mount: build,
    update,
    tick,
    status,
    celebrate,
    destroy() { refs = null; boundCtx = null; },
  };
})();
