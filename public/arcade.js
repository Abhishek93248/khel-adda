// Four party games: boxing, ten-pin bowling, auto-rickshaw race and Rassa Kashi (tug of war).
// Same rules as solo.js: no DOM, metres and seconds, facing -z is "side +1".
import { Contest, clamp } from './solo.js';

/* ---------- boxing ---------- */
// How long a punch takes to land, what it costs, what it does, and how much a guard lets through.
export const PUNCH = {
  jab: { wait: 0.17, cost: 11, hurt: [5, 6], through: 0.12, rest: 0.26 }, hook: { wait: 0.25, cost: 17, hurt: [8, 9], through: 0.25, rest: 0.42 },
  uppercut: { wait: 0.33, cost: 22, hurt: [10, 12], through: 0.75, rest: 0.55 },
};
export class Boxing extends Contest {
  constructor(o) {
    super(o);
    const n = this.players.length, pairs = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
    if (n === 4) pairs.splice(0, 6, [0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]);
    const times = n === 2 ? { short: 1, normal: 3, long: 5 }[o.length] ?? 3 : o.length === 'long' ? 2 : 1;
    this.card = Array.from({ length: times }, () => pairs).flat(); this.bout = -1; this.length = 45;
    this.stats = { best: 0, by: '' };
    this.next();
  }
  next() {
    this.bout++; if (this.bout >= this.card.length || (this.players.length === 2 && Math.max(...this.players.map(p => p.points)) > this.card.length / 2)) return this.finish();
    const [a, b] = this.card[this.bout].map(i => this.players[i]); this.pair = [a, b]; this.active = [a, b];
    this.players.forEach((p, i) => { Object.assign(p, { vx: 0, vz: 0, y: 0, wear: ['boxing'], health: 100, breath: 100, punch: null, guard: false, stun: 0, rest: 0, lean: 0, thinkAt: 0, holding: false, anim: null }); if (!this.pair.includes(p)) Object.assign(p, { x: i % 2 ? 3.9 : -3.9, z: 1.2 - i * 0.8, side: 1, face: i % 2 ? -1.57 : 1.57, wear: [] }); });
    Object.assign(a, { x: 0, z: 1.7, side: 1 }); Object.assign(b, { x: 0, z: -1.7, side: -1 });
    this.go('ready'); this.emit('call', { text: this.card.length > 1 ? `Round ${this.bout + 1}: ${a.name} v ${b.name}` : `${a.name} v ${b.name}` });
  }
  task(id) {
    const p = this.player(id); if (!this.pair.includes(p)) return { title: 'Ringside', hint: `${this.pair[0].name} against ${this.pair[1].name}.` };
    return { title: 'Fight!', hint: 'Swing down = jab, sideways = hook, up = uppercut. Hold the screen, or hold the phone upright, to block.', mode: 'guard' };
  }
  hold(id, on) { const p = this.player(id); if (p) p.holding = !!on; }
  aim(id, x, y, roll, up) { super.aim(id, x, y, roll); const p = this.player(id); if (p) p.upright = !!up; }
  swing(id, s) {
    const p = this.player(id); if (this.state !== 'fight' || !this.pair.includes(p) || p.punch || p.rest > 0 || p.stun > 0) return false;
    const name = { over: 'jab', flat: 'hook', under: 'uppercut' }[s.kind] ?? 'jab', k = PUNCH[name], tired = clamp(p.breath / k.cost, 0.25, 1), right = name === 'hook' ? (+s.aim || 1) < 0 : name === 'uppercut' || this.rng() < 0.4;
    p.breath = Math.max(0, p.breath - k.cost); p.punch = { name, power: clamp(+s.power || 0, 0, 1) * tired, at: this.t + Math.max(0.05, k.wait - p.lag) }; // a phone's delay comes off the wind-up
    p.guard = false; p.anim = { name: name + (right ? 'R' : 'L'), at: p.punch.at }; this.emit('swing', { id, kind: s.kind, power: s.power }); return true;
  }
  step(dt) {
    const [a, b] = this.pair, gap = a.z - b.z;
    if (this.state === 'ready') { for (const p of this.pair) this.walk(p, 0, p.side * 0.5, dt, 1.2); if (this.stateT > 2.3) { this.go('fight'); this.emit('bell', {}); this.clock = this.length; } return; }
    if (this.state === 'down') { if (this.stateT > 4) this.next(); return; }
    this.clock -= dt;
    for (const p of this.pair) {
      const q = p === a ? b : a; p.vx = p.vz = 0;
      p.stun = Math.max(0, p.stun - dt); p.rest = Math.max(0, p.rest - dt); p.breath = Math.min(100, p.breath + dt * (p.guard ? 11 : 19));
      if (p.bot) this.think(p, q); else p.guard = (p.holding || !!p.upright) && !p.punch && p.stun <= 0;
      p.lean += (clamp(p.px ?? 0, -1, 1) - p.lean) * Math.min(1, dt * 9);
      const want = p.side * (0.5 + (p.stun > 0 ? 0.12 : 0)); p.z += (want - p.z) * Math.min(1, dt * 5);
      if (p.punch && this.t >= p.punch.at) this.land(p, q);
      if (this.state !== 'fight') return;
    }
    if (this.clock <= 0) this.decide(a.health === b.health ? null : a.health > b.health ? a : b, 'points');
  }
  think(p, q) {
    if (this.t < p.thinkAt) return; const sharp = { 1.35: 0.6, 1: 1, 0.72: 1.45 }[this.level] ?? 1; p.thinkAt = this.t + (0.2 + this.rng() * 0.42) / sharp;
    p.px = this.rng() < 0.25 ? this.rng() * 2 - 1 : 0;
    if (q.punch && this.rng() < 0.42 * sharp) { p.guard = true; return; } p.guard = this.rng() < 0.16;
    if (!p.guard && p.breath > 26 && this.rng() < 0.62) this.swing(p.id, { kind: ['over', 'over', 'flat', 'under'][Math.floor(this.rng() * 4)], power: 0.25 + this.rng() * 0.6, aim: this.rng() * 2 - 1 });
  }
  land(p, q) {
    const { name, power } = p.punch, k = PUNCH[name], slipped = name === 'jab' && Math.abs(q.lean) > 0.6; p.punch = null; p.rest = k.rest;
    if (slipped) { this.emit('dodge', { id: q.id, by: p.id }); return; }
    let hurt = 0.82 * (k.hurt[0] + k.hurt[1] * power) * (q.guard ? k.through : 1) * (q.punch && !q.guard ? 1.25 : 1); if (!p.bot && q.bot) hurt *= 1.15; // counter punches count extra
    q.health = Math.max(0, q.health - hurt); const big = !q.guard && hurt > 10.5;
    if (q.guard) q.breath = Math.max(0, q.breath - 8); else { q.stun = big ? 0.34 : 0.16; if (big) q.punch = null; q.anim = { name: 'ouch', at: this.t }; }
    if (hurt > this.stats.best) { this.stats.best = hurt; this.stats.by = p.name; }
    this.emit('punch', { id: p.id, to: q.id, shot: name, blocked: q.guard, big, hurt: Math.round(hurt), x: q.x, y: name === 'uppercut' ? 1.45 : 1.55, z: q.z + q.side * -0.12 });
    if (q.health <= 0) this.decide(p, 'ko');
  }
  decide(won, how) {
    this.go('down'); for (const p of this.pair) { p.punch = null; p.guard = false; p.anim = { name: p === won ? 'cheer' : how === 'ko' ? 'ko' : 'sad', at: this.t, hold: true }; }
    if (won) won.points++; this.emit('round', { id: won?.id, loser: won ? this.pair.find(p => p !== won).id : null, how: won ? how : 'draw' });
  }
  get bars() { return this.pair.map(p => ({ id: p.id, name: p.name, health: p.health, breath: p.breath })); }
  note() { return this.state === 'over' ? '' : `Round ${this.bout + 1} of ${this.card.length}`; }
  summary() { return this.stats.by ? `Hardest punch: ${this.stats.by}` : ''; }
}

