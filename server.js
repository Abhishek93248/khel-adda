// Serves the big-screen page (http, this computer) and the phone page (https, Wi-Fi),
// and relays messages between them. The match itself runs in one big-screen page, the host; every other
// computer that opens the shared link is a viewer and gets a copy of what the host sends.
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import selfsigned from 'selfsigned';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 4000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT ?? 4443);
// Set when hosted: the host provides https, so no home-made certificate is needed. Render sets its own variable.
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
const MAX_PHONES = 4;
const MAX_VIEWERS = 8;
const MAX_ROOMS = 500;
const REJOIN_MS = 30_000;
const POLL_TIMEOUT_MS = 4_000;

/* ---------- network addresses ---------- */
function lanAddresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      let score = 0;
      if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) score += 10;
      if (/wi-?fi|wlan|wireless/i.test(name)) score += 3;
      if (/ethernet|^en|^eth/i.test(name)) score += 2;
      if (/vpn|virtual|vethernet|vmware|docker|wsl|tailscale|zerotier|hamachi/i.test(name)) score -= 20;
      found.push({ name, address: a.address, score });
    }
  }
  return found.sort((a, b) => b.score - a.score);
}

/** base: the address for phones. view: the one for other computers, which need no certificate. */
function joinBases() {
  if (PUBLIC_URL) return [{ label: PUBLIC_URL, base: PUBLIC_URL, view: PUBLIC_URL }];
  const list = lanAddresses().map(a => ({ label: `${a.name} (${a.address})`, base: `https://${a.address}:${HTTPS_PORT}`, view: `http://${a.address}:${PORT}` }));
  return list.length ? list : [{ label: 'This computer only', base: `https://localhost:${HTTPS_PORT}`, view: `http://localhost:${PORT}` }];
}

/* ---------- certificate: phones only expose motion sensors over https ---------- */
async function certificate() {
  const dir = path.join(ROOT, '.cert');
  const file = path.join(dir, 'cert.json');
  const ips = ['127.0.0.1', ...lanAddresses().map(a => a.address)];
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (saved.expires > Date.now() + 864e5 && ips.every(ip => saved.ips.includes(ip))) return saved;
  } catch { /* none yet */ }
  const expires = Date.now() + 365 * 864e5;
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'Khel Adda' }], {
    keySize: 2048,
    algorithm: 'sha256',
    notBeforeDate: new Date(Date.now() - 864e5),
    notAfterDate: new Date(expires),
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, ...ips.map(ip => ({ type: 7, ip }))] },
    ],
  });
  const saved = { key: pems.private, cert: pems.cert, ips, expires };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(saved), { mode: 0o600 });
  return saved;
}

