// Ten-pin bowling with real pin physics: every pin is a solid body that can topple, slide, spin and hit the others.
import { Contest, clamp, G } from './solo.js';
import { has, spend, give, pick } from './power.js';

export const LANE = { length: 15, half: 0.53, ball: 0.109, gap: 0.305, wall: 0.82, deck: 1.05 };
export const RACK = [0, 1, 2, 3].flatMap(r => Array.from({ length: r + 1 }, (_, i) => ({ x: (i - r / 2) * LANE.gap, z: -LANE.length - r * LANE.gap * 0.866 })));
// kg, pace, how much it curves. The bomb can be used once per match.
export const KINDS = [
  { name: 'Normal ball', kg: 6.5, pace: 1, hook: 1 }, { name: 'Bhaari ball', kg: 10, pace: 0.84, hook: 0.45, note: 'Heavy: smashes through, hardly curves' },
  { name: 'Jalebi ball', kg: 5, pace: 1.02, hook: 2.1, note: 'Light: curves like a jalebi' }, { name: 'Diwali bomb', kg: 6, pace: 0.9, hook: 0.7, bomb: true, note: 'Explodes on the first pin. One per match!' },
];
// What is different about a frame. gate: an auto crosses the lane. gold: one golden pin is worth 5 extra. oil: slippery for longer, then it bites hard.
export const TWISTS = [{ text: '' }, { gold: true, text: 'Golden pin: 5 extra' }, { gate: true, text: 'An auto crosses the lane. Time it!' }, { oil: true, text: 'Oily lane: the ball curves late' }, { gate: true, gold: true, text: 'Auto and a golden pin' }];
export const GATE = { z: -LANE.length * 0.5, half: 0.3, deep: 0.17 };
/** Usual ten-pin scoring for any number of frames; unfinished bonuses count what is known so far. */
export function tenpin(frames, total) {
  const rolls = frames.flat(); let at = 0, sum = 0;
  frames.forEach((f, i) => { const first = f[0] ?? 0, pins = f.reduce((a, b) => a + b, 0); if (i < total - 1) sum += first === 10 ? 10 + (rolls[at + 1] ?? 0) + (rolls[at + 2] ?? 0) : pins === 10 ? 10 + (rolls[at + 2] ?? 0) : pins; else sum += pins; at += f.length; });
  return sum;
}

