'use strict';
/* الغلاف المشترك: إعداد اللعب، الغرفة الأونلاين، حلقة اللعب */
const GAME = '__GAME__';
const HUB_URL = 'https://alam-el-tawhan.onrender.com';
const FAST = /[?&]fast=1/.test(location.search);
const NO_BOT = GAME === 'autobus';
const GAME_META = {
  xo: { title: 'إكس أو المتطورة', sub: '9 لوحات في لوحة واحدة' },
  snakes: { title: 'السلم والتعبان', sub: 'زهر وسلالم وتعبان' },
  autobus: { title: 'أتوبيس كومبليت', sub: 'حرف و50 ثانية وستوب' },
}[GAME];

const S = {
  screen: 'setup',
  mode: NO_BOT ? 'friend' : 'bot',
  local: true,
  online: false,
  state: null,
  seat: 0,
  names: [],
  bots: [],
  room: null,
  socket: null,
  over: false,
  lastBot: 0,
  botNext: {},
  pendingCode: null,
  checking: false,
  myName: 'لاعب 1',
  count: 2,
};

const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

function go(screen) {
  S.screen = screen;
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('on'));
  const t = document.getElementById('screen-' + screen);
  if (t) t.classList.add('on');
  window.scrollTo(0, 0);
}

/* ------------------------------ الإعداد ------------------------------ */
function renderSetup() {
  const body = $('#setup-body');
  body.innerHTML = '';
  const deep = !!S.pendingCode;

  const allModes = [
    { id: 'bot', big: '🤖', name: 'ضد الكمبيوتر', small: 'الكمبيوتر بيلعب معاك' },
    { id: 'friend', big: '👥', name: 'ضد صديق', small: 'نفس الموبايل — تمرير' },
    { id: 'online', big: '🌐', name: 'غرفة أونلاين', small: 'لينك تبعته لصاحبك' },
  ];
  const modes = NO_BOT ? allModes.filter((m) => m.id !== 'bot') : allModes;
  if (deep) S.mode = 'online';

  const modeBlock = el('div', 'setup-block');
  modeBlock.innerHTML = '<h4>طريقة اللعب</h4>';
  const row = el('div', 'opt-row');
  modes.forEach((m) => {
    const b = el('button', 'opt' + (S.mode === m.id ? ' sel' : ''));
    b.innerHTML = `<span class="big">${m.big}</span><span><b>${m.name}</b><small>${m.small}</small></span>`;
    b.onclick = () => {
      S.mode = m.id;
      row.querySelectorAll('.opt').forEach((x) => x.classList.remove('sel'));
      b.classList.add('sel');
      countBlock.style.display = m.id === 'online' ? 'none' : '';
      onlineBlock.style.display = m.id === 'online' ? '' : 'none';
    };
    row.appendChild(b);
  });
  modeBlock.appendChild(row);
  body.appendChild(modeBlock);

  const countBlock = el('div', 'setup-block');
  countBlock.innerHTML = '<h4>عدد اللاعبين</h4>';
  const chips = el('div', 'chips');
  for (let n = 2; n <= 4; n++) {
    const c = el('button', 'chip' + (n === S.count ? ' sel' : ''), String(n));
    c.onclick = () => {
      S.count = n;
      chips.querySelectorAll('.chip').forEach((x) => x.classList.remove('sel'));
      c.classList.add('sel');
    };
    chips.appendChild(c);
  }
  countBlock.appendChild(chips);
  body.appendChild(countBlock);

  const nameBlock = el('div', 'setup-block');
  nameBlock.innerHTML = '<h4>اسمك</h4>';
  const nameInput = el('input', 'field');
  nameInput.id = 'in-name';
  nameInput.value = S.myName;
  nameInput.maxLength = 16;
  nameBlock.appendChild(nameInput);
  body.appendChild(nameBlock);

  const onlineBlock = el('div', 'setup-block');
  onlineBlock.style.display = S.mode === 'online' ? '' : 'none';
  onlineBlock.innerHTML = '<h4>كود الغرفة</h4>';
  const codeInput = el('input', 'field');
  codeInput.id = 'in-code';
  codeInput.placeholder = 'سيبه فاضي لو هتعمل غرفة جديدة';
  codeInput.maxLength = 6;
  codeInput.value = S.pendingCode || '';
  codeInput.style.direction = 'ltr';
  codeInput.style.textAlign = 'center';
  onlineBlock.appendChild(codeInput);
  body.appendChild(onlineBlock);

  const startBtn = el('button', 'primary', S.mode === 'online' ? (S.pendingCode ? 'دخول الغرفة' : 'اعمل غرفة') : 'ابدأ اللعب');
  startBtn.id = 'btn-start';
  startBtn.onclick = () => {
    S.myName = nameInput.value.trim() || 'لاعب 1';
    if (S.mode === 'online') onlineStart((codeInput.value || '').trim().toUpperCase());
    else startLocal(S.count);
  };
  body.appendChild(startBtn);

  body.appendChild(el('div', 'hint', 'اللعبة بالعربي، والأرقام كلها لاتيني. الأزرار تحت إيدك على الموبايل.'));
  go('setup');
}

