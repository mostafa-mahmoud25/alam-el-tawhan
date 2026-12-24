'use strict';
/* عالم التوهان — سيرفر لعبة واحدة: صفحات ثابتة + غرف أونلاين بكود */

const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const E = require('./src/engine');
const { check } = require('./src/checker');

const GAME = 'autobus';
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const SHARED = {
  '/shared/engine.js': path.join(__dirname, 'src', 'engine.js'),
  '/shared/bot.js': path.join(__dirname, 'src', 'bot.js'),
  '/shared/words.js': path.join(__dirname, 'src', 'content', 'words.js'),
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.pdf': 'application/pdf',
};

function sendFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('الصفحة غير موجودة');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': path.extname(filePath) === '.webp' ? 'public, max-age=604800' : 'no-cache',
    });
    res.end(data);
  });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > (limit || 200000)) { reject(new Error('too big')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/* ------------------------------- الغرف ------------------------------- */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();

function newCode() {
  for (let i = 0; i < 300; i++) {
    let c = '';
    for (let k = 0; k < 4; k++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
  return 'X' + Date.now().toString(36).slice(-3).toUpperCase();
}

function roomSummary(room) {
  return {
    code: room.code,
    game: GAME,
    started: room.started,
    checked: room.state ? !!room.state.checked : false,
    players: room.players.map((p) => ({ name: p.name, online: !!p.socketId, isHost: !!p.isHost })),
  };
}

function viewFor(room, idx) {
  return {
    room: roomSummary(room),
    state: room.state ? E.view(room.state, idx, { local: false }) : null,
    you: idx,
  };
}

function broadcast(room) {
  room.players.forEach((p, idx) => {
    if (!p.socketId) return;
    const s = io.sockets.sockets.get(p.socketId);
    if (s) s.emit('room', viewFor(room, idx));
  });
}

async function runCheck(room) {
  if (!room.state || room.state.game !== 'autobus') return;
  const st = room.state;
  if (st.phase !== 'review' || st.checked) return;
  let results = [];
  try {
    const out = await check({ letter: st.letter, answers: st.answers, fields: st.fields, names: st.names });
    results = out.results;
  } catch (e) {
    results = [];
  }
  const res = E.act(room.state, 0, { type: 'check', results }, { now: Date.now() });
  room.state = res.state;
  broadcast(room);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, game: GAME, rooms: rooms.size, uptime: Math.round(process.uptime()) }));
    return;
  }

    if (pathname === '/api/check' && req.method === 'POST') {
    try {
      const body = JSON.parse(await readBody(req));
      const out = await check({
        letter: String(body.letter || ''),
        answers: body.answers || [],
        fields: body.fields || E.FIELDS,
        names: body.names || [],
      });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'bad request' }));
    }
    return;
  }


  if (SHARED[pathname]) return sendFile(res, SHARED[pathname]);
  if (/^\/r\/[A-Za-z0-9]{3,8}$/.test(pathname)) return sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
  if (pathname === '/' || pathname === '/index.html') return sendFile(res, path.join(PUBLIC_DIR, 'index.html'));

  const safe = path.normalize(pathname).replace(/^([.][.][/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safe);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('ممنوع');
    return;
  }
  sendFile(res, filePath);
});

const io = new Server(server, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  let roomCode = null;
  let seat = -1;

  socket.on('create', (msg, cb) => {
    const name = String((msg && msg.name) || 'لاعب').slice(0, 16).trim() || 'لاعب';
    const code = newCode();
    const room = { code, players: [{ name, socketId: socket.id, isHost: true }], state: null, started: false, rematch: new Set(), lastActivity: Date.now() };
    rooms.set(code, room);
    roomCode = code;
    seat = 0;
    socket.join(code);
    if (cb) cb({ code, seat });
    broadcast(room);
  });

  socket.on('join', (msg, cb) => {
    const code = String((msg && msg.code) || '').toUpperCase().trim();
    const name = String((msg && msg.name) || 'لاعب').slice(0, 16).trim() || 'لاعب';
    const room = rooms.get(code);
    if (!room) return cb && cb({ error: 'الغرفة مش موجودة أو انتهت' });
    let idx = room.players.findIndex((p) => p.name === name);
    if (idx === -1) {
      if (room.started) return cb && cb({ error: 'اللعبة بدأت خلاص' });
      if (room.players.length >= 4) return cb && cb({ error: 'الغرفة كاملة (4 لاعبين)' });
      room.players.push({ name, socketId: socket.id, isHost: false });
      idx = room.players.length - 1;
    } else {
      room.players[idx].socketId = socket.id;
    }
    roomCode = code;
    seat = idx;
    socket.join(code);
    if (cb) cb({ code, seat: idx });
    broadcast(room);
  });

  socket.on('start', () => {
    const room = rooms.get(roomCode);
    if (!room) return;
    if (room.players[seat] && !room.players[seat].isHost) return;
    if (room.players.length < 2) return;
    room.state = E.create(GAME, room.players.map((p) => p.name), {}, Date.now());
    room.started = true;
    room.lastActivity = Date.now();
    broadcast(room);
  });

  socket.on('act', async (msg) => {
    const room = rooms.get(roomCode);
    if (!room || !room.state) return;
    const before = room.state;
    const res = E.act(room.state, seat, msg && msg.action, { rng: Math.random, now: Date.now() });
    room.state = res.state;
    room.lastActivity = Date.now();
    if (room.state !== before) broadcast(room);
    runCheck(room);
  });

  socket.on('rematch', () => {
    const room = rooms.get(roomCode);
    if (!room) return;
    room.rematch.add(seat);
    if (room.rematch.size >= room.players.length) {
      room.rematch.clear();
      room.state = E.create(GAME, room.players.map((p) => p.name), {}, Date.now());
      broadcast(room);
    } else {
      room.players.forEach((p) => {
        if (p.socketId) io.to(p.socketId).emit('rematch-wait', { count: room.rematch.size, total: room.players.length });
      });
    }
  });

  socket.on('leave', () => {
    const room = rooms.get(roomCode);
    if (room && room.players[seat]) room.players[seat].socketId = null;
    if (room && room.players.every((p) => !p.socketId)) rooms.delete(room.code);
    else if (room) broadcast(room);
    roomCode = null;
    seat = -1;
  });

  socket.on('disconnect', () => {
    const room = rooms.get(roomCode);
    if (!room) return;
    if (room.players[seat]) room.players[seat].socketId = null;
    if (room.players.every((p) => !p.socketId)) rooms.delete(room.code);
    else broadcast(room);
  });
});

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (!room.state) continue;
    const res = E.tick(room.state, now, { rng: Math.random });
    if (res.state !== room.state) {
      room.state = res.state;
      room.lastActivity = now;
      broadcast(room);
      runCheck(room);
    }
    if (now - room.lastActivity > 1000 * 60 * 90) rooms.delete(room.code);
  }
}, 400);

server.listen(PORT, () => {
  console.log('عالم التوهان — ' + GAME + ' على بورت ' + PORT);
});
