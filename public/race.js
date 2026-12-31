// Auto race: rickshaws on a closed circuit with real bends, drifting, nitro, shoving and flying chappals.
// Everyone is tracked by distance along the road (s) and distance to the right of its middle (d).
import { Contest, clamp } from './solo.js';
import { has, spend, give, pick } from './power.js';

export const HALF = 5;
const POINTS = [[0, 0], [0, -55], [6, -100], [42, -122], [84, -108], [92, -74], [64, -56], [58, -34], [84, -18], [118, -30], [146, -8], [138, 32], [98, 46], [56, 34], [30, 46], [8, 36]];
/** The road as evenly spaced points, one per metre: position, direction and how sharply it bends (right is positive). */
export const ROAD = (() => {
  const raw = [], n = POINTS.length;
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => POINTS[(i + k + n) % n]); for (let j = 0; j < 40; j++) { const t = j / 40, f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); raw.push([f(0), f(1)]); } }
  const len = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const length = Math.floor(len.at(-1)), at = []; let k = 0;
  for (let s = 0; s < length; s++) { const want = s * len.at(-1) / length; while (len[k + 1] < want) k++; const f = (want - len[k]) / (len[k + 1] - len[k]), a = raw[k], b = raw[(k + 1) % raw.length]; at.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f }); }
  at.forEach((p, i) => { const a = at[(i - 1 + length) % length], b = at[(i + 1) % length], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; });
  at.map((p, i) => { let sum = 0; for (let j = -3; j <= 3; j++) { const a = at[(i + j - 1 + length) % length], b = at[(i + j + 1 + length) % length]; sum += (a.tx * b.tz - a.tz * b.tx) / 2; } return sum / 7; }).forEach((v, i) => { at[i].bend = v; });
  return { at, length };
})();
const wrap = s => ((s % ROAD.length) + ROAD.length) % ROAD.length;
/** World position, heading and bend at distance s along the road, d metres right of the middle. */
export function place(s, d = 0) {
  s = wrap(s); const i = Math.floor(s), f = s - i, a = ROAD.at[i], b = ROAD.at[(i + 1) % ROAD.length], tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, l = Math.hypot(tx, tz);
  return { x: a.x + (b.x - a.x) * f - tz / l * d, z: a.z + (b.z - a.z) * f + tx / l * d, tx: tx / l, tz: tz / l, bend: a.bend + (b.bend - a.bend) * f, face: Math.atan2(tx, -tz) };
}
export const ITEMS = { chappal: ['Chappal', 'Swing down: it flies at the auto in front'], kela: ['Banana peel', 'Swing down: it drops behind you'], nimbu: ['Nimbu mirchi', 'Swing down: blocks the next hit'], bhopu: ['Mega horn', 'Swing down: blows away everyone near you'] };
const PLACES = ['1st', '2nd', '3rd', '4th'];