/* ---------- solid pins ---------- */
const MASS = 1.5, COM = 0.147, IT = 0.0185, IA = 0.0028; // mass, height of its centre, resistance to toppling and to twisting
const PARTS = [[0.055, 0.05], [0.115, 0.06], [0.19, 0.048], [0.27, 0.027], [0.345, 0.033]].map(([y, r]) => [y - COM, r]); // a stack of spheres inside the pin
const FOOT = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * 0.03, -COM, Math.sin(i * Math.PI / 3) * 0.03]);
const turn = (q, v) => { // rotate v by quaternion q
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spinOf = (b, t) => { if (!b.q) return [0, 0, 0]; const k = dot(b.up, t) * (1 / IA - 1 / IT); return [t[0] / IT + b.up[0] * k, t[1] / IT + b.up[1] * k, t[2] / IT + b.up[2] * k]; };
const speedAt = (b, r) => { if (!b) return [0, 0, 0]; if (!b.q) return b.v; const c = cross(b.w, r); return [b.v[0] + c[0], b.v[1] + c[1], b.v[2] + c[2]]; };
function push(b, r, j, s) { if (!b) return; for (let i = 0; i < 3; i++) b.v[i] += s * j[i] / b.m; if (b.q) { const d = spinOf(b, cross(r, j)); for (let i = 0; i < 3; i++) b.w[i] += s * d[i]; } }
/** One contact: a is pushed along n, b (or the ground) the other way. Returns how hard they met. */
function collide(a, b, at, n, bounce, grip) {
  const ra = at.map((v, i) => v - a.p[i]), rb = b ? at.map((v, i) => v - b.p[i]) : null, va = speedAt(a, ra), vb = speedAt(b, rb), rel = [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]], vn = dot(rel, n);
  if (vn >= 0) return 0;
  const give = (x, r, d) => x ? 1 / x.m + (x.q ? dot(cross(spinOf(x, cross(r, d)), r), d) : 0) : 0;
  const j = -(1 + (vn < -0.35 ? bounce : 0)) * vn / (give(a, ra, n) + give(b, rb, n)), J = n.map(v => v * j); push(a, ra, J, 1); push(b, rb, J, -1);
  const t = rel.map((v, i) => v - vn * n[i]), l = Math.hypot(...t);
  if (l > 1e-4) { const d = t.map(v => v / l), f = Math.min(grip * j, l / (give(a, ra, d) + give(b, rb, d))), F = d.map(v => -v * f); push(a, ra, F, 1); push(b, rb, F, -1); }
  return -vn;
}
export class Pins {
  constructor() { this.list = RACK.map((p, i) => ({ i, m: MASS, p: [p.x, COM, p.z], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], up: [0, 1, 0], asleep: true, down: false, gone: false })); this.loud = 0; }
  wake(b) { b.asleep = false; b.still = 0; }
  /** Moves everything by h seconds. ball: a solid sphere { p, v, m, r } or null. */
  step(h, ball) {
    const live = this.list.filter(b => !b.gone); this.hit = null;
    for (const b of live) if (!b.asleep) {
      b.v[1] -= G * h; for (let i = 0; i < 3; i++) { b.p[i] += b.v[i] * h; b.w[i] *= 1 - 0.7 * h; }
      const [x, y, z, w] = b.q, [a, c, d] = b.w, k = h / 2; b.q = [x + k * (a * w + c * z - d * y), y + k * (c * w + d * x - a * z), z + k * (d * w + a * y - c * x), w - k * (a * x + c * y + d * z)]; const l = Math.hypot(...b.q); b.q = b.q.map(v => v / l);
      b.up = turn(b.q, [0, 1, 0]); b.balls = null;
    }
    const spheres = b => b.balls ??= PARTS.map(([y, r]) => [b.p[0] + b.up[0] * y, b.p[1] + b.up[1] * y, b.p[2] + b.up[2] * y, r]);
    const touch = (a, b, A, B, bounce, grip) => { const d = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], l = Math.hypot(...d), deep = A[3] + B[3] - l; if (deep <= 0 || l < 1e-6) return 0; const n = d.map(v => v / l), at = [0, 1, 2].map(i => B[i] + n[i] * B[3]); this.wake(a); if (b.q) this.wake(b);
      const hard = collide(a, b, at, n, bounce, grip), k = deep * 0.4, s = 1 / a.m + 1 / b.m; for (let i = 0; i < 3; i++) { a.p[i] += n[i] * k / a.m / s; b.p[i] -= n[i] * k / b.m / s; } a.balls = null; if (b.q) b.balls = null; this.loud = Math.max(this.loud, hard); return hard; };
    if (ball) for (const b of live) if (Math.hypot(b.p[0] - ball.p[0], b.p[2] - ball.p[2]) < 0.36) for (let k = 0; k < PARTS.length; k++) if (touch(b, ball, spheres(b)[k], [...ball.p, ball.r], 0.55, 0.12) > 0.2) this.hit ??= b;
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if ((a.asleep && b.asleep) || Math.abs(a.p[0] - b.p[0]) > 0.4 || Math.abs(a.p[2] - b.p[2]) > 0.4) continue;
      let best = null, deep = 0; const A = spheres(a), B = spheres(b); for (const s of A) for (const t of B) { const d = s[3] + t[3] - Math.hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]); if (d > deep) { deep = d; best = [s, t]; } } if (best) touch(a, b, best[0], best[1], 0.6, 0.15); }
    for (const b of live) if (!b.asleep) this.ground(b, spheres(b), h);
  }
  ground(b, balls, h) {
    const floor = (x, z) => z < -LANE.length - LANE.deck ? -0.45 : Math.abs(x) > LANE.half + 0.03 ? -0.09 : 0, end = -LANE.length - 1.95;
    const rest = (x, y, z, r) => { const f = floor(x, z); if (y - r < f && y - r > f - 0.12) { collide(b, null, [x, y - r, z], [0, 1, 0], 0.32, 0.3); b.p[1] += (f - (y - r)) * 0.35; } };
    for (const [x, y, z, r] of balls) { rest(x, y, z, r); if (Math.abs(x) + r > LANE.wall) { const s = Math.sign(x); collide(b, null, [s * LANE.wall, y, z], [-s, 0, 0], 0.5, 0.2); b.p[0] -= s * (Math.abs(x) + r - LANE.wall) * 0.6; } if (z - r < end) { collide(b, null, [x, y, end], [0, 0, 1], 0.1, 0.5); b.p[2] += (end - z + r) * 0.6; } }
    if (b.p[1] < 0.3) for (const f of FOOT) { const o = turn(b.q, f); rest(b.p[0] + o[0], b.p[1] + o[1], b.p[2] + o[2], 0); }
    if (b.p[1] < -0.7) { b.p[1] = -0.7; b.v = [0, 0, 0]; }
    const slow = Math.hypot(...b.v) < 0.12 && Math.hypot(...b.w) < 0.6; b.still = slow ? (b.still ?? 0) + h : 0; if (b.still > 0.25) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  }
  blast(x, z, power) { for (const b of this.list) if (!b.gone) { const dx = b.p[0] - x, dz = b.p[2] - z, d = Math.hypot(dx, dz) + 0.12, k = power / (1 + d * 1.6); this.wake(b); b.v = [dx / d * k, k * 0.75, dz / d * k - 0.4]; b.w = [dz / d * 22 * k / 5, 4, -dx / d * 22 * k / 5]; } }
}

