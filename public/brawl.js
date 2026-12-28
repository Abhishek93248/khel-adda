// Takiya Fight: up to four people swing pillows on a shrinking rooftop. Knock everyone else off; last one standing wins.
import { Contest, clamp } from './solo.js';

export const ROOF = { start: 5.6, least: 2.7 };
// What is different about a round.
export const TWISTS = [{ text: '' }, { wind: true, text: 'Toofan: hold on in the gusts' }, { bull: true, text: 'Saand on the roof! Stay off the red line' }, { rain: true, text: 'Baarish: the roof is slippery' }];
export const BULL = { every: 7, warn: 1.5, speed: 13 };
const HITS = { flat: { wait: 0.13, reach: 1.75, wide: 1.5, knock: 4.6, up: 2.2, rest: 0.42, hurt: 9 }, over: { wait: 0.26, reach: 1.6, wide: 0.75, knock: 7, up: 2.6, rest: 0.62, hurt: 15 }, under: { wait: 0.2, reach: 1.5, wide: 0.8, knock: 4.2, up: 5.4, rest: 0.55, hurt: 12 } };
export class Brawl extends Contest {
  constructor(o) { super(o); this.facing = true; this.rounds = { short: 2, normal: 4, long: 7 }[o.length] ?? 4; this.round = 0; this.stats = { outs: {} }; this.next(); }
  next() {
    if (this.round >= this.rounds) { this.players.forEach((p, i) => Object.assign(p, { x: (i - (this.players.length - 1) / 2) * 1.4, y: 0, z: 0, vx: 0, vz: 0, out: false })); return this.finish(); } this.round++; const n = this.players.length; this.twist = TWISTS[(this.round - 1) % TWISTS.length]; this.gust = 0; this.saand = null; this.saandAt = this.t + 6; this.size = ROOF.start; this.items = []; this.shots = []; this.dropAt = this.t + 6; this.left = n;
    this.players.forEach((p, i) => { const a = i / n * Math.PI * 2 + 0.8; Object.assign(p, { x: Math.sin(a) * 3.2, z: Math.cos(a) * 3.2, y: 0, vx: 0, vz: 0, vy: 0, kx: 0, kz: 0, hurt: 0, out: false, place: 0, face: a, look: p.look, hitting: null, rest: 0, stun: 0, dash: -9, big: 0, fast: 0, item: null, combo: 0, comboAt: -9, spin: false, fury: 0, slip: 0, by: null, prop: 'pillow', anim: null, thinkAt: 0, wx: 0, wz: 0 }); });
    this.go('ready'); this.emit('call', { text: `${this.round === this.rounds ? 'Last round!' : `Round ${this.round}`}${this.twist.text ? ` ${this.twist.text}` : ''}` });
  }
  task(id) { const p = this.player(id); if (p.out) return { title: 'You fell off!', hint: 'Back in the next round.', mode: 'free', spring: true }; return { title: p.item === 'chappal' ? 'Swing to throw the chappal!' : p.spin ? 'Chakri ready: swing!' : p.fury > 0 ? 'Hit back now!' : this.state === 'ready' ? 'Get ready' : 'Fight!', hint: 'Tilt to walk. Swing to whack: sideways is quick, down is heavy, up sends them flying. Three hits in a row charge a Chakri. Tap just before a hit to dodge and stun.', mode: 'free', spring: true }; }
  get steers() { return true; }
  aim(id, x, y, roll = 0) { const p = this.player(id); if (!p || p.bot || this.t < (p.busy ?? 0)) return; const v = Math.abs(roll) > Math.abs(x) ? roll : x, dead = q => Math.abs(q) < 0.16 ? 0 : (q - Math.sign(q) * 0.16) / 0.6; p.wx = clamp(dead(v), -1, 1); p.wz = clamp(-dead(y), -1, 1); }
  alive() { return this.players.filter(p => !p.out); }
  nearest(p, far = 99) { let best = null; for (const q of this.players) if (q !== p && !q.out && q.y > -0.5) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < far) { far = d; best = q; } } return best; }
  swing(id, s) {
    const p = this.player(id); if (!p || this.state !== 'fight' || p.out || p.hitting || p.rest > 0 || p.stun > 0 || p.y < -0.2) return false; p.busy = this.t + 0.3;
    const near = this.nearest(p, p.item === 'chappal' ? 12 : 3); if (near) p.face = Math.atan2(near.x - p.x, -(near.z - p.z));
    if (p.item === 'chappal') { p.item = null; p.rest = 0.4; this.shots.push({ from: p, x: p.x, z: p.z, y: 1.2, vx: Math.sin(p.face) * 13, vz: -Math.cos(p.face) * 13, t: this.t }); this.act(p, 'whackflat', this.t + 0.08); this.emit('throw', { id }); return true; }
    const kind = HITS[s.kind] ? s.kind : 'flat', k = HITS[kind]; const chakri = p.spin; p.spin = false; if (chakri) this.emit('chakri', { id }); p.hitting = { kind, chakri, power: clamp(+s.power || 0, 0, 1), at: this.t + Math.max(0.05, k.wait - p.lag) }; this.act(p, 'whack' + kind, p.hitting.at); this.emit('swing', { id, kind, power: s.power }); return true;
  }
  tap(id) { const p = this.player(id); if (!p || this.state !== 'fight' || p.out || p.stun > 0 || this.t - p.dash < 1.5 || p.y !== 0) return; p.dash = this.t; let x = p.wx, z = p.wz; if (Math.hypot(x, z) < 0.2) { x = -p.x; z = -p.z; } const l = Math.hypot(x, z) || 1; p.kx += x / l * 8; p.kz += z / l * 8; this.emit('dash', { id }); }
  jump(id) { this.tap(id); }
  land(p) {
    const { kind, power, chakri } = p.hitting, k = HITS[kind], reach = (chakri ? 2.6 : k.reach) * (p.big > 0 ? 1.4 : 1), mad = (p.fury > 0 ? 1.45 : 1) * (chakri ? 1.5 : 1); p.fury = 0; p.hitting = null; p.rest = k.rest; const fx = Math.sin(p.face), fz = -Math.cos(p.face); p.kx += fx * 1.6; p.kz += fz * 1.6; let any = false;
    for (const q of this.players) { if (q === p || q.out || q.y < -0.4) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (d > reach + 0.3 || Math.abs(Math.atan2(dx * -fz - dz * -fx, dx * fx + dz * fz)) > (chakri ? 4 : k.wide)) continue; if (this.t - q.dash < 0.32 + (q.bot ? 0 : Math.min(0.15, q.lag))) { const neat = this.t - q.dash < 0.2 + (q.bot ? 0 : q.lag); if (neat) { p.stun = 0.9; q.fury = 2.2; } this.emit('dodge', { id: q.id, by: p.id, neat }); continue; } any = true; this.bash(q, p, dx / d, dz / d, k.knock * (0.55 + 0.75 * power) * (p.big > 0 ? 1.5 : 1) * mad, k.up, k.hurt * (0.6 + 0.6 * power) * (mad > 1 ? 1.25 : 1), kind); }
    if (any && !chakri) { p.combo = this.t - p.comboAt < 4.5 ? p.combo + 1 : 1; p.comboAt = this.t; if (p.combo >= 3) { p.combo = 0; p.spin = true; this.emit('charged', { id: p.id }); } } else if (!any) p.combo = 0;
    return any;
  }
  /** The more someone has been hit, the further they fly. */
  bash(q, p, nx, nz, knock, up, hurt, shot) {
    q.hurt = Math.min(200, q.hurt + hurt * (p?.bot && !q.bot ? 0.85 : 1)); q.combo = 0; const k = knock * (0.75 + q.hurt / 75) / this.edge(q); q.kx += nx * k; q.kz += nz * k; q.vy = up * (0.6 + q.hurt / 170); q.y = Math.max(q.y, 0.02); q.stun = 0.2 + Math.min(0.35, k * 0.03); q.hitting = null; if (p) q.by = p; q.anim = { name: 'ouch', at: this.t };
    this.emit('whack', { id: p?.id, to: q.id, shot, big: k > 8, hurt: Math.round(q.hurt), x: q.x, y: 1.25 + q.y, z: q.z });
  }
  /** Wind and the bull. */
  trouble(dt) {
    if (this.twist.wind) { const s = Math.sin(this.stateT * 0.9), on = Math.abs(s) > 0.55; this.gust = on ? Math.sign(s) * (Math.abs(s) - 0.55) / 0.45 : 0; for (const p of this.players) if (!p.out) p.kx += this.gust * 11 * dt; }
    if (!this.twist.bull) return; const b = this.saand;
    if (!b && this.t > this.saandAt) { const a = this.rng() * Math.PI * 2, to = this.alive()[Math.floor(this.rng() * this.alive().length)] ?? { x: 0, z: 0 }, far = 11, fx = Math.sin(a), fz = Math.cos(a); this.saand = { x: to.x - fx * far, z: to.z - fz * far, fx, fz, x0: to.x, z0: to.z, t: this.t, hit: [] }; this.emit('saand', {}); }
    if (b && this.t - b.t > BULL.warn) { b.x += b.fx * BULL.speed * dt; b.z += b.fz * BULL.speed * dt; for (const q of this.players) if (!q.out && !b.hit.includes(q.id) && q.y < 1 && this.t - q.dash > 0.32 && Math.hypot(q.x - b.x, q.z - b.z) < 0.95) { b.hit.push(q.id); const s = Math.sign((q.x - b.x) * -b.fz + (q.z - b.z) * b.fx) || 1; this.bash(q, null, b.fx * 0.7 - b.fz * s * 0.7, b.fz * 0.7 + b.fx * s * 0.7, 6.2, 5.5, 14, 'saand'); } if (this.t - b.t > BULL.warn + 1.9) { this.saand = null; this.saandAt = this.t + BULL.every - 2 + this.rng() * 3; } }
  }
  edge(q) { return q.bot ? 1 : 1.1; }
  step(dt) {
    if (this.state === 'ready') { for (const p of this.players) { p.vx = p.vz = 0; p.face = Math.atan2(-p.x, p.z); } if (this.stateT > 2.3) { this.go('fight'); this.emit('bell', {}); } return; }
    if (this.state === 'fight') { this.size = Math.max(ROOF.least, ROOF.start - Math.max(0, this.stateT - 14) * 0.085); if (this.t > this.dropAt && this.items.length < 3) { const a = this.rng() * 7, r = this.rng() * (this.size - 1), kind = ['bigpillow', 'chappal', 'chai', 'kela', 'kela', 'cooker', 'cooker'][Math.floor(this.rng() * 7)]; this.items.push({ kind, x: Math.sin(a) * r, z: Math.cos(a) * r, y: 7, t: this.t }); this.dropAt = this.t + 3.5 + this.rng() * 3; } }
    if (this.state === 'fight') this.trouble(dt);
    for (const o of this.items) { o.y = Math.max(0, o.y - 6 * dt); if (o.kind === 'cooker' && o.y === 0) { o.fuse = (o.fuse ?? 3.2) - dt; const w = Math.ceil(o.fuse); if (w !== o.beep && w > 0) { o.beep = w; this.emit('whistle', { x: o.x, z: o.z }); } if (o.fuse <= 0) { o.done = true; this.emit('boom', { x: o.x, z: o.z }); for (const q of this.players) { const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) || 0.01; if (!q.out && d < 2.7 && this.t - q.dash > 0.35) this.bash(q, null, dx / d, dz / d, 8.5 * (1.25 - d / 3.4), 4, 16, 'cooker'); } } } }
    for (const a of this.shots) { a.x += a.vx * dt; a.z += a.vz * dt; const q = this.players.find(q => q !== a.from && !q.out && Math.hypot(q.x - a.x, q.z - a.z) < 0.6 && q.y < 1.4); if (q && this.t - q.dash > 0.32) { a.done = true; const l = Math.hypot(a.vx, a.vz); this.bash(q, a.from, a.vx / l, a.vz / l, 7.5, 2.6, 14, 'chappal'); } if (this.t - a.t > 1.5) a.done = true; } this.shots = this.shots.filter(a => !a.done);
    for (const p of this.players) {
      if (p.out) { if (p.y > -3) { p.vy -= 14 * dt; p.y = Math.max(-3, p.y + p.vy * dt); p.x += p.kx * dt; p.z += p.kz * dt; } p.vx = p.vz = 0; continue; }
      p.rest = Math.max(0, p.rest - dt); p.stun = Math.max(0, p.stun - dt); p.big = Math.max(0, p.big - dt); p.fast = Math.max(0, p.fast - dt); p.slip = Math.max(0, p.slip - dt); p.fury = Math.max(0, p.fury - dt);
      if (p.bot && this.state === 'fight') this.think(p); const can = p.stun <= 0 && p.slip <= 0 && this.state === 'fight', v = (p.hitting ? 1.6 : 3.9) * (p.fast > 0 ? 1.45 : 1), wx = can ? p.wx * v : 0, wz = can ? p.wz * v : 0;
      p.mx = (p.mx ?? 0) + (wx - (p.mx ?? 0)) * Math.min(1, dt * (this.twist.rain ? 3.4 : 11)); p.mz = (p.mz ?? 0) + (wz - (p.mz ?? 0)) * Math.min(1, dt * (this.twist.rain ? 3.4 : 11)); const grip = p.y > 0 ? 0.7 : p.slip > 0 ? 1.2 : this.twist.rain ? 2.9 : 4.4; p.kx *= 1 - Math.min(1, dt * grip); p.kz *= 1 - Math.min(1, dt * grip);
      p.vx = p.mx + p.kx; p.vz = p.mz + p.kz; p.x += p.vx * dt; p.z += p.vz * dt; const on = Math.hypot(p.x, p.z) < this.size + 0.12; p.vy -= 14 * dt; p.y += p.vy * dt; if (on && p.y <= 0 && p.y > -0.35) { p.y = 0; p.vy = 0; }
      if (can && !p.hitting) { const near = this.nearest(p, 2.6), to = near ? Math.atan2(near.x - p.x, -(near.z - p.z)) : Math.hypot(p.mx, p.mz) > 0.4 ? Math.atan2(p.mx, -p.mz) : p.face; p.face += Math.atan2(Math.sin(to - p.face), Math.cos(to - p.face)) * Math.min(1, dt * 10); }
      if (p.hitting && this.t >= p.hitting.at) this.land(p);
      for (const q of this.players) if (q.index > p.index && !q.out && Math.abs(q.y - p.y) < 1) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 0) { const k = (0.62 - d) / 2; p.x -= dx / d * k; p.z -= dz / d * k; q.x += dx / d * k; q.z += dz / d * k; } }
      for (const o of this.items) if (o.kind !== 'cooker' && !o.done && o.y < 0.6 && p.y < 0.6 && Math.hypot(o.x - p.x, o.z - p.z) < (o.kind === 'kela' ? 0.42 : 0.65) && this.t - o.t > 1.3) { if (o.kind === 'kela') { if (Math.hypot(p.vx, p.vz) < 1) continue; p.slip = 0.9; p.kx += p.vx * 1.1; p.kz += p.vz * 1.1; p.anim = { name: 'ouch', at: this.t }; } else if (o.kind === 'chai') { p.fast = 6; p.hurt = Math.max(0, p.hurt - 40); } else if (o.kind === 'bigpillow') p.big = 8; else p.item = 'chappal'; o.done = true; this.emit('grab', { id: p.id, what: o.kind }); }
      if (p.y < -0.9) this.fall(p);
    }
    this.items = this.items.filter(o => !o.done && Math.hypot(o.x, o.z) < this.size + 0.2);
    if (this.state === 'fight' && (this.alive().length <= 1 || this.stateT > 75)) { const up = this.alive().sort((a, b) => a.hurt - b.hurt); up.forEach((p, i) => { p.place = i + 1; }); this.won = up[0] ?? this.lastOut; for (const p of this.players) { const q = p === this.won ? 1 : p.place; p.points += [3, 2, 1, 0][q - 1 + Math.max(0, 4 - this.players.length)] + (q === 1 ? Math.max(0, 4 - this.players.length) : 0); } if (!this.won.out) this.won.anim = { name: 'cheer', at: this.t, hold: true }; this.go('result'); this.emit('round', { id: this.won.id, loser: null, how: 'last' }); }
    if (this.state === 'result' && this.stateT > 3.4) this.next();
  }
  fall(p) { p.place = this.alive().length; p.out = true; p.anim = { name: 'fallen', at: this.t, hold: true }; this.lastOut = p; const by = p.by && p.by !== p ? p.by : null; if (by) this.stats.outs[by.name] = (this.stats.outs[by.name] ?? 0) + 1; this.emit('fell', { id: p.id, by: by?.id }); }
  think(p) {
    if (this.t < p.thinkAt) return; const sharp = 1 / this.level; p.thinkAt = this.t + (0.14 + this.rng() * 0.2) / sharp; const r = Math.hypot(p.x, p.z), q = this.nearest(p); if (!q) return; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; let x = dx / d, z = dz / d;
    if (d < 1.5) { const s = this.rng() < 0.5 ? 1 : -1; x = -dz / d * s * 0.6; z = dx / d * s * 0.6; } if (r > this.size - 1.1) { x -= p.x / r * 1.6; z -= p.z / r * 1.6; } for (const o of this.items) { const ox = o.x - p.x, oz = o.z - p.z, l = Math.hypot(ox, oz) || 1; if (l < 3) { const k = o.kind === 'kela' ? -0.8 : o.kind === 'cooker' ? -1.7 : 0.9; x += ox / l * k; z += oz / l * k; } }
    const b = this.saand; if (b) { const off = (p.x - b.x0) * -b.fz + (p.z - b.z0) * b.fx; if (Math.abs(off) < 1.4) { const s = Math.sign(off) || 1; x += -b.fz * s * 2.2; z += b.fx * s * 2.2; } } if (this.gust) x -= this.gust * 0.9;
    const l = Math.max(1, Math.hypot(x, z)); p.wx = x / l; p.wz = z / l;
    if (q.hitting && d < 1.9 && this.rng() < 0.25 * sharp) this.tap(p.id); else if ((d < 1.65 || (p.item && d < 7)) && this.rng() < 0.42 * sharp) this.swing(p.id, { kind: ['flat', 'flat', 'over', 'under'][Math.floor(this.rng() * 4)], power: 0.2 + this.rng() * 0.6 });
  }
  note() { return this.state === 'over' ? '' : `Round ${this.round} of ${this.rounds}${this.twist.text ? `  |  ${this.twist.text}` : ''}`; }
  panel(p) { return { text: p.out ? 'Out' : `${Math.round(p.hurt)}%`, bar: Math.min(1, p.hurt / 150), hot: p.hurt > 80, label: p.out ? '' : p.item ? 'Chappal!' : p.spin ? 'Chakri ready!' : p.combo ? `Combo ${p.combo} of 3` : p.big > 0 ? 'Big pillow' : p.fast > 0 ? 'Chai power' : '' }; }
  summary() { const [n, k] = Object.entries(this.stats.outs).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Most knock-outs: ${n}, ${k}` : ''; }
}