/* ------------------------------ محلي ------------------------------ */
function startLocal(count) {
  S.local = true;
  S.online = false;
  S.names = [];
  S.bots = [];
  for (let i = 0; i < count; i++) {
    if (i === 0) { S.names.push(S.myName); S.bots.push(false); }
    else if (S.mode === 'bot' && !NO_BOT) { S.names.push('الكمبيوتر ' + i); S.bots.push(true); }
    else { S.names.push('لاعب ' + (i + 1)); S.bots.push(false); }
  }
  S.seat = 0;
  S.state = Engine.create(GAME, S.names, {}, Date.now());
  S.over = false;
  S.lastBot = 0;
  S.botNext = {};
  mountGame();
}

function mountGame() {
  $('#game-title').textContent = GAME_META.title;
  $('#mode-chip').textContent = S.online ? 'أونلاين' : S.mode === 'bot' ? 'ضد الكمبيوتر' : 'ضد صديق';
  const board = $('#board');
  board.innerHTML = '';
  GAMES_UI[GAME].mount(board, ctx());
  renderStrip();
  GAMES_UI[GAME].update(S.state, ctx());
  wireBack();
  go('game');
}

function ctx() {
  return {
    state: S.state,
    seat: S.seat,
    local: S.local,
    online: S.online,
    mode: S.mode,
    act: (player, action) => dispatch(player, action),
    names: S.names,
    bots: S.bots,
    human: (p) => !S.bots[p] && (S.online ? p === S.seat : true),
  };
}

function dispatch(player, action) {
  if (S.online) {
    if (S.socket) S.socket.emit('act', { action });
    return;
  }
  applyLocal(player, action);
}

function applyLocal(player, action) {
  const res = Engine.act(S.state, player, action, { rng: Math.random, now: Date.now() });
  if (res.state === S.state) return;
  S.state = res.state;
  afterState();
}

function afterState() {
  renderStrip();
  GAMES_UI[GAME].update(S.state, ctx());
  checkOver();
}

/* رجوع من شريط اللعب: للهاب مش لصفحة اللعبة نفسها */
function wireBack() {
  const back = document.getElementById('btn-back');
  if (!back || back.dataset.wired) return;
  back.dataset.wired = '1';
  back.onclick = () => { leaveGame(); location.href = HUB_URL; };
}

function renderStrip() {
  const strip = $('#players-strip');
  if (!strip || !S.state) return;
  strip.innerHTML = '';
  for (let i = 0; i < S.state.n; i++) {
    const thinking = S.state.winner === null && S.state.turn === i && S.bots[i] && !S.online;
    const d = el('div', 'pl' + (S.state.winner === null && S.state.turn === i ? ' turn' : '') + (thinking ? ' think' : ''));
    const extra = GAMES_UI[GAME].status ? GAMES_UI[GAME].status(S.state, i) : '';
    d.innerHTML = `<b>${S.names[i]}${S.bots[i] ? ' (كمبيوتر)' : ''}</b><span>${extra}</span>`;
    strip.appendChild(d);
  }
}

function checkOver() {
  const st = S.state;
  if (st.winner === undefined || st.winner === null || S.over) return;
  S.over = true;
  /* كارت الفوز ما يظهرش والزهر بيلف أو القطعة بتتمشي — عشان اللاعب يشوف
     آخر رمية وهي بتحط القطعة على 100. لو الحركة اتعلقت، سقف 9 ثواني. */
  const ui = GAMES_UI[GAME];
  const t0 = Date.now();
  const wait = () => {
    const busy = ui && typeof ui.busyNow === 'function' && ui.busyNow();
    if (busy && Date.now() - t0 < 9000) { setTimeout(wait, 120); return; }
    setTimeout(showOver, FAST ? 60 : 420);
  };
  wait();
}

