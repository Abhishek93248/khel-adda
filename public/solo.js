// What every free-for-all game shares, and free kicks.
// No DOM and no rendering. Metres, seconds, real time. Players facing "up" the field face -z (side +1).
import { has, spend, give, pick } from './power.js';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const G = 9.81;

export class Contest {
  constructor({ players, level = 'normal', rng = Math.random, powers = true }) {
    this.powers = powers !== false;
    this.rng = rng;
    this.level = { easy: 1.35, normal: 1, pro: 0.72 }[level] ?? 1; // bigger is more forgiving
    this.players = players.map((p, i) => ({ id: p.id, name: p.name, look: p.look, bot: !!p.bot, index: i, team: i, side: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0, lag: 0, points: 0, anim: null, prop: null, fx: {} }));
    this.extras = [];
    this.events = [];
    this.t = 0; this.stateT = 0;
    this.stats = {};
    this.winner = null;
  }
  gauss() { return (this.rng() + this.rng() + this.rng() - 1.5) * 1.15; }
  emit(type, data) { this.events.push({ type, ...data }); }
  takeEvents() { return this.events.splice(0); }
  player(id) { return this.players.find(p => p.id === id); }
  setLag(id, s) { const p = this.player(id); if (p) p.lag = clamp(+s || 0, 0, 0.35); }
  go(state) { this.state = state; this.stateT = 0; }
  act(p, name, at = this.t) { p.anim = { name, at }; }
  walk(p, x, z, dt, speed = 5) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = Math.min(speed, d * 8);
    p.vx = d > 0.02 ? dx / d * v : 0; p.vz = d > 0.02 ? dz / d * v : 0;
    p.x += p.vx * dt; p.z += p.vz * dt;
    return d < 0.1;
  }
  finish() {
    const best = Math.max(...this.players.map(p => p.points));
    this.winners = this.players.filter(p => p.points === best);
    this.winner = this.winners[0].index;
    this.go('over');
    for (const p of this.players) p.anim = { name: this.winners.includes(p) ? 'bhangra' : 'sad', at: this.t, hold: true };
    this.emit('over', { ids: this.winners.map(p => p.id) });
  }
  swing() { return false; }
  /** A quick touch of the screen. */
  tap() {}
  /** Where the phone points: x -1 left to 1 right, y -1 down to 1 up, roll -1 to 1 (wrist tilt). */
  aim(id, x, y, roll = 0) {
    const p = this.player(id); if (!p || p.bot) return; const k = 0.35; if (has(this, p, 'confuse')) { x = -x; roll = -roll; }
    p.px = (p.px ?? 0) + (clamp(x, -1, 1) - (p.px ?? 0)) * k; p.py = (p.py ?? 0) + (clamp(y, -1, 1) - (p.py ?? 0)) * k; p.roll = (p.roll ?? 0) + (clamp(roll, -1, 1) - (p.roll ?? 0)) * k;
    (p.trail ??= []).push({ t: this.t, x: p.px, y: p.py, roll: p.roll }); while (p.trail.length > 2 && this.t - p.trail[0].t > 0.8) p.trail.shift();
  }
  /** Where the phone pointed a moment ago: swinging it also swings the aim, so shots use the aim from before the swing. */
  before(p, sec = 0.32) { return p.trail?.findLast(q => this.t - q.t >= sec) ?? p.trail?.[0] ?? { x: p.px ?? 0, y: p.py ?? 0, roll: p.roll ?? 0 }; }
  /** Finger pressed on or lifted off the phone screen. */
  hold() {}
  update(dt) { dt = Math.min(dt, 0.1); const n = Math.ceil(dt / 0.017); for (let i = 0; i < n; i++) { this.t += dt / n; this.stateT += dt / n; if (this.state !== 'over') this.step(dt / n); } }
  board() { return this.players.map(p => ({ team: p.index, name: p.name, score: p.points, active: this.active?.includes(p) })); }
}

