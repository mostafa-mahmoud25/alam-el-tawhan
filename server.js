'use strict';
/* عالم التوهان — سيرفر واحد: صفحات ثابتة + غرف أونلاين بـ socket.io */

const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const E = require('./src/engine');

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
  '.png': 'image/png',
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
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

/* ------------------------------- الغرف ------------------------------- */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();

function newCode() {
  for (let i = 0; i < 200; i++) {
    let c = '';
    for (let k = 0; k < 4; k++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
  return 'X' + Date.now().toString(36).slice(-3).toUpperCase();
}

function makeRoom(game, code) {
  return {
    code,
    game,
    players: [],
    state: null,
    started: false,
    createdAt: Date.now(),
    lastActivity: Date.now(),
    rematch: new Set(),
  };
}

function roomSummary(room) {
  return {
    code: room.code,
    game: room.game,
    started: room.started,
    players: room.players.map((p) => ({ name: p.name, online: !!p.socketId, isHost: !!p.isHost })),
  };
}

function viewFor(room, idx) {
  return { room: roomSummary(room), state: room.state ? E.view(room.state, idx, { local: false }) : null, you: idx };
}

function broadcast(room) {
  room.players.forEach((p, idx) => {
    if (!p.socketId) return;
    const s = io.sockets.sockets.get(p.socketId);
    if (s) s.emit('room', viewFor(room, idx));
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) }));
    return;
  }
  if (SHARED[pathname]) return sendFile(res, SHARED[pathname]);
  if (pathname === '/docs' || pathname === '/docs/') return sendFile(res, path.join(__dirname, 'docs', 'spec.html'));
  if (pathname === '/g/' || pathname === '/g' || /^\/g\/[a-z]+$/i.test(pathname)) {
    return sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
  }
  if (pathname === '/r/' || pathname === '/r' || /^\/r\/[A-Za-z0-9]{3,8}$/.test(pathname)) {
    return sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
  }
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

  function leaveRoom(graceful) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const me = room.players[seat];
    if (me) {
      if (graceful) {
        me.socketId = null;
      } else {
        me.socketId = null;
      }
    }
    if (room.players.every((p) => !p.socketId)) {
      rooms.delete(room.code);
    } else {
      broadcast(room);
    }
  }

  socket.on('create', (msg, cb) => {
    const game = String(msg.game || '');
    if (!['xo', 'snakes', 'autobus'].includes(game)) return cb && cb({ error: 'لعبة غير معروفة' });
    const name = String(msg.name || 'لاعب').slice(0, 16).trim() || 'لاعب';
    const code = newCode();
    const room = makeRoom(game, code);
    room.players.push({ name, socketId: socket.id, isHost: true, lastSeen: Date.now() });
    rooms.set(code, room);
    roomCode = code;
    seat = 0;
    socket.join(code);
    if (cb) cb({ code, seat });
    broadcast(room);
  });

  socket.on('join', (msg, cb) => {
    const code = String(msg.code || '').toUpperCase().trim();
    const name = String(msg.name || 'لاعب').slice(0, 16).trim() || 'لاعب';
    const room = rooms.get(code);
    if (!room) return cb && cb({ error: 'الغرفة مش موجودة أو انتهت' });
    let idx = room.players.findIndex((p) => p.name === name);
    if (idx === -1) {
      if (room.started) return cb && cb({ error: 'اللعبة بدأت خلاص' });
      if (room.players.length >= 4) return cb && cb({ error: 'الغرفة كاملة (4 لاعبين)' });
      room.players.push({ name, socketId: socket.id, isHost: false, lastSeen: Date.now() });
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
    room.state = E.create(room.game, room.players.map((p) => p.name), {}, Date.now());
    room.started = true;
    room.lastActivity = Date.now();
    broadcast(room);
  });

  socket.on('act', (msg) => {
    const room = rooms.get(roomCode);
    if (!room || !room.state) return;
    const before = room.state;
    const res = E.act(room.state, seat, msg && msg.action, { rng: Math.random, now: Date.now() });
    room.state = res.state;
    room.lastActivity = Date.now();
    if (room.state !== before) broadcast(room);
  });

  socket.on('rematch', () => {
    const room = rooms.get(roomCode);
    if (!room) return;
    room.rematch.add(seat);
    if (room.rematch.size >= room.players.length) {
      room.rematch.clear();
      room.state = E.create(room.game, room.players.map((p) => p.name), {}, Date.now());
      broadcast(room);
    } else {
      broadcast(room);
      room.players.forEach((p) => {
        if (p.socketId) io.to(p.socketId).emit('rematch-wait', { count: room.rematch.size, total: room.players.length });
      });
    }
  });

  socket.on('leave', () => {
    leaveRoom(true);
    roomCode = null;
    seat = -1;
  });

  socket.on('disconnect', () => {
    if (roomCode) leaveRoom(false);
  });
});

/* أتوبيس محتاج مؤقت: نقعد نعدّي الوقت على الغرف النشطة */
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (!room.state || room.game !== 'autobus') continue;
    const res = E.tick(room.state, now, { rng: Math.random });
    if (res.state !== room.state) {
      room.state = res.state;
      room.lastActivity = now;
      broadcast(room);
    }
  }
  /* تنظيف الغرف القديمة */
  for (const [code, room] of rooms) {
    if (now - room.lastActivity > 1000 * 60 * 90) rooms.delete(code);
  }
}, 400);

server.listen(PORT, () => {
  console.log('عالم التوهان شغال على بورت ' + PORT);
});
