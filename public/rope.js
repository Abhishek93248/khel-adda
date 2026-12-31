// Rassa Kashi: everyone holds one end of a knotted rope over a pit of mud. Pull on the drum beat. Whoever is dragged
// into the mud is out; the rest take new places and go on until one is left.
import { Contest, clamp } from './solo.js';
import { has, spend, give, pick } from './power.js';

export const PIT = { r: 1.55, stand: 3.75, slide: 2.05 }; // radius of the mud, where people stand, how far they can be dragged
const GOOD = { perfect: 0.12, good: 0.26, weak: 0.42 };
const ROUNDS = [
  { name: 'Pehla dum', text: 'Pull when the ring closes', beat: 1.3 }, { name: 'Ruko!', text: 'Red hand: do not pull', beat: 1.2, stop: 0.2 }, { name: 'Gaay aa gayi', text: 'The cow helps whoever is losing', beat: 1.2, stop: 0.12, cow: true },
  { name: 'Baarish', text: 'Slippery! Dig in or slide', beat: 1.15, stop: 0.12, rain: true }, { name: 'Tez dhol', text: 'The drum gets faster and faster', beat: 1.05, stop: 0.15, fast: true, cow: true },
];
const ORBS = ['super', 'shield', 'freeze', 'magnet', 'life'];
export class Rope extends Contest {
  constructor(o) {
    super(o); this.facing = true; const list = { short: [0, 1, 2], normal: [0, 1, 2, 3, 4], long: [0, 1, 2, 3, 4, 2, 4] }[o.length] ?? [0, 1, 2, 3, 4];
    this.rounds = list.map(i => ROUNDS[i]); this.round = -1; this.knot = { x: 0, z: 0, vx: 0, vz: 0 }; this.beats = []; this.cow = null; this.orb = null; this.stats = { perfect: {} };
    for (const p of this.players) Object.assign(p, { stam: 1, chain: 0, held: null, slack: -9, slackAt: -9, trip: 0, heave: -9, force: 0, out: false, grade: null, gradeAt: -9, wins: 0, dx: 1, dz: 0, beatAt: -1, saved: -9 }); this.next();
  }
  get now() { return this.rounds[this.round]; }
  get alive() { return this.players.filter(p => !p.out); }
  next() {
    if (++this.round >= this.rounds.length) return this.finish(); for (const p of this.players) Object.assign(p, { out: false, stam: 1, chain: 0, trip: 0, y: 0, vx: 0, vz: 0, grade: null, force: 0, saved: -9 });
    this.cow = null; this.cowAt = 9 + this.rng() * 4; this.orb = null; this.orbAt = 5; this.fights = 0; this.places(true); this.go('ready'); this.emit('ready', {}); this.emit('call', { text: this.now.name });
  }
  /** Spreads everyone who is left evenly round the pit. Two face each other across the screen. */
  places(jump) {
    const on = this.alive, n = on.length; on.forEach((p, i) => { const a = n === 2 ? Math.PI * (1 - i) : n === 3 ? Math.PI * (0.5 + 2 / 3 * (i + 1)) : Math.PI * (0.25 + i / 2); p.dx = Math.cos(a); p.dz = Math.sin(a) * (n === 2 ? 0 : 1); p.held = null; });
    Object.assign(this.knot, { x: 0, z: 0, vx: 0, vz: 0 }); this.beats = []; if (jump) for (const p of on) Object.assign(p, { x: p.dx * PIT.stand, z: p.dz * PIT.stand, face: Math.atan2(-p.dx, p.dz), anim: { name: 'grip', at: this.t, hold: true } });
  }
  /** How far this player has pulled the knot over (minus: is being dragged). */
  lead(p) { return this.knot.x * p.dx + this.knot.z * p.dz; }
  braced(p) { return p.held !== null && this.t - p.held > (p.bot ? 0 : 0.18) && p.stam > 0 && p.trip <= 0; }
  /** The drum: pull beats, big ones, and now and then a red hand. Always known two ahead. */
  drum() {
    const last = this.beats.at(-1), quick = this.now.fast ? Math.max(0.72, 1 - this.stateT * 0.008) : 1, k = this.beats.length ? this.beats.at(-1).n + 1 : 0, r = this.rng(), kind = k > 2 && last.kind === 'pull' && r < (this.now.stop ?? 0) ? 'stop' : k > 0 && k % 8 === 7 ? 'mega' : 'pull';
    const at = (last?.at ?? this.t + 0.5) + this.now.beat * quick * (kind === 'mega' ? 1.35 : 1); this.beats = [...this.beats.slice(-4), { n: k, at, kind, rung: false, told: false }];
  }
  task(id) {
    const p = this.player(id); if (p.out) return { title: 'In the mud!', hint: 'Back next round.' }; if (this.state === 'ready') return { title: this.now.name, hint: this.now.text }; if (this.state !== 'pull') return { title: 'Hold on', hint: 'New places.' };
    return { title: 'Pull on the beat!', hint: 'Swing when the phone buzzes. Hold a finger down to dig in and rest. A quick tap lets the rope go slack: whoever pulls then falls over.', act: true };
  }
  hold(id, on) {
    const p = this.player(id); if (!p || p.out || this.state !== 'pull') return; if (on) { p.held = this.t; p.moved = false; return; }
    const quick = p.held !== null && this.t - p.held < 0.27 && !p.moved; p.held = null; if (quick) this.dheel(p);
  }
  /** Letting go for a moment: it costs a step, but anyone who pulls hard just then sits down. */
  dheel(p) { if (this.t - p.slackAt < 4 || p.trip > 0) return; p.slackAt = p.slack = this.t; this.push(p, -0.5); this.emit('dheel', { id: p.id }); }
  push(p, v) { this.knot.vx += p.dx * v; this.knot.vz += p.dz * v; }
  swing(id, s) {
    const p = this.player(id); if (!p || p.out || this.state !== 'pull') return false; p.moved = true; p.held = null; if (p.trip > 0 || has(this, p, 'freeze')) return false;
    const at = this.t - (p.bot ? 0 : clamp(+s.ago / 1000 || 0, 0, 0.25) + p.lag), power = clamp(+s.power || 0, 0, 1), b = this.beats.filter(q => q.n > p.beatAt).sort((a, c) => Math.abs(a.at - at) - Math.abs(c.at - at))[0]; if (!b) return false;
    const off = at - b.at, mag = has(this, p, 'magnet'), grade = Math.abs(off) < GOOD.perfect || (mag && Math.abs(off) < GOOD.weak) ? 'perfect' : Math.abs(off) < GOOD.good ? 'good' : Math.abs(off) < GOOD.weak ? 'weak' : null;
    if (!grade) { if (this.t - p.gradeAt > 0.5) { p.grade = off < 0 ? 'early' : 'late'; p.gradeAt = this.t; p.chain = 0; p.stam = Math.max(0, p.stam - 0.05); this.emit('offbeat', { id, early: off < 0 }); } return true; }
    p.beatAt = b.n; p.gradeAt = this.t;
    if (b.kind === 'stop') { p.grade = 'foul'; p.chain = 0; this.trip(p, 0.7); this.push(p, -0.75); this.emit('foul', { id }); return true; }
    p.grade = grade; p.chain = grade === 'perfect' ? p.chain + 1 : 0; const zor = grade === 'perfect' && p.chain % 4 === 0, tired = p.stam < 0.12, mighty = spend(this, p, 'super');
    let v = { perfect: 1.5, good: 1.12, weak: 0.55 }[grade] * (0.6 + 0.55 * Math.sqrt(power)) * (b.kind === 'mega' ? 1.6 : 1) * (zor ? 1.7 : 1) * (mighty ? 2 : 1) * (tired ? 0.45 : 1) * (1 + Math.min(2, this.stateT * 0.045)) * [0, 0, 1.1, 1.95, 2.6][this.alive.length] * (this.now.rain ? 1.2 : 1);
    p.stam = Math.max(0, p.stam - (0.1 + power * 0.07) * (zor ? 0 : 1)); p.heave = this.t; p.force = v; p.anim = { name: 'heave', at: this.t };
    const foe = this.alive.find(q => q !== p && this.t - q.slack < 0.7); if (foe && !spend(this, p, 'shield')) { this.trip(p, 1.1); p.chain = 0; v = -0.7; foe.slack = -9; this.push(foe, 1.1); this.emit('tricked', { id: foe.id, to: id }); }
    for (const q of this.alive) if (q !== p && this.braced(q)) { v *= 1 - 0.5 * Math.max(0, -(p.dx * q.dx + p.dz * q.dz)); q.stam = Math.max(0, q.stam - 0.03); } this.push(p, v);
    if (grade === 'perfect') { const k = this.stats.perfect; k[p.name] = (k[p.name] ?? 0) + 1; }
    if (this.orb && grade === 'perfect') { const o = this.orb; this.orb = null; give(this, p, o.what, this.alive.filter(q => q !== p)); }
    this.emit('heave', { id, grade, zor, mega: b.kind === 'mega', big: zor || mighty || b.kind === 'mega', tired, chain: p.chain, x: p.x, y: 0.05, z: p.z }); return true;
  }
  trip(p, secs) { p.trip = secs; p.held = null; p.anim = { name: 'trip', at: this.t }; }
  step(dt) {
    const k = this.knot, on = this.alive;
    if (this.state === 'ready') { if (this.stateT > 2.5) { this.go('pull'); this.emit('bell', {}); } return; }
    if (this.state === 'regroup') { let all = true; for (const p of on) { all = this.walk(p, p.dx * PIT.stand, p.dz * PIT.stand, dt, 3.6) && all; p.face = Math.hypot(p.vx, p.vz) > 1 ? Math.atan2(p.vx, -p.vz) : Math.atan2(-p.dx, p.dz); } this.sink(dt); if ((all && this.stateT > 1.6) || this.stateT > 4) { for (const p of on) { p.vx = p.vz = 0; p.anim = { name: 'grip', at: this.t, hold: true }; } this.fights++; this.go('pull'); this.emit('bell', {}); } return; }
    if (this.state === 'result') { this.sink(dt); if (this.stateT > 3.2) this.next(); return; }
    while (this.beats.length < 3 || this.beats.at(-1).at < this.t + 1.6) this.drum();
    for (const b of this.beats) {
      if (!b.told && this.t > b.at - 0.75) { b.told = true; for (const p of on) if (!p.bot) this.emit(b.kind === 'stop' ? 'halt' : 'turn', { id: p.id, inSec: b.at - this.t, big: b.kind === 'mega' }); for (const p of on) if (p.bot) this.plan(p, b); }
      if (!b.rung && this.t >= b.at) { b.rung = true; this.emit('dhol', { kind: b.kind, n: b.n }); }
    }
    for (const p of on) {
      p.trip = Math.max(0, p.trip - dt); const dug = this.braced(p); p.stam = clamp(p.stam + dt * (dug ? 0.2 : 0.075), 0, 1); if (p.bot) { if (p.pullAt && this.t >= p.pullAt) { p.pullAt = null; this.swing(p.id, { kind: 'under', power: 0.45 + this.rng() * 0.4 }); } if (p.digAt && this.t >= p.digAt) { p.digAt = null; p.held = p.held === null ? this.t : null; } }
      if (!['heave', 'trip'].includes(p.anim?.name) || this.t - p.anim.at > (p.anim.name === 'trip' ? 0.95 : 0.55)) { const name = dug ? 'dug' : 'grip'; if (p.anim?.name !== name) p.anim = { name, at: this.t, hold: true }; }
    }
    this.herd(dt, on); const drag = this.now.rain ? 1.5 : 2.3, f = Math.exp(-drag * dt); k.vx *= f; k.vz *= f; k.x += k.vx * dt; k.z += k.vz * dt;
    if (this.powers && !this.orb && this.stateT > this.orbAt) { this.orb = { what: pick(this.rng, ORBS), x: k.x, y: 1.95, z: k.z, k: 0.8, t: this.t }; this.orbAt = this.stateT + 13; } if (this.orb) { this.orb.x = k.x; this.orb.z = k.z; if (this.t - this.orb.t > 9) this.orb = null; }
    for (const p of on) { const s = PIT.stand + clamp(this.lead(p), -PIT.slide, 1.7), x = p.dx * s, z = p.dz * s, q = Math.min(1, dt * 12); p.vx = p.vz = 0; p.x += (x - p.x) * q; p.z += (z - p.z) * q; p.face = Math.atan2(-p.dx, p.dz); }
    const low = on.reduce((a, p) => this.lead(p) < this.lead(a) ? p : a); if (this.lead(low) < -PIT.slide) this.fall(low);
  }
  sink(dt) { for (const p of this.players) if (p.out && p.y > -0.3) p.y = Math.max(-0.3, p.y - dt * 1.4); }
  fall(p) {
    if (spend(this, p, 'life')) { const v = 2.2 / Math.max(0.5, this.now.rain ? 1 : 0.7); Object.assign(this.knot, { x: this.knot.x + p.dx * 0.7, z: this.knot.z + p.dz * 0.7, vx: p.dx * v, vz: p.dz * v }); p.saved = this.t; this.emit('saved', { id: p.id }); return; }
    const by = this.alive.filter(q => q !== p).reduce((a, q) => this.lead(q) > this.lead(a) ? q : a), n = this.players.length - this.alive.length; p.out = true; p.held = null; p.points += n; // 0 for the first one in
    Object.assign(p, { x: p.dx * PIT.r * 0.55, z: p.dz * PIT.r * 0.55, vx: 0, vz: 0, anim: { name: 'fallen', at: this.t, hold: true } }); this.cow = null; this.orb = null; this.emit('mud', { id: p.id, by: by.id, x: p.x, y: 0.1, z: p.z });
    const left = this.alive; if (left.length > 1) { this.places(false); for (const q of left) q.anim = null; return this.go('regroup'); }
    const w = left[0]; w.points += this.players.length; w.wins++; w.anim = { name: 'cheer', at: this.t, hold: true }; Object.assign(this.knot, { vx: 0, vz: 0 }); this.go('result'); this.emit('champ', { id: w.id });
  }
  /** Gaay mata cannot stand a one-sided fight: she takes the rope of whoever is losing. */
  herd(dt, on) {
    if (!this.now.cow) return; const c = this.cow; if (!c) { if (this.stateT > this.cowAt) { const p = on.reduce((a, q) => this.lead(q) < this.lead(a) ? q : a); this.cow = { id: p.id, x: p.dx * 11, z: p.dz * 11 + 1, t: this.t, on: null, end: null }; this.emit('cow', { id: p.id }); } return; }
    const p = this.player(c.id), away = c.end !== null, tx = p.dx * (away ? 13 : PIT.stand + this.lead(p) + 1.75), tz = p.dz * (away ? 13 : PIT.stand + this.lead(p) + 1.75), d = Math.hypot(tx - c.x, tz - c.z), v = Math.min(d, dt * (away ? 2.4 : 3.6)); if (d > 0.01) { c.x += (tx - c.x) / d * v; c.z += (tz - c.z) / d * v; }
    if (!away && d < 0.2 && c.on === null) c.on = this.t; if (c.on !== null && !away) { this.push(p, dt * 0.62); if (this.t - c.on > 6) c.end = this.t; } if (away && this.t - c.end > 4.5) { this.cow = null; this.cowAt = this.stateT + 14; }
  }
  plan(p, b) {
    const skill = this.level, r = this.rng(); if (b.kind === 'stop') { p.pullAt = r < 0.16 * skill ? b.at : null; p.digAt = p.pullAt || p.held !== null ? null : b.at - 0.4; return; } if (p.held !== null) p.held = null;
    if (p.stam < 0.3 && r < 0.6) { p.held = this.t; p.pullAt = null; return; } if (r > 0.95 && this.t - p.slackAt > 8) { p.pullAt = null; this.dheel(p); return; } p.digAt = null; p.pullAt = r < 0.05 * skill ? null : b.at + this.gauss() * 0.17 * skill + 0.03;
  }
  note() { return this.state === 'over' ? '' : `${this.now.name}, round ${this.round + 1} of ${this.rounds.length}. ${this.now.text}`; }
  panel(p) { const l = this.lead(p); return p.out ? { text: 'In the mud', label: 'Dum', bar: 0, hot: false } : { text: p.trip > 0 ? 'Fell over!' : this.braced(p) ? 'Digging in' : p.chain > 1 ? `${p.chain} perfect pulls` : l < -1.3 ? 'Careful, mud!' : l > 0.8 ? 'Winning' : 'Holding', label: 'Dum', bar: p.stam, hot: p.stam < 0.2 }; }
  summary() { const [n, k] = Object.entries(this.stats.perfect).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Best timing: ${n}, ${k} perfect pulls` : ''; }
}