/* ---------- rooms ---------- */
const rooms = new Map(); // code -> { code, key, display, viewers: Map(screen id -> socket), phones: Map(token -> phone), closeTimer }
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function newRoom(saved) {
  if (rooms.size >= MAX_ROOMS) return null;
  let code = saved?.code;
  if (!code) do code = Array.from({ length: 4 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
  while (rooms.has(code));
  const room = { code, key: saved?.key ?? randomBytes(16).toString('hex'), display: null, viewers: new Map(), phones: new Map(), closeTimer: null };
  rooms.set(code, room);
  return room;
}

const toDisplay = (room, msg) => { if (room.display?.readyState === 1) room.display.send(JSON.stringify(msg)); };
function toViewers(room, text, only) {
  for (const [id, ws] of room.viewers) {
    if ((only && id !== only) || ws.readyState !== 1) continue;
    if (ws.bufferedAmount > 2e6) ws.close(1013, 'slow'); else ws.send(text); // it reconnects and gets a fresh copy
  }
}
const screensOf = room => [room.display?.sid, ...room.viewers.keys()].filter(Boolean);
/** Everybody learns which computers are watching; the host also learns who just arrived and needs a full copy. */
function tellScreens(room, fresh) {
  const screens = screensOf(room);
  toDisplay(room, { t: 'screens', screens, fresh });
  toViewers(room, JSON.stringify({ t: 'screens', screens }));
}

function toPhone(phone, msg) {
  if (phone.ws) { if (phone.ws.readyState === 1) phone.ws.send(JSON.stringify(msg)); }
  else if (phone.queue.length < 200) phone.queue.push(msg);
}

const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 12) || 'Player';

function joinPhone(msg, ws) {
  const room = rooms.get(String(msg.room ?? '').toUpperCase());
  if (!room) return { err: 'This game is no longer running. Scan the code on the big screen again.', gone: true };
  const token = String(msg.token ?? '');
  if (!/^[a-f0-9]{16,64}$/.test(token)) return { err: 'Could not join. Reload the page and try again.' };
  let phone = room.phones.get(token);
  if (!phone) {
    if (room.phones.size >= MAX_PHONES) return { err: 'This game already has 4 phones.' };
    // The same phone gets the same id even if the server restarted in between.
    phone = { id: 'p' + createHash('sha256').update(room.code + token).digest('hex').slice(0, 12), token, room, queue: [] };
    room.phones.set(token, phone);
  }
  clearTimeout(phone.goneTimer);
  if (phone.ws && phone.ws !== ws) { const old = phone.ws; phone.ws = null; old.close(4001, 'replaced'); }
  phone.ws = ws;
  phone.queue = [];
  phone.name = cleanName(msg.name);
  phone.screen = /^[a-f0-9]{8}$/.test(msg.screen) ? msg.screen : ''; // the computer whose code was scanned
  phone.online = true;
  phone.seen = Date.now();
  toPhone(phone, { t: 'ok', id: phone.id });
  toDisplay(room, { t: 'join', id: phone.id, name: phone.name, screen: phone.screen });
  return { phone };
}

function dropPhone(phone) {
  if (!phone.online) return;
  phone.online = false;
  phone.ws = null;
  toDisplay(phone.room, { t: 'drop', id: phone.id });
  phone.goneTimer = setTimeout(() => removePhone(phone), REJOIN_MS);
}

function removePhone(phone) {
  clearTimeout(phone.goneTimer);
  phone.online = false;
  if (phone.room.phones.get(phone.token) === phone) {
    phone.room.phones.delete(phone.token);
    toDisplay(phone.room, { t: 'gone', id: phone.id });
  }
}

function fromPhone(phone, msg) {
  if (msg.t === 'leave') return removePhone(phone);
  if (msg.t === 'm' && msg.m && typeof msg.m === 'object') toDisplay(phone.room, { t: 'm', id: phone.id, m: msg.m });
}

function closeRoom(room) {
  for (const phone of room.phones.values()) {
    clearTimeout(phone.goneTimer);
    toPhone(phone, { t: 'closed' });
    phone.ws?.close();
  }
  for (const ws of room.viewers.values()) ws.close();
  rooms.delete(room.code);
}

const roomInfo = (room, ws, role) => ({
  t: 'room', role, code: room.code, sid: ws.sid, bases: joinBases(), hosted: !!PUBLIC_URL, screens: screensOf(room),
  ...(role === 'host' && { key: room.key, phones: [...room.phones.values()].map(p => ({ id: p.id, name: p.name, online: p.online, screen: p.screen })) }),
});
function makeHost(room, ws) {
  clearTimeout(room.closeTimer);
  room.viewers.delete(ws.sid);
  room.display = ws;
  toDisplay(room, roomInfo(room, ws, 'host'));
  tellScreens(room);
}

/** A computer opened the page: with its key it hosts its own room again, with a shared link it watches that room. */
function attachDisplay(ws, msg) {
  let room = rooms.get(String(msg.room ?? '').toUpperCase());
  const mine = !!room && room.key === msg.key, page = String(msg.page ?? '');
  const twin = ws2 => ws2 && page && ws2.page === page; // the same page reconnecting, whose old connection may still look alive
  ws.page = page;
  const used = room ? [room.display, ...room.viewers.values()].filter(o => o && o.readyState === 1 && !twin(o)).map(o => o.sid) : [];
  ws.sid = /^[a-f0-9]{8}$/.test(msg.sid) && !used.includes(msg.sid) ? msg.sid : randomBytes(4).toString('hex');
  if (room && (msg.watch || mine) && !(mine && (!room.display || room.display.readyState !== 1 || twin(room.display) || !msg.page))) {
    if (!room.display) { makeHost(room, ws); return room; } // nobody is running this game any more
    const old = room.viewers.get(ws.sid);
    if (!old && room.viewers.size >= MAX_VIEWERS) { ws.send(JSON.stringify({ t: 'none', why: 'This game already has the most screens it can take.' })); ws.close(); return null; }
    room.viewers.set(ws.sid, ws);
    if (old) old.close(4001, 'replaced');
    ws.send(JSON.stringify(roomInfo(room, ws, 'viewer')));
    tellScreens(room, ws.sid);
    return room;
  }
  if (!mine) {
    // After a server restart the big screen brings its old room back under the same code.
    const valid = !room && /^[A-Z]{4}$/.test(msg.room) && /^[a-f0-9]{32}$/.test(msg.key);
    if (msg.watch && !valid) { ws.send(JSON.stringify({ t: 'none' })); ws.close(); return null; }
    room = newRoom(valid ? { code: msg.room, key: msg.key } : null);
    if (!room) { ws.close(1013, 'full'); return null; }
  }
  const old = room.display;
  makeHost(room, ws);
  if (old && old !== ws) old.close(4001, 'replaced');
  return room;
}

function detachDisplay(room, ws) {
  if (room.display === ws) {
    room.display = null;
    // Another computer already has the whole game, so it carries on from there.
    const next = [...room.viewers.values()].find(v => v.readyState === 1);
    if (next) return makeHost(room, next);
    clearTimeout(room.closeTimer);
    room.closeTimer = setTimeout(() => closeRoom(room), 60_000);
  } else if (room.viewers.get(ws.sid) === ws) { room.viewers.delete(ws.sid); tellScreens(room); }
}

/* ---------- websocket ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 1_000_000 });
wss.on('connection', ws => {
  let room = null, phone = null;
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (raw.length > 4096 && !(room && room.display === ws)) return ws.close(1009, 'too big'); // only a host has much to say
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (room && room.display !== ws) {
      if (msg.t === 'act' && Array.isArray(msg.a) && room.viewers.get(ws.sid) === ws) toDisplay(room, { t: 'act', id: ws.sid, a: msg.a });
    } else if (room) {
      if (msg.t === 'see') toViewers(room, JSON.stringify(msg.m), msg.id);
      if (msg.t === 'all') for (const p of room.phones.values()) toPhone(p, msg.m);
      if (msg.t === 'to') for (const p of room.phones.values()) if (p.id === msg.id) toPhone(p, msg.m);
    } else if (phone) {
      if (phone.ws === ws) { phone.seen = Date.now(); fromPhone(phone, msg); }
    } else if (msg.t === 'display') {
      room = attachDisplay(ws, msg);
    } else if (msg.t === 'hello') {
      const res = joinPhone(msg, ws);
      if (res.err) { ws.send(JSON.stringify({ t: 'err', why: res.err, gone: res.gone })); ws.close(); } else phone = res.phone;
    }
  });
  ws.on('close', () => {
    if (phone && phone.ws === ws) dropPhone(phone);
    if (room) detachDisplay(room, ws);
  });
});
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 5000);
const pollReaper = setInterval(() => {
  for (const room of rooms.values()) for (const p of room.phones.values()) {
    if (p.online && !p.ws && Date.now() - p.seen > POLL_TIMEOUT_MS) dropPhone(p);
  }
}, 1000);

/* ---------- http ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream' };
const VENDOR = new Set(['three.module.js', 'three.core.js']);

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': /^(audio|image\/webp|application\/octet)/.test(type) ? 'public, max-age=86400' : 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

// Fallback for phones that refuse a websocket to a self-signed address (some iPhones).
function poll(req, res) {
  let body = '';
  req.on('data', d => { body += d; if (body.length > 32_768) req.destroy(); });
  req.on('end', () => {
    let msg;
    try { msg = JSON.parse(body); } catch { return send(res, 400, 'bad request'); }
    if (!msg || typeof msg !== 'object') return send(res, 400, 'bad request');
    const room = rooms.get(String(msg.room ?? '').toUpperCase());
    let phone = room?.phones.get(String(msg.token ?? ''));
    if (msg.hello || !phone || !phone.online || phone.ws) {
      const r = joinPhone(msg, null);
      if (r.err) return send(res, 200, JSON.stringify([{ t: 'err', why: r.err, gone: r.gone }]), 'application/json');
      phone = r.phone;
    }
    phone.seen = Date.now();
    if (Array.isArray(msg.out)) for (const m of msg.out.slice(0, 60)) if (m && typeof m === 'object') fromPhone(phone, m);
    send(res, 200, JSON.stringify(phone.queue.splice(0)), 'application/json');
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/api/poll') return poll(req, res);
  if (req.method !== 'GET') return send(res, 405, 'method not allowed');
  if (url.pathname === '/healthz') return send(res, 200, 'ok');
  if (url.pathname === '/qr.svg') {
    const room = rooms.get(url.searchParams.get('room'));
    const base = joinBases()[Number(url.searchParams.get('net')) || 0];
    if (!room || !base) return send(res, 404, 'no such room');
    const svg = await QRCode.toString(`${base.base}/play?room=${room.code}${/^[a-f0-9]{8}$/.test(url.searchParams.get('s')) ? `&s=${url.searchParams.get('s')}` : ''}`, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' });
    return send(res, 200, svg, TYPES['.svg']);
  }
  let file;
  if (/^\/(voice\/[a-z0-9]+-[a-z0-9]+\.mp3|people\/[a-z]+(-[a-z]+)?\.(webp|bin)|(surface|art)\/[a-z]+(-[a-z]+)?\.webp)$/.test(url.pathname)) file = path.join(ROOT, 'public', url.pathname);
  else if (url.pathname.startsWith('/vendor/')) {
    const name = url.pathname.slice(8);
    if (!VENDOR.has(name)) return send(res, 404, 'not found');
    file = path.join(ROOT, 'node_modules/three/build', name);
  } else {
    const name = url.pathname === '/' ? 'index.html' : url.pathname === '/play' ? 'play.html' : url.pathname.slice(1);
    if (!/^[a-z]+\.(html|js|css|svg)$/.test(name)) return send(res, 404, 'not found');
    file = path.join(ROOT, 'public', name);
  }
  fs.readFile(file, (err, data) => err ? send(res, 404, 'not found') : send(res, 200, data, TYPES[path.extname(file)]));
}

const onRequest = (req, res) => { handle(req, res).catch(() => { if (!res.headersSent) send(res, 500, 'server error'); }); };
const onUpgrade = (req, socket, head) => {
  // Only pages served by this server may open a socket.
  let host = null;
  try { host = new URL(req.headers.origin).host; } catch { /* non-browser client */ }
  if (req.headers.origin && host !== req.headers.host && !(PUBLIC_URL && host === new URL(PUBLIC_URL).host)) return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
};

const servers = [{ s: http.createServer(onRequest), port: PORT }];
if (!PUBLIC_URL) {
  const { key, cert } = await certificate();
  servers.push({ s: https.createServer({ key, cert }, onRequest), port: HTTPS_PORT });
}
for (const { s, port } of servers) {
  s.on('upgrade', onUpgrade);
  s.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Close the other program, or set PORT / HTTPS_PORT.` : e);
    process.exit(1);
  });
  await new Promise(done => s.listen(port, done));
}
console.log(`\n  Khel Adda\n\n  Big screen:  ${PUBLIC_URL || `http://localhost:${PORT}`}\n  Phones:      scan the QR code on the big screen (${joinBases()[0].base})\n`);
process.on('SIGTERM', () => { clearInterval(heartbeat); clearInterval(pollReaper); process.exit(0); });