function showOver() {
  const st = S.state;
  const old = document.querySelector('.over');
  if (old) old.remove();
  const box = el('div', 'over');
  const inner = el('div', 'box');
  const crownWin = `<svg class="crown-svg" viewBox="0 0 72 56" aria-hidden="true">
      <defs><linearGradient id="cwGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffeab4"/><stop offset=".45" stop-color="#f5b942"/><stop offset="1" stop-color="#a3621a"/></linearGradient></defs>
      <path d="M9 43 L4 13 L20 26 L36 7 L52 26 L68 13 L63 43 Z" fill="url(#cwGrad)" stroke="#8a5510" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M10 46 H62" stroke="#c99248" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="36" cy="19" r="2.8" fill="#38e1e8"/>
      <circle cx="17" cy="21" r="2.2" fill="#ff8a5c"/>
      <circle cx="55" cy="21" r="2.2" fill="#ff8a5c"/>
    </svg>`;
  const crownDraw = `<span class="crown-svg duo">${window.ART ? window.ART.glyph('X', '#ff8a5c') : ''}${window.ART ? window.ART.glyph('O', '#38e1e8') : ''}</span>`;
  if (st.winner === 'draw') {
    inner.innerHTML = `<div class="crown">${crownDraw}</div><h3>تعادل</h3><p>محدش كسب المرة دي</p>`;
  } else {
    const name = S.names[st.winner] || 'لاعب';
    const pts = st.totals ? ' — ' + st.totals[st.winner] + ' نقطة' : '';
    inner.innerHTML = `<div class="crown">${crownWin}</div><h3>${name} كسب${pts}</h3><p>لعبة حلوة!</p>`;
  }
  const row = el('div', 'row');
  const again = el('button', 'primary', 'العب تاني');
  again.onclick = () => { box.remove(); restart(); };
  const home = el('button', 'ghost', 'الرئيسية');
  home.onclick = () => { box.remove(); leaveGame(); window.location.href = HUB_URL; };
  row.appendChild(again);
  row.appendChild(home);
  inner.appendChild(row);
  box.appendChild(inner);
  document.body.appendChild(box);
  if (GAMES_UI[GAME].celebrate) GAMES_UI[GAME].celebrate();
  if (window.ART) window.ART.sparks(inner, ['#f5b942', '#38e1e8', '#ff8a5c', '#a78bfa'], 16);
}

function restart() {
  S.over = false;
  if (S.online && S.socket) { S.socket.emit('rematch'); return; }
  S.state = Engine.create(GAME, S.names, {}, Date.now());
  S.lastBot = 0;
  S.botNext = {};
  GAMES_UI[GAME].mount($('#board'), ctx());
  renderStrip();
  GAMES_UI[GAME].update(S.state, ctx());
}

function leaveGame() {
  const old = document.querySelector('.over');
  if (old) old.remove();
  if (S.online && S.socket) { S.socket.emit('leave'); S.socket.close(); S.socket = null; }
  S.state = null;
  S.over = false;
  S.online = false;
  S.local = true;
  if (GAMES_UI[GAME].destroy) GAMES_UI[GAME].destroy();
}

/* ------------------------------ أونلاين ------------------------------ */
function ensureSocket() {
  if (S.socket) return S.socket;
  S.socket = io({ transports: ['websocket', 'polling'] });
  S.socket.on('room', (payload) => {
    S.room = payload.room;
    S.seat = payload.you;
    if (payload.state) {
      const first = !S.state;
      S.state = payload.state;
      S.names = payload.room.players.map((p) => p.name);
      S.bots = payload.room.players.map(() => false);
      if (first) mountGame();
      else { renderStrip(); GAMES_UI[GAME].update(S.state, ctx()); checkOver(); }
    } else if (S.screen === 'lobby') {
      renderLobby();
    } else {
      renderLobby();
      go('lobby');
    }
  });
  return S.socket;
}

function onlineStart(code) {
  S.local = false;
  S.online = true;
  const sock = ensureSocket();
  const done = (res) => {
    if (!res || res.error) {
      const h = $('#setup-body');
      let msg = document.getElementById('setup-err');
      if (!msg) { msg = el('div', 'hint'); msg.id = 'setup-err'; msg.style.color = '#ff8a5c'; h.appendChild(msg); }
      msg.textContent = res && res.error ? res.error : 'حصلت مشكلة';
      return;
    }
    S.seat = res.seat;
    S.pendingCode = res.code;
    renderLobby();
    go('lobby');
  };
  if (code) sock.emit('join', { code, name: S.myName }, done);
  else sock.emit('create', { name: S.myName }, done);
}

