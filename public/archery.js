// Archery: everyone shoots at once, each at their own target. Point to aim, tap to draw and zoom in, tap again to shoot.
import { Contest, clamp } from './solo.js';
import { has, give, pick } from './power.js';

export const BOW = { speed: 55, drop: 5, drift: 0.34, eye: 1.62, gap: 4.2 };
const ENDS = [ // distance, wind (m/s), target and how much the wind changes while you aim
  { d: 22, wind: 0.6, kind: 'board', text: 'Warm up' }, { d: 26, wind: 2, kind: 'matka', text: 'Matka phod! Smash the pots' }, { d: 34, wind: 4, kind: 'board', text: 'Now with wind' },
  { d: 26, wind: 2.5, kind: 'balloon', text: 'Balloons: gold is 10, black is minus 5' }, { d: 30, wind: 3, kind: 'slide', text: 'Moving target' }, { d: 48, wind: 6, gust: 0.35, kind: 'board', text: 'Long range, gusty' }, { d: 30, wind: 5, gust: 0.3, kind: 'matka', text: 'Windy matkas' }, { d: 62, wind: 7, gust: 0.4, kind: 'board', text: 'Champion distance' },
  { d: 27, wind: 1.5, kind: 'scare', text: 'Hit the matka, not the man' }, { d: 29, wind: 2, kind: 'wheel', text: 'Spinning wheel: gold is 10, black is minus 5' },
];
export const PRIZE = { every: 8, value: 15, r: 0.42 };
export class Archery extends Contest {
  constructor(o) { super(o); const list = { short: [0, 1, 2], normal: [0, 1, 8, 9, 5], long: [0, 1, 2, 8, 3, 9, 5, 7] }[o.length] ?? [0, 1, 8, 9, 5]; for (const p of this.players) Object.assign(p, { agni: 1, fire: false, streak: 0 }); this.prize = null; this.orb = null; this.orbAt = 4; this.ends = list.map(i => ENDS[i]); this.end = -1; this.flying = []; this.stuck = []; this.stats = { bull: {} }; this.next(); }
  next() {
    if (++this.end >= this.ends.length) return this.finish(); const e = this.now = this.ends[this.end], n = this.players.length; this.flying = []; this.stuck = []; this.gone = [];
    const way = this.rng() < 0.5 ? -1 : 1; this.windBase = way * e.wind * (0.75 + this.rng() * 0.5); this.wind = this.windBase;
    this.players.forEach((p, i) => { Object.assign(p, { x: (i - (n - 1) / 2) * BOW.gap, z: 0, y: 0, vx: 0, vz: 0, side: 1, prop: 'bow', arrows: 3, drawn: null, center: null, wait: 0, botAt: 0, last: null, sum: 0, trail: [], anim: { name: 'archer', at: this.t, hold: true } }); p.targets = this.targets(e, p.x); });
    this.orb = null; this.orbAt = 2 + this.rng() * 5; this.prize = null; this.prizeAt = 5 + this.rng() * 4; this.go('ready'); this.emit('call', { text: `${e.d} m. ${e.text}` });
  }
  targets(e, x) {
    if (e.kind === 'matka') return [-1.25, 0, 1.25].map((dx, i) => ({ kind: 'matka', x0: x + dx, x: x + dx, y: 1.55 + (i % 2) * 0.55, z: -e.d, r: 0.3, swing: 0.35 + i * 0.12, at: this.rng() * 6, value: [6, 10, 6][i] }));
    if (e.kind === 'balloon') return Array.from({ length: 7 }, (_, i) => ({ kind: 'balloon', x0: x + (i % 4 - 1.5) * 0.72 + (i > 3 ? 0.36 : 0), x, y0: 1.1 + (i > 3 ? 1.05 : 0), y: 1, z: -e.d, r: 0.25, at: this.rng() * 6, value: i === 5 ? 10 : i === 1 || i === 6 ? -5 : 5 }));
    if (e.kind === 'scare') return [-1.1, 1.1].flatMap((dx, i) => { const at = this.rng() * 6, both = { x0: x + dx, x: x + dx, z: -e.d, swing: 0.45 + i * 0.25, at }; return [{ ...both, kind: 'matka', y: 2.12, r: 0.3, value: 10, head: true }, { ...both, kind: 'scare', y: 1.15, r: 0.5, value: -5 }]; });
    if (e.kind === 'wheel') return Array.from({ length: 6 }, (_, i) => ({ kind: 'balloon', wheel: i / 6 * Math.PI * 2, x0: x, x, y0: 1.75, y: 1.75, z: -e.d, r: 0.25, at: 0, value: i === 0 ? 10 : i === 3 ? -5 : 5 }));
    return [{ kind: 'board', x0: x, x, y: 1.45, z: -e.d, r: 0.62 + e.d * 0.0045, slide: e.kind === 'slide' ? 1.25 : 0, at: this.rng() * 6 }];
  }
  task(id) {
    const p = this.player(id); if (this.state === 'result') return { title: `${p.sum} points`, hint: 'Next target coming up.' }; if (this.state === 'ready') return { title: `${this.now.d} m`, hint: this.now.text }; if (!p.arrows) return { title: 'All arrows shot', hint: 'Waiting for the others.' };
    return p.drawn === null ? { title: `Tap to draw (${p.arrows} left)`, hint: `${p.fire ? 'Agni baan ready: double points! ' : p.agni ? 'Swing for the Agni baan: double points, once. ' : ''}Point at the target. Wind blows ${this.wind < 0 ? 'left' : 'right'}, ${Math.abs(this.wind).toFixed(1)} m/s.`, act: true, mode: 'free' } : { title: 'Steady… tap to shoot', hint: 'Aim against the wind. Do not hold too long: your arms shake.', mode: 'free' };
  }
  /** Where the arrow points now, in radians. Zoomed in, the same hand movement moves the aim far less. */
  angles(p) {
    const wide = 0.15, fine = 0.036 * 26 / Math.max(22, this.now.d) + 0.01, x = p.px ?? 0, y = p.py ?? 0, base = Math.atan2(1.45 - BOW.eye, this.now.d); let yaw = x * wide, pitch = base + y * wide * 0.75, shake = 0.0026;
    if (p.drawn !== null) { const c = p.center; yaw = c.yaw + (x - c.x) * fine * 3; pitch = c.pitch + (y - c.y) * fine * 2.6; const held = this.t - p.drawn; shake = held < 0.9 ? 0.0022 : 0.0009 + Math.max(0, held - 3) * 0.0011; }
    const t = this.t * 1.15 + p.index * 9; return { yaw: yaw + shake * (Math.sin(t * 1.7) + 0.6 * Math.sin(t * 3.1 + 1)), pitch: pitch + shake * (Math.cos(t * 1.3) + 0.6 * Math.sin(t * 2.7)) };
  }
  tap(id) {
    const p = this.player(id); if (!p || this.state !== 'shoot' || !p.arrows || this.t < p.wait || has(this, p, 'freeze')) return;
    if (p.drawn === null) { const a = this.angles(p); p.center = { x: p.px ?? 0, y: p.py ?? 0, ...a }; p.drawn = this.t; p.wait = this.t + 0.3; this.emit('draw', { id }); } else this.shoot(p, this.angles(p), Math.min(1, 0.6 + 0.4 * (this.t - p.drawn) / 0.8));
  }
  jump(id) { this.tap(id); }
  /** The burning arrow counts double. One per match, so keep it for a target you can hit. */
  swing(id) { const p = this.player(id); if (!p || this.state !== 'shoot' || p.drawn !== null || !p.arrows || !p.agni || this.t - (p.litAt ?? -9) < 0.8) return false; p.litAt = this.t; p.fire = !p.fire; this.emit('light', { id, on: p.fire }); return true; }
  /** Vertical sight setting: at 22 m the arrow lands on the cross; further away it drops below. */
  get lift() { return BOW.drop * 22 / (2 * BOW.speed ** 2); }
  shoot(p, a, power) {
    const v = BOW.speed * power, up = a.pitch + this.lift; p.arrows--; p.drawn = null; p.wait = this.t + 0.7; p.loose = this.t;
    const fire = p.fire; if (fire) { p.agni = 0; p.fire = false; } this.flying.push({ p, fire, x: p.x, y: BOW.eye, z: 0, vx: Math.sin(a.yaw) * Math.cos(up) * v, vy: Math.sin(up) * v, vz: -Math.cos(a.yaw) * Math.cos(up) * v }); this.emit('loose', { id: p.id });
  }
  /** Where arrows will really land relative to the cross at this distance, for the marks in the sight. */
  dropAt(d) { return d * this.lift - BOW.drop * d * d / (2 * BOW.speed ** 2); }
  driftAt(d) { return 0.5 * BOW.drift * this.wind * (d / BOW.speed) ** 2; }
  step(dt) {
    this.wind = this.windBase * (1 + (this.now.gust ?? 0.08) * (Math.sin(this.t * 0.9) + 0.5 * Math.sin(this.t * 2.3)));
    for (const p of this.players) p.clock = (p.clock ?? 0) + dt * (has(this, p, 'slow') ? 0.25 : 1);
    for (const p of this.players) for (const g of p.targets) { if (g.broken) continue; if (g.head || g.kind === 'scare') g.x = g.x0 + Math.sin(p.clock * 0.8 + g.at) * g.swing; else if (g.wheel !== undefined) { const a = g.wheel + p.clock * 1.05; g.x = g.x0 + Math.cos(a) * 0.95; g.y = g.y0 + Math.sin(a) * 0.95; } else if (g.kind === 'matka') g.x = g.x0 + Math.sin(p.clock * 1.5 + g.at) * g.swing; else if (g.kind === 'balloon') { g.y = g.y0 + Math.sin(p.clock * 1.2 + g.at) * 0.16; g.x = g.x0 + Math.sin(p.clock * 0.8 + g.at) * 0.12 + this.wind * 0.03; } else if (g.slide) { const x = g.x0 + Math.sin(p.clock * 0.8 + g.at) * g.slide; for (const s of this.stuck) if (s.g === g) s.x += x - g.x; g.x = x; } }
    if (this.state === 'ready') { if (this.stateT > 2.4) { this.go('shoot'); this.emit('bell', {}); } return; }
    if (this.state === 'result') { if (this.stateT > 3.2) this.next(); return; }
    const q = this.prize; if (q) { q.x += q.vx * dt; q.y = 3.4 + Math.sin(this.t * 2.2) * 0.35; if (q.x * Math.sign(q.vx) > 11) this.prize = null; } else if (this.stateT > this.prizeAt) { const way = this.rng() < 0.5 ? 1 : -1; this.prize = { x: -way * 10, y: 3.4, z: -this.now.d * 0.72, vx: way * 3.4 }; this.prizeAt = this.stateT + PRIZE.every + this.rng() * 5; }
    if (this.powers) { const o = this.orb; if (o) { o.x = o.x0 + Math.sin((this.t - o.t) * 0.7) * 1.3; if (this.t - o.t > 14) this.orb = null; } else if (this.stateT > this.orbAt) { const i = Math.floor(this.rng() * this.players.length), x = (i - (this.players.length - 1) / 2) * BOW.gap; this.orb = { what: pick(this.rng, ['double', 'magnet', 'slow', 'freeze', 'confuse']), x, x0: x, y: 2.75, z: -this.now.d * 0.62, k: 0.75, t: this.t }; this.orbAt = this.stateT + 15; } }
    for (const a of this.flying) { const z = a.z; if (has(this, a.p, 'magnet') && !a.scored) { const g = a.p.targets.filter(g => !g.broken && (g.value ?? 1) > 0).sort((u, v) => Math.hypot(u.x - a.x, u.y - a.y) - Math.hypot(v.x - a.x, v.y - a.y))[0], left = (a.z + this.now.d) / -a.vz; if (g && left > 0.02 && Math.hypot(g.x - a.x - a.vx * left, g.y - a.y - a.vy * left) < 1.6) { a.vx += ((g.x - a.x) / left - a.vx) * Math.min(1, dt * 7); a.vy += ((g.y - a.y) / left + BOW.drop * left / 2 - a.vy) * Math.min(1, dt * 7); } } a.vy -= BOW.drop * dt; a.vx += BOW.drift * this.wind * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; if (this.prize && a.z <= this.prize.z && z > this.prize.z && Math.hypot(a.x - this.prize.x, a.y - this.prize.y) < PRIZE.r) { const p = a.p; a.scored = a.done = true; p.sum += PRIZE.value; p.points += PRIZE.value; p.last = PRIZE.value; this.emit('prize', { id: p.id, n: PRIZE.value, x: a.x, y: a.y, z: a.z }); this.prize = null; } else if (this.orb && a.z <= this.orb.z && z > this.orb.z && Math.hypot(a.x - this.orb.x, a.y - this.orb.y) < 0.52) { const w = this.orb.what; this.orb = null; a.scored = true; a.p.arrows++; give(this, a.p, w); } else if (a.z <= -this.now.d && z > -this.now.d) this.land(a); else if (a.y < 0.02 || a.z < -this.now.d - 9) { a.done = true; this.stuck.push({ x: a.x, y: Math.max(0.02, a.y), z: a.z, vx: a.vx, vy: a.vy, vz: a.vz }); if (!a.scored) this.miss(a); } }
    this.flying = this.flying.filter(a => !a.done);
    for (const p of this.players) if (p.bot && p.arrows && this.stateT > 1.5 + p.index * 0.4 && this.t > p.botAt) this.think(p); else if (!p.bot && p.drawn !== null && this.t - p.drawn > 9) this.tap(p.id);
    if ((this.players.every(p => !p.arrows) && !this.flying.length && (this.quiet += dt) > 0.6) || this.stateT > 45) { this.go('result'); this.emit('end', { sums: this.players.map(p => p.sum) }); } else if (this.players.some(p => p.arrows) || this.flying.length) this.quiet = 0;
  }
  land(a) {
    const p = a.p, live = p.targets.filter(g => !g.broken).map(g => ({ g, off: Math.hypot(a.x - g.x, a.y - g.y) })).filter(o => o.off < o.g.r).sort((x, y) => x.off - y.off)[0]; if (!live) return;
    const { g, off } = live, base = g.kind === 'board' ? Math.max(1, 10 - Math.floor(off / g.r * 10)) : g.value; p.streak = base >= 8 ? p.streak + 1 : 0; const extra = p.streak >= 2 ? Math.min(5, p.streak) : 0, n = base * (a.fire ? 2 : 1) * (has(this, p, 'double') ? 2 : 1) + extra; a.scored = true; p.sum += n; p.points += n; if (g.kind === 'board') { a.done = true; this.stuck.push({ x: a.x, y: a.y, z: a.z + 0.12, vx: a.vx, vy: a.vy, vz: a.vz, g }); } else if (g.kind === 'scare') { a.done = true; g.ouch = this.t; this.stuck.push({ x: a.x, y: a.y, z: a.z + 0.12, vx: a.vx, vy: a.vy, vz: a.vz }); } else { g.broken = this.t; g.way = Math.sign(a.x - g.x) || 1; }
    if (base === 10) this.stats.bull[p.name] = (this.stats.bull[p.name] ?? 0) + 1; p.last = n; this.emit('arrow', { id: p.id, n, base, fire: a.fire, streak: extra, kind: g.kind, x: a.x, y: a.y, z: a.z });
  }
  miss(a) { a.p.last = 0; a.p.streak = 0; this.emit('arrow', { id: a.p.id, n: 0, kind: 'miss', x: a.x, y: a.y, z: a.z }); }
  think(p) {
    if (p.drawn === null) { if (p.agni && this.end >= this.ends.length - 2 && this.rng() < 0.4) p.fire = true; p.px = p.py = 0; this.tap(p.id); p.botAt = this.t + 1.1 + this.rng() * 1.4; return; }
    const good = p.targets.filter(g => !g.broken && (g.value ?? 1) > 0), g = good[Math.floor(this.rng() * good.length)] ?? p.targets[0], d = this.now.d, off = 0.0085 * this.level, fly = d / BOW.speed, ahead = g.wheel !== undefined ? (() => { const a = g.wheel + ((p.clock ?? 0) + fly) * 1.05; return { x: g.x0 + Math.cos(a) * 0.95, y: g.y0 + Math.sin(a) * 0.95 }; })() : g;
    this.shoot(p, { yaw: Math.atan2(ahead.x - p.x - this.driftAt(d), d) + this.gauss() * off, pitch: Math.atan2(ahead.y - BOW.eye - this.dropAt(d), d) + this.gauss() * off }, 1); p.botAt = this.t + 1 + this.rng() * 1.6;
  }
  note() { return this.state === 'over' ? '' : `Target ${this.end + 1} of ${this.ends.length}, ${this.now.d} m`; }
  panel(p) { const w = this.wind; return { text: `${p.arrows} ${p.arrows === 1 ? 'arrow' : 'arrows'} left, ${p.sum} points${p.fire ? ', Agni baan!' : p.streak >= 2 ? `, streak ${p.streak}` : ''}`, wind: w, label: `Wind ${w < 0 ? '←' : '→'} ${Math.abs(w).toFixed(1)} m/s`, bar: p.drawn === null ? 0 : Math.min(1, (this.t - p.drawn) / 0.8), hot: p.drawn !== null && this.t - p.drawn < 3.6 }; }
  summary() { const [n, k] = Object.entries(this.stats.bull).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Most perfect tens: ${n}, ${k}` : ''; }
}
