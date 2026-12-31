// Patang Baazi: four rooftops, four kites, one sky. Cross your string over someone else's and pull to cut it. Last kite flying wins.
import { Contest, clamp } from './solo.js';
import { has, give, spend, pick } from './power.js';

export const SKY = { half: 11.5, low: 4.2, high: 15, z: -15, roof: 2.9, eye: { x: 0, y: 4.2, z: 14 } }; // eye: where the big screen looks from
export const STORM = { half: 2.6, deep: 2.4 };
const ORBS = ['shield', 'speed', 'magnet', 'super', 'freeze', 'confuse', 'life'];
/*
 * The string has a tension (0 to 100). Pulling (kheench) and flying fast tighten it: a tight string cuts well, but above 100 it snaps by
 * itself. Letting go (dheel) makes it slack: a slack string is hard to cut and gives some of the damage back, but it cannot attack.
 */
export class Kites extends Contest {
  constructor(o) {
    super(o); this.each = { short: 2, normal: 3, long: 5 }[o.length] ?? 3; this.late = 34 + this.each * 22; this.stats = { cuts: {} }; this.loose = []; this.things = []; this.nextThing = 3; this.cloud = null; this.cloudAt = 14 + this.rng() * 8; this.eagleAt = 20 + this.rng() * 10; this.gustAt = 7 + this.rng() * 4; this.gust = null; this.rough = false; const n = this.players.length;
    this.players.forEach((p, i) => { Object.assign(p, { x: (i - (n - 1) / 2) * SKY.roof, z: 0, side: 1, kites: this.each, cut: 0, cuts: 0, out: false, place: 0, back: null, rest: 0, dash: -9, zap: 0, botAt: 0, wantX: 0, wantY: 9, skill: 0, ready: false, held: false, crowAt: 0, fx: {}, anim: { name: 'fly', at: 0, hold: true } }); this.fresh(p); }); this.wind = 0; this.go('ready'); this.emit('call', { text: 'Patang baazi! Last kite flying wins' });
  }
  fresh(p) { p.kite = { x: p.x * 0.8, y: 5.5, vx: 0, vy: 2 }; p.string = 100; p.back = null; p.safe = this.t + 1.8; p.cross = null; p.glass = 0; p.tense = 35; p.slack = -9; p.hot = 0; p.held = false; }
  task(id) {
    const p = this.player(id); if (p.out) return { title: 'Out of kites!', hint: 'Swing to send a crow at the others.', mode: 'free' };
    return p.back !== null ? { title: 'Kati patang!', hint: `A new kite is coming. ${p.kites} left.`, mode: 'free' } : p.cross ? { title: 'Pull now!', hint: 'Swing up or sideways to cut. Swing down to go slack.', mode: 'free' } : { title: p.ready ? 'Special cut ready!' : 'Fly!', hint: 'Point to fly. Cross a string, then swing up to pull and cut. Swing down to give slack. Hold a finger for speed, tap to dive.', mode: 'free' };
  }
  aim(id, x, y, roll) { const p = this.player(id); if (!p || this.t < (p.busy ?? 0)) return; super.aim(id, x, y, roll); if (!p.bot) { p.wantX = clamp((p.px ?? 0) * 1.15, -1, 1) * SKY.half; p.wantY = (SKY.low + SKY.high) / 2 + clamp((p.py ?? 0) * 1.2, -1, 1) * k * (SKY.high - SKY.low) / 2; } }
  tap(id) { const p = this.player(id); if (!p || p.back !== null || p.out || this.state !== 'fly' || this.t - p.dash < 1.3) return; p.dash = this.t; const k = p.kite, dx = p.wantX - k.x, dy = p.wantY - k.y, l = Math.hypot(dx, dy) || 1, down = l < 1; k.vx += (down ? (this.rng() < 0.5 ? -6 : 6) : dx / l * 13); k.vy += down ? -9 : dy / l * 13; p.tense = Math.min(99, p.tense + 8); this.emit('dash', { id }); }
  /** Reeling in: faster, but the string gets tighter and tighter. */
  hold(id, on) { const p = this.player(id); if (p) p.held = !!on; }
  /** Where two strings cross on the big screen, or null. */
  crossing(p, q) { const near = SKY.eye.z, far = SKY.eye.z - SKY.z, [ax, ay, bx, by, cx, cy, dx, dy] = [p, q].flatMap(o => [o.x / near, (1.5 - SKY.eye.y) / near, o.kite.x / far, (o.kite.y - SKY.eye.y) / far]), d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-6) return null; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t > 0.05 && t < 1 && u > 0.05 && u < 1 ? this.along(p, t * near / (t * near + (1 - t) * far)) : null; }
  /** The point a share w of the way up a string. */
  along(p, w) { return { x: p.x + (p.kite.x - p.x) * w, y: 1.5 + (p.kite.y - 1.5) * w, z: SKY.z * w }; }
  swing(id, s) {
    const p = this.player(id); if (!p || this.state !== 'fly' || p.rest > 0) return false; const power = clamp(+s.power || 0, 0, 1);
    if (p.out) { if (this.t < p.crowAt) return false; p.crowAt = this.t + 5; const to = this.players.filter(q => !q.out && q.back === null).sort((a, b) => b.kites - a.kites)[0]; if (!to) return false; const way = to.kite.x > 0 ? 1 : -1; this.things.push({ kind: 'crow', x: -way * (SKY.half + 3), y: to.kite.y + 0.3, vx: way * (5 + 3 * power), vy: 0, t: this.t }); this.act(p, 'throw'); this.emit('sent', { id }); return true; }
    if (p.back !== null || has(this, p, 'freeze')) return false; p.rest = 0.42; p.busy = this.t + 0.28; p.yank = this.t;
    if (s.kind === 'over' && !this.scare(p)) { p.slack = this.t; p.tense = 12; p.kite.vy -= 1.5; p.kite.vx += this.wind * 1.2; this.emit('dheel', { id }); return true; } // let the string run
    p.kite.vy += 3.5 * power; p.tense += 10 + 16 * power; p.slack = -9; let any = this.scare(p);
    for (const q of this.players) {
      if (q === p || q.out || q.back !== null || this.t < q.safe) continue; const c = this.crossing(p, q); if (!c) continue; any = true; if (spend(this, q, 'shield')) continue;
      const special = p.ready, slack = this.t - q.slack < 1.4, above = p.kite.y > q.kite.y + 0.3 ? 1.3 : 1, tight = 0.65 + Math.min(1, p.tense / 100) * 0.7, strong = has(this, p, 'super'), hurt = 0.5 * (9 + 17 * power) * above * tight * (p.bot ? 0.8 : 1) * (p.glass > this.t ? 1.8 : 1) * (special ? 2.2 : 1) * (strong ? 2 : 1) * (slack ? 0.35 : 1);
      if (special) { p.ready = false; p.skill = 0; this.emit('special', { id, x: c.x, y: c.y, z: c.z }); } if (strong) spend(this, p, 'super'); p.skill = Math.min(1, p.skill + 0.09); q.string -= hurt; q.hot = this.t; if (slack) { p.string -= hurt * 0.9; this.emit('slip', { id: q.id, by: id }); }
      this.emit('saw', { id, to: q.id, x: c.x, y: c.y, z: c.z, left: Math.max(0, q.string) }); if (q.string <= 0) this.sever(q, p); if (p.string <= 0) { this.sever(p, q); break; }
    }
    this.charge(p, 0); if (!any) this.emit('swing', { id, kind: s.kind, power }); return true;
  }
  scare(p) { let any = false; for (const o of this.things) if (o.kind === 'eagle' && !o.scared && Math.hypot(o.x - p.kite.x, o.y - p.kite.y) < 2.6) { o.scared = true; o.vx = Math.sign(o.x - p.kite.x || 1) * 9; o.vy = 5; this.charge(p, 0.5); any = true; this.emit('scared', { id: p.id, n: 0, x: o.x, y: o.y }); } return any; }
  /** Cuts, stars and scared eagles fill the special cut. */
  charge(p, n) { p.skill = Math.min(1, p.skill + n); if (p.skill >= 1 && !p.ready) { p.ready = true; this.emit('charged', { id: p.id }); } }
  sever(q, p, how = 'cut') {
    if (q.back !== null || q.out) return; if (spend(this, q, 'life')) { q.string = 60; q.tense = 30; q.safe = this.t + 1.5; this.emit('saved', { id: q.id }); return; }
    q.kites--; q.cut++; q.back = this.t + 2.6; this.loose.push({ x: q.kite.x, y: q.kite.y, vx: this.wind * 0.5 + this.gauss(), color: q.index, t: this.t }); q.anim = { name: 'sad', at: this.t, hold: true }; if (p) { p.points += 3; p.cuts++; this.charge(p, 0.4); this.stats.cuts[p.name] = (this.stats.cuts[p.name] ?? 0) + 1; }
    this.emit('kati', { id: p?.id, to: q.id, n: q.kites, how, x: q.kite.x, y: q.kite.y }); if (q.kites <= 0) { q.out = true; q.place = this.players.filter(o => !o.out).length + 1; this.emit('knocked', { id: q.id, place: q.place }); }
  }
  finish() {
    const up = this.players.filter(p => !p.out).sort((a, b) => b.kites - a.kites || b.points - a.points), best = up[0] ?? this.players.toSorted((a, b) => a.place - b.place)[0]; best.place = 1; best.points += 5; this.winners = [best]; this.winner = best.index; this.go('over');
    for (const p of this.players) p.anim = { name: p === best ? 'bhangra' : 'sad', at: this.t, hold: true }; this.emit('over', { ids: [best.id] });
  }
  board() { return this.players.map(p => ({ team: p.index, name: p.name, score: p.kites, active: false })); }
  step(dt) {
    const base = Math.sin(this.t * 0.35) * 2.2 + Math.sin(this.t * 0.9 + 1) * 1.1; if (this.state === 'ready') { this.wind = base; this.move(dt); if (this.stateT > 2.6) { this.go('fly'); this.emit('bell', {}); } return; }
    if (!this.rough && this.stateT > this.late) { this.rough = true; this.emit('double', {}); } // from here on strings no longer mend, so somebody has to fall
    if (this.stateT > this.gustAt) { this.gust = { v: (this.rng() < 0.5 ? -1 : 1) * (5 + this.rng() * 3.5 + (this.rough ? 3 : 0)), t: this.t, len: 2.4 + this.rng() * 1.4 }; this.gustAt = this.stateT + (this.rough ? 6 : 9) + this.rng() * 6; this.emit('gust', { way: Math.sign(this.gust.v) }); }
    let push = 0; if (this.gust) { const f = (this.t - this.gust.t - 0.7) / this.gust.len; if (f >= 1) this.gust = null; else if (f > 0) push = this.gust.v * Math.sin(f * Math.PI); } this.wind = base * (this.rough ? 1.4 : 1) + push;
    for (const p of this.players) {
      p.rest = Math.max(0, p.rest - dt); if (p.out) { if (p.bot && this.t > p.crowAt && this.rng() < 0.004) this.swing(p.id, { kind: 'flat', power: 0.5 }); continue; }
      if (p.back !== null && this.t >= p.back) { this.fresh(p); p.anim = { name: 'fly', at: this.t, hold: true }; this.emit('ready', { id: p.id }); } if (p.back !== null) continue; if (p.bot) this.think(p);
      const v = Math.hypot(p.kite.vx, p.kite.vy), calm = 26 + v * 2.4 + Math.abs(this.wind) * 2.6 + (p.held ? 62 : 0), to = this.t - p.slack < 1.4 ? 10 : calm; p.tense += (to - p.tense) * Math.min(1, dt * (to > p.tense ? 0.8 : 1.5)); p.skill = Math.min(1, p.skill + dt * 0.008);
      if (p.tense > 100) { p.string -= (p.tense - 90) * dt * 3.2; if (this.t - (p.warned ?? -9) > 1.4) { p.warned = this.t; this.emit('tight', { id: p.id }); } if (p.string <= 0) this.sever(p, null, 'snap'); } else if (this.t - p.hot > 1.5 && !this.rough) p.string = Math.min(100, p.string + dt * 2.4); p.tense = Math.min(112, p.tense);
    }
    this.move(dt); for (const p of this.players) { if (p.back !== null || p.out) continue; let c = null; for (const q of this.players) if (q !== p && !q.out && q.back === null && this.t >= q.safe) c ??= this.crossing(p, q); if (!!c !== !!p.cross) { p.cross = c; if (c && this.t - (p.told ?? -9) > 1) { p.told = this.t; this.emit('crossed', { id: p.id }); } } p.cross = c; }
    this.weather(dt);
    if ((this.nextThing -= dt) < 0) { this.nextThing = 1.7 + this.rng() * 1.8; const bird = this.rng() < 0.22, way = this.rng() < 0.5 ? 1 : -1, x = (this.rng() * 2 - 1) * (SKY.half - 1); this.things.push(bird ? { kind: 'crow', x: -way * (SKY.half + 3), y: SKY.low + 2 + this.rng() * 8, vx: way * 4.5, vy: 0, t: this.t } : (r => r < 0.3 ? { kind: 'orb', what: pick(this.rng, ORBS) } : r < 0.42 ? { kind: 'glass' } : r < 0.55 ? { kind: 'lift', x, y: SKY.low - 1, vx: 0, vy: 1.6, t: this.t } : r < 0.68 ? { kind: 'gold' } : { kind: 'star' })(this.rng())); const o = this.things.at(-1); if (o.x === undefined) Object.assign(o, { x, y: SKY.high + 2, vx: 0, vy: -1.5, t: this.t }); }
    const flying = this.players.filter(p => p.back === null && !p.out);
    for (const o of this.things) if (o.kind === 'eagle') {
      if (o.scared) { o.x += o.vx * dt; o.y += o.vy * dt; if (Math.abs(o.x) > SKY.half + 5 || o.y > SKY.high + 6) o.done = true; continue; }
      const prey = flying.reduce((a, p) => !a || p.kites * 10 + p.points > a.kites * 10 + a.points ? p : a, null); if (!prey || this.t - o.t > 14) { o.scared = true; o.vx = 6; o.vy = 5; continue; }
      const dx = prey.kite.x - o.x, dy = prey.kite.y - o.y, l = Math.hypot(dx, dy) || 1, v = 4.6; o.vx += (dx / l * v - o.vx) * dt * 2; o.vy += (dy / l * v - o.vy) * dt * 2; o.x += o.vx * dt; o.y += o.vy * dt; if (l < 1 && this.t >= prey.safe && this.t - (o.bit ?? -9) > 1.6) { o.bit = this.t; o.vx = -dx / l * 9; o.vy = 6; if (spend(this, prey, 'shield')) continue; prey.string -= 34; prey.hot = this.t; prey.kite.vx += Math.sign(dx) * 6; this.emit('peck', { id: prey.id, x: o.x, y: o.y, eagle: true }); if (prey.string <= 0) this.sever(prey, null); }
    }
    for (const o of this.things) {
      if (o.kind === 'eagle') continue; const good = o.kind !== 'crow'; if (good && o.kind !== 'lift') for (const p of flying) if (has(this, p, 'magnet')) { const dx = p.kite.x - o.x, dy = p.kite.y - o.y, l = Math.hypot(dx, dy) || 1; if (l < 6) { o.x += dx / l * 7 * dt; o.y += dy / l * 7 * dt; } }
      o.x += (o.vx + (good ? this.wind * 0.15 : 0)) * dt; o.y += o.vy * dt + (good ? 0 : Math.sin(this.t * 3 + o.t) * dt); if (Math.abs(o.x) > SKY.half + 5 || o.y < SKY.low - 2 || o.y > SKY.high + 3) o.done = true;
      for (const p of flying) if (!o.done && p.back === null && Math.hypot(p.kite.x - o.x, p.kite.y - o.y) < (o.kind === 'lift' ? 1.5 : 1.05)) {
        if (o.kind === 'lift') { if (this.t - (p.lifted ?? -9) > 2) { p.lifted = this.t; p.kite.vy += 12; p.tense = Math.min(p.tense, 30); p.string = Math.min(100, p.string + 12); this.emit('lift', { id: p.id, x: o.x, y: o.y }); } continue; }
        if (!good) { if (this.t < p.safe) continue; o.done = true; if (spend(this, p, 'shield')) continue; p.string -= 26; p.hot = this.t; p.kite.vx += o.vx; this.emit('peck', { id: p.id, x: o.x, y: o.y }); if (p.string <= 0) this.sever(p, null); continue; }
        o.done = true; if (o.kind === 'orb') give(this, p, o.what, this.players.filter(q => q !== p && !q.out)); else if (o.kind === 'glass') { p.glass = this.t + 10; p.string = 100; this.emit('glass', { id: p.id, x: o.x, y: o.y }); } else { const n = o.kind === 'gold' ? 3 : 1; p.points += n; p.string = Math.min(100, p.string + 8 * n); this.charge(p, 0.12 * n); this.emit('star', { id: p.id, n, x: o.x, y: o.y }); }
      }
    }
    for (const l of this.loose) { l.x += (l.vx + Math.sin(this.t * 2 + l.t) * 1.2 + this.wind * 0.3) * dt; l.y -= 1.1 * dt; for (const p of flying) if (!l.done && p.back === null && p.index !== l.color && this.t - l.t > 0.8 && Math.hypot(p.kite.x - l.x, p.kite.y - l.y) < 1.1) { l.done = true; p.points += 1; p.string = 100; this.charge(p, 0.35); this.emit('loot', { id: p.id, n: 1, x: l.x, y: l.y }); } if (l.y < 0) l.done = true; }
    this.things = this.things.filter(o => !o.done); this.loose = this.loose.filter(o => !o.done); if (this.players.filter(p => !p.out).length <= 1 || this.stateT > this.late + 80) this.finish();
  }
  /** A thundercloud drifts through and strikes the kites inside it; an eagle goes for whoever is in the lead. */
  weather(dt) {
    if (!this.cloud && this.stateT > this.cloudAt) { const way = this.rng() < 0.5 ? 1 : -1; this.cloud = { x: -way * (SKY.half + 4), y: SKY.low + 4 + this.rng() * 5, vx: way * 1.7, at: this.t + 3, bolt: -9 }; this.emit('storm', {}); }
    const c = this.cloud; if (c) { c.x += c.vx * dt; if (Math.abs(c.x) > SKY.half + 5) { this.cloud = null; this.cloudAt = this.stateT + (this.rough ? 3 : 12) + this.rng() * 8; } else if (this.t > c.at) { c.at = this.t + 1.5; const hit = this.players.filter(p => p.back === null && !p.out && this.t >= p.safe && Math.abs(p.kite.x - c.x) < STORM.half && Math.abs(p.kite.y - c.y + 0.7) < STORM.deep); if (hit.length) c.bolt = this.t; for (const p of hit) { if (spend(this, p, 'shield')) continue; p.string -= 24; p.hot = this.t; p.kite.vy -= 7; this.emit('zap', { id: p.id, x: p.kite.x, y: p.kite.y }); if (p.string <= 0) this.sever(p, null); } } }
    if (this.stateT > this.eagleAt) { this.eagleAt = this.stateT + 26 + this.rng() * 8; const way = this.rng() < 0.5 ? 1 : -1; this.things.push({ kind: 'eagle', x: -way * (SKY.half + 3), y: SKY.high, vx: way * 4, vy: -1, t: this.t }); this.emit('eagle', {}); }
  }
  /** The kite swings round on the wind instead of stopping dead: it has weight, and turns wide when it is fast. */
  move(dt) {
    for (const p of this.players) {
      if (p.back !== null || p.out) continue; const k = p.kite, icy = has(this, p, 'freeze'), quick = (p.held ? 1.45 : 1) * (has(this, p, 'speed') ? 1.5 : 1), slack = this.t - p.slack < 1.4, pull = icy ? 0 : slack ? 0.7 : 2.1 * quick, stiff = slack ? 1.4 : 3 * quick, along = Math.sign(this.wind) === Math.sign(p.wantX - k.x) ? 1 : 0.4; // with the wind behind it a kite is faster
      k.vx += ((p.wantX - k.x) * pull - k.vx) * Math.min(1, dt * stiff) + this.wind * dt * (slack ? 2.6 : 0.95 + along * 0.5); k.vy += ((p.wantY - k.y) * pull - k.vy - (slack ? 1.2 : 0)) * Math.min(1, dt * stiff) + Math.sin(this.t * 2.3 + p.index * 2) * dt * 1.6;
      const v = Math.hypot(k.vx, k.vy), top = (this.t - p.dash < 0.4 ? 17 : 9 * quick) + Math.abs(this.wind) * 0.4 * along; if (v > top) { k.vx *= top / v; k.vy *= top / v; } k.x = clamp(k.x + k.vx * dt, -SKY.half - 1, SKY.half + 1); k.y = clamp(k.y + k.vy * dt, SKY.low - 0.6, SKY.high + 0.5);
    }
  }
  think(p) {
    const sharp = 1 / this.level; p.held = p.held && p.tense < 86; if (p.cross && p.rest <= 0 && this.rng() < 0.018 * sharp) this.swing(p.id, { kind: p.tense > 88 || (p.string < 35 && this.rng() < 0.5) ? 'over' : 'under', power: 0.3 + this.rng() * 0.6 }); if (this.t < p.botAt) return; p.botAt = this.t + (0.7 + this.rng() * 1.3) * this.level;
    const c = this.cloud, set = (x, y) => { p.wantX = clamp(x, -SKY.half, SKY.half); p.wantY = clamp(y, SKY.low, SKY.high); if (has(this, p, 'confuse')) p.wantX *= -1; }; if (c && Math.abs(p.kite.x - c.x) < STORM.half + 1 && Math.abs(p.kite.y - c.y) < STORM.deep + 1 && this.rng() < 0.7) return set(c.x - Math.sign(c.vx) * 6, p.wantY); if (this.rng() < 0.35 && this.things.some(o => o.kind === 'eagle' && !o.scared && Math.hypot(o.x - p.kite.x, o.y - p.kite.y) < 2.2)) return void this.swing(p.id, { kind: 'flat', power: 0.5 });
    const good = this.things.filter(o => !['crow', 'eagle'].includes(o.kind)).sort((a, b) => Math.hypot(a.x - p.kite.x, a.y - p.kite.y) - Math.hypot(b.x - p.kite.x, b.y - p.kite.y)), foes = this.players.filter(q => q !== p && q.back === null && !q.out), q = foes[Math.floor(this.rng() * foes.length)];
    if (good[0] && this.rng() < 0.4) set(good[0].x, good[0].y - 1.5); else if (q && this.rng() < 0.8) { set(q.kite.x + Math.sign(q.x - p.x) * 2.5, q.kite.y + 1.5); if (p.tense < 60 && this.rng() < 0.4) p.held = true; } else set((this.rng() * 2 - 1) * SKY.half, SKY.low + this.rng() * (SKY.high - SKY.low));
  }
  note() { const w = this.wind ?? 0; return this.state === 'over' ? '' : this.state === 'fly' ? `Wind ${w < 0 ? '←' : '→'} ${'●'.repeat(clamp(Math.round(Math.abs(w) / 2), 0, 5)) || '○'}${this.rough ? '  |  Toofan! Strings do not mend' : this.cloud ? '  |  Keep out of the storm cloud' : ''}` : 'Get ready'; }
  panel(p) { return { text: p.out ? 'Out' : `${'◆'.repeat(Math.max(0, p.kites))}`, bar: p.back !== null || p.out ? 0 : p.string / 100, hot: p.string > 35, bar2: p.back !== null || p.out ? 0 : Math.min(1, p.tense / 100), hot2: p.tense > 84, label: p.out ? 'Sends crows' : p.back !== null ? 'Kite cut!' : p.tense > 92 ? 'Too tight! Swing down' : p.cross ? 'Crossed: pull!' : this.t - p.slack < 1.4 ? 'Slack' : p.ready ? 'Special cut ready' : p.glass > this.t ? 'Glass string' : 'String' }; }
  summary() { const [n, k] = Object.entries(this.stats.cuts).sort((a, b) => b[1] - a[1])[0] ?? []; return k ? `Most kites cut: ${n}, ${k}` : ''; }
}