function renderLobby() {
  const body = $('#lobby-body');
  if (!body) return;
  const room = S.room || { code: S.pendingCode || '----', players: [{ name: S.myName, isHost: true }] };
  body.innerHTML = '';
  const link = location.origin + '/r/' + room.code;

  const codeBox = el('div', 'code-box');
  codeBox.innerHTML = `<small>ابعت اللينك ده لصاحبك يدخل معاك على طول</small>
    <div class="code">${room.code}</div>
    <div class="share-link" id="share-link">${link}</div>`;
  body.appendChild(codeBox);

  const copy = el('button', 'ghost', 'انسخ لينك الدعوة');
  copy.id = 'btn-copy';
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = 'اتنسخ ✓';
    } catch (e) {
      copy.textContent = 'انسخه من فوق';
    }
  };
  body.appendChild(copy);

  const list = el('div', 'lobby-list');
  room.players.forEach((p, i) => {
    const d = el('div');
    d.innerHTML = `<span style="color:#e8f1ff;font-size:14px">${p.name}${i === 0 ? ' (المضيف)' : ''}</span><span>${p.online === false ? 'خرج' : 'موجود'}</span>`;
    list.appendChild(d);
  });
  body.appendChild(list);

  const isHost = room.players[0] && room.players[0].isHost && S.seat === 0;
  if (isHost) {
    const b = el('button', 'primary', room.players.length < 2 ? 'مستني لاعب تاني...' : 'ابدأ اللعب');
    b.id = 'btn-lobby-start';
    b.disabled = room.players.length < 2;
    b.onclick = () => S.socket.emit('start');
    body.appendChild(b);
  } else {
    body.appendChild(el('div', 'hint', 'مستنيين المضيف يبدأ...'));
  }
  const back = el('button', 'ghost', 'خروج');
  back.onclick = () => { leaveGame(); location.href = HUB_URL; };
  body.appendChild(back);
}

/* ------------------------------ حلقة اللعب ------------------------------ */
const loop = setInterval(() => {
  if (S.screen !== 'game' || !S.state) return;
  const now = Date.now();
  const st = S.state;

  if (S.local) {
    const res = Engine.tick(st, now, { rng: Math.random });
    if (res.state !== S.state) { S.state = res.state; afterState(); }

    if (GAME === 'autobus') {
      if (S.state.phase === 'playing' && S.state.stopped === null) {
        for (let p = 0; p < S.state.n; p++) {
          if (!S.bots[p]) continue;
          if (now - (S.botNext[p] || 0) < (FAST ? 90 : 950)) continue;
          S.botNext[p] = now;
          const a = Bot.step(S.state, p, Math.random);
          if (a) applyLocal(p, a);
          if (!S.state || S.state.phase !== 'playing') break;
        }
      } else if (S.state.phase === 'review') {
        for (let p = 0; p < S.state.n; p++) {
          if (!S.bots[p] || S.state.ready[p]) continue;
          if (now - (S.botNext['r' + p] || 0) < (FAST ? 100 : 2400)) continue;
          S.botNext['r' + p] = now;
          applyLocal(p, { type: 'ready' });
        }
        if (!S.state.checked && !S.checking) localCheck();
      }
    } else if (S.state.winner === null && S.bots[S.state.turn]) {
      if (now - S.lastBot > (FAST ? 90 : 850)) {
        S.lastBot = now;
        const a = Bot.step(S.state, S.state.turn, Math.random);
        if (a) applyLocal(S.state.turn, a);
      }
    }
  } else if (GAME === 'autobus' && S.state.phase === 'review' && !S.state.checked) {
    /* السيرفر بيعمل الفحص بنفسه — ده احتياط لو اتأخر */
  }

  if (GAMES_UI[GAME].tick) GAMES_UI[GAME].tick(S.state, ctx(), now);
}, 300);

/* فحص أتوبيس محلي: بنسأل السيرفر (AI أو قواعد) ونطبق النتيجة */
async function localCheck() {
  if (GAME !== 'autobus' || !S.state || S.state.phase !== 'review' || S.state.checked) return;
  S.checking = true;
  const st = S.state;
  try {
    const res = await fetch('/api/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ letter: st.letter, answers: st.answers, fields: st.fields, names: st.names }),
    });
    const data = await res.json();
    if (S.state && S.state.phase === 'review' && !S.state.checked) {
      applyLocal(0, { type: 'check', results: (data && data.results) || [] });
    }
  } catch (e) {
    if (S.state && S.state.phase === 'review' && !S.state.checked) applyLocal(0, { type: 'check', results: [] });
  } finally {
    S.checking = false;
  }
}

/* ------------------------------ بدء ------------------------------ */
(function init() {
  const m = location.pathname.match(/^\/r\/([A-Za-z0-9]{3,8})$/);
  if (m) S.pendingCode = m[1].toUpperCase();
  const sm = document.getElementById('hub-logo-sm');
  if (sm && window.ART) sm.innerHTML = ART.mark();
  renderSetup();
  go('setup');
})();