/* ---------- the game ---------- */
export class Bowling extends Contest {
  constructor(o) {
    super(o); this.frames = { short: 3, normal: 5, long: 10 }[o.length] ?? 5; this.turn = 0; this.stats = { strikes: {} };
    for (const p of this.players) { p.frames = []; p.kind = 0; p.bombs = 1; p.bonus = 0; }
    this.ball = { x: 0, y: LANE.ball, z: 0, vx: 0, vy: 0, vz: 0 }; this.begin();
  }
  begin() {
    const n = this.players.length; if (this.turn >= n * this.frames) return this.finish();
    this.frame = Math.floor(this.turn / n); this.bowler = this.players[this.turn % n]; this.bowler.frames.push([]); this.active = [this.bowler]; this.pins = new Pins(); this.twist = TWISTS[this.frame % TWISTS.length]; this.gold = this.twist.gold ? Math.floor(this.rng() * 10) : -1; this.gateX = -2; this.gateHit = -9; this.orb = this.powers && this.rng() < 0.7 ? { what: pick(this.rng, ['super', 'double', 'magnet']), x: (this.rng() < 0.5 ? -1 : 1) * (0.12 + this.rng() * 0.24), y: 0.2, z: -LANE.length * (0.28 + this.rng() * 0.12), k: 0.3, t: this.t } : null; this.ready();
    if (this.turn % n === 0) this.emit('call', { text: `${this.frame === this.frames - 1 ? 'Last frame' : `Frame ${this.frame + 1}`}${this.twist.text ? `. ${this.twist.text}` : ''}` });
  }
  ready() {
    this.players.forEach((p, i) => { Object.assign(p, { vx: 0, vz: 0, y: 0, anim: null, side: 1, face: undefined }); if (p === this.bowler) Object.assign(p, { x: -0.32, z: 1.9, px: 0, py: 0, roll: 0, trail: [] }); else Object.assign(p, { x: 1.75 + (i % 2) * 0.7, z: 3.1 - i * 0.55, face: -0.9 }); });
    if (this.kind.bomb && !this.bowler.bombs) this.bowler.kind = 0;
    Object.assign(this.ball, { x: 0, y: 1, z: 1.6, vx: 0, vy: 0, vz: 0, gutter: false }); this.boom = null; this.slow = false; this.go('aim'); this.emit('ready', { id: this.bowler.id });
  }
  get kind() { return KINDS[this.bowler.kind]; }
  task(id) {
    if (id !== this.bowler?.id) return { title: 'Watching', hint: `${this.bowler?.name} is bowling.` };
    if (this.state === 'aim') return { title: 'Your turn', hint: `${this.kind.name}. Point to aim, tilt your wrist to curve, swing up to bowl. Tap to change the ball.`, act: true, mode: 'free' };
    return ['throw', 'flight'].includes(this.state) ? { title: 'Steer it!', hint: 'Tilt left or right while the ball rolls.', mode: 'free', spring: true } : { title: 'Wait for the pins', hint: '' };
  }
  tap(id) { const p = this.bowler; if (id !== p.id || this.state !== 'aim') return; do p.kind = (p.kind + 1) % KINDS.length; while (KINDS[p.kind].bomb && !p.bombs); this.emit('pick', { id, text: this.kind.name, note: this.kind.note ?? 'Steady and balanced' }); }
  get steers() { return ['throw', 'flight'].includes(this.state); }
  get line() { return (this.bowler.px ?? 0) * 0.62; }
  get spin() { const r = this.bowler.roll ?? 0; return Math.abs(r) < 0.14 ? 0 : r; }
  swing(id, s) {
    if (id !== this.bowler.id || this.state !== 'aim' || this.stateT < 0.7) return false;
    const was = this.before(this.bowler), across = clamp(+s.aim || 0, -1, 1);
    this.roll(was.x * 0.62, clamp(+s.power || 0, 0, 1), clamp((Math.abs(was.roll) < 0.14 ? 0 : was.roll) + (s.kind === 'flat' || s.touch ? across * 0.8 : across * 0.2), -1, 1)); return true;
  }
  roll(x, power, spin) { const p = this.bowler; this.throwing = { x: clamp(x + this.gauss() * 0.02, -0.75, 0.75), power, spin }; this.go('throw'); this.letGo = this.t + 0.62; this.act(p, 'roll', this.letGo); this.emit('swing', { id: p.id, kind: 'under', power }); }
  /** Oil on the first part of the lane lets the ball slide; after it the spin bites and the ball curves. */
  bend(z, spin) { const f = -z / LANE.length, dry = this.twist.oil ? 0.62 : 0.45; return spin * this.kind.hook * (f < dry ? 0.12 : (this.twist.oil ? 2.3 : 1.15) * Math.min(1, (f - dry) / 0.2)); }
  /** Where the auto is at a moment: it drives to and fro across the lane and waits a little at each side. */
  gateAt(t) { return clamp(Math.sin(t * 1.15) * 2.4, -1.5, 1.5); }
  launch(x, power) { const v = (5 + 2.4 * power) * this.kind.pace; return { x: x * 0.4, z: 0.1, vz: -v, vx: (x - x * 0.4) / (LANE.length * 0.8 / v) }; }
  /** The dots on the lane. */
  preview(n = 18) { const b = this.launch(this.line, 0.5), out = [], h = 0.05; let k = 0; for (let t = 0; b.z > -LANE.length + 0.3 && t < 5; t += h) { b.vx += (this.bend(b.z, this.spin) - b.vx * 0.12) * h; b.x += b.vx * h; b.z += b.vz * h; if (-b.z >= k * LANE.length / n) { out.push([b.x, b.z]); k++; } } return out; }
  step(dt) {
    const b = this.ball, p = this.bowler;
    if (this.twist.gate && this.t - this.gateHit > 1.6) this.gateX = this.gateAt(this.t);
    if (this.state === 'aim') {
      if (p.bot && this.stateT > 1.5 && (!this.twist.gate || this.stateT > 7 || Math.abs(this.gateAt(this.t + 0.62 + 1.25)) > 1.05)) { const left = this.pins.list.filter(q => !q.gone), t = left.length === 10 ? 0.075 * (this.rng() < 0.5 ? 1 : -1) : left.reduce((a, q) => a + q.p[0], 0) / left.length; p.kind = p.bombs && this.frame === this.frames - 1 && left.length === 10 && this.rng() < 0.5 ? 3 : 0; this.roll(t + this.gauss() * 0.13 * this.level, 0.4 + this.rng() * 0.5, 0); }
      else if (this.stateT > 25) this.roll(this.line, 0.5, 0);
    } else if (this.state === 'throw') {
      const f = clamp(1 - (this.letGo - this.t) / 0.62, 0, 1); p.vz = f < 0.8 ? -2.1 : 0; p.z += p.vz * dt; Object.assign(b, { x: p.x + 0.3, z: p.z - 0.2, y: 0.5 });
      if (this.t >= this.letGo) {
        const s = this.throwing, v = this.launch(s.x, s.power); p.vz = 0; Object.assign(b, v, { y: LANE.ball, vy: 0 }); this.body = { p: [v.x, LANE.ball, v.z], v: [v.vx, 0, v.vz], m: this.kind.kg, r: LANE.ball }; this.quiet = 0;
        this.go('flight'); this.emit('roll', { id: p.id, kmh: Math.round(-v.vz * 3.6) });
      }
    } else if (this.state === 'flight') this.fly(dt * (this.slow ? 0.42 : 1), dt);
    else if (this.state === 'result' && this.stateT > 1.5) this.go('sweep');
    else if (this.state === 'sweep') {
      this.bar = this.stateT < 0.5 ? null : -LANE.length + 0.35 - (this.stateT - 0.5) * 2.1; // the machine lifts the standing pins, then sweeps the rest away
      for (const q of this.pins.list) if (!q.gone) { if (q.down) { if (this.bar !== null && q.p[2] > this.bar) { q.p[2] = this.bar; if (this.bar < -LANE.length - LANE.deck) q.p[1] -= dt * 2; } } else q.p[1] = COM + clamp(this.stateT / 0.5, 0, 1) * 0.75; }
      if (this.stateT > 1.7) this.after();
    }
  }
  fly(dt, real) {
    const b = this.ball, k = this.body, p = this.bowler, s = this.throwing, n = Math.max(1, Math.ceil(dt / 0.0035)), h = dt / n;
    const steer = p.bot || b.gutter ? 0 : clamp(Math.abs(p.roll ?? 0) > Math.abs(p.px ?? 0) ? p.roll : p.px ?? 0, -1, 1) * 0.55 * Math.sqrt(this.kind.hook) * clamp((this.stateT - 0.25) * 2.5, 0, 1); // a nudge after the throw
    for (let i = 0; i < n; i++) {
      if (this.orb && !b.gutter && Math.hypot(k.p[0] - this.orb.x, k.p[2] - this.orb.z) < LANE.ball + 0.13) { const w = this.orb.what; this.orb = null; give(this, p, w); if (w === 'super') { k.m = 16; k.v[2] *= 1.25; } }
      if (has(this, p, 'magnet') && k.p[2] < -LANE.length * 0.4 && !b.gutter) { const up = this.pins.list.filter(q => !q.gone && !q.down); if (up.length) k.v[0] += (up.reduce((a, q) => a + q.p[0], 0) / up.length + (up.length > 8 ? 0.07 : 0) - k.p[0] - k.v[0] * 0.5) * 6 * h; }
      const z = k.p[2], before = z > -LANE.length + 0.3;
      if (this.twist.gate && !b.gutter && this.t - this.gateHit > 1.6 && Math.abs(z - GATE.z) < GATE.deep + LANE.ball && Math.abs(k.p[0] - this.gateX) < GATE.half + LANE.ball) { // the heavy ball and the bomb push it aside, the others bounce off
        const strong = this.kind.kg >= 10, side = Math.sign(k.p[0] - this.gateX) || 1; this.gateHit = this.t; k.v[0] += side * (strong ? 0.12 : 0.75); k.v[2] *= strong ? 0.92 : 0.72; this.emit('blocked', { id: p.id, strong }); }
      if (!b.gutter && before) k.v[0] += (this.bend(z, s.spin) + steer - k.v[0] * 0.12) * h;
      if (!b.gutter && Math.abs(k.p[0]) > LANE.half && z > -LANE.length - LANE.deck) { if (before) { b.gutter = true; this.emit('gutter', { id: p.id }); } else k.p[0] = clamp(k.p[0], -LANE.wall + LANE.ball, LANE.wall - LANE.ball); }
      if (b.gutter) { k.v[0] = 0; k.p[0] += (Math.sign(k.p[0]) * (LANE.half + 0.14) - k.p[0]) * h * 14; k.p[1] += (0.03 - k.p[1]) * h * 14; }
      if (z < -LANE.length - LANE.deck) { k.p[1] = Math.max(-0.34, k.p[1] - h * 2.4); if (z < -LANE.length - 1.8) k.v = [0, 0, 0]; } else if (!b.gutter) { k.p[1] = LANE.ball; k.v[1] = 0; }
      for (let c = 0; c < 3; c++) if (c !== 1) k.p[c] += k.v[c] * h;
      if (z < -LANE.length + 0.6) {
        this.pins.step(h, b.gutter || this.boom ? null : k);
        if (this.pins.hit && !this.met) { this.met = true; this.slow = true; this.slowT = 0; this.emit('impact', { id: p.id, x: k.p[0], z: k.p[2], bomb: !!this.kind.bomb }); if (this.kind.bomb) { this.boom = { t: this.t, x: k.p[0], z: k.p[2] }; p.bombs--; this.pins.blast(k.p[0], k.p[2] - 0.12, 6.5); } }
      }
    }
    for (const q of this.pins.list) if (!q.down && !q.gone && (q.up[1] < 0.72 || q.p[1] < 0.02)) { q.down = true; if (q.i === this.gold) { this.gold = -1; p.bonus += 5; this.emit('gold', { id: p.id, x: q.p[0], z: q.p[2] }); } this.emit('knock', { n: this.pins.list.filter(x => x.down && !x.gone).length }); }
    Object.assign(b, { x: k.p[0], y: k.p[1], z: k.p[2], vx: k.v[0], vy: 0, vz: k.v[2] });
    if (this.slow && (this.slowT += real) > 1.5) this.slow = false;
    const past = b.z < -LANE.length - 1.3 || this.stateT > 9 || (this.boom && this.t - this.boom.t > 0.5), moving = this.pins.list.some(q => !q.asleep && !q.gone && q.p[1] > -0.2);
    if (past && (!moving || (this.quiet += dt) > 2.4)) this.count();
  }
  count() {
    const p = this.bowler, f = p.frames.at(-1), here = this.pins.list.filter(q => !q.gone); for (const q of here) if (q.up[1] < 0.9 || q.p[1] < 0.05) q.down = true;
    const n = here.filter(q => q.down).length; this.met = false; this.slow = false; f.push(n); if (has(this, p, 'double')) p.bonus += n; p.fx = {}; p.points = tenpin(p.frames, this.frames) + p.bonus;
    const key = n === 10 && here.length === 10 ? 'strike' : n === here.length ? 'spare' : n === 0 ? 'none' : 'pins'; if (key === 'strike') this.stats.strikes[p.name] = (this.stats.strikes[p.name] ?? 0) + 1;
    const left = here.filter(q => !q.down).map(q => q.i), split = key === 'pins' && f.length === 1 && left.length > 1 && left.length < 4 && !left.includes(0) && Math.max(...left.map(i => RACK[i].x)) - Math.min(...left.map(i => RACK[i].x)) > 0.6;
    p.anim = { name: key === 'strike' || key === 'spare' ? 'cheer' : n < 3 ? 'sad' : 'clap', at: this.t, hold: true }; this.go('result'); this.emit('pins', { id: p.id, n, key: split ? 'split' : key });
  }
  after() {
    const f = this.bowler.frames.at(-1), last = this.frame === this.frames - 1, sum = f.reduce((a, b) => a + b, 0), clear = this.pins.list.every(q => q.down || q.gone); this.bar = null;
    const more = last ? f.length < 2 || (f.length === 2 && sum >= 10) : f.length < 2 && sum < 10;
    if (!more) { this.turn++; return this.begin(); }
    if (clear) this.pins = new Pins(); else for (const q of this.pins.list) if (q.down) q.gone = true; else { const h = RACK[q.i]; Object.assign(q, { p: [h.x, COM, h.z], q: [0, 0, 0, 1], up: [0, 1, 0], v: [0, 0, 0], w: [0, 0, 0], asleep: true, balls: null }); }
    this.ready();
  }
  note() { return this.state === 'over' ? '' : `Frame ${this.frame + 1} of ${this.frames}, ball ${this.bowler.frames.at(-1).length + (['aim', 'throw', 'flight'].includes(this.state) ? 1 : 0)}${this.state === 'aim' && !this.bowler.bot ? `  |  ${this.kind.name} (tap to change)` : ''}${this.twist.text ? `  |  ${this.twist.text}` : ''}`; }
  summary() { const [n, k] = Object.entries(this.stats.strikes).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Most strikes: ${n}, ${k}` : ''; }
}
