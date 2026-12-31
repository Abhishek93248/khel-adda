// Takiya Fight: up to four people swing pillows on a shrinking cushion. Knock everyone else off; last one standing wins.
import { Contest, clamp } from './solo.js';
import { has, give, spend, pick } from './power.js';

export const ROOF = { start: 5.6, least: 2.7 };
// What is different about a round.
export const TWISTS = [{ text: '' }, { wind: true, text: 'Pankha on full speed: hold on in the gusts' }, { bull: true, text: 'The toy saand is loose! Stay off the red line' }, { rain: true, text: 'Soap bubbles: the floor is slippery' }];
export const BULL = { every: 7, warn: 1.5, speed: 13 };
export const TOYS = { ball: { r: 0.42, up: 3 }, teddy: { r: 0.4, up: 2.4 }, duck: { r: 0.36, up: 2.8 } };
// wait: wind-up. wide: half the angle that is hit. cost: stamina. tough: goes through a guard.
const HITS = {
  light: { wait: 0.09, reach: 1.65, wide: 1.4, knock: 3.1, up: 1.4, rest: 0.26, hurt: 6, cost: 7 },
  flat: { wait: 0.13, reach: 1.75, wide: 1.5, knock: 4.6, up: 2.2, rest: 0.42, hurt: 9, cost: 12 },
  over: { wait: 0.26, reach: 1.6, wide: 0.75, knock: 7, up: 2.6, rest: 0.62, hurt: 15, cost: 18 },
  under: { wait: 0.2, reach: 1.5, wide: 0.8, knock: 4.2, up: 5.4, rest: 0.55, hurt: 12, cost: 15 },
  spin: { wait: 0.2, reach: 2.6, wide: 4, knock: 7, up: 3, rest: 0.6, hurt: 13, cost: 10, tough: true },
  leap: { wait: 0.36, reach: 2, wide: 1.1, knock: 9, up: 3.4, rest: 0.7, hurt: 19, cost: 22, tough: true },
  slam: { wait: 0.34, reach: 2.7, wide: 4, knock: 7.6, up: 4.8, rest: 0.8, hurt: 16, cost: 26, tough: true, ground: true },
  rocket: { wait: 0.26, reach: 1.7, wide: 0.9, knock: 4.4, up: 8.6, rest: 0.75, hurt: 19, cost: 24, tough: true },
};
const DROPS = ['bigpillow', 'chappal', 'chai', 'kela', 'kela', 'cooker', 'orb', 'orb', 'orb'], ORBS = ['super', 'shield', 'speed', 'freeze', 'confuse', 'ghost', 'life'];
export class Brawl extends Contest {
  constructor(o) { super(o); this.facing = true; this.rounds = { short: 2, normal: 4, long: 7 }[o.length] ?? 4; this.round = 0; this.stats = { outs: {} }; this.next(); }
  next() {
    if (this.round >= this.rounds) { this.players.forEach((p, i) => Object.assign(p, { x: (i - (this.players.length - 1) / 2) * 1.4, y: 0, z: 0, vx: 0, vz: 0, out: false, hang: 0, tumble: null, fx: {} })); return this.finish(); } this.round++; const n = this.players.length; this.twist = TWISTS[(this.round - 1) % TWISTS.length]; this.gust = 0; this.saand = null; this.saandAt = this.t + 6; this.size = ROOF.start; this.items = []; this.shots = []; this.rings = []; this.dropAt = this.t + 5.5; this.left = n;
    this.toys = ['ball', 'teddy', 'duck'].map((kind, i) => { const a = i * 2.1 + this.round; return { kind, x: Math.sin(a) * 1.5, z: Math.cos(a) * 1.5, y: 0, vx: 0, vy: 0, vz: 0, a: a * 3, from: null, t: -9, back: 0 }; });
    this.players.forEach((p, i) => { const a = i / n * Math.PI * 2 + 0.8; Object.assign(p, { x: Math.sin(a) * 3.2, z: Math.cos(a) * 3.2, y: 0, vx: 0, vz: 0, vy: 0, kx: 0, kz: 0, mx: 0, mz: 0, hurt: 0, out: false, place: 0, face: a, look: p.look, hitting: null, rest: 0, stun: 0, dash: -9, big: 0, fast: 0, item: null, combo: 0, comboAt: -9, spin: false, fury: 0, slip: 0, by: null, prop: 'pillow', anim: null, thinkAt: 0, wx: 0, wz: 0, stam: 100, spent: -9, held: null, charge: 0, swung: false, side3: 0, sideAt: -9, struck: -9, hang: 0, hung: false, tumble: null, fx: {}, letGo: 0 }); });
    this.go('ready'); this.emit('call', { text: `${this.round === this.rounds ? 'Last round!' : `Round ${this.round}`}${this.twist.text ? ` ${this.twist.text}` : ''}` });
  }
  task(id) {
    const p = this.player(id); if (p.out) return { title: 'You fell off!', hint: 'Back in the next round.', mode: 'free', spring: true }; if (p.hang) return { title: 'Swing up to climb back!', hint: 'Quick, before your hands slip.', mode: 'free', spring: true, act: true };
    return { title: p.item === 'chappal' ? 'Swing to throw the chappal!' : p.spin ? 'Chakri ready: swing!' : p.fury > 0 ? 'Hit back now!' : this.state === 'ready' ? 'Get ready' : 'Fight!', hint: 'Tilt to walk, swing to whack. Quick tap: dodge. Hold a finger down, or hold the phone upright: guard and charge, then swing for a special.', guard: true, mode: 'free', spring: true };
  }
  get steers() { return true; }
  aim(id, x, y, roll = 0, up = false, touch = false) { const p = this.player(id); if (!p || p.bot || this.t < (p.busy ?? 0)) return; p.touch = !!touch; const v = Math.abs(roll) > Math.abs(x) ? roll : x, dead = q => Math.abs(q) < 0.16 ? 0 : (q - Math.sign(q) * 0.16) / 0.6, k = has(this, p, 'confuse') ? -1 : 1; p.wx = clamp(dead(v), -1, 1) * k; p.wz = clamp(-dead(y), -1, 1) * k; }
  alive() { return this.players.filter(p => !p.out); }
  nearest(p, far = 99) { let best = null; for (const q of this.players) if (q !== p && !q.out && (q.y > -0.5 || q.hang) && !(p.bot && has(this, q, 'ghost'))) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < far) { far = d; best = q; } } return best; }
  /** Behind the pillow: a finger held down (standing still, for people who steer with that finger). */
  guards(p) { return p.held !== null && p.held !== undefined && this.t - p.held > (p.bot ? 0 : 0.16) && !p.hitting && p.stun <= 0 && p.stam > 0 && !p.hang && p.y >= 0 && (!p.touch || Math.hypot(p.wx, p.wz) < 0.2); }
  swing(id, s) {
    const p = this.player(id); if (!p || this.state !== 'fight' || p.out || has(this, p, 'freeze')) return false; if (p.hang) return this.climb(p); if (p.hitting || p.rest > 0 || p.stun > 0 || p.y < -0.2) return false; p.busy = this.t + 0.3; p.swung = true;
    const near = this.nearest(p, p.item === 'chappal' ? 12 : 3); if (near) p.face = Math.atan2(near.x - p.x, -(near.z - p.z));
    if (p.item === 'chappal') { p.item = null; p.rest = 0.4; this.shots.push({ from: p, x: p.x, z: p.z, y: 1.2, vx: Math.sin(p.face) * 13, vz: -Math.cos(p.face) * 13, t: this.t }); this.act(p, 'whackflat', this.t + 0.08); this.emit('throw', { id }); return true; }
    const power = clamp(+s.power || 0, 0, 1), way = ['flat', 'over', 'under'].includes(s.kind) ? s.kind : 'flat', full = p.charge >= 0.6, lunge = this.t - p.dash < 0.5; let kind = way;
    if (p.spin || (full && way === 'flat')) kind = 'spin'; else if (full && way === 'under') kind = 'rocket'; else if (full && way === 'over') kind = 'slam'; else if (lunge && way === 'over') kind = 'leap'; else if (way === 'flat' && power < 0.3) kind = 'light';
    const k = HITS[kind], free = p.spin, side = (+s.aim || 0) < 0 ? -1 : 1, twice = way === 'flat' && kind !== 'spin' && side !== p.side3 && this.t - p.sideAt < 1.1; if (way === 'flat') { p.side3 = side; p.sideAt = this.t; } if (free) { p.spin = false; this.emit('chakri', { id }); }
    const tired = !free && p.stam < k.cost; p.stam = Math.max(0, p.stam - (free ? 0 : k.cost)); p.spent = this.t; if (tired) this.emit('tired', { id });
    p.charge = 0; if (p.held !== null) p.held = this.t + 0.2; // still holding: the guard comes back after the swing
    if (kind === 'leap') { p.vy = 5; p.y = Math.max(p.y, 0.02); if (near) { p.kx += Math.sin(p.face) * 3; p.kz -= Math.cos(p.face) * 3; } } if (kind === 'slam') { p.vy = 4.6; p.y = Math.max(p.y, 0.02); }
    p.hitting = { kind, side, twice, tired, power, at: this.t + Math.max(0.05, k.wait - p.lag) }; const anim = { light: 'whackflat', flat: 'whackflat', spin: 'whackspin', leap: 'whackover', slam: 'whackover', rocket: 'whackunder' }[kind] ?? 'whack' + kind; this.act(p, anim === 'whackflat' && side < 0 ? 'whackback' : anim, p.hitting.at);
    if (['spin', 'leap', 'slam', 'rocket'].includes(kind) && !free) this.emit('move', { id, what: kind }); this.emit('swing', { id, kind: way, power }); return true;
  }
  tap(id) { const p = this.player(id); if (p && (p.held === null || p.touch)) this.dodge(p); }
  /** The phone held upright and still is a shield, without a finger on the screen. */
  guard(id, on) { const p = this.player(id); if (!p || p.bot || p.out || p.hang) return; p.held = on ? this.t : null; p.charge = 0; }
  hold(id, on) {
    const p = this.player(id); if (!p) return; if (on) { p.held ??= this.t; p.swung = false; return; }
    const quick = p.held !== null && this.t - p.held < 0.26 && !p.swung; p.held = null; p.charge = 0; if (quick && !p.touch) this.dodge(p);
  }
  dodge(p) { if (p.hang) return void this.climb(p); if (this.state !== 'fight' || p.out || p.stun > 0 || this.t - p.dash < 1.1 || p.y !== 0 || p.stam < 12 || has(this, p, 'freeze')) return; p.dash = this.t; p.stam -= 14; p.spent = this.t; let x = p.wx, z = p.wz; if (Math.hypot(x, z) < 0.2) { x = -p.x; z = -p.z; } const l = Math.hypot(x, z) || 1; p.kx += x / l * 8; p.kz += z / l * 8; p.roll3 = { at: this.t, x: x / l, z: z / l }; this.emit('dash', { id: p.id }); }
  jump(id) { this.tap(id); }
  /** Pulls yourself back up from the edge. */
  climb(p) { const l = Math.hypot(p.x, p.z) || 1; Object.assign(p, { hang: 0, x: p.x / l * (this.size - 0.75), z: p.z / l * (this.size - 0.75), y: 0.02, vy: 2.4, kx: 0, kz: 0, stam: Math.max(0, p.stam - 25), rest: 0.25, anim: { name: 'climb', at: this.t } }); this.emit('climb', { id: p.id }); return true; }
  land(p) {
    const { kind, power, side, twice, tired } = p.hitting, k = HITS[kind], big = p.big > 0, superb = has(this, p, 'super'), reach = k.reach * (big ? 1.4 : 1), mad = (p.fury > 0 ? 1.45 : 1) * (twice ? 1.25 : 1) * (tired ? 0.5 : 1) * (superb ? 1.7 : 1); p.fury = 0; p.hitting = null; p.rest = k.rest; const fx = Math.sin(p.face), fz = -Math.cos(p.face); p.kx += fx * 1.6; p.kz += fz * 1.6; let any = false;
    if (k.ground) { this.rings.push({ x: p.x, z: p.z, t: this.t }); this.emit('slam', { id: p.id, x: p.x, z: p.z }); }
    const facing = (dx, dz) => Math.abs(Math.atan2(dx * -fz - dz * -fx, dx * fx + dz * fz)) <= k.wide;
    for (const q of this.players) {
      if (q === p || q.out || (q.y < -0.4 && !q.hang)) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01, nx = dx / d, nz = dz / d; if (d > reach + 0.3 || !facing(dx, dz)) continue;
      if (q.hang) { q.hang = 0; q.kx = nx * 3; q.kz = nz * 3; q.vy = 0; q.by = p; any = true; p.struck = this.t; this.emit('whack', { id: p.id, to: q.id, shot: 'hands', big: true, hurt: Math.round(q.hurt), x: q.x, y: 0.2, z: q.z }); continue; }
      if (k.ground && q.y > 0.35) continue; // jumped over it
      if (this.t - q.dash < 0.32 + (q.bot ? 0 : Math.min(0.15, q.lag))) { const neat = this.t - q.dash < 0.2 + (q.bot ? 0 : q.lag); if (neat) { p.stun = 0.9; q.fury = 2.2; } this.emit('dodge', { id: q.id, by: p.id, neat }); continue; }
      const front = Math.sin(q.face) * -nx + -Math.cos(q.face) * -nz, held = q.held !== null && this.t - q.held >= 0 && !q.hitting && q.stun <= 0 && front > 0.1; let ease = 1;
      if (held && this.t - q.held < 0.32 + (q.bot ? -0.1 : q.lag) && !k.tough) { p.stun = 0.85; q.fury = 2.2; p.kx -= nx * 4; p.kz -= nz * 4; this.emit('parry', { id: q.id, by: p.id, x: q.x, y: 1.3, z: q.z }); continue; }
      if (held && this.guards(q)) { q.stam -= 12 + 18 * power; if (k.tough || q.stam <= 0) { q.stam = Math.max(0, q.stam); ease = 0.8; q.held = null; this.emit('broken', { id: q.id, by: p.id }); } else { q.kx += nx * 2.4; q.kz += nz * 2.4; q.spent = this.t; p.struck = this.t; this.emit('guarded', { id: q.id, by: p.id, x: q.x, y: 1.2, z: q.z }); continue; } }
      if (spend(this, q, 'shield')) { q.kx += nx * 1.5; q.kz += nz * 1.5; continue; }
      const back = front < -0.35 && kind !== 'spin' && kind !== 'slam', sx = ['flat', 'light'].includes(kind) ? side * 0.45 : 0, hx = nx - fz * sx, hz = nz + fx * sx, hl = Math.hypot(hx, hz) || 1; any = true;
      this.bash(q, p, hx / hl, hz / hl, k.knock * (0.55 + 0.75 * power) * (big ? 1.5 : 1) * mad * ease * (back ? 1.35 : 1), k.up * (superb ? 1.3 : 1), k.hurt * (0.6 + 0.6 * power) * (mad > 1 ? 1.25 : 1) * ease * (back ? 1.3 : 1), back ? 'surprise' : twice ? 'double' : kind);
    }
    for (const o of this.toys) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (o.back || d > reach + 0.35 || !facing(dx, dz)) continue; const v = 7 + 7 * power; Object.assign(o, { vx: (dx / d * 0.4 + fx * 0.6) * v, vz: (dz / d * 0.4 + fz * 0.6) * v, vy: TOYS[o.kind].up, y: Math.max(o.y, 0.05), from: p, t: this.t }); p.struck = this.t; this.emit('toy', { id: p.id, what: o.kind, x: o.x, z: o.z }); }
    if (any) { p.struck = this.t; if (superb) spend(this, p, 'super'); }
    if (any && kind !== 'spin') { p.combo = this.t - p.comboAt < 4.5 ? p.combo + 1 : 1; p.comboAt = this.t; if (p.combo >= 3) { p.combo = 0; p.spin = true; this.emit('charged', { id: p.id }); } } else if (!any) p.combo = 0;
    return any;
  }
  /** The more someone has been hit, the further they fly. */
  bash(q, p, nx, nz, knock, up, hurt, shot) {
    q.hurt = Math.min(200, q.hurt + hurt * (p?.bot && !q.bot ? 0.85 : 1)); q.combo = 0; q.charge = 0; const k = knock * (0.75 + q.hurt / 75) / this.edge(q); q.kx += nx * k; q.kz += nz * k; q.vy = up * (0.6 + q.hurt / 170); q.y = Math.max(q.y, 0.02); q.stun = 0.2 + Math.min(0.35, k * 0.03); q.hitting = null; if (p) q.by = p; q.anim = { name: 'ouch', at: this.t };
    if (k > 7.5) { q.stun = 0.7; q.tumble = { at: this.t, way: Math.sin(q.face) * nx - Math.cos(q.face) * nz > 0 ? 1 : -1, len: 0.55 + Math.min(0.35, q.vy * 0.05) }; } // head over heels
    this.emit('whack', { id: p?.id, to: q.id, shot, big: k > 8, hurt: Math.round(q.hurt), x: q.x, y: 1.25 + q.y, z: q.z });
  }
  /** Wind and the bull. */
  trouble(dt) {
    if (this.twist.wind) { const s = Math.sin(this.stateT * 0.9), on = Math.abs(s) > 0.55; this.gust = on ? Math.sign(s) * (Math.abs(s) - 0.55) / 0.45 : 0; for (const p of this.players) if (!p.out && !p.hang) p.kx += this.gust * (this.guards(p) ? 4 : 11) * dt; for (const o of this.toys) o.vx += this.gust * 9 * dt; }
    if (!this.twist.bull) return; const b = this.saand;
    if (!b && this.t > this.saandAt) { const a = this.rng() * Math.PI * 2, to = this.alive()[Math.floor(this.rng() * this.alive().length)] ?? { x: 0, z: 0 }, far = 11, fx = Math.sin(a), fz = Math.cos(a); this.saand = { x: to.x - fx * far, z: to.z - fz * far, fx, fz, x0: to.x, z0: to.z, t: this.t, hit: [] }; this.emit('saand', {}); }
    if (b && this.t - b.t > BULL.warn) { b.x += b.fx * BULL.speed * dt; b.z += b.fz * BULL.speed * dt; for (const q of this.players) if (!q.out && !q.hang && !b.hit.includes(q.id) && q.y < 1 && this.t - q.dash > 0.32 && Math.hypot(q.x - b.x, q.z - b.z) < 0.95) { b.hit.push(q.id); if (spend(this, q, 'shield')) continue; const s = Math.sign((q.x - b.x) * -b.fz + (q.z - b.z) * b.fx) || 1; this.bash(q, null, b.fx * 0.7 - b.fz * s * 0.7, b.fz * 0.7 + b.fx * s * 0.7, 6.2, 5.5, 14, 'saand'); } if (this.t - b.t > BULL.warn + 1.9) { this.saand = null; this.saandAt = this.t + BULL.every - 2 + this.rng() * 3; } }
  }
  /** Balls and soft toys roll about, get batted at people, and drop back in after going over the edge. */
  play(dt) {
    for (const o of this.toys) {
      if (o.back) { if (this.t > o.back) { const a = this.rng() * 7, r = this.rng() * (this.size - 1.4); Object.assign(o, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 6, vx: 0, vy: 0, vz: 0, back: 0, from: null }); } continue; }
      const { r, up } = TOYS[o.kind], on = Math.hypot(o.x, o.z) < this.size + 0.1; o.vy -= 13 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += Math.hypot(o.vx, o.vz) * dt / r; if (on && o.y < 0 && o.y > -0.5) { o.y = 0; o.vy = o.vy < -2 ? -o.vy * (o.kind === 'ball' ? 0.68 : 0.3) : 0; } if (o.y <= 0) { const f = 1 - Math.min(1, dt * (o.kind === 'ball' ? 0.8 : 2.4)); o.vx *= f; o.vz *= f; } if (o.y < -9) o.back = this.t + 4;
      for (const q of this.players) { if (q.out || q.hang || Math.abs(q.y - o.y) > 1.5) continue; const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) || 0.01, v = Math.hypot(o.vx, o.vz); if (d > r + 0.32) continue; const nx = dx / d, nz = dz / d;
        if (v > 5 && o.from && o.from !== q && this.t - q.dash > 0.32) { const hx = o.vx / v, hz = o.vz / v; o.vx = nx * v * 0.4; o.vz = nz * v * 0.4; if (this.state === 'fight' && !this.guards(q)) this.bash(q, o.from, hx, hz, 4.6, 2.4, 8, 'toy'); o.from = null; }
        else if (o.from !== q || this.t - o.t > 0.4) { const push = Math.max(0, (q.vx ?? 0) * nx + (q.vz ?? 0) * nz) * 1.25 + 0.4; o.x = q.x + nx * (r + 0.33); o.z = q.z + nz * (r + 0.33); if (o.vx * nx + o.vz * nz < push) { o.vx = nx * push; o.vz = nz * push; if (push > 2.6 && o.y <= 0) o.vy = up * 0.5; } } }
    }
  }
  edge(q) { return q.bot ? 1 : 1.1; }
  step(dt) {
    if (this.state === 'ready') { for (const p of this.players) { p.vx = p.vz = 0; p.face = Math.atan2(-p.x, p.z); } if (this.stateT > 2.3) { this.go('fight'); this.emit('bell', {}); } return; }
    if (this.state === 'fight') { this.size = Math.max(ROOF.least, ROOF.start - Math.max(0, this.stateT - 14) * 0.085); if (this.t > this.dropAt && this.items.length < 4) { const a = this.rng() * 7, r = this.rng() * (this.size - 1), kind = pick(this.rng, DROPS); this.items.push({ kind, what: kind === 'orb' ? pick(this.rng, ORBS) : null, x: Math.sin(a) * r, z: Math.cos(a) * r, y: 7, t: this.t }); this.dropAt = this.t + 3 + this.rng() * 2.6; } }
    if (this.state === 'fight') this.trouble(dt); this.play(dt); this.rings = this.rings.filter(r => this.t - r.t < 0.7);
    for (const o of this.items) { o.y = Math.max(0, o.y - 6 * dt); if (o.kind === 'cooker' && o.y === 0) { o.fuse = (o.fuse ?? 3.2) - dt; const w = Math.ceil(o.fuse); if (w !== o.beep && w > 0) { o.beep = w; this.emit('whistle', { x: o.x, z: o.z }); } if (o.fuse <= 0) { o.done = true; this.emit('boom', { x: o.x, z: o.z }); for (const q of this.players) { const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) || 0.01; if (!q.out && !q.hang && d < 2.7 && this.t - q.dash > 0.35 && !spend(this, q, 'shield')) this.bash(q, null, dx / d, dz / d, 8.5 * (1.25 - d / 3.4), 4, 16, 'cooker'); } } } }
    for (const a of this.shots) { a.x += a.vx * dt; a.z += a.vz * dt; const q = this.players.find(q => q !== a.from && !q.out && !q.hang && Math.hypot(q.x - a.x, q.z - a.z) < 0.6 && q.y < 1.4); if (q && this.t - q.dash > 0.32) { a.done = true; const l = Math.hypot(a.vx, a.vz); if (this.guards(q)) this.emit('guarded', { id: q.id, by: a.from.id, x: q.x, y: 1.2, z: q.z }); else if (!spend(this, q, 'shield')) this.bash(q, a.from, a.vx / l, a.vz / l, 7.5, 2.6, 14, 'chappal'); } if (this.t - a.t > 1.5) a.done = true; } this.shots = this.shots.filter(a => !a.done);
    for (const p of this.players) {
      if (p.out) { if (p.y > -9) { p.vy -= 14 * dt; p.y = Math.max(-9, p.y + p.vy * dt); p.x += p.kx * dt; p.z += p.kz * dt; } p.vx = p.vz = 0; continue; }
      p.rest = Math.max(0, p.rest - dt); p.stun = Math.max(0, p.stun - dt); p.big = Math.max(0, p.big - dt); p.fast = Math.max(0, p.fast - dt); p.slip = Math.max(0, p.slip - dt); p.fury = Math.max(0, p.fury - dt);
      if (p.hang) { p.vx = p.vz = 0; const l = Math.hypot(p.x, p.z) || 1; p.x = p.x / l * (this.size + 0.12); p.z = p.z / l * (this.size + 0.12); p.y = -1.62; p.face = Math.atan2(-p.x, p.z); if (p.bot && this.t > p.thinkAt) this.climb(p); else if (this.t > p.hang) { p.hang = 0; p.vy = 0; this.fall(p); } continue; }
      if (p.bot && this.state === 'fight') this.think(p); const guard = this.guards(p), icy = has(this, p, 'freeze'), can = p.stun <= 0 && p.slip <= 0 && !icy && this.state === 'fight', v = (p.hitting ? 1.6 : guard ? 1.5 : 3.9) * (p.fast > 0 || has(this, p, 'speed') ? 1.45 : 1) * (p.stam < 10 ? 0.8 : 1), wx = can ? p.wx * v : 0, wz = can ? p.wz * v : 0;
      if (guard && this.state === 'fight') { p.stam = Math.max(0, p.stam - 5 * dt); const was = p.charge; p.charge = Math.min(1, p.charge + dt / 0.95); if (was < 0.6 && p.charge >= 0.6) this.emit('ripe', { id: p.id }); } else if (this.t - p.spent > 0.55) p.stam = Math.min(100, p.stam + 24 * dt);
      p.mx += (wx - p.mx) * Math.min(1, dt * (this.twist.rain ? 3.4 : 11)); p.mz += (wz - p.mz) * Math.min(1, dt * (this.twist.rain ? 3.4 : 11)); const grip = p.y > 0 ? 0.7 : p.slip > 0 ? 1.2 : this.twist.rain ? 2.9 : 4.4; p.kx *= 1 - Math.min(1, dt * grip); p.kz *= 1 - Math.min(1, dt * grip);
      p.vx = p.mx + p.kx; p.vz = p.mz + p.kz; p.x += p.vx * dt; p.z += p.vz * dt; const r = Math.hypot(p.x, p.z), on = r < this.size + 0.12; p.vy -= 14 * dt; p.y += p.vy * dt; if (on && p.y <= 0 && p.y > -0.35) { p.y = 0; p.vy = 0; }
      if (!on && p.y < 0 && p.y > -0.5 && !p.hung && this.state === 'fight' && Math.hypot(p.kx, p.kz) < 5.4 && p.hurt < 130 && !icy) { p.hang = this.t + 1.5; p.hung = true; p.hitting = null; p.tumble = null; p.kx = p.kz = 0; p.thinkAt = this.t + 0.5 + this.rng() * 1.3 * this.level; p.anim = { name: 'hang', at: this.t, hold: true }; this.emit('hang', { id: p.id }); continue; } // caught the edge
      if (can && !p.hitting) { const near = this.nearest(p, 2.6), to = near ? Math.atan2(near.x - p.x, -(near.z - p.z)) : Math.hypot(p.mx, p.mz) > 0.4 ? Math.atan2(p.mx, -p.mz) : p.face; p.face += Math.atan2(Math.sin(to - p.face), Math.cos(to - p.face)) * Math.min(1, dt * 10); }
      if (p.hitting && this.t >= p.hitting.at) this.land(p); if (p.tumble && this.t - p.tumble.at > p.tumble.len) p.tumble = null;
      for (const q of this.players) if (q.index > p.index && !q.out && !q.hang && Math.abs(q.y - p.y) < 1) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 0) { const k = (0.62 - d) / 2; p.x -= dx / d * k; p.z -= dz / d * k; q.x += dx / d * k; q.z += dz / d * k; } }
      for (const o of this.items) if (o.kind !== 'cooker' && !o.done && o.y < 0.6 && p.y < 0.6 && Math.hypot(o.x - p.x, o.z - p.z) < (o.kind === 'kela' ? 0.42 : 0.65) && this.t - o.t > 1.3) { if (o.kind === 'orb') { o.done = true; give(this, p, o.what); continue; } if (o.kind === 'kela') { if (Math.hypot(p.vx, p.vz) < 1) continue; p.slip = 0.9; p.kx += p.vx * 1.1; p.kz += p.vz * 1.1; p.anim = { name: 'ouch', at: this.t }; } else if (o.kind === 'chai') { p.fast = 6; p.stam = 100; p.hurt = Math.max(0, p.hurt - 40); } else if (o.kind === 'bigpillow') p.big = 8; else p.item = 'chappal'; o.done = true; this.emit('grab', { id: p.id, what: o.kind }); }
      if (p.y < -0.9) this.fall(p);
    }
    this.items = this.items.filter(o => !o.done && Math.hypot(o.x, o.z) < this.size + 0.2);
    if (this.state === 'fight' && (this.alive().length <= 1 || this.stateT > 75)) { const up = this.alive().sort((a, b) => a.hurt - b.hurt); up.forEach((p, i) => { p.place = i + 1; }); this.won = up[0] ?? this.lastOut; for (const p of this.players) { const q = p === this.won ? 1 : p.place; p.points += [3, 2, 1, 0][q - 1 + Math.max(0, 4 - this.players.length)] + (q === 1 ? Math.max(0, 4 - this.players.length) : 0); } if (!this.won.out) { if (this.won.hang) this.climb(this.won); this.won.held = null; this.won.anim = { name: 'cheer', at: this.t, hold: true }; } this.go('result'); this.emit('round', { id: this.won.id, loser: null, how: 'last' }); }
    if (this.state === 'result' && this.stateT > 3.4) this.next();
  }
  fall(p) {
    if (this.state === 'fight' && spend(this, p, 'life')) { Object.assign(p, { x: 0, z: 0, y: 5, vy: 0, kx: 0, kz: 0, hung: false, hang: 0, hurt: Math.max(0, p.hurt - 30), tumble: null, anim: null }); this.emit('saved', { id: p.id }); return; }
    p.place = this.alive().length; p.out = true; p.held = null; p.tumble = null; p.anim = { name: 'fallen', at: this.t, hold: true }; this.lastOut = p; const by = p.by && p.by !== p ? p.by : null; if (by) this.stats.outs[by.name] = (this.stats.outs[by.name] ?? 0) + 1; this.emit('fell', { id: p.id, by: by?.id });
  }
  think(p) {
    if (p.held !== null && this.t > p.letGo) { p.held = null; p.charge = 0; }
    if (this.t < p.thinkAt) return; const sharp = 1 / this.level; p.thinkAt = this.t + (0.14 + this.rng() * 0.2) / sharp; const r = Math.hypot(p.x, p.z), q = this.nearest(p); if (!q) { p.wx = -p.x / (r || 1) * 0.5; p.wz = -p.z / (r || 1) * 0.5; return; } const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; let x = dx / d, z = dz / d;
    if (d < 1.5) { const s = this.rng() < 0.5 ? 1 : -1; x = -dz / d * s * 0.6; z = dx / d * s * 0.6; } if (p.stam < 25 && d < 2.6) { x = -dx / d; z = -dz / d; } if (r > this.size - 1.1) { x -= p.x / r * 1.6; z -= p.z / r * 1.6; } for (const o of this.items) { const ox = o.x - p.x, oz = o.z - p.z, l = Math.hypot(ox, oz) || 1; if (l < 3) { const k = o.kind === 'kela' ? -0.8 : o.kind === 'cooker' ? -1.7 : 0.9; x += ox / l * k; z += oz / l * k; } }
    const b = this.saand; if (b) { const off = (p.x - b.x0) * -b.fz + (p.z - b.z0) * b.fx; if (Math.abs(off) < 1.4) { const s = Math.sign(off) || 1; x += -b.fz * s * 2.2; z += b.fx * s * 2.2; } } if (this.gust) x -= this.gust * 0.9;
    const l = Math.max(1, Math.hypot(x, z)), k = has(this, p, 'confuse') ? -1 : 1; p.wx = x / l * k; p.wz = z / l * k; const hit = (kind, power) => this.swing(p.id, { kind, power, aim: this.rng() < 0.5 ? -1 : 1 });
    if (q.hitting && d < 1.9 && p.held === null && this.rng() < 0.3 * sharp) { if (this.rng() < 0.55) this.dodge(p); else { p.held = this.t; p.letGo = this.t + 0.7; } return; }
    if (p.held === null && d > 1.9 && d < 4 && p.stam > 55 && this.rng() < 0.07 * sharp) { p.held = this.t; p.letGo = this.t + 1.9; }
    if (p.charge >= 0.6) { if (d < 1.9) hit(pick(this.rng, ['flat', 'over', 'under']), 0.4 + this.rng() * 0.5); return; }
    if (p.held === null && (d < 1.65 || (p.item && d < 7)) && p.stam > 18 && this.rng() < 0.42 * sharp) { if (this.rng() < 0.12 && p.stam > 45) { this.dodge(p); hit('over', 0.6); } else hit(pick(this.rng, ['flat', 'flat', 'over', 'under']), 0.2 + this.rng() * 0.6); }
  }
  note() { return this.state === 'over' ? '' : `Round ${this.round} of ${this.rounds}${this.twist.text ? `  |  ${this.twist.text}` : ''}`; }
  panel(p) { return { text: p.out ? 'Out' : `${Math.round(p.hurt)}%`, bar: Math.min(1, p.hurt / 150), hot: p.hurt > 80, bar2: p.out ? 0 : p.stam / 100, label: p.out ? '' : p.hang ? 'Hanging on!' : p.item ? 'Chappal!' : p.spin ? 'Chakri ready!' : p.charge >= 0.6 ? 'Charged!' : p.stam < 12 ? 'Out of breath' : p.combo ? `Combo ${p.combo} of 3` : p.big > 0 ? 'Big pillow' : p.fast > 0 ? 'Chai power' : '' }; }
  summary() { const [n, k] = Object.entries(this.stats.outs).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Most knock-outs: ${n}, ${k}` : ''; }
}
