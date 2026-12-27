// Every-player-for-themselves sports: hurdles, gully cricket and penalty shoot-out.
// No DOM and no rendering. Metres, seconds, real time. Players running "up" the field face -z (side +1).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const G = 9.81;

class Contest {
  constructor({ players, level = 'normal', rng = Math.random }) {
    this.rng = rng;
    this.level = { easy: 1.35, normal: 1, pro: 0.72 }[level] ?? 1; // bigger is more forgiving
    this.players = players.map((p, i) => ({ id: p.id, name: p.name, look: p.look, bot: !!p.bot, index: i, team: i, side: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0, lag: 0, points: 0, anim: null, prop: null }));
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
  swing() { return false; } run() {} jump() {}
  update(dt) { dt = Math.min(dt, 0.1); const n = Math.ceil(dt / 0.017); for (let i = 0; i < n; i++) { this.t += dt / n; this.stateT += dt / n; if (this.state !== 'over') this.step(dt / n); } }
  board() { return this.players.map(p => ({ team: p.index, name: p.name, score: p.points, active: this.active?.includes(p) })); }
}

/* ---------- hurdles ---------- */
export const TRACK = { length: 100, hurdles: [16, 28, 40, 52, 64, 76, 88], lane: 1.35, hurdle: 0.76 };
export class Hurdles extends Contest {
  constructor(o) {
    super(o);
    this.races = { short: 1, normal: 3, long: 5 }[o.length] ?? 3;
    this.race = 0;
    this.stats.best = null;
    this.line();
  }
  line() {
    this.race++;
    this.players.forEach((p, i) => { Object.assign(p, { x: (i - (this.players.length - 1) / 2) * TRACK.lane, z: 0, y: 0, vz: 0, dist: 0, speed: 0, energy: 0, next: 0, jumpAt: -9, stumble: 0, time: null, place: null, down: [], skill: 0.62 + this.rng() * 0.26 }); this.act(p, 'marks'); p.anim.hold = true; });
    this.go('ready');
    this.set = this.shot = false;
    this.active = null;
    this.emit('call', { text: this.races > 1 ? `Race ${this.race} of ${this.races}` : 'On your marks' });
  }
  /** energy 0-1: how hard the phone is being pumped. */
  run(id, energy) { const p = this.player(id); if (p && !p.bot) p.energy = clamp(+energy || 0, 0, 1); }
  jump(id) { const p = this.player(id); if (p && this.state === 'race' && this.t - p.jumpAt > 0.68 && p.time === null) { p.jumpAt = this.t - Math.min(p.lag, 0.12); this.act(p, 'hurdle', p.jumpAt); this.emit('jump', { id }); } }
  task(id) {
    const p = this.player(id);
    return this.state === 'ready' ? { title: 'Get set', hint: 'Pump your arm like you are sprinting when the gun goes.' } : p.time !== null ? { title: `${['1st', '2nd', '3rd', '4th'][p.place - 1]}`, hint: `${p.time.toFixed(2)} s` } : { title: 'Run!', hint: 'Pump your arm. Tap the screen to jump.' };
  }
  step(dt) {
    if (this.state === 'ready') {
      if (!this.set && this.stateT > 1.9) { this.set = true; this.emit('call', { text: 'Set…' }); for (const p of this.players) { this.act(p, 'set'); p.anim.hold = true; } }
      if (this.stateT > 3.1) { this.go('race'); this.gun = this.t; this.emit('gun', {}); for (const p of this.players) p.anim = null; }
      return;
    }
    if (this.state === 'result') { for (const p of this.players) { p.speed *= 1 - dt * 1.4; p.vz = -p.speed; p.z -= p.speed * dt; } if (this.stateT > 4) this.race >= this.races ? this.finish() : this.line(); return; }
    let finished = 0;
    for (const p of this.players) {
      if (p.bot) {
        const pace = p.skill * (this.level > 1 ? 0.88 : this.level < 1 ? 1.1 : 1);
        p.energy = clamp(pace + Math.sin(this.t * 1.7 + p.index * 2) * 0.07, 0, 1);
        const h = TRACK.hurdles[p.next]; if (h !== undefined && p.time === null) { p.aimOff ??= p.speed * 0.31 + this.gauss() * 0.42; if (h - p.dist < p.aimOff) { this.jump(p.id); if (this.t - p.jumpAt < 0.05) p.aimOff = null; } }
      }
      p.stumble = Math.max(0, p.stumble - dt);
      const want = p.time !== null ? 0.8 : (2.2 + 7.3 * p.energy) * (p.stumble > 0 ? 0.55 : 1), rate = p.speed < want ? 1.7 : 1.3;
      p.speed += (want - p.speed) * Math.min(1, dt * rate);
      p.dist += p.speed * dt; p.z = -p.dist; p.vz = -p.speed;
      const j = (this.t - p.jumpAt) / 0.64; p.y = j > 0 && j < 1 ? 0.62 * 4 * j * (1 - j) : 0;
      const h = TRACK.hurdles[p.next];
      if (h !== undefined && p.dist >= h) {
        if (p.y < 0.24) { p.stumble = 0.75; p.speed *= 0.5; p.down.push(p.next); this.act(p, 'stumble'); this.emit('crash', { id: p.id, lane: p.index, hurdle: p.next }); } else this.emit('clear', { id: p.id });
        p.next++; p.aimOff = null;
      }
      if (p.dist >= TRACK.length && p.time === null) {
        p.time = this.t - this.gun; p.place = this.players.filter(q => q.time !== null).length;
        p.points += this.players.length - p.place + (p.place === 1 ? 1 : 0);
        if (!this.stats.best || p.time < this.stats.best) { this.stats.best = p.time; this.stats.bestBy = p.name; }
        this.emit('finish', { id: p.id, place: p.place, time: p.time });
        if (p.place === 1) p.anim = { name: 'cheer', at: this.t, hold: true };
      }
      if (p.time !== null) finished++;
    }
    if (finished === this.players.length || this.t - this.gun > 45) { for (const p of this.players) if (p.time === null) { p.time = this.t - this.gun; p.place = ++finished; } this.go('result'); }
  }
  summary() { return this.stats.best ? `Best time: ${this.stats.bestBy}, ${this.stats.best.toFixed(2)} s` : ''; }
}

/* ---------- gully cricket ---------- */
export const PITCH = { bat: 8.9, bowl: -8.6, crease: 9.9, radius: 40, stump: 0.72 };
const FIELD = [[-15, -20, 'Chintu'], [16, -18, 'Bunty'], [-26, 2, 'Pappu'], [25, 4, 'Guddu'], [-7, -34, 'Raju'], [15, 24, 'Munna'], [0, 13.6, 'Keeper']];
export class Cricket extends Contest {
  constructor(o) {
    super(o);
    this.overs = { short: 1, normal: 2, long: 3 }[o.length] ?? 2;
    this.innings = 0;
    this.ball = { x: 0, y: 1, z: PITCH.bowl, vx: 0, vy: 0, vz: 0 };
    this.extras = FIELD.map(([x, z, name], i) => ({ id: 'field' + i, name, extra: true, index: i, team: 9, side: z < 5 ? -1 : 1, x, y: 0, z, vx: 0, vz: 0, home: [x, z], anim: null, bot: true }));
    for (const p of this.players) p.wickets = 0;
    this.stats = { six: 0, four: 0, longest: 0, by: '' };
    this.newInnings();
  }
  newInnings() {
    const n = this.players.length;
    this.batter = this.players[this.innings]; this.bowler = this.players[(this.innings + 1) % n];
    this.balls = 0; this.wickets = 0;
    for (const p of this.players) {
      p.anim = null; p.y = 0; p.prop = p === this.batter ? 'bat' : null;
      if (p === this.batter) Object.assign(p, { x: -0.42, z: PITCH.bat, side: 1 });
      else if (p === this.bowler) Object.assign(p, { x: 0.35, z: -16, side: -1 });
      else Object.assign(p, { x: 21 * (p.index % 2 ? 1 : -1), z: -7 + p.index * 4, side: -1 });
    }
    this.active = [this.batter];
    this.emit('call', { text: `${this.batter.name} to bat` });
    this.nextBall();
  }
  nextBall() {
    this.go('wait'); this.pending = null; this.delivery = null; this.shot = null; this.result = null; this.shotTaken = false; this.runs = 0;
    Object.assign(this.batter, { x: -0.42, z: PITCH.bat, vx: 0, vz: 0, anim: { name: 'stance', at: this.t, hold: true } });
    this.bowler.anim = null; this.keeperBall = false;
    this.emit('ready', { id: this.bowler.id });
  }
  task(id) {
    if (this.batter.id === id) return { title: 'You are batting', hint: 'Swing as the ball reaches you. Down = drive, across = pull or cut, up = big six.', act: false };
    if (this.bowler.id === id) return this.state === 'wait' ? { title: 'Bowl!', hint: 'Swing down hard = fast, gently = slower ball. Across = spin. Up = yorker.', act: true } : { title: 'Bowling', hint: '' };
    return { title: 'Fielding', hint: `${this.batter.name} is batting.` };
  }
  swing(id, s) {
    s = { kind: s.kind, power: clamp(+s.power || 0, 0, 1), aim: clamp(+s.aim || 0, -1, 1), t: this.t, ago: clamp(+s.ago / 1000 || 0, 0, 0.25) };
    if (id === this.bowler.id && this.state === 'wait' && this.stateT > 0.6) { this.pending = s; this.go('runup'); return true; }
    if (id === this.batter.id && this.state === 'flight' && !this.shotTaken) { if (s.ago && this.delivery.at - this.t + s.ago > 0.3) return false; /* only a backlift */ this.shotTaken = true; this.tryBat(s); return true; }
    return false;
  }
  release() {
    const s = this.pending, b = this.ball, slow = this.level;
    const kind = s.kind === 'flat' ? 'spin' : s.kind === 'under' ? 'yorker' : s.power > 0.55 ? 'fast ball' : 'slower ball';
    const speed = { spin: 14, yorker: 19, 'fast ball': 18 + s.power * 5, 'slower ball': 13 }[kind] / Math.sqrt(slow);
    Object.assign(b, { x: this.bowler.x - 0.2, y: 2.1, z: PITCH.bowl + 0.5 });
    const pitchZ = { spin: 5.2, yorker: 8.2, 'fast ball': 4.2, 'slower ball': 5.6 }[kind];
    const line = clamp(s.aim * 0.3 + this.gauss() * 0.13, -0.5, 0.5); // where it passes the stumps
    const time = (pitchZ - b.z) / speed, turn = kind === 'spin' ? (s.aim || 0.5) * 0.45 : 0, px = line - turn;
    b.vx = (px - b.x) / time; b.vz = speed; b.vy = (0.04 - b.y + 0.5 * G * time * time) / time;
    const after = speed * 0.88, t2 = (PITCH.bat - 0.55 - pitchZ) / after, up = { spin: 3.1, yorker: 0.9, 'fast ball': 3.6, 'slower ball': 3.2 }[kind];
    this.delivery = { kind, bounced: false, at: this.t + time + t2, after, up, vx: turn / Math.max(0.12, (PITCH.crease - pitchZ) / after), kmh: Math.round(speed * 5.4), line };
    this.go('flight');
    this.emit('delivery', { id: this.bowler.id, ball: kind, kmh: this.delivery.kmh });
    this.emit('turn', { id: this.batter.id, inSec: this.delivery.at - this.t });
    if (this.batter.bot) this.botAt = this.rng() < 0.08 ? null : this.delivery.at + this.gauss() * 0.1; 
  }
  tryBat(s) {
    const p = this.batter, lag = p.bot ? 0 : 0.1 + p.lag + s.ago, err = Math.abs(s.t - lag - this.delivery.at), window = 0.2 * this.level;
    this.act(p, s.kind === 'under' ? 'loft' : s.kind === 'flat' ? (s.aim < 0 ? 'pull' : 'cut') : 'drive', this.t + 0.1);
    this.emit('swing', { id: p.id, kind: s.kind, power: s.power });
    if (err > window * 1.5) { this.emit('miss', { id: p.id }); return; }
    s.quality = clamp(1 - Math.max(0, err - 0.05) / window, 0, 1);
    this.shot = s; this.hitAt = Math.max(this.t + 0.02, Math.min(this.delivery.at, this.t + 0.16));
  }
  hit() {
    const s = this.shot, b = this.ball, q = s.quality, p = this.batter;
    const edge = q < 0.3, loft = edge ? 25 + this.rng() * 35 : s.kind === 'under' ? 30 + s.power * 10 : s.power > 0.8 ? 14 : 3;
    // aim 0 goes back past the bowler, ±1 goes square
    const angle = edge ? (this.rng() < 0.5 ? 1 : -1) * (2.3 + this.rng() * 0.6) : s.aim * 1.45 + this.gauss() * (1 - q) * 0.9;
    const v = edge ? 6 + this.rng() * 6 : (9 + 17 * s.power) * (0.55 + 0.45 * q), a = loft * Math.PI / 180;
    b.y = Math.max(b.y, 0.5);
    Object.assign(b, { vx: Math.sin(angle) * Math.cos(a) * v, vz: -Math.cos(angle) * Math.cos(a) * v, vy: Math.sin(a) * v });
    const side = s.aim < -0.35 ? 'leg side' : s.aim > 0.35 ? 'off side' : 'straight';
    const shot = edge ? 'edge' : `${{ under: 'lofted drive', flat: s.aim < 0 ? 'pull' : 'cut', over: 'drive' }[s.kind]}, ${side}`;
    this.emit('hit', { id: p.id, shot, kmh: Math.round(v * 5), quality: q, big: v > 21, x: b.x, y: b.y, z: b.z });
    this.field();
    this.go('play');
  }
  move(b, dt) { b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.04 && b.vy < 0) { b.y = 0.04; b.vy = b.vy < -1 ? -b.vy * 0.45 : 0; b.vx *= 0.9; b.vz *= 0.9; b.down = true; } if (b.y <= 0.05) { b.vx *= 1 - dt * 0.42; b.vz *= 1 - dt * 0.42; } }
  /** Look ahead: does it reach the rope, get caught, or get fielded, and when? */
  field() {
    const b = { ...this.ball, down: false }, men = this.extras;
    for (let t = 0; t < 9; t += 0.02) {
      this.move(b, 0.02);
      if (Math.hypot(b.x, b.z) > PITCH.radius) { this.result = { at: this.t + t, runs: b.down ? 4 : 6, x: b.x, z: b.z, boundary: true }; break; }
      const man = b.y < 2.3 && men.find(m => Math.hypot(m.x - b.x, m.z - b.z) < 0.9 + Math.max(0, t - 0.35) * 5.6);
      if (man) { const caught = !b.down && t > 0.25; if (caught && this.rng() < 0.22) { b.down = true; man.drop = true; continue; }
        this.result = { at: this.t + t, man, caught, x: b.x, z: b.z, y: b.y, runs: caught ? 0 : clamp(Math.floor((t + Math.hypot(b.x, b.z) / 26) / 1.75), 0, 3) }; break; }
    }
    this.result ??= { at: this.t + 5, runs: 3, x: b.x, z: b.z };
    if (this.result.boundary) this.result.man = men.reduce((a, m) => Math.hypot(m.x - b.x, m.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? m : a);
    this.runs = this.result.runs; this.runStart = this.t + 0.35;
  }
  settle(key, runs = 0, out = false) {
    const p = this.batter; p.points += runs; this.balls++;
    if (out) { this.wickets++; p.anim = { name: 'sad', at: this.t, hold: true }; this.bowler.anim = { name: 'cheer', at: this.t, hold: true }; }
    else if (runs >= 4) { p.anim = { name: 'cheer', at: this.t, hold: true }; }
    if (runs === 6) this.stats.six++; if (runs === 4) this.stats.four++;
    this.emit('ball', { key, runs, out, id: p.id, bowler: this.bowler.id, score: p.points });
    this.go('after');
  }
  step(dt) {
    const b = this.ball, bat = this.batter, bowl = this.bowler;
    for (const m of this.extras) {
      const go = this.state === 'play' && this.result?.man === m, near = go ? [this.result.x, this.result.z] : m.home;
      if (go) this.walk(m, ...near, dt, 7.5); else if (this.state !== 'after') this.walk(m, ...near, dt, 4); else m.vx = m.vz = 0;
      if (Math.hypot(m.vx, m.vz) < 0.3) m.face = Math.atan2(b.x - m.x, m.z - b.z); // watch the ball
    }
    if (this.state === 'wait') {
      this.walk(bowl, 0.35, -16, dt, 5); bowl.face = undefined;
      Object.assign(b, { x: bowl.x - 0.2, y: 1.05, z: bowl.z + 0.3 });
      if (bowl.bot && this.stateT > 1.6) this.swing(bowl.id, { kind: ['over', 'over', 'flat', 'under'][Math.floor(this.rng() * 4)], power: this.rng(), aim: this.gauss() * 0.8 });
      else if (this.stateT > 12) this.swing(bowl.id, { kind: 'over', power: 0.4, aim: 0 });
    } else if (this.state === 'runup') {
      const v = 8.2; bowl.vz = v; bowl.vx = 0; bowl.z = Math.min(PITCH.bowl, bowl.z + v * dt);
      Object.assign(b, { x: bowl.x - 0.24, y: 1.2, z: bowl.z });
      if (bowl.anim?.name !== 'bowl' && bowl.z > PITCH.bowl - 2.1) this.act(bowl, 'bowl', this.t + 0.26);
      if (bowl.z >= PITCH.bowl) this.release();
    } else if (this.state === 'flight') {
      const d = this.delivery;
      bowl.vz *= 1 - dt * 4; bowl.z += bowl.vz * dt;
      if (bat.bot && this.botAt && this.t >= this.botAt) { this.botAt = null; const r = this.rng(); this.swing(bat.id, { kind: r < 0.3 ? 'under' : r < 0.6 ? 'flat' : 'over', power: 0.25 + this.rng() * 0.75, aim: this.rng() * 1.8 - 0.9 }); }
      if (this.shot && this.t >= this.hitAt) return this.hit();
      b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (!d.bounced && b.y < 0.04) { d.bounced = true; b.y = 0.04; b.vy = d.up; b.vz = d.after; b.vx = d.vx; this.emit('bounce', { x: b.x, y: 0, z: b.z }); }
      if (b.z > PITCH.crease && !d.past) {
        d.past = true;
        if (Math.abs(b.x) < 0.15 && b.y < PITCH.stump) { b.vz = 1.5; b.vx = this.gauss() * 2; this.bails = this.t; this.emit('stumps', {}); return this.settle('bowled', 0, true); }
      }
      // A late swing from a distant phone may still be coming.
      if (b.z >= 13.2) { b.vx = b.vy = b.vz = 0; if (this.t > d.at + 0.32 * this.level + bat.lag) return this.settle('dot'); b.z = 13.2; b.y = Math.max(b.y, 0.6); }
    } else if (this.state === 'play') {
      this.move(b, dt);
      const r = this.result;
      if (this.t > this.runStart && !r.caught && !r.boundary && this.runs) { // up and down the pitch
        const legs = (this.t - this.runStart) * 7.5 / 17, k = Math.min(legs, this.runs), n = k % 2, z = n <= 1 ? n : 2 - n;
        const to = PITCH.bat - z * 17; bat.vz = (to - bat.z) / dt; bat.z = to; bat.x = -1.1; if (k < this.runs) bat.anim = null; else bat.vz = 0;
      }
      if (this.t >= r.at) {
        const far = Math.hypot(b.x, b.z); if (r.boundary && r.runs === 6 && far > this.stats.longest) { this.stats.longest = Math.round(far * 1.7 + Math.abs(b.vy) * 2 + b.y); this.stats.by = bat.name; }
        if (r.caught) { r.man.anim = { name: 'catch', at: this.t, hold: true }; b.held = r.man; return this.settle('caught', 0, true); }
        if (r.boundary) return this.settle(r.runs === 6 ? 'six' : 'four', r.runs);
        b.held = r.man; if (this.t > this.runStart + this.runs * 17 / 7.5) return this.settle(r.runs ? 'runs' : 'dot', r.runs);
      }
      if (b.held) Object.assign(b, { x: b.held.x, y: 1.1, z: b.held.z - 0.2 * b.held.side, vx: 0, vy: 0, vz: 0 });
    } else if (this.state === 'after') {
      bat.vz = 0; bowl.vz = 0;
      if (this.result?.boundary || !b.held) this.move(b, dt); else Object.assign(b, { x: b.held.x, y: 1.1, z: b.held.z - 0.2 * b.held.side });
      if (this.stateT > 2.6) {
        b.held = null; b.down = false; this.bails = null; for (const m of this.extras) m.anim = null;
        if (this.balls >= this.overs * 6 || this.wickets >= 2) { this.innings++; if (this.innings >= this.players.length) return this.finish(); this.newInnings(); } else this.nextBall();
      }
    }
  }
  board() { return this.players.map(p => ({ team: p.index, name: p.name, score: p === this.batter ? `${p.points}/${this.wickets}` : p.points, active: p === this.batter })); }
  note() { return this.state === 'over' ? '' : `Over ${Math.floor(this.balls / 6)}.${this.balls % 6} of ${this.overs}${this.innings ? `, best so far ${Math.max(...this.players.slice(0, this.innings).map(p => p.points))}` : ''}`; }
  summary() { return `Sixes: ${this.stats.six}, fours: ${this.stats.four}${this.stats.longest ? `\nBiggest six: ${this.stats.by}, ${this.stats.longest} m` : ''}`; }
}

/* ---------- penalties ---------- */
export const GOAL = { z: -11, w: 3.66, h: 2.44 };
export class Penalties extends Contest {
  constructor(o) {
    super(o);
    this.rounds = { short: 3, normal: 5, long: 7 }[o.length] ?? 5;
    this.kick = 0;
    this.ball = { x: 0, y: 0.11, z: 0, vx: 0, vy: 0, vz: 0 };
    for (const p of this.players) { p.marks = []; p.saves = 0; }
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
    for (const p of this.players) Object.assign(p, { y: 0, vx: 0, vz: 0, anim: null, prop: null });
    Object.assign(this.shooter, { x: -0.9, z: 2.6, side: 1 }); Object.assign(this.keeper, { x: 0, z: GOAL.z + 0.35, side: -1, prop: 'gloves', anim: { name: 'keeper', at: this.t, hold: true } });
    this.players.filter(p => p !== this.shooter && p !== this.keeper).forEach((p, i) => Object.assign(p, { x: 5.6 + i * 1.1, z: 1.5, side: 1 }));
    Object.assign(this.ball, { x: 0, y: 0.11, z: 0, vx: 0, vy: 0, vz: 0 });
    this.dive = null; this.shot = null; this.outcome = null;
    this.go('aim');
    this.emit('ready', { id: this.shooter.id });
  }
  task(id) {
    if (id === this.shooter?.id) return this.state === 'aim' ? { title: 'Shoot!', hint: 'Swing left or right to aim. Up = high, down = along the ground.', act: true } : { title: 'Shot taken', hint: '' };
    if (id === this.keeper?.id) return { title: 'You are in goal', hint: 'When the kick is taken, swing left or right to dive.', act: false };
    return { title: 'Watching', hint: `${this.shooter?.name} to shoot.` };
  }
  swing(id, s) {
    s = { kind: s.kind, power: clamp(+s.power || 0, 0, 1), aim: clamp(+s.aim || 0, -1, 1), t: this.t, ago: clamp(+s.ago / 1000 || 0, 0, 0.25) };
    if (id === this.shooter.id && this.state === 'aim' && this.stateT > 0.8) {
      this.shot = s; this.go('runup'); this.kickAt = this.t + 0.62; this.act(this.shooter, 'kick', this.kickAt);
      const k = this.keeper; if (k.bot) { const right = this.rng() < 0.3 / this.level; this.botDive = { at: this.kickAt + 0.12 + this.rng() * 0.12, aim: right ? s.aim + this.gauss() * 0.3 : this.rng() * 2 - 1, kind: right ? s.kind : ['over', 'flat', 'under'][Math.floor(this.rng() * 3)] }; }
      return true;
    }
    if (id === this.keeper.id && !this.dive && (this.state === 'flight' || (this.state === 'runup' && this.t > this.kickAt - 0.3))) {
      const p = this.keeper, aim = Math.abs(s.aim) < 0.22 ? 0 : Math.sign(s.aim) * Math.max(0.45, Math.abs(s.aim));
      // Everyone watches the same screen, so a dive goes the way the swing goes on screen.
      this.dive = { t: this.t - (p.bot ? 0 : Math.min(0.3, p.lag + 0.08 + s.ago)), x: aim * 2.75, y: { over: 0.35, flat: 1.15, under: 2 }[s.kind] ?? 1.1, aim };
      p.anim = { name: aim ? 'dive' : 'block', at: this.t, hold: true, right: aim < 0, high: this.dive.y, reach: Math.abs(this.dive.x) };
      return true;
    }
    return false;
  }
  step(dt) {
    const b = this.ball, s = this.shot, p = this.shooter, k = this.keeper;
    if (this.state === 'aim') {
      k.x = Math.sin(this.t * 1.4) * 0.35; k.vx = Math.cos(this.t * 1.4) * 0.5;
      if (p.bot && this.stateT > 1.8) this.swing(p.id, { kind: ['over', 'flat', 'under'][Math.floor(this.rng() * 3)], power: 0.4 + this.rng() * 0.5, aim: this.rng() * 2 - 1 });
      else if (this.stateT > 14) this.swing(p.id, { kind: 'flat', power: 0.4, aim: 0 });
    } else if (this.state === 'runup') {
      const f = clamp(1 - (this.kickAt - this.t) / 0.62, 0, 1), x = -0.9 + 0.66 * f, z = 2.6 - 2.32 * f;
      p.vx = (x - p.x) / dt; p.vz = (z - p.z) / dt; p.x = x; p.z = z; k.vx = 0;
      if (this.t >= this.kickAt) {
        p.vx = p.vz = 0;
        const high = { over: 0.22 + this.rng() * 0.25, flat: 0.75 + s.power * 0.7, under: 1.25 + s.power * 1.3 }[s.kind] ?? 1, wild = 0.1 + Math.max(0, s.power - 0.75) * 0.9;
        this.to = { x: s.aim * 3.2 + this.gauss() * wild, y: high + this.gauss() * wild * 0.5 };
        this.time = (1.02 - 0.42 * s.power) * Math.sqrt(this.level); this.arrive = this.t + this.time; this.curl = s.kind === 'flat' ? -s.aim * 1.1 : 0;
        const kmh = Math.round(11 / this.time * 3.6 * 1.7);
        this.go('flight'); this.emit('hit', { id: p.id, shot: { over: 'ground shot', flat: Math.abs(s.aim) > 0.4 ? 'curler' : 'driven shot', under: 'top corner' }[s.kind], kmh, quality: 1, big: s.power > 0.8, x: 0, y: 0.2, z: 0 });
        this.emit('turn', { id: k.id, inSec: 0.12 });
      }
    } else if (this.state === 'flight') {
      const f = clamp(1 - (this.arrive - this.t) / this.time, 0, 1), px = b.x, py = b.y, pz = b.z, to = this.to;
      b.x = to.x * f + this.curl * 4 * f * (1 - f) * 0.5; b.z = GOAL.z * f; b.y = 0.11 + (to.y - 0.11) * f + 4 * f * (1 - f) * (to.y > 0.6 ? 0.35 : 0.02);
      b.vx = (b.x - px) / dt; b.vy = (b.y - py) / dt; b.vz = (b.z - pz) / dt;
      if (k.bot && this.botDive && this.t >= this.botDive.at) { const d = this.botDive; this.botDive = null; this.swing(k.id, { ...d, power: 0.8 }); }
      if (f >= 1 && (this.dive || k.bot || this.t > this.arrive + Math.min(0.16, k.lag))) this.decide();
    } else if (this.state === 'result') {
      if (this.outcome === 'goal') { b.vz *= 1 - dt * 5; b.vx *= 1 - dt * 5; }
      b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.11) { b.y = 0.11; b.vy *= -0.5; b.vx *= 0.97; b.vz *= 0.97; }
      if (this.outcome === 'goal') b.z = Math.max(b.z, GOAL.z - 1.7);
      if (this.stateT > 2.7) { this.kick++; this.next(); }
    }
  }
  decide() {
    const b = this.ball, d = this.dive, p = this.shooter, k = this.keeper, wide = Math.abs(b.x) > GOAL.w - 0.05 || b.y > GOAL.h - 0.02;
    const reach = d ? clamp((this.t - d.t + 0.08) / 0.42, 0, 1) : 0, at = d ? d.x * reach : k.x;
    // Hands and body cover the line from where the keeper stood to where they dived.
    const gap = d?.aim ? Math.max(0, Math.abs(b.x - at) - 0.55, (Math.sign(d.x) === Math.sign(b.x) || Math.abs(b.x) < 0.5) ? 0 : 2) : Math.abs(b.x - at);
    const saved = !wide && (d ? gap < 0.5 && Math.abs(b.y - d.y) < (d.aim ? 1.15 : 1.4) : Math.abs(b.x - k.x) < 0.38 && b.y < 1.9);
    this.outcome = wide ? (Math.abs(Math.abs(b.x) - GOAL.w) < 0.12 && b.y < GOAL.h ? 'post' : 'wide') : saved ? 'save' : 'goal';
    p.marks.push(this.outcome === 'goal');
    if (this.outcome === 'goal') { p.points++; b.vz = -7; p.anim = { name: 'cheer', at: this.t, hold: true }; }
    else { p.anim = { name: 'sad', at: this.t, hold: true }; if (saved) { k.saves++; b.vz = 5; b.vx *= 0.4; b.vy = 2.5; } else if (this.outcome === 'post') b.vz = 6; else b.vz = -9; }
    this.go('result');
    this.emit('kick', { key: this.outcome, id: p.id, keeper: k.id });
  }
  note() { return this.state === 'over' ? '' : this.round > this.rounds ? 'Sudden death' : `Round ${this.round} of ${this.rounds}`; }
  summary() { const k = this.players.reduce((a, p) => p.saves > a.saves ? p : a); return k.saves ? `Best keeper: ${k.name}, ${k.saves} ${k.saves === 1 ? 'save' : 'saves'}` : ''; }
}
