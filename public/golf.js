// Gully golf: everyone putts at the same time through silly holes. Balls knock each other about, gifts give powers.
import { Contest, clamp } from './solo.js';
import { POWERS, has, spend, give } from './power.js';

export const CELL = 1.5, BALL = 0.13, CUP = 0.3;
// . grass  s sand  w water  X block  ^v<> speed strip  T tee  O cup  A/B matka tunnel ends  o rubber bumper  g gift
// c coin (1 point)  i wet marble, hardly slows the ball  1234 slope that pulls up the screen, right, down, left
export const HOLES = [
  { name: 'Chai Tapri', par: 2, map: ['  .....  ', ' ...O... ', ' ....... ', '  c...c  ', '  ..o..  ', '  .....  ', '  g.X.g  ', '  .....  ', '  .....  ', '  ..T..  '], movers: [{ kind: 'cow', cell: [4, 3], along: 'x', reach: 1.9, rate: 0.7 }] },
  { name: 'Naali Cross', par: 3, map: ['  ........', '  ......O.', '  ........', '  ...XXXXX', '  ...     ', 'ww...ww   ', 'ww.^.ww   ', '  ...     ', '  g..     ', '  ...     ', '  .T.     '], movers: [{ kind: 'fan', cell: [3, 2], reach: 1.9, rate: 1.1 }] },
  { name: 'Chakka Jam', par: 3, map: ['  .......  ', '  ...O...  ', '  .......  ', ' 2.......4 ', ' 2...c...4 ', ' .g.....g. ', ' ......... ', '  .......  ', '  ss...ss  ', '  .......  ', '  ...T...  '], movers: [{ kind: 'auto', cell: [5, 3.5], along: 'x', reach: 5, rate: 0.75 }, { kind: 'auto', cell: [5, 6.2], along: 'x', reach: 5, rate: -0.95 }] },
  { name: 'Matka Tunnel', par: 3, map: [' ....  ..... ', ' .B..  ..O.. ', ' ....  ..... ', ' ..g.  .o.o. ', ' ..........>.', ' ..........  ', '      XXXX   ', '   .......   ', '   .g.A.o.   ', '   .......   ', '   ...T...   '], movers: [{ kind: 'cow', cell: [6, 4.5], along: 'z', reach: 0.9, rate: 1 }] },
  { name: 'Shaadi Mandap', par: 4, map: ['...........', '.O...X....g', '.....X.....', 'ssss.X.....', '...........', '.....X.....', 'g....X.....', '.....X....T', '...........'], movers: [{ kind: 'fan', cell: [5, 4], reach: 2.1, rate: 1.4 }, { kind: 'cow', cell: [2, 5.4], along: 'x', reach: 2.2, rate: 0.8 }] },
  { name: 'Monsoon Special', par: 4, map: ['   .....    ', '   ..O..    ', '   .....    ', 'wwww.^.wwww ', 'wwww...wwww ', ' .........  ', ' .g.o.o.g.  ', ' .........  ', 'www.....www ', 'www.....www ', '  .......   ', '  ...T...   '], movers: [{ kind: 'fan', cell: [5, 7], reach: 2.2, rate: -1.2 }, { kind: 'auto', cell: [5, 5], along: 'x', reach: 4.6, rate: 0.9 }] },
  { name: 'Railway Phaatak', par: 3, map: ['  .......  ', '  ...O...  ', '  .......  ', '  ..c.c..  ', '  .......  ', '  .......  ', '  .g...g.  ', '  .......  ', '  ...c...  ', '  .......  ', '  ...T...  '], movers: [{ kind: 'gate', cell: [5, 4.5], reach: 5.2, rate: 0.9 }, { kind: 'gate', cell: [5, 7.5], reach: 5.2, rate: 0.62 }] },
  { name: 'Hill Station', par: 4, map: [' .......... ', ' .O.......1 ', ' ......c..1 ', ' XXXXXX...1 ', '      ....1 ', '  ii......  ', '  ii3333g.  ', '  ii3333..  ', '  iic......', '  .....  oo', '  ..T..    '], movers: [{ kind: 'cow', cell: [7, 1.6], along: 'x', reach: 1.6, rate: 0.8 }] },
];
export const GIFTS = { rocket: { name: 'Rocket', hint: 'Next shot goes twice as hard' }, ghost: { name: 'Bhoot ball', hint: 'Next shot passes through everything' }, magnet: { name: 'Magnet', hint: 'The hole pulls your ball in' }, chappal: { name: 'Flying chappal', hint: 'Whacks a rival ball away' }, freeze: { name: POWERS.freeze.name, hint: 'Freezes the other balls' }, confuse: { name: POWERS.confuse.name, hint: 'Turns their aim round' }, double: { name: POWERS.double.name, hint: 'Your points for this hole count twice' }, life: { name: POWERS.life.name, hint: 'Your next shot is free' } };
const SHARED = ['freeze', 'confuse', 'double', 'life'];
export class Golf extends Contest {
  constructor(o) { super(o); const rest = HOLES.slice(1); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } this.list = [HOLES[0], ...rest].slice(0, { short: 2, normal: 4, long: 8 }[o.length] ?? 4); /* an easy one first, then a different round every time */ this.at = -1; this.stats = { aces: 0, splash: {} }; this.next(); }
  next() {
    if (++this.at >= this.list.length) return this.finish(); const h = this.hole = this.list[this.at]; this.cols = Math.max(...h.map.map(r => r.length)); this.rows = h.map.length; this.grid = h.map.map(r => [...r.padEnd(this.cols)]);
    this.gifts = []; this.coins = []; this.bumps = []; this.pipe = {}; this.grid.forEach((r, j) => r.forEach((c, i) => { const p = this.spot(i, j); if (c === 'T') this.tee = p; if (c === 'O') this.cup = p; if (c === 'g') this.gifts.push({ ...p, off: -99 }); if (c === 'c') this.coins.push({ ...p, got: false }); if (c === 'o') this.bumps.push({ ...p, r: 0.42, hit: -9 }); if (c === 'A' || c === 'B') this.pipe[c] = p; }));
    this.movers = h.movers.map(m => ({ ...m, ...this.spot(...m.cell), x0: this.spot(...m.cell).x, z0: this.spot(...m.cell).z, a: 0, v: 0 })); this.flow(); this.bag = null; const n = this.players.length;
    this.players.forEach((p, i) => { const x = this.tee.x + (i - (n - 1) / 2) * 0.5; Object.assign(p, { ball: { x, z: this.tee.z, vx: 0, vz: 0, y: BALL, in: false, fall: 0 }, from: [x, this.tee.z], strokes: 0, done: false, x, z: this.tee.z + 0.9, y: 0, side: 1, prop: 'putter', gift: null, power: null, hitAt: null, ready: 0, trail: [], fx: {}, px: 0, py: 0, botAt: this.t + 1 + this.rng() * 2, anim: null }); this.settle(p); });
    this.wins = 0; this.go('ready'); this.emit('call', { text: `Hole ${this.at + 1}: ${h.name}. Par ${h.par}` });
  }
  spot(i, j) { return { x: (i + 0.5 - this.cols / 2) * CELL, z: (j + 0.5 - this.rows / 2) * CELL }; }
  cell(x, z) { return this.grid[Math.floor(z / CELL + this.rows / 2)]?.[Math.floor(x / CELL + this.cols / 2)] ?? ' '; }
  /** Steps to the cup from every cell, so the aim starts out pointing somewhere sensible. */
  flow() {
    const far = this.far = this.grid.map(r => r.map(() => 1e9)), ci = Math.floor(this.cup.x / CELL + this.cols / 2), cj = Math.floor(this.cup.z / CELL + this.rows / 2), todo = [[ci, cj]]; far[cj][ci] = 0;
    while (todo.length) { const [i, j] = todo.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = this.grid[j + b]?.[i + a]; if (c && !' Xwo'.includes(c) && far[j + b][i + a] > far[j][i] + 1) { far[j + b][i + a] = far[j][i] + 1; todo.push([i + a, j + b]); } }
      if (this.grid[j][i] === 'B') this.grid.forEach((r, y) => r.forEach((c, x) => { if (c === 'A' && far[y][x] > far[j][i] + 1) { far[y][x] = far[j][i] + 1; todo.push([x, y]); } })); }
  }
  clear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25), l = Math.hypot(x1 - x0, z1 - z0) || 1, sx = -(z1 - z0) / l * 0.2, sz = (x1 - x0) / l * 0.2; for (let k = 1; k < n; k++) for (const s of [-1, 1]) { const f = k / n; if (' Xwo'.includes(this.cell(x0 + (x1 - x0) * f + sx * s, z0 + (z1 - z0) * f + sz * s))) return false; } return true; }
  /** The furthest point along the way to the cup that can be reached in a straight line. */
  waypoint(b) { let best = this.cup, far = 1e9; if (this.clear(b.x, b.z, this.cup.x, this.cup.z)) return this.cup; this.far.forEach((r, j) => r.forEach((d, i) => { if (d < far) { const p = this.spot(i, j); if (this.clear(b.x, b.z, p.x, p.z)) { far = d; best = p; } } })); return best; }
  settle(p) { const b = p.ball, w = this.waypoint(b); p.base = Math.atan2(w.x - b.x, -(w.z - b.z)); p.way = w; p.from = [b.x, b.z]; }
  /** Pointing right turns the shot to the right as seen on the screen, also when the shot comes back towards the viewer. */
  angle(p, x = p.px ?? 0) { if (Math.cos(p.base) < -0.2) x = -x; return p.base + Math.sign(x) * (Math.abs(x) < 0.05 ? 0 : (Math.abs(x) - 0.05) ** 1.25) * 1.9; }
  moving(p) { return Math.hypot(p.ball.vx, p.ball.vz) > 0.02 || p.ball.fall > 0; }
  can(p) { return this.state === 'play' && !p.done && !this.moving(p) && p.hitAt === null && this.t > p.ready && !has(this, p, 'freeze'); }
  task(id) {
    const p = this.player(id); if (p.done) return { title: p.ball.in ? `In the hole: ${p.strokes}` : 'Ball picked up', hint: 'Waiting for the others.' }; if (this.state === 'ready') return { title: this.hole.name, hint: 'Get ready.' }; if (this.state !== 'play') return { title: 'Hole finished', hint: '' };
    return this.can(p) ? { title: `Shot ${p.strokes + 1}`, hint: `Point to aim, swing to putt: gentle rolls short, hard goes far.${p.gift ? ` Tap to use: ${GIFTS[p.gift].name}.` : ''}`, act: true, mode: 'free' } : { title: 'Rolling…', hint: p.gift ? `Tap to use: ${GIFTS[p.gift].name}.` : 'Boxes give powers, coins give a point.', mode: 'free' };
  }
  swing(id, s) { const p = this.player(id); if (!p || !this.can(p)) return false; this.hit(p, this.angle(p, this.before(p).x), clamp(+s.power || 0, 0.03, 1)); return true; }
  speed(power) { return 2 + 11 * power; }
  hit(p, angle, power) { p.shot = { angle, power }; p.hitAt = this.t + 0.16; this.act(p, 'putt', p.hitAt); this.emit('swing', { id: p.id, kind: 'under', power }); }
  tap(id) {
    const p = this.player(id); if (!p?.gift || this.state !== 'play' || p.done) return; const g = p.gift;
    if (SHARED.includes(g)) { const rest = this.players.filter(q => q !== p && !q.done); give(this, p, g, rest); if (g === 'freeze') for (const q of rest) if (has(this, q, 'freeze')) { q.fx = { ...q.fx, freeze: this.t + 4 }; if (!q.ball.fall) q.ball.vx = q.ball.vz = 0; } if (g === 'confuse') for (const q of rest) if (has(this, q, 'confuse')) q.fx = { ...q.fx, confuse: this.t + 9 }; if (g === 'double') p.fx = { ...p.fx, double: this.t + 99 }; p.gift = null; return; }
    if (g === 'chappal') { const q = this.players.filter(q => q !== p && !q.done).sort((a, b) => this.togo(a) - this.togo(b))[0]; if (!q) return; const a = this.rng() * 7, v = 6 + this.rng() * 3; q.ball.vx += Math.cos(a) * v; q.ball.vz += Math.sin(a) * v; this.emit('whack', { id, to: q.id, x: q.ball.x, z: q.ball.z }); } else { if (p.power) return; p.power = g; this.emit('power', { id, g }); }
    p.gift = null;
  }
  jump(id) { this.tap(id); }
  togo(p) { return Math.hypot(p.ball.x - this.cup.x, p.ball.z - this.cup.z); }
  step(dt) {
    for (const m of this.movers) { const t = this.t * m.rate, was = m.along === 'z' ? m.z : m.x; if (m.kind === 'fan') { m.a = t * 1.6; continue; } if (m.kind === 'gate') { const s = Math.sin(t); m.shut = s > 0.1; m.a = clamp(m.a + (m.shut ? -dt : dt) * 2.6, 0, 1); /* 0 is down */ continue; } const o = Math.sin(t) * m.reach; if (m.along === 'z') m.z = m.z0 + o; else m.x = m.x0 + o; m.v = ((m.along === 'z' ? m.z : m.x) - was) / dt; }
    if (this.state === 'ready') { this.stand(dt); if (this.stateT > 2.6) { this.go('play'); this.emit('bell', {}); } return; }
    if (this.state === 'result') { if (this.stateT > 3.4) this.next(); return; }
    const n = 4, h = dt / n; for (let i = 0; i < n; i++) this.physics(h);
    for (const p of this.players) {
      if (p.hitAt !== null && this.t >= p.hitAt) { const v = this.speed(p.shot.power) * (p.power === 'rocket' ? 1.8 : 1), a = p.shot.angle, b = p.ball; b.vx = Math.sin(a) * v; b.vz = -Math.cos(a) * v; b.ghost = p.power === 'ghost'; b.magnet = p.power === 'magnet'; p.power = null; p.hitAt = null; if (!spend(this, p, 'life')) p.strokes++; p.rolling = true; this.emit('putt', { id: p.id, power: p.shot.power, x: b.x, z: b.z }); }
      if (p.rolling && !this.moving(p)) { p.rolling = false; p.ball.ghost = p.ball.magnet = false; if (' X'.includes(this.cell(p.ball.x, p.ball.z))) { p.ball.x = p.from[0]; p.ball.z = p.from[1]; } this.settle(p); p.ready = this.t + 0.25; p.botAt = this.t + 0.7 + this.rng() * 1.6; if (p.strokes >= 8) this.pick(p); else this.emit('ready', { id: p.id }); }
      if (p.bot && this.can(p) && this.t > p.botAt) { const b = p.ball, w = p.way, d = Math.hypot(w.x - b.x, w.z - b.z), cup = w === this.cup; if (p.gift && this.rng() < 0.6) this.tap(p.id); this.hit(p, p.base + this.gauss() * 0.075 * this.level, clamp((Math.sqrt(2 * 2.7 * (d + (cup ? 0.7 : 0.2))) - 2) / 11 * (1 + this.gauss() * 0.13 * this.level), 0.03, 1)); }
    }
    this.stand(dt); if (this.stateT > 90) for (const p of this.players) if (!p.done) this.pick(p); if (this.players.every(p => p.done)) { this.go('result'); this.emit('holed', {}); }
  }
  /** Players walk up behind their ball and line up the shot. */
  stand(dt) { for (const p of this.players) { const b = p.ball; if (p.done) { const i = p.index; this.walk(p, this.cup.x + 1.2 + (i % 2) * 0.8, this.cup.z - 0.8 + i * 0.7, dt, 5); p.face = Math.PI; continue; } if (this.moving(p) || p.hitAt !== null) { p.vx = p.vz = 0; continue; } const a = this.angle(p), x = b.x - Math.cos(a) * 0.42 - Math.sin(a) * 0.12, z = b.z - Math.sin(a) * 0.42 + Math.cos(a) * 0.12; this.walk(p, x, z, dt, 9); p.face = a + 1.35; } }
  pick(p) { p.done = true; p.ball.vx = p.ball.vz = 0; this.emit('picked', { id: p.id }); }
  sink(p) { const b = p.ball; b.in = true; b.vx = b.vz = 0; b.x = this.cup.x; b.z = this.cup.z; b.y = -0.12; p.done = true; p.rolling = false; const first = this.wins++ === 0, n = Math.max(1, 7 + this.hole.par - 3 - (p.strokes - 1)) + (first ? 2 : 0), n2 = n * (spend(this, p, 'double') ? 2 : 1); p.points += n2; if (p.strokes === 1) this.stats.aces++; const u = p.strokes - this.hole.par; p.anim = { name: 'cheer', at: this.t, hold: true }; this.emit('sunk', { id: p.id, strokes: p.strokes, n: n2, first, key: p.strokes === 1 ? 'ace' : u < 0 ? 'birdie' : u === 0 ? 'par' : 'bogey', x: b.x, z: b.z }); }
  physics(h) {
    for (const p of this.players) {
      const b = p.ball; if (p.done) continue;
      if (b.fall > 0) { b.fall -= h; b.y = BALL - (0.8 - b.fall) * 0.9; if (b.fall <= 0) { b.fall = 0; b.y = BALL; b.x = p.from[0]; b.z = p.from[1]; } continue; }
      let v = Math.hypot(b.vx, b.vz); const c = this.cell(b.x, b.z);
      const to = [this.cup.x - b.x, this.cup.z - b.z], d = Math.hypot(...to); if (b.magnet && d < 4.5 && v > 0.05) { b.vx += to[0] / d * 14 * h; b.vz += to[1] / d * 14 * h; v = Math.hypot(b.vx, b.vz); }
      if (d < CUP * 0.92 && v < (b.magnet ? 14 : 6.2)) { this.sink(p); continue; } if (d < CUP && v < 9) { b.vx += to[0] / d * 20 * h; b.vz += to[1] / d * 20 * h; }
      if (v > 0) { const slow = Math.max(0, v - (c === 's' ? 11 : c === 'i' ? 0.7 : 2.7) * h - v * (c === 'i' ? 0.04 : 0.12) * h) / v; b.vx *= slow; b.vz *= slow; if (v < 0.09 && !'^v<>'.includes(c)) b.vx = b.vz = 0; }
      const f = { '^': [0, -1], v: [0, 1], '<': [-1, 0], '>': [1, 0] }[c]; if (f) { b.vx += f[0] * 16 * h; b.vz += f[1] * 16 * h; p.rolling = true; }
      const hill = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] }[c]; if (hill && v > 0.15) { b.vx += hill[0] * 2.4 * h; b.vz += hill[1] * 2.4 * h; }
      for (const q of this.coins) if (!q.got && Math.hypot(q.x - b.x, q.z - b.z) < 0.5) { q.got = true; p.points++; this.emit('coin', { id: p.id, x: q.x, z: q.z }); }
      b.x += b.vx * h; b.z += b.vz * h;
      if (c === 'w' && v > 0 && !b.ghost) { b.vx = b.vz = 0; b.fall = 0.8; p.strokes++; this.stats.splash[p.name] = (this.stats.splash[p.name] ?? 0) + 1; this.emit('splash', { id: p.id, x: b.x, z: b.z }); continue; }
      this.walls(p, b); if (b.ghost) continue;
      for (const o of this.bumps) this.knock(p, b, o.x, o.z, o.r, 1.25, 3.5, o);
      for (const m of this.movers) if (m.kind === 'gate') { if (m.a < 0.35 && Math.abs(b.z - m.z) < BALL + 0.08 && Math.abs(b.x - m.x) < m.reach) { const side = Math.sign(b.z - b.vz * h - m.z) || 1; b.z = m.z + side * (BALL + 0.08); if (b.vz * side < 0) { b.vz *= -0.6; this.bonk(p, 'gate', m); } } }
        else if (m.kind === 'fan') { this.knock(p, b, m.x, m.z, 0.28, 0.7, 0); for (let k = 0; k < 3; k++) { const a = m.a + k * 2.094, ux = Math.cos(a), uz = Math.sin(a), rx = b.x - m.x, rz = b.z - m.z, along = rx * ux + rz * uz, off = -rx * uz + rz * ux; if (along > 0 && along < m.reach && Math.abs(off) < BALL + 0.07) { const s = Math.sign(off) || 1, push = m.rate * 1.6 * along, rel = -b.vx * uz + b.vz * ux - push; b.x += -uz * s * (BALL + 0.07 - Math.abs(off)); b.z += ux * s * (BALL + 0.07 - Math.abs(off)); if (rel * s < 0) { b.vx -= -uz * rel * 1.6; b.vz -= ux * rel * 1.6; this.bonk(p, 'fan', m); } p.rolling = true; } } }
        else { const wx = m.kind === 'auto' ? 0.95 : 0.6, wz = m.kind === 'auto' ? 0.62 : 0.34, [hx, hz] = m.along === 'z' ? [wz, wx] : [wx, wz], nx = clamp(b.x, m.x - hx, m.x + hx), nz = clamp(b.z, m.z - hz, m.z + hz); let ox = b.x - nx, oz = b.z - nz, l = Math.hypot(ox, oz); if (l < BALL) { if (l < 1e-4) { ox = m.along === 'z' ? 0 : Math.sign(b.x - m.x) || 1; oz = m.along === 'z' ? Math.sign(b.z - m.z) || 1 : 0; l = 1e-4; b.x = m.along === 'z' ? b.x : m.x + ox * (hx + BALL); b.z = m.along === 'z' ? m.z + oz * (hz + BALL) : b.z; } else { ox /= l; oz /= l; b.x = nx + ox * BALL; b.z = nz + oz * BALL; } const mv = m.along === 'z' ? oz * m.v : ox * m.v, vn = b.vx * ox + b.vz * oz - mv; if (vn < 0) { b.vx -= ox * vn * 1.75; b.vz -= oz * vn * 1.75; p.rolling = true; this.bonk(p, m.kind, m); } } }
      for (const q of this.players) if (q.index > p.index && !q.done && !q.ball.fall) { const o = q.ball, dx = o.x - b.x, dz = o.z - b.z, l = Math.hypot(dx, dz); if (l > 0 && l < BALL * 2 && (this.stateT > 0.1)) { const nx = dx / l, nz = dz / l, rel = (b.vx - o.vx) * nx + (b.vz - o.vz) * nz, k = (BALL * 2 - l) / 2; b.x -= nx * k; b.z -= nz * k; o.x += nx * k; o.z += nz * k; if (rel > 0) { b.vx -= nx * rel * 0.96; b.vz -= nz * rel * 0.96; o.vx += nx * rel * 0.96; o.vz += nz * rel * 0.96; p.rolling = q.rolling = true; if (rel > 1) this.emit('clack', { id: p.id, to: q.id, hard: rel }); } } }
      for (const g of this.gifts) if (this.t - g.off > 9 && !p.gift && Math.hypot(g.x - b.x, g.z - b.z) < 0.5) { g.off = this.t; const k = Object.keys(GIFTS).filter(q => this.powers || !SHARED.includes(q)); p.gift = k[Math.floor(this.rng() * k.length)]; this.emit('gift', { id: p.id, g: p.gift }); }
      if (this.pipe.A && c === 'A' && Math.hypot(this.pipe.A.x - b.x, this.pipe.A.z - b.z) < 0.42) { const v = Math.max(4, Math.hypot(b.vx, b.vz)); b.x = this.pipe.B.x; b.z = this.pipe.B.z; b.vx = v * 0.75; b.vz = v * 0.55; this.emit('pipe', { id: p.id }); }
    }
  }
  bonk(p, kind, m) { if (this.t - (m.said ?? -9) > 0.7) { m.said = this.t; this.emit('bonk', { id: p.id, kind }); } }
  knock(p, b, x, z, r, bounce, min, o) { const dx = b.x - x, dz = b.z - z, l = Math.hypot(dx, dz); if (l >= r + BALL || !l) return; const nx = dx / l, nz = dz / l, vn = b.vx * nx + b.vz * nz; b.x = x + nx * (r + BALL); b.z = z + nz * (r + BALL); if (vn < 0) { const out = Math.max(min && vn < -0.4 ? min : 0, -vn * bounce); b.vx += nx * (out - vn); b.vz += nz * (out - vn); if (o) { o.hit = this.t; this.emit('boing', { id: p.id }); } } }
  walls(p, b) {
    const i0 = Math.floor((b.x - BALL) / CELL + this.cols / 2), i1 = Math.floor((b.x + BALL) / CELL + this.cols / 2), j0 = Math.floor((b.z - BALL) / CELL + this.rows / 2), j1 = Math.floor((b.z + BALL) / CELL + this.rows / 2);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = this.grid[j]?.[i] ?? ' '; if (c !== ' ' && (c !== 'X' || b.ghost)) continue; const x0 = (i - this.cols / 2) * CELL, z0 = (j - this.rows / 2) * CELL, nx = clamp(b.x, x0, x0 + CELL), nz = clamp(b.z, z0, z0 + CELL); let ox = b.x - nx, oz = b.z - nz; const l = Math.hypot(ox, oz); if (l >= BALL) continue;
      if (l < 1e-5) { const gaps = [[b.x - x0, -1, 0], [x0 + CELL - b.x, 1, 0], [b.z - z0, 0, -1], [z0 + CELL - b.z, 0, 1]].sort((a, q) => a[0] - q[0])[0]; ox = gaps[1]; oz = gaps[2]; b.x += ox * (gaps[0] + BALL); b.z += oz * (gaps[0] + BALL); } else { ox /= l; oz /= l; b.x = nx + ox * BALL; b.z = nz + oz * BALL; }
      const vn = b.vx * ox + b.vz * oz; if (vn < 0) { b.vx -= ox * vn * 1.72; b.vz -= oz * vn * 1.72; if (vn < -1.5) this.emit('wall', { id: p.id, hard: -vn }); } }
  }
  note() { return this.state === 'over' ? '' : `Hole ${this.at + 1} of ${this.list.length}: ${this.hole.name}, par ${this.hole.par}`; }
  panel(p) { return { text: p.done ? (p.ball.in ? `Done in ${p.strokes}` : 'Picked up') : `${p.strokes} ${p.strokes === 1 ? 'shot' : 'shots'}`, label: p.power ? `${GIFTS[p.power].name} is on` : p.gift ? `Tap: ${GIFTS[p.gift].name}` : '', bar: null }; }
  summary() { const [n, k] = Object.entries(this.stats.splash).sort((a, b) => b[1] - a[1])[0] ?? []; return [this.stats.aces ? `Holes in one: ${this.stats.aces}` : '', k ? `Swimming champion: ${n}, ${k} in the water` : ''].filter(Boolean).join('\n'); }
}