/* ---------- ten-pin bowling ---------- */
export const LANE = { length: 13, half: 0.53, ball: 0.115, pin: 0.06, gap: 0.31 };
export const RACK = [0, 1, 2, 3].flatMap(r => Array.from({ length: r + 1 }, (_, i) => ({ x: (i - r / 2) * LANE.gap, z: -LANE.length - r * LANE.gap * 0.866 })));
/** Usual ten-pin scoring for any number of frames; unfinished bonuses count what is known so far. */
export function tenpin(frames, total) {
  const rolls = frames.flat(); let at = 0, sum = 0;
  frames.forEach((f, i) => { const first = f[0] ?? 0, pins = f.reduce((a, b) => a + b, 0); if (i < total - 1) sum += first === 10 ? 10 + (rolls[at + 1] ?? 0) + (rolls[at + 2] ?? 0) : pins === 10 ? 10 + (rolls[at + 2] ?? 0) : pins; else sum += pins; at += f.length; });
  return sum;
}
export class Bowling extends Contest {
  constructor(o) {
    super(o); this.frames = { short: 3, normal: 5, long: 10 }[o.length] ?? 5; this.turn = 0; this.stats = { strikes: {} };
    for (const p of this.players) p.frames = [];
    this.ball = { x: 0, y: LANE.ball, z: 0, vx: 0, vy: 0, vz: 0 }; this.begin();
  }
  begin() {
    const n = this.players.length; if (this.turn >= n * this.frames) return this.finish();
    this.frame = Math.floor(this.turn / n); this.bowler = this.players[this.turn % n]; this.bowler.frames.push([]); this.active = [this.bowler]; this.rack(); this.ready();
    if (this.turn % n === 0) this.emit('call', { text: this.frame === this.frames - 1 ? 'Last frame' : `Frame ${this.frame + 1}` });
  }
  rack() { this.pins = RACK.map(p => ({ ...p, vx: 0, vz: 0, down: false, fall: 0, dir: 0, gone: false })); }
  ready() {
    this.players.forEach((p, i) => { Object.assign(p, { vx: 0, vz: 0, y: 0, anim: null, side: 1, face: undefined }); if (p === this.bowler) Object.assign(p, { x: -0.32, z: 1.9, px: 0, py: 0, roll: 0 }); else Object.assign(p, { x: 2 + (i % 2) * 0.7, z: 2.6 - i * 0.55, face: -0.9 }); });
    Object.assign(this.ball, { x: 0, y: 1, z: 1.6, vx: 0, vy: 0, vz: 0, gutter: false }); this.go('aim'); this.emit('ready', { id: this.bowler.id });
  }
  task(id) { return id === this.bowler?.id ? this.state === 'aim' ? { title: 'Your turn', hint: 'Point to choose your line, then swing the phone up to bowl. Swing it across to curve the ball.', act: true, mode: 'line' } : { title: 'Rolling…', hint: '' } : { title: 'Watching', hint: `${this.bowler?.name} is bowling.` }; }
  get line() { return (this.bowler.px ?? 0) * 0.62; }
  swing(id, s) { if (id !== this.bowler.id || this.state !== 'aim' || this.stateT < 0.7) return false; this.roll(this.line, clamp(+s.power || 0, 0, 1), s.kind === 'flat' ? clamp(+s.aim || 0, -1, 1) : clamp(+s.aim || 0, -1, 1) * 0.35); return true; }
  roll(x, power, spin) { const p = this.bowler; this.throwing = { x: clamp(x + this.gauss() * 0.02, -0.75, 0.75), power, spin }; this.go('throw'); this.letGo = this.t + 0.62; this.act(p, 'roll', this.letGo); this.emit('swing', { id: p.id, kind: 'under', power }); }
  step(dt) {
    const b = this.ball, p = this.bowler;
    if (this.state === 'aim') { if (p.bot && this.stateT > 1.5) { const left = this.pins.filter(q => !q.down), t = left.length === 10 ? (this.rng() < 0.5 ? 0.085 : -0.085) : left.reduce((a, q) => a + q.x, 0) / left.length; this.roll(t + this.gauss() * 0.11 * this.level, 0.4 + this.rng() * 0.5, 0); } else if (this.stateT > 20) this.roll(this.line, 0.5, 0); return; }
    if (this.state === 'throw') { const f = clamp(1 - (this.letGo - this.t) / 0.62, 0, 1); p.vz = f < 0.8 ? -2.1 : 0; p.z += p.vz * dt; b.x = p.x + 0.3; b.z = p.z - 0.2; b.y = 0.5; if (this.t >= this.letGo) { const s = this.throwing; Object.assign(b, { x: s.x * 0.35, y: LANE.ball, z: 0.1 }); b.vz = -(7 + 5 * s.power); const time = (LANE.length) / -b.vz; b.vx = (s.x - b.x) / time - s.spin * 0.55; b.ax = s.spin * 1.1 / time; this.go('flight'); this.emit('roll', { id: p.id, kmh: Math.round(-b.vz * 3.6) }); } return; }
    if (this.state === 'flight') {
      const n = 5, h = dt / n; for (let i = 0; i < n; i++) this.physics(h);
      if (this.stateT > 1 && (b.z < -LANE.length - 2.2 || this.stateT > 5)) { this.settle ??= this.t; if (this.t - this.settle > 1.1) { this.settle = null; this.count(); } }
      return;
    }
    for (const q of this.pins) if (q.down) q.fall = Math.min(1, q.fall + dt * 5);
    if (this.state === 'result' && this.stateT > 1.9) this.after();
  }
  physics(h) {
    const b = this.ball; b.vx += (b.ax ?? 0) * h; b.x += b.vx * h; b.z += b.vz * h;
    if (!b.gutter && Math.abs(b.x) > LANE.half && b.z > -LANE.length - 1.3) { b.gutter = true; b.vx = b.ax = 0; b.x = Math.sign(b.x) * (LANE.half + 0.13); b.y = 0.03; this.emit('gutter', { id: this.bowler.id }); }
    if (b.z < -LANE.length - 1.5) b.y = Math.max(-0.6, b.y - h * 3);
    const live = this.pins.filter(q => !q.gone), knock = q => { if (!q.down) { q.down = true; q.dir = Math.atan2(q.vx, q.vz); this.fell = (this.fell ?? 0) + 1; this.emit('knock', { n: this.fell }); } };
    for (const q of live) {
      if (q.down) { q.fall = Math.min(1, q.fall + h * 5); const v = Math.hypot(q.vx, q.vz), s = Math.max(0, v - 2.4 * h) / (v || 1); q.vx *= s; q.vz *= s; }
      q.x += q.vx * h; q.z += q.vz * h; if (Math.abs(q.x) > 0.75) { q.x = Math.sign(q.x) * 0.75; q.vx *= -0.4; } if (q.z < -LANE.length - 1.7) { q.z = -LANE.length - 1.7; q.vz *= -0.35; }
      if (!b.gutter) { const dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz), r = LANE.ball + LANE.pin; if (d < r && d > 0) { const nx = dx / d, nz = dz / d, rel = (b.vx - q.vx) * nx + (b.vz - q.vz) * nz; if (rel > 0) { const j = 1.7 * rel / (1 / 6.2 + 1 / 1.5); b.vx -= j / 6.2 * nx; b.vz -= j / 6.2 * nz; q.vx += j / 1.5 * nx; q.vz += j / 1.5 * nz; knock(q); } } }
    }
    for (let i = 0; i < live.length; i++) for (let k = i + 1; k < live.length; k++) {
      const p = live[i], q = live[k]; if (!p.down && !q.down) continue; // a falling pin reaches further than a standing one
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), r = p.down && q.down ? 0.1 : 0.128; if (d >= r || d === 0) continue;
      const nx = dx / d, nz = dz / d, rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz; if (rel <= 0.12) continue; const j = 0.8 * rel; p.vx -= j * nx; p.vz -= j * nz; q.vx += j * nx; q.vz += j * nz; knock(p); knock(q);
    }
  }
  count() {
    const p = this.bowler, f = p.frames.at(-1), n = this.pins.filter(q => q.down && !q.gone).length, standing = this.pins.filter(q => !q.gone).length; this.fell = 0; f.push(n); p.points = tenpin(p.frames, this.frames);
    const key = n === 10 && standing === 10 ? 'strike' : n === standing ? 'spare' : n === 0 ? 'none' : 'pins'; if (key === 'strike') this.stats.strikes[p.name] = (this.stats.strikes[p.name] ?? 0) + 1;
    p.anim = { name: key === 'strike' || key === 'spare' ? 'cheer' : n < 3 ? 'sad' : 'clap', at: this.t, hold: true }; this.go('result'); this.emit('pins', { id: p.id, n, key });
  }
  after() {
    const f = this.bowler.frames.at(-1), last = this.frame === this.frames - 1, sum = f.reduce((a, b) => a + b, 0), clear = this.pins.every(q => q.down);
    const more = last ? f.length < 2 || (f.length === 2 && sum >= 10) : f.length < 2 && sum < 10;
    if (!more) { this.turn++; return this.begin(); }
    if (clear) this.rack(); else for (const q of this.pins) if (q.down) q.gone = true;
    this.ready();
  }
  note() { return this.state === 'over' ? '' : `Frame ${this.frame + 1} of ${this.frames}, ball ${this.bowler.frames.at(-1).length + (['aim', 'throw', 'flight'].includes(this.state) ? 1 : 0)}`; }
  summary() { const [n, k] = Object.entries(this.stats.strikes).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Most strikes: ${n}, ${k}` : ''; }
}

/* ---------- auto-rickshaw race ---------- */
export const ROAD = { length: 480, half: 4.4, start: 26 };
export class Rickshaw extends Contest {
  constructor(o) { super(o); this.races = { short: 1, normal: 2, long: 4 }[o.length] ?? 2; this.race = 0; this.stats = { best: null, by: '' }; this.line(); }
  line() {
    this.race++; const n = this.players.length;
    this.players.forEach((p, i) => Object.assign(p, { x: (i - (n - 1) / 2) * 2.1, z: 0, y: 0, vx: 0, vz: 0, dist: 0, speed: 0, steer: 0, chai: 1, boost: 0, spin: 0, time: null, place: null, honk: -9, anim: { name: 'steer', at: this.t, hold: true }, vehicle: 'auto', skill: 0.9 + this.rng() * 0.12, want: null }));
    this.things = []; for (let d = ROAD.start + 14; d < ROAD.length - 18; d += 11 + this.rng() * 5) { const lane = Math.floor(this.rng() * 4), r = this.rng(), kind = r < 0.42 ? 'cow' : r < 0.62 ? 'cone' : r < 0.76 ? 'pothole' : 'cart'; this.things.push({ kind, x: (lane - 1.5) * 2.1 + (this.rng() - 0.5) * 0.6, z: -d, hit: false, vx: kind === 'cow' ? (this.rng() - 0.5) * 0.7 : 0, turn: this.rng() * 6 }); if (this.rng() < 0.4) this.things.push({ kind: 'chai', x: (((lane + 1 + Math.floor(this.rng() * 3)) % 4) - 1.5) * 2.1, z: -d - 4, hit: false, vx: 0, turn: 0 }); }
    this.active = null; this.go('ready'); this.emit('call', { text: this.races > 1 ? `Race ${this.race} of ${this.races}` : 'Meter down!' });
  }
  task(id) { const p = this.player(id); return p.time !== null ? { title: ['1st', '2nd', '3rd', '4th'][p.place - 1], hint: `${p.time.toFixed(1)} s` } : { title: this.state === 'ready' ? 'Get ready' : 'Drive!', hint: 'Tilt left or right to steer. Shake for the horn, which scares cows. Tap to use a chai boost.', mode: 'steer' }; }
  aim(id, x, y, roll) { const p = this.player(id); if (p && !p.bot) p.steer = clamp((Math.abs(roll) > Math.abs(x) ? roll : x) * 1.25, -1, 1); }
  swing(id) { const p = this.player(id); if (!p || this.t - p.honk < 0.6) return false; p.honk = this.t; this.emit('horn', { id }); for (const o of this.things) if (o.kind === 'cow' && !o.hit && p.z - o.z > 0 && p.z - o.z < 30 && Math.abs(o.x - p.x) < 2.6) o.vx = (o.x >= p.x ? 1 : -1) * 4.6; return true; }
  hold(id, on) { const p = this.player(id); if (on && p && this.state === 'race' && p.chai > 0 && p.boost <= 0) { p.chai--; p.boost = 1.7; this.emit('boost', { id }); } }
  jump(id) { this.hold(id, true); }
  step(dt) {
    if (this.state === 'ready') { if (this.stateT > 3) { this.go('race'); this.gun = this.t; this.emit('gun', {}); } return; }
    if (this.state === 'result') { for (const p of this.players) { p.speed *= 1 - dt * 1.2; p.vz = -p.speed; p.z += p.vz * dt; p.vx = 0; } if (this.stateT > 4) this.race >= this.races ? this.finish() : this.line(); return; }
    const lead = Math.max(...this.players.map(p => p.dist)); let done = 0;
    for (const o of this.things) { if (o.kind === 'cow') { o.x += o.vx * dt; if (Math.abs(o.x) > ROAD.half - 0.6 && !o.hit && Math.abs(o.vx) < 1) o.vx *= -1; if (Math.abs(o.x) > ROAD.half + 3) o.vx = 0; } }
    for (const p of this.players) {
      if (p.bot && p.time === null) this.pilot(p, dt);
      p.boost = Math.max(0, p.boost - dt); p.spin = Math.max(0, p.spin - dt);
      const catchUp = 1 + clamp((lead - p.dist - 4) / 90, 0, 0.16), top = p.time !== null ? 3 : (p.spin > 0 ? 5 : 15.5 * (p.bot ? p.skill / Math.sqrt(this.level) ** 0.4 : 1.02) * catchUp + (p.boost > 0 ? 8 : 0));
      p.speed += (top - p.speed) * Math.min(1, dt * (p.boost > 0 ? 3 : 1.3));
      p.vx += (p.steer * 7.2 * clamp(p.speed / 8, 0, 1) - p.vx) * Math.min(1, dt * 7); p.x += p.vx * dt; if (Math.abs(p.x) > ROAD.half - 0.7) { p.x = Math.sign(p.x) * (ROAD.half - 0.7); p.vx = 0; p.speed *= 1 - dt * 0.7; }
      p.dist += p.speed * dt; p.vz = -p.speed; p.z = -p.dist;
      for (const o of this.things) if (!o.hit && Math.abs(o.z - p.z) < 1.25 && Math.abs(o.x - p.x) < (o.kind === 'pothole' ? 0.75 : o.kind === 'chai' ? 1.15 : 1.05)) {
        if (o.kind === 'chai') { o.hit = true; o.at = this.t; p.chai = Math.min(3, p.chai + 1); this.emit('chai', { id: p.id }); continue; }
        if (p.boost > 0 && o.kind !== 'cow' && o.kind !== 'cart') { o.hit = o.kind === 'cone'; o.at = this.t; continue; }
        o.hit = true; o.at = this.t; o.vx = o.kind === 'cow' ? (o.x >= p.x ? 5 : -5) : 0; p.speed *= o.kind === 'pothole' ? 0.6 : 0.35; p.spin = o.kind === 'pothole' ? 0.3 : 0.75; this.emit('crash', { id: p.id, what: o.kind });
      }
      for (const q of this.players) if (q !== p && Math.abs(q.z - p.z) < 1.9 && Math.abs(q.x - p.x) < 1.35) { const s = Math.sign(p.x - q.x) || (p.index < q.index ? 1 : -1); p.x += s * dt * 3; q.x -= s * dt * 3; }
      if (p.dist >= ROAD.length && p.time === null) { p.time = this.t - this.gun; p.place = this.players.filter(q => q.time !== null).length; p.points += this.players.length - p.place + (p.place === 1 ? 1 : 0); if (!this.stats.best || p.time < this.stats.best) { this.stats.best = p.time; this.stats.by = p.name; } this.emit('finish', { id: p.id, place: p.place, time: p.time }); }
      if (p.time !== null) done++;
    }
    if (done === this.players.length || this.t - this.gun > 75) { for (const p of this.players) if (p.time === null) { p.time = this.t - this.gun; p.place = ++done; } this.go('result'); }
  }
  pilot(p) {
    const near = this.things.filter(o => !o.hit && p.z - o.z > 0 && p.z - o.z < 17 * p.skill), bad = x => near.reduce((a, o) => a + (Math.abs(o.x - x) < 1.5 ? (o.kind === 'chai' ? -0.7 : 3 - (p.z - o.z) * 0.06) : 0), 0) + Math.abs(x - p.x) * 0.12 + this.players.reduce((a, q) => a + (q !== p && Math.abs(q.z - p.z) < 3 && Math.abs(q.x - x) < 1.3 ? 0.8 : 0), 0);
    if (p.want === null || this.rng() < 0.12) p.want = [-3.15, -1.05, 1.05, 3.15].reduce((a, x) => bad(x) < bad(a) ? x : a, p.want ?? p.x);
    p.steer = clamp((p.want - p.x) * 0.9, -1, 1); if (p.chai && this.rng() < 0.006 && !near.some(o => Math.abs(o.x - p.x) < 1.6)) this.hold(p.id, true);
    if (near.some(o => o.kind === 'cow' && Math.abs(o.x - p.x) < 1.4 && p.z - o.z < 13) && this.rng() < 0.05) this.swing(p.id);
  }
  note() { return this.state === 'over' ? '' : this.races > 1 ? `Race ${this.race} of ${this.races}` : ''; }
  summary() { return this.stats.best ? `Fastest driver: ${this.stats.by}, ${this.stats.best.toFixed(1)} s` : ''; }
}

/* ---------- Rassa Kashi, tug of war ---------- */
export const ROPE = { win: 1.4 };
export class Tug extends Contest {
  constructor(o) {
    super(o); this.sides = true; this.teams = o.teams.map((t, k) => t.map((q, i) => { const p = this.player(q.id); p.team = k; p.index = i; return p; })); this.players = this.teams.flat();
    this.score = [0, 0]; this.target = { short: 1, normal: 2, long: 3 }[o.length] ?? 2; this.stats = { pulls: {} }; this.line();
  }
  line() {
    this.rope = 0; this.speed = 0; this.beat = 1.15; this.round = this.score[0] + this.score[1] + 1; this.active = null; this.pullAt = [-9, -9];
    for (const p of this.players) Object.assign(p, { y: 0, vx: 0, vz: 0, side: 1, face: p.team ? -1.571 : 1.571, anim: { name: 'tug', at: this.t, hold: true }, pulled: -9, slip: -9, count: 0 }); this.place();
    this.go('ready'); this.emit('call', { text: `Pull ${this.round}` });
  }
  place() { for (const p of this.players) { p.x = (p.team ? 1 : -1) * (1.75 + p.index * 1.25) + this.rope; p.z = p.team ? 0.2 : -0.2; } }
  task() { return this.state === 'pull' ? { title: 'Haisha!', hint: 'Swing towards you every time the ring closes. On the beat pulls hardest.' } : { title: 'Grab the rope', hint: 'Swing on every beat to pull.' }; }
  swing(id, s) {
    const p = this.player(id); if (!p || this.state !== 'pull' || this.t - p.pulled < 0.3) return false; p.pulled = this.t;
    const when = this.t - (p.bot ? 0 : 0.1 + p.lag + clamp(+s.ago / 1000 || 0, 0, 0.25)), late = Math.abs(when - this.lastBeat) < Math.abs(when - this.beatAt), mark = late ? this.lastBeat : this.beatAt, off = Math.abs(when - mark), q = p.used === mark ? 0 : clamp(1.35 - off / (0.15 * this.level), 0, 1), n = this.teams[p.team].length;
    const pull = q > 0.05 ? (0.35 + 0.65 * q) * (0.5 + 0.5 * clamp(+s.power || 0, 0, 1)) : -0.3; p.used = mark; if (q <= 0.05) p.slip = this.t; else { p.count++; this.stats.pulls[p.name] = (this.stats.pulls[p.name] ?? 0) + (q > 0.8 ? 1 : 0); }
    this.speed += (p.team ? 1 : -1) * pull * 0.62 * (n > 1 ? 0.54 : 1); this.pullAt[p.team] = this.t; this.emit('pull', { id, quality: q }); return true;
  }
  step(dt) {
    if (this.state === 'ready') { if (this.stateT > 2.6) { this.go('pull'); this.lastBeat = this.t; this.beatAt = this.t + this.beat; this.emit('bell', {}); this.nextBeat(); } return; }
    if (this.state === 'won') { if (this.stateT > 3.4) Math.max(...this.score) >= this.target ? this.finish() : this.line(); return; }
    this.speed *= 1 - dt * 1.9; this.rope += this.speed * dt; this.place(); for (const p of this.players) p.vx = 0;
    for (const p of this.players) if (p.bot && p.botAt !== null && this.t >= p.botAt) { p.botAt = null; this.swing(p.id, { power: 0.35 + this.rng() * 0.5 }); }
    if (this.t >= this.beatAt) { this.lastBeat = this.beatAt; this.beat = Math.max(0.72, this.beat * 0.985); this.beatAt += this.beat; this.emit('beat', { n: ++this.beats }); this.nextBeat(); }
    if (Math.abs(this.rope) > ROPE.win || this.stateT > 60) { const team = this.rope < 0 ? 0 : 1; this.score[team]++; this.go('won'); this.cue = null; for (const p of this.players) p.anim = { name: p.team === team ? 'cheer' : 'fallen', at: this.t, hold: true }; this.emit('tug', { team, over: this.score[team] >= this.target }); }
  }
  nextBeat() { this.beats ??= 0; this.cue = { id: 'all', at: this.beatAt }; for (const p of this.players) { if (p.bot) p.botAt = this.rng() < 0.1 ? null : this.beatAt + this.gauss() * 0.16 * this.level; else this.emit('turn', { id: p.id, inSec: this.beatAt - this.t }); } }
  finish() { const team = this.score[0] > this.score[1] ? 0 : 1; this.winner = team; this.winners = this.teams[team]; this.go('over'); for (const p of this.players) p.anim = { name: p.team === team ? 'bhangra' : 'sad', at: this.t, hold: true }; this.emit('over', { team, ids: this.winners.map(p => p.id) }); }
  board() { return this.teams.map((t, team) => ({ team, name: t.map(p => p.name).join(' & '), score: this.score[team], active: false })); }
  note() { return this.state === 'over' ? '' : `First to ${this.target}`; }
  summary() { const [n, k] = Object.entries(this.stats.pulls).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Best timing: ${n}, ${k} perfect pulls` : ''; }
}