export class Rickshaw extends Contest {
  constructor(o) {
    super(o); this.laps = { short: 1, normal: 2, long: 4 }[o.length] ?? 2; this.stats = { best: null, by: '', hits: {} }; this.goal = this.laps * ROAD.length; this.shots = []; const n = this.players.length;
    this.players.forEach((p, i) => Object.assign(p, { s: -2 - (i >> 1) * 4, d: (i % 2 ? 1 : -1) * 1.9, y: 0, vy: 0, shield: 0, fare: null, fares: 0, draft: 0, speed: 0, side2: 0, steer: 0, nitro: 0.35, boost: 0, spin: 0, item: null, slide: 0, time: null, place: i + 1, honk: -9, shove: -9, shoveWay: 1, lapAt: 0, vehicle: 'auto', skill: 0.99 + this.rng() * 0.08, want: 0, anim: { name: 'steer', at: 0, hold: true } }));
    this.things = []; const L = ROAD.length, add = (kind, s, d, more) => this.things.push({ kind, s, d, vd: 0, off: -9, turn: this.rng() * 6, ...more });
    for (let s = 34; s < L - 14; s += 13 + this.rng() * 5) {
      const lane = (Math.floor(this.rng() * 4) - 1.5) * 2.2, r = this.rng(), bend = Math.abs(place(s).bend);
      add(r < 0.24 ? 'cow' : r < 0.44 ? 'cone' : r < 0.58 ? 'pothole' : r < 0.7 ? 'cart' : 'chai', s, lane, { vd: r < 0.24 ? (this.rng() - 0.5) * 0.9 : 0 });
      if (this.rng() < 0.5) add('chai', s + 5, (Math.floor(this.rng() * 4) - 1.5) * 2.2); if (this.rng() < 0.22 && bend < 0.02) add('pad', s + 7, (this.rng() - 0.5) * 5);
    }
    for (const f of [0.14, 0.4, 0.63, 0.86]) for (const d of [-3, 0, 3]) add('box', f * L, d); for (const f of [0.3, 0.55, 0.93]) add('breaker', f * L, 0);
    for (const [f, d, v] of [[0.2, 2.3, 7], [0.47, -2.3, 8], [0.75, 2.3, 6.5]]) add('bus', f * L, d, { v }); // buses drive along, slower than you
    for (const [f, d] of [[0.09, 3.7], [0.34, -3.7], [0.6, 3.7], [0.82, -3.7]]) add('rider', f * L, d, { to: wrap(f * L + 105), td: -d * 0.55 });
    for (const p of this.players) this.put(p, 0.001); this.go('ready'); this.emit('call', { text: `${this.laps} ${this.laps === 1 ? 'lap' : 'laps'}. Meter down!` });
  }
  task(id) {
    const p = this.player(id); if (p.time !== null) return { title: PLACES[p.place - 1], hint: `${p.time.toFixed(1)} s` };
    return { title: this.state === 'ready' ? 'Get ready' : p.item ? `${ITEMS[p.item][0]}!` : p.fare ? 'Drop your passenger' : 'Drive!', hint: p.item ? `${ITEMS[p.item][1]}.` : p.fare ? 'Drive through the glowing ring ahead for full nitro.' : 'Tilt to steer. Tap for nitro. Swing sideways to shove. Steer hard in bends to drift.', mode: 'free', spring: true };
  }
  get steers() { return true; } // leaning the phone steers, not where it points
  aim(id, x, y, roll = 0) { const p = this.player(id); if (!p || p.bot || this.t < (p.busy ?? 0)) return; const v = Math.abs(roll) > Math.abs(x) ? roll : x, soft = Math.abs(v) < 0.08 ? 0 : v; p.wish = clamp(soft * 1.35, -1, 1) * (has(this, p, 'confuse') ? -1 : 1); }
  tap(id) { const p = this.player(id); if (!p || this.state !== 'race' || p.time !== null || p.boost > 0 || p.nitro < 0.25) return; p.boost = 0.7 + p.nitro * 1.9; p.nitro = 0; this.emit('boost', { id }); }
  jump(id) { this.tap(id); }
  swing(id, s) {
    const p = this.player(id); if (!p || this.state !== 'race' || p.time !== null || p.spin > 0) return false; p.busy = this.t + 0.35; // the swing itself must not steer
    if (s.kind !== 'flat' && p.item) { this.use(p); return true; }
    if (s.kind !== 'flat') { if (this.t - p.honk < 0.6) return false; p.honk = this.t; this.emit('horn', { id }); for (const o of this.things) if (o.kind === 'cow' && this.ahead(p, o.s) > 0 && this.ahead(p, o.s) < 30 && Math.abs(o.d - p.d) < 2.6) o.vd = (o.d >= p.d ? 1 : -1) * 4.8; return true; }
    if (this.t - p.shove < 0.8) return false; let way = +s.aim < 0 ? -1 : 1; const near = this.players.filter(q => q !== p && q.time === null && Math.abs(q.s - p.s) < 3 && Math.abs(q.d - p.d) < 3.6 && Math.abs(q.d - p.d) > 0.4); if (near.length && near.every(q => (q.d - p.d) * way < 0)) way = -way; /* only one side has anybody to shove */ p.shove = this.t; p.shoveWay = way; p.side2 += way * 3.4; let got = null;
    for (const q of this.players) if (q !== p && q.time === null && Math.abs(q.s - p.s) < 3 && (q.d - p.d) * way > -0.4 && (q.d - p.d) * way < 3.6 && this.hurt(q)) { q.side2 += way * (8 + 5 * clamp(+s.power || 0, 0, 1)); q.speed *= 0.72; q.spin = 0.55; got = q; this.score2(p); this.emit('bash', { id, to: q.id, how: 'shove' }); }
    if (!got) this.emit('swing', { id, kind: 'flat', power: s.power }); return true;
  }
  use(p) {
    const what = p.item; p.item = null; this.emit('throw', { id: p.id, what });
    if (what === 'chappal') this.shots.push({ from: p, s: p.s + 1.5, d: p.d, v: p.speed + 17, t: this.t });
    else if (what === 'kela') this.things.push({ kind: 'peel', s: p.s - 2.6, d: p.d, vd: 0, off: -9, turn: this.rng() * 6, from: p.id });
    else if (what === 'nimbu') p.shield = 12;
    else for (const q of this.players) if (q !== p && q.time === null && Math.abs(q.s - p.s) < 13 && this.hurt(q, p, 'bhopu')) { q.spin = 0.9; q.speed *= 0.62; q.side2 += (q.d >= p.d ? 1 : -1) * 9; this.score2(p); this.emit('bash', { id: p.id, to: q.id, how: 'bhopu' }); }
  }
  /** False when a lemon-and-chilli charm takes the hit instead. */
  hurt(q) { if (has(this, q, 'ghost') || spend(this, q, 'shield')) return false; if (q.shield <= 0) return true; q.shield = 0; this.emit('shielded', { id: q.id }); return false; }
  score2(p) { this.stats.hits[p.name] = (this.stats.hits[p.name] ?? 0) + 1; }
  /** Metres from player p forward to a point on the lap. */
  ahead(p, s) { const g = wrap(s - p.s); return g > ROAD.length / 2 ? g - ROAD.length : g; }
  put(p, dt) { const w = place(p.s, p.d), ox = p.x, oz = p.z; p.x = w.x; p.z = w.z; p.road = w; p.vx = (p.x - ox) / dt; p.vz = (p.z - oz) / dt; p.face = w.face; }
  step(dt) {
    if (this.state === 'race') for (const o of this.things) if (o.kind === 'bus') o.s = wrap(o.s + o.v * dt);
    for (const o of this.things) if (o.kind === 'cow') { o.d += o.vd * dt; if (Math.abs(o.d) > HALF - 0.5 && Math.abs(o.vd) < 2) o.vd *= -1; if (Math.abs(o.d) > HALF + 2.5) { o.vd = 0; if (this.t - o.off > 8) { o.vd = -Math.sign(o.d) * 0.7; } } }
    if (this.state === 'ready') { if (this.stateT > 3.2) { this.go('race'); this.gun = this.t; this.emit('gun', {}); } return; }
    if (this.state === 'result') { for (const p of this.players) { p.speed *= 1 - dt * 1.1; p.s += p.speed * dt; this.put(p, dt); } if (this.stateT > 3.5) this.finish(); return; }
    const lead = Math.max(...this.players.map(p => p.s));
    for (const p of this.players) {
      const w = place(p.s); if (p.bot || p.time !== null) this.pilot(p, dt, w); else p.steer += ((p.wish ?? 0) - p.steer) * Math.min(1, dt * 14);
      p.boost = Math.max(0, p.boost - dt); p.spin = Math.max(0, p.spin - dt); p.shield = Math.max(0, p.shield - dt);
      const tow = this.players.some(q => q !== p && q.s - p.s > 2.6 && q.s - p.s < 13 && Math.abs(q.d - p.d) < 1.2); p.draft = clamp(p.draft + (tow ? dt : -dt * 2.5), 0, 1); if (tow && p.speed > 10) p.nitro = Math.min(1, p.nitro + dt * 0.1); // tucked in behind somebody there is less wind
      const back = clamp((lead - p.s - 5) / 110, 0, 0.2) * (p.bot ? 0.6 : 1), top = p.time !== null ? 9 : (p.spin > 0 ? 6 : 17 * (p.bot ? p.skill / this.level ** 0.22 : 1.02) * (1 + back) + p.draft * 2.2 + (p.boost > 0 ? 9 : 0) + (has(this, p, 'speed') ? 4 : 0)) * (has(this, p, 'freeze') ? 0.3 : 1);
      const rough = Math.abs(p.d) > HALF - 0.9; p.speed += (top * (rough ? 0.68 : 1) - p.speed) * Math.min(1, dt * (p.boost > 0 ? 3.2 : p.speed > top ? 1.6 : 1.1));
      // In a bend the auto is thrown outwards; steering into the bend holds it, and steering hard makes it slide and earns nitro.
      const push = -w.bend * p.speed * p.speed * 0.42, into = Math.sign(w.bend) * p.steer, sliding = Math.abs(w.bend) > 0.018 && into > 0.55 && p.speed > 11 && p.y === 0;
      p.slide += ((sliding ? Math.sign(w.bend) : 0) - p.slide) * Math.min(1, dt * 7); if (sliding) { p.nitro = Math.min(1, p.nitro + dt * 0.34); p.long = (p.long ?? 0) + dt; if (!p.slid) { p.slid = true; this.emit('drift', { id: p.id }); } } else { if (p.slid && p.long > 0.8 && p.boost <= 0) { p.boost = Math.min(1.1, 0.35 + p.long * 0.3); this.emit('turbo', { id: p.id }); } p.slid = false; p.long = 0; } // a long slide ends in a burst of speed
      const want = p.spin > 0 ? 0 : p.steer * 9 * clamp(p.speed / 9, 0, 1); p.side2 += (want + push - p.side2) * Math.min(1, dt * (p.spin > 0 ? 2.2 : 6)); p.d += p.side2 * dt;
      if (Math.abs(p.d) > HALF - 0.55) { const hard = Math.abs(p.side2) > 6 && !p.scraped; p.d = Math.sign(p.d) * (HALF - 0.55); p.side2 *= -0.25; p.speed *= 1 - dt * 0.9; if (hard) { p.scraped = this.t; p.speed *= 0.8; this.emit('crash', { id: p.id, what: 'wall' }); } } else if (p.scraped && this.t - p.scraped > 0.8) p.scraped = 0;
      p.y += p.vy * dt; if (p.y > 0) p.vy -= 13 * dt; else { if (p.vy < -2.5) this.emit('thump', { id: p.id }); p.y = 0; p.vy = 0; }
      const was = p.s; p.s += p.speed * dt; this.put(p, dt); if (p.time === null) this.meet(p, was);
      for (const q of this.players) if (q !== p && Math.abs(q.s - p.s) < 2.1 && Math.abs(q.d - p.d) < 1.4 && Math.abs(q.y - p.y) < 0.8) {
        if (p.boost > 0 && q.s > p.s && q.boost <= 0 && q.spin <= 0 && q.time === null && this.hurt(q)) { q.spin = 1; q.speed *= 0.7; q.side2 += (q.d >= p.d ? 1 : -1) * 7; this.score2(p); this.emit('bash', { id: p.id, to: q.id, how: 'ram' }); }
        const k = Math.sign(p.d - q.d) || (p.index < q.index ? 1 : -1); p.d += k * dt * 3.4; q.d -= k * dt * 3.4;
      }
      const lap = Math.floor(p.s / ROAD.length); if (lap > p.lapAt && p.time === null) { p.lapAt = lap; if (lap < this.laps) this.emit('lap', { id: p.id, n: lap + 1, last: lap === this.laps - 1 }); }
      if (p.s >= this.goal && p.time === null) { p.time = this.t - this.gun; p.place = this.players.filter(q => q.time !== null).length; p.points = this.players.length - p.place + 1; if (!this.stats.best || p.time < this.stats.best) { this.stats.best = p.time; this.stats.by = p.name; } this.emit('finish', { id: p.id, place: p.place, time: p.time }); }
    }
    for (const a of this.shots) { a.s += a.v * dt; const to = this.players.filter(q => q !== a.from && q.time === null && q.s > a.s - 1 && q.s - a.s < 45).sort((x, y) => x.s - y.s)[0]; if (to) a.d += clamp(to.d - a.d, -1, 1) * dt * 7; a.at = place(a.s, a.d);
      const hit = this.players.find(q => q !== a.from && q.time === null && Math.abs(q.s - a.s) < 1.5 && Math.abs(q.d - a.d) < 1.2); if (hit) { a.done = true; if (!this.hurt(hit)) continue; if (hit.boost <= 0) { hit.spin = 1.15; hit.speed *= 0.4; } this.score2(a.from); this.emit('bash', { id: a.from.id, to: hit.id, how: 'chappal' }); } if (this.t - a.t > 3.5) a.done = true; }
    this.shots = this.shots.filter(a => !a.done);
    const order = [...this.players].sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9) || b.s - a.s); order.forEach((p, i) => { if (p.time === null && p.place !== i + 1) { p.place = i + 1; this.moved = true; } }); if (this.moved && this.t - (this.movedAt ?? 0) > 0.4) { this.moved = false; this.movedAt = this.t; this.emit('places', {}); }
    const left = this.players.filter(p => p.time === null), people = left.filter(p => !p.bot); // once every person is home there is no need to wait for the computers
    if (!left.length || (!people.length && this.players.some(p => !p.bot)) || this.t - this.gun > this.laps * 70 + 20) { left.sort((a, b) => b.s - a.s).forEach(p => { p.place = this.players.filter(q => q.time !== null).length + 1; p.time = this.t - this.gun; p.points = this.players.length - p.place + 1; }); this.go('result'); this.emit('places', {}); }
  }
  meet(p, was) {
    if (p.fare && p.s >= p.fare.to) { const ok = Math.abs(p.d - p.fare.d) < 2; p.fare = null; if (ok) { p.fares++; p.nitro = 1; p.boost = Math.max(p.boost, 0.9); this.emit('paid', { id: p.id }); } else this.emit('unpaid', { id: p.id }); }
    if (this.things.some(o => o.eaten)) this.things = this.things.filter(o => !o.eaten);
    for (const o of this.things) {
      const g = this.ahead({ s: was }, o.s); if (o.kind === 'bus' && p.y < 1.6 && Math.abs(g) < 4 && Math.abs(o.d - p.d) < 1.75 && this.t - o.off > 1.2) { o.off = this.t; const behind = g > 0; if (behind) { p.speed *= 0.45; p.spin = 0.5; } p.side2 += (p.d >= o.d ? 1 : -1) * 7; if (this.hurt(p)) this.emit('crash', { id: p.id, what: 'bus' }); continue; } if (o.kind === 'bus' || g < -1.2 || g > p.s - was + 1.1 || this.t - o.off < (o.kind === 'chai' || o.kind === 'box' ? 7 : o.kind === 'bus' ? 1.2 : 4)) continue;
      if (o.kind === 'breaker') { if (p.y === 0 && g <= 0.6 && this.t - (p.bumped ?? -9) > 1) { p.bumped = this.t; p.vy = p.boost > 0 ? 6.5 : 4.2; p.y = 0.01; this.emit('hop', { id: p.id }); } continue; }
      if (Math.abs(o.d - p.d) > ({ pothole: 0.8, chai: 1.3, box: 1.4, pad: 1.5, rider: 1.9, peel: 0.9 }[o.kind] ?? 1.15)) continue;
      if (o.kind === 'pad') { if (p.boost < 0.5 && p.y < 0.3) { p.boost = Math.max(p.boost, 1); this.emit('boost', { id: p.id }); } continue; }
      if (o.kind === 'chai') { o.off = this.t; p.nitro = Math.min(1, p.nitro + 0.4); this.emit('chai', { id: p.id }); continue; }
      if (o.kind === 'box') { o.off = this.t; if (this.powers && this.rng() < 0.38) give(this, p, pick(this.rng, p.place === 1 ? ['shield', 'ghost', 'speed'] : ['speed', 'shield', 'ghost', 'freeze', 'confuse'])); else if (!p.item) { const first = p.place === 1, r = this.rng(); p.item = first ? (r < 0.5 ? 'kela' : r < 0.85 ? 'nimbu' : 'bhopu') : r < 0.5 ? 'chappal' : r < 0.72 ? 'bhopu' : r < 0.88 ? 'nimbu' : 'kela'; this.emit('item', { id: p.id, what: p.item }); } continue; }
      if (o.kind === 'rider') { if (!p.fare) { o.off = this.t; p.fare = { to: p.s + this.ahead(p, o.to), d: o.td }; this.emit('fare', { id: p.id }); } continue; }
      if (o.kind === 'peel') { if (p.y > 0.35 || (o.from === p.id && this.t - (o.made ??= this.t) < 1.2)) continue; o.eaten = true; if (this.hurt(p)) { p.spin = 1; p.speed *= 0.5; this.emit('crash', { id: p.id, what: 'peel' }); } continue; }
      if (p.y > 0.35 || has(this, p, 'ghost')) continue; // jumped over it, or went right through
      if (p.boost > 0 && (o.kind === 'cone' || o.kind === 'pothole')) { if (o.kind === 'cone') o.off = this.t; continue; }
      o.off = this.t; if (!this.hurt(p)) continue; if (o.kind === 'cow') o.vd = (o.d >= p.d ? 1 : -1) * 5; p.speed *= o.kind === 'pothole' ? 0.68 : 0.42; p.spin = o.kind === 'pothole' ? 0.2 : 0.6; this.emit('crash', { id: p.id, what: o.kind });
    }
  }
  pilot(p, dt, w) {
    const look = 7 + p.speed * 0.8, near = this.things.filter(o => { const g = this.ahead(p, o.s); return g > 0 && g < look && this.t - o.off > 4; }), bad = d => (p.fare && p.fare.to - p.s < 30 ? Math.abs(p.fare.d - d) * 0.5 : 0) + near.reduce((a, o) => a + (Math.abs(o.d - d) < 1.6 ? (['chai', 'box', 'pad', 'rider'].includes(o.kind) ? -0.8 : o.kind === 'breaker' ? 0 : 3) : 0), 0) + Math.abs(d - p.d) * 0.15 + Math.abs(d) * 0.05 - d * Math.sign(w.bend) * Math.min(1, Math.abs(w.bend) * 20) * 0.12;
    if (this.rng() < dt * 5) p.want = [-3.3, -1.1, 1.1, 3.3].reduce((a, d) => bad(d) < bad(a) - 0.1 ? d : a, p.want); const push = -w.bend * p.speed * p.speed * 0.42;
    p.steer += (clamp((p.want - p.d) * 0.55 - push / 9, -1, 1) - p.steer) * Math.min(1, dt * 9); if (p.time !== null) return;
    if (p.nitro > 0.55 && Math.abs(w.bend) < 0.012 && this.rng() < dt * 0.9) this.tap(p.id); if (near.some(o => o.kind === 'cow' && Math.abs(o.d - p.d) < 1.5) && this.rng() < dt * 1.5) this.swing(p.id, { kind: 'under' });
    const next = this.players.find(q => q !== p && Math.abs(q.s - p.s) < 2.4 && Math.abs(q.d - p.d) < 3); if (next && this.rng() < dt * 0.7 / this.level) this.swing(p.id, { kind: 'flat', aim: Math.sign(next.d - p.d), power: 0.5 });
    const useful = { chappal: q => q.s - p.s > 3 && q.s - p.s < 35, kela: q => p.s - q.s > 3 && p.s - q.s < 25, nimbu: () => true, bhopu: q => Math.abs(q.s - p.s) < 11 }[p.item];
    if (p.item && this.rng() < dt * 0.5 && this.players.some(q => q !== p && useful(q))) this.swing(p.id, { kind: 'over', power: 0.6 });
  }
  board() { return this.players.map(p => ({ team: p.index, name: p.name, score: this.state === 'ready' ? '–' : PLACES[p.place - 1], active: false })); }
  note() { return ''; }
  panel(p) { return { text: `${PLACES[p.place - 1]}  Lap ${clamp(Math.floor(p.s / ROAD.length) + 1, 1, this.laps)}/${this.laps}`, bar: p.boost > 0 ? 1 : p.nitro, hot: p.nitro >= 0.25 || p.boost > 0, label: p.item ? `${ITEMS[p.item][0]}: swing down!` : p.fare ? `Passenger: ${Math.max(0, Math.round(p.fare.to - p.s))} m to go` : p.shield > 0 ? 'Nimbu mirchi protects you' : p.draft > 0.6 && p.boost <= 0 ? 'In the slipstream' : p.boost > 0 ? 'NITRO!' : p.nitro >= 0.25 ? 'Nitro ready: tap!' : 'Nitro: drift or grab chai' }; }
  summary() { const [n, k] = Object.entries(this.stats.hits).sort((a, b) => b[1] - a[1])[0] ?? []; return `Fastest: ${this.stats.by}, ${this.stats.best?.toFixed(1)} s${k ? `\nMost hits on others: ${n}, ${k}` : ''}${(q => q.fares ? `\nBest auto service: ${q.name}, ${q.fares} ${q.fares === 1 ? 'passenger' : 'passengers'}` : '')([...this.players].sort((a, b) => b.fares - a.fares)[0])}`; }
}