/* ---------- free kicks ---------- */
export const GOAL = { z: -11, w: 3.66, h: 2.44 };
// Where each round's ball lies (sideways, metres from goal) and how many defenders stand in the wall.
const SPOTS = [[0, 12, 0], [-2.5, 17, 3], [3.5, 17, 3], [-6, 16, 4], [5.5, 19, 4], [0, 21, 5], [-4, 19, 5]], GAP = 6.5;
export const HOOP = 0.42; // rings in the corners: a goal through one counts double
/** Ways to kick it, chosen with a swing before the run-up. pace: speed, wild: how far it strays, wobble: it snakes, lift: extra height on the way. */
export const KICKS = [{ name: 'Curler', note: 'The normal shot', pace: 1, wild: 1, wobble: 0, lift: 1 }, { name: 'Knuckleball', note: 'Snakes about: hard to save, hard to place', pace: 0.92, wild: 1.6, wobble: 0.42, lift: 1 }, { name: 'Chip', note: 'Floats over the wall, but slowly', pace: 0.66, wild: 0.8, wobble: 0, lift: 2.1 }, { name: 'Rocket', note: 'Very fast and straight, a bit wild', pace: 1.35, wild: 1.9, wobble: 0, lift: 0.65 }];
const KICK_POWERS = ['super', 'double', 'reach', 'slow', 'life'];
export const swell = t => 1 - Math.abs(((t * 0.75) % 2) - 1); // power bar: fills, then empties again
export class Penalties extends Contest {
  constructor(o) {
    super(o);
    this.rounds = { short: 3, normal: 5, long: 7 }[o.length] ?? 5;
    this.kick = 0;
    this.ball = { x: 0, y: 0.11, z: 0, vx: 0, vy: 0, vz: 0 };
    this.extras = Array.from({ length: 5 }, (_, i) => ({ id: 'wall' + i, name: '', extra: true, wall: true, index: i, team: 9, side: -1, x: 0, y: 0, z: 0, vx: 0, vz: 0, bot: true, anim: null }));
    for (const p of this.players) { p.marks = []; p.saves = 0; p.style = 0; }
    this.next();
  }
  next() {
    const n = this.players.length, round = Math.floor(this.kick / n);
    if (this.kick % n === 0 && round >= this.rounds) {
      const best = Math.max(...this.players.map(p => p.points)), tied = this.players.filter(p => p.points === best).length > 1;
      if (!tied || round >= this.rounds + 3) return this.finish();
      if (round === this.rounds) this.emit('call', { text: 'Sudden death!' });
    }
    this.round = round + 1;
    this.shooter = this.players[this.kick % n]; this.keeper = this.players[(this.kick + 1) % n];
    this.active = [this.shooter];
    const [sx, away, wall] = SPOTS[round % SPOTS.length], sz = GOAL.z + away; this.spot = { x: sx, z: sz };
    // Unit vector from the ball to the goal centre, and the direction across it.
    const d = Math.hypot(sx, away), fx = -sx / d, fz = -away / d; this.dir = { fx, fz, rx: -fz, rz: fx };
    for (const p of this.players) Object.assign(p, { y: 0, vx: 0, vz: 0, anim: null, prop: null, wear: [], face: undefined });
    Object.assign(this.shooter, { x: sx - fx * 2.6 - this.dir.rx * 0.9, z: sz - fz * 2.6 - this.dir.rz * 0.9, side: 1, face: Math.atan2(fx, -fz), px: 0, py: 0, roll: 0 });
    Object.assign(this.keeper, { x: wall ? -Math.sign(sx) * 0.4 : 0, z: GOAL.z + 0.35, side: -1, wear: ['gloves'], anim: { name: 'keeper', at: this.t, hold: true } }); this.keepX = this.keeper.x;
    this.players.filter(p => p !== this.shooter && p !== this.keeper).forEach((p, i) => Object.assign(p, { x: sx + (sx > 0 ? -1 : 1) * (4.6 + i * 1.1), z: sz + 1.5, side: 1 }));
    // The wall covers the near half of the goal and leaves the far side to the keeper.
    this.wall = wall ? { n: wall, x: sx + fx * GAP + (sx <= 0 ? -1 : 1) * 0.45, z: sz + fz * GAP, half: wall * 0.26 + 0.08, f: GAP / d } : null;
    this.extras.forEach((e, i) => { e.hidden = i >= wall; if (e.hidden) return; const k = (i - (wall - 1) / 2) * 0.52; Object.assign(e, { x: this.wall.x + this.dir.rx * k, z: this.wall.z + this.dir.rz * k, y: 0, face: Math.atan2(-fx, fz), anim: { name: 'wall', at: this.t, hold: true } }); });
    Object.assign(this.ball, { x: sx, y: 0.11, z: sz, vx: 0, vy: 0, vz: 0 });
    this.hoops = round >= 1 ? (round % 2 ? [[-1, 1]] : [[1, 1], [-1, 0]]).map(([a, b]) => ({ x: a * (sx > 0 ? -1 : 1) * (GOAL.w - 0.55), y: b ? GOAL.h - 0.55 : 0.55 })) : [];
    this.orb = this.powers && round >= 1 && this.rng() < 0.75 ? { what: pick(this.rng, KICK_POWERS), x: (this.rng() * 2 - 1) * 2.6, y: 0.7 + this.rng() * 1.2, z: GOAL.z + 0.1, k: 0.62, t: this.t } : null; this.styled = -9; // a goal through it gives what is inside, for the next turn
    this.wind = round >= 2 ? Math.round((this.rng() * 2 - 1) * Math.min(2.6, 0.9 + round * 0.4) * 10) / 10 : 0; // pushes the ball sideways; the dots do not know about it
    this.scramble = null; this.dive = null; this.shot = null; this.outcome = null; this.charge = null; this.cue = null; this.jumpAt = null;
    this.go('aim');
    this.emit('ready', { id: this.shooter.id });
  }
  task(id) {
    if (this.state === 'rebound') return id === this.shooter.id ? { title: 'Loose ball! Tap!', hint: 'Be faster than the keeper.', act: true } : id === this.keeper.id ? { title: 'Grab it! Tap!', hint: 'Be faster than the shooter.', act: true } : { title: 'Loose ball!', hint: '' };
    if (id === this.shooter?.id) return this.state === 'aim' ? { title: 'Point, hold, let go', hint: 'Point your phone at the goal. Hold the screen for power and let go to shoot. Tilt your wrist to curl it. Swing for another kind of shot: now ' + KICKS[this.shooter.style].name + '.', act: true, mode: 'aim', power: true } : { title: 'Shot taken', hint: '' };
    if (id === this.keeper?.id) return { title: 'You are in goal', hint: 'When the ball is kicked, swing left or right to dive. Up = high, down = low.', act: false };
    return { title: 'Watching', hint: `${this.shooter?.name} to shoot.` };
  }
  /** What the shooter is lining up right now. */
  get target() { const p = this.shooter; return { x: (p.px ?? 0) * 4, y: clamp(1.15 + (p.py ?? 0) * 1.7, 0.15, 2.9), curl: Math.abs(p.roll ?? 0) < 0.12 ? 0 : (p.roll ?? 0) * 3.2 }; }
  get power() { return this.charge === null ? 0 : swell(this.t - this.charge); }
  path(to, power, f) { const a = this.spot, bend = 4 * f * (1 - f), arc = (0.25 + to.y * 0.42 + (1 - power) * 0.9) * (this.wall ? 1.15 : 0.6) * (to.lift ?? KICKS[this.shooter.style].lift); return { x: a.x + (to.x - a.x) * f - this.dir.rx * to.curl * bend * 0.62, y: 0.11 + (to.y - 0.11) * f + arc * bend, z: a.z + (GOAL.z - a.z) * f - this.dir.rz * to.curl * bend * 0.62 }; }
  /** How far the wind has moved the ball after a share f of its way. */
  gale(f) { return this.wind * 0.42 * f * f; }
  blocked(to, power, lift = 0) { const w = this.wall; if (!w) return false; const q = this.path(to, power, w.f), off = Math.abs((q.x - w.x) * this.dir.rx + (q.z - w.z) * this.dir.rz); return off < w.half && q.y < 1.88 + lift && q.y > lift - 0.05; }
  /** After a spilled save the first tap wins the ball. */
  tap(id) {
    if (this.state !== 'rebound' || this.stateT < 0.25 || this.scramble) return; const s = this.shooter, k = this.keeper, p = id === s.id ? s : id === k.id ? k : null; if (!p) return;
    if (this.stateT - p.lag < 0.15) return; const goal = p === s && this.rng() < 0.85; this.scramble = p.id; this.act(p, p === s ? 'kick' : 'block'); const b = this.ball; b.vx = p === s ? (b.x > 0 ? -3 : 3) : 0; b.vy = p === s ? 3 : 1; b.vz = p === s ? -9 : 3; this.again = true; this.finishKick(goal ? 'goal' : p === s ? 'wide' : 'save');
  }
  hold(id, on) {
    if (on && this.state === 'rebound') return this.tap(id);
    if (id !== this.shooter.id || this.state !== 'aim' || this.stateT < 0.6) return;
    if (on) this.charge ??= this.t; else if (this.charge !== null) this.shoot(this.target, Math.max(0.12, this.power));
  }
  shoot(to, power) {
    const p = this.shooter, k = KICKS[p.style], wild = (0.12 + Math.max(0, power - 0.85) * 3.2) * k.wild; this.shot = { to: { x: to.x + this.gauss() * wild, y: Math.max(0.12, to.y + this.gauss() * wild * 0.6), curl: to.curl, lift: k.lift }, power, k, seed: this.rng() * 6 }; this.charge = null;
    this.go('runup'); this.kickAt = this.t + 0.6; this.from = { x: p.x, z: p.z }; this.act(p, 'kick', this.kickAt);
    if (this.keeper.bot) { const read = this.rng() < (k.wobble ? 0.24 : 0.42) / this.level; this.botDive = { late: 0.1 + this.rng() * 0.16, x: read ? this.shot.to.x + this.gauss() * 0.5 : (this.rng() * 2 - 1) * 3, y: read ? this.shot.to.y : this.rng() * 2.2 }; }
  }
  swing(id, s) {
    if (this.state === 'rebound') { this.tap(id); return true; }
    if (id === this.shooter.id && this.state === 'aim' && this.charge === null && this.stateT > 0.5 && this.t - this.styled > 0.6 && s.power > 0.2) { this.styled = this.t; const q = this.shooter; q.style = (q.style + 1) % KICKS.length; this.emit('pick', { id, text: KICKS[q.style].name, note: KICKS[q.style].note }); return true; }
    const p = this.keeper, aim = clamp(+s.aim || 0, -1, 1); if (id !== p.id || this.dive || !(this.state === 'flight' || (this.state === 'runup' && this.t > this.kickAt - 0.2))) return false;
    const x = Math.abs(aim) < 0.2 ? p.x : Math.sign(aim) * (1.5 + 1.5 * Math.abs(aim)); this.leap(x, { over: 0.4, flat: 1.15, under: 2 }[s.kind] ?? 1.1, clamp(+s.ago / 1000 || 0, 0, 0.25) + 0.08 + p.lag); return true;
  }
  leap(x, y, early = 0) { const p = this.keeper, away = x - p.x; this.dive = { t: this.t - Math.min(0.3, early), from: p.x, x: Math.abs(away) < 0.55 ? p.x : clamp(x, -3.3, 3.3), y }; p.anim = { name: Math.abs(away) < 0.55 ? 'block' : 'dive', at: this.t, hold: true, right: away < 0, high: y, reach: Math.min(3, Math.abs(away)) }; }
  step(dt) {
    const b = this.ball, p = this.shooter, k = this.keeper;
    if (this.state === 'aim') {
      const x = this.keepX + Math.sin(this.t * 1.4) * 0.3; k.vx = (x - k.x) / dt; k.x = x;
      if (p.bot && this.stateT > 1.9) { p.style = this.rng() < 0.5 ? 0 : Math.floor(this.rng() * KICKS.length); for (let i = 0; i < 12; i++) { const to = { x: (this.rng() * 2 - 1) * 3.3, y: 0.3 + this.rng() * 1.9, curl: this.wall ? (this.rng() * 2 - 1) * 3 : 0 }, power = 0.55 + this.rng() * 0.35; if (i === 11 || !this.blocked(to, power, 0.2)) { this.shoot(to, power); break; } } }
      else if (this.stateT > 18) this.shoot(this.target, 0.6);
    } else if (this.state === 'runup') {
      const f = clamp(1 - (this.kickAt - this.t) / 0.6, 0, 1), d = this.dir, x = this.from.x + (this.spot.x - d.fx * 0.28 - d.rx * 0.24 - this.from.x) * f, z = this.from.z + (this.spot.z - d.fz * 0.28 - d.rz * 0.24 - this.from.z) * f;
      p.vx = (x - p.x) / dt; p.vz = (z - p.z) / dt; p.x = x; p.z = z; k.vx = 0;
      if (this.t >= this.kickAt) {
        p.vx = p.vz = 0; const s = this.shot, far = Math.hypot(this.spot.x, this.spot.z - GOAL.z);
        this.time = (0.72 - 0.3 * s.power) * (far / 12) ** 0.6 * Math.sqrt(this.level) * (k.bot ? 1.05 : 1.7) / s.k.pace * (spend(this, k, 'slow') ? 1.5 : 1); this.rocket = spend(this, p, 'super'); this.start = this.t; this.arrive = this.t + this.time; this.jumpAt = this.t; this.hop = this.rng() < 0.6 ? 0.42 : 0;
        this.go('flight'); this.cue = { id: k.id, at: this.arrive - 0.25 };
        this.emit('hit', { id: p.id, shot: this.rocket ? 'thunder shot' : p.style ? s.k.name.toLowerCase() : Math.abs(s.to.curl) > 0.6 ? 'curler' : s.to.y < 0.5 ? 'ground shot' : s.to.y > 1.8 ? 'top corner shot' : 'driven shot', kmh: Math.round(62 + 55 * s.power), quality: 1, big: s.power > 0.75, x: b.x, y: 0.2, z: b.z });
        this.emit('turn', { id: k.id, inSec: 0.1 });
      }
    } else if (this.state === 'flight') {
      const f = clamp((this.t - this.start) / this.time, 0, 1), o = { x: b.x, y: b.y, z: b.z }, q = this.path(this.shot.to, this.shot.power, f); q.x += this.gale(f) + Math.sin(f * 15 + this.shot.seed) * this.shot.k.wobble * f * (1 - f) * 3.2; Object.assign(b, q); b.vx = (b.x - o.x) / dt; b.vy = (b.y - o.y) / dt; b.vz = (b.z - o.z) / dt;
      if (this.wall && !this.shot.past && f >= this.wall.f) { this.shot.past = true; if (this.blocked(this.shot.to, this.shot.power, this.lift())) return this.decide('wall'); }
      if (k.bot && this.botDive && this.t >= this.start + this.botDive.late) { this.leap(this.botDive.x, this.botDive.y); this.botDive = null; }
      if (f >= 1 && (this.dive || k.bot || this.t > this.arrive + Math.min(0.2, k.lag))) this.decide();
    } else if (this.state === 'rebound') {
      b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.11) { b.y = 0.11; b.vy *= -0.5; b.vx *= 0.96; b.vz *= 0.9; } p.vz = -3.4; p.z = Math.max(b.z + 0.9, p.z - 6 * dt); p.x += (b.x + 0.3 - p.x) * Math.min(1, dt * 5);
      for (const [q, base] of [[p, 0.55], [k, 0.68]]) if (q.bot) { q.reactAt ??= base + this.rng() * 0.5 * this.level; if (this.stateT > q.reactAt) this.tap(q.id); } if (this.state === 'rebound' && this.stateT > 1.8) { this.scramble = k.id; this.finishKick('save'); }
    } else if (this.state === 'redo') { b.vy -= G * dt; b.x += b.vx * dt; b.y = Math.max(0.11, b.y + b.vy * dt); b.z += b.vz * dt * 0.5; if (this.stateT > 1.6) this.next(); } else if (this.state === 'result') {
      if (this.outcome === 'goal') { b.vz *= 1 - dt * 5; b.vx *= 1 - dt * 5; }
      b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.11) { b.y = 0.11; b.vy *= -0.5; b.vx *= 0.97; b.vz *= 0.97; }
      if (this.outcome === 'goal') b.z = Math.max(b.z, GOAL.z - 1.7);
      if (this.stateT > 2.7) { this.kick++; this.next(); }
    }
    const y = this.lift(); for (const e of this.extras) if (!e.hidden) e.y = y;
  }
  lift() { if (this.jumpAt === null || !this.hop) return 0; const j = (this.t - this.jumpAt - 0.05) / 0.6; return j > 0 && j < 1 ? this.hop * 4 * j * (1 - j) : 0; }
  decide(why) {
    const b = this.ball, d = this.dive, p = this.shooter, k = this.keeper, wide = Math.abs(b.x) > GOAL.w - 0.05 || b.y > GOAL.h - 0.02;
    const at = d ? d.from + (d.x - d.from) * clamp((this.t - d.t + 0.08) / 0.42, 0, 1) : k.x, low = d ? Math.min(d.from, at) : at, high = d ? Math.max(d.from, at) : at;
    const arm = d && spend(this, k, 'reach') ? 1.15 : 0.5, saved = !why && !wide && !(this.rocket && this.rng() < 0.75) && b.x > low - arm && b.x < high + arm && (d ? Math.abs(b.y - d.y) < 1.1 || Math.abs(b.x - d.from) < 0.4 && b.y < 2 : b.y < 1.9);
    const what = why ?? (wide ? (Math.abs(Math.abs(b.x) - GOAL.w) < 0.12 && b.y < GOAL.h ? 'post' : 'wide') : saved ? 'save' : 'goal'); this.cue = null; this.again = false; p.reactAt = k.reactAt = undefined;
    if (what !== 'goal' && what !== 'save' && spend(this, p, 'life')) { this.emit('saved', { id: p.id }); this.go('redo'); return; }
    if (what === 'save' && this.round > 1 && this.rng() < 0.38) { k.saves++; b.vz = 4.2; b.vx = (this.rng() - 0.5) * 3; b.vy = 2.6; this.go('rebound'); this.emit('rebound', { id: p.id, keeper: k.id }); return; }
    if (saved && what === 'save') k.saves++; this.finishKick(what);
  }
  finishKick(what) {
    const b = this.ball, p = this.shooter, k = this.keeper; this.outcome = what; p.marks.push(what === 'goal'); p.vz = 0; const ring = what === 'goal' && !this.again && this.hoops.some(h => Math.hypot(b.x - h.x, b.y - h.y) < HOOP + 0.06), saved = what === 'save';
    if (what === 'goal') { p.points += (ring ? 2 : 1) + (spend(this, p, 'double') ? 1 : 0); const o = this.orb; if (o && !this.again && Math.hypot(b.x - o.x, b.y - o.y) < 0.62) { this.orb = null; give(this, p, o.what); p.fx = { ...p.fx, [o.what]: this.t + 999 }; } b.vz = -7; p.anim = { name: 'cheer', at: this.t, hold: true }; }
    else { p.anim = { name: 'sad', at: this.t, hold: true }; if (this.again) { /* already kicked */ } else if (saved) { b.vz = 5; b.vx *= 0.4; b.vy = 2.5; } else if (what === 'wall' || what === 'post') { b.vz *= -0.35; b.vx *= -0.3; b.vy = 2; } else b.vz = Math.min(b.vz, -9); }
    this.go('result');
    this.emit('kick', { key: what, ring, again: this.again, id: p.id, keeper: k.id });
  }
  note() { return this.state === 'over' ? '' : this.round > this.rounds ? 'Sudden death' : `Round ${this.round} of ${this.rounds}${this.wall ? `, ${Math.round(Math.hypot(this.spot.x, this.spot.z - GOAL.z))} m with a wall of ${this.wall.n}` : ', no wall'}  |  ${KICKS[this.shooter.style].name}${this.wind ? `  |  Wind ${this.wind < 0 ? '←' : '→'} ${Math.abs(this.wind).toFixed(1)}: aim off` : ''}${this.hoops.length ? '  |  Through a ring: 2 goals' : ''}`; }
  summary() { const k = this.players.reduce((a, p) => p.saves > a.saves ? p : a); return k.saves ? `Best keeper: ${k.name}, ${k.saves} ${k.saves === 1 ? 'save' : 'saves'}` : ''; }
}
