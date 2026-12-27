// Every-player-for-themselves sports: hurdles, gully cricket and penalty shoot-out.
// No DOM and no rendering. Metres, seconds, real time. Players running "up" the field face -z (side +1).
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const G = 9.81;

export class Contest {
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
  /** Where the phone points: x -1 left to 1 right, y -1 down to 1 up, roll -1 to 1 (wrist tilt). */
  aim(id, x, y, roll = 0) { const p = this.player(id); if (p && !p.bot) { const k = 0.35; p.px = (p.px ?? 0) + (clamp(x, -1, 1) - (p.px ?? 0)) * k; p.py = (p.py ?? 0) + (clamp(y, -1, 1) - (p.py ?? 0)) * k; p.roll = (p.roll ?? 0) + (clamp(roll, -1, 1) - (p.roll ?? 0)) * k; } }
  /** Finger pressed on or lifted off the phone screen. */
  hold() {}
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
const RUNUP = -18.5, RUN_SPEED = 7.4;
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
      p.anim = null; p.y = 0; p.prop = p === this.batter ? 'bat' : null; p.wear = p === this.batter ? ['helmet', 'pads'] : [];
      if (p === this.batter) Object.assign(p, { x: -0.42, z: PITCH.bat, side: 1 });
      else if (p === this.bowler) Object.assign(p, { x: 0.35, z: RUNUP, side: -1 });
      else Object.assign(p, { x: 21 * (p.index % 2 ? 1 : -1), z: -7 + p.index * 4, side: -1 });
    }
    this.active = [this.batter];
    this.emit('call', { text: `${this.batter.name} to bat` });
    this.nextBall();
  }
  nextBall() {
    this.go('wait'); this.pending = null; this.delivery = null; this.shot = null; this.result = null; this.shotTaken = false; this.runs = 0; this.spot = null; this.cue = null;
    Object.assign(this.batter, { x: -0.42, z: PITCH.bat, vx: 0, vz: 0, anim: { name: 'stance', at: this.t, hold: true } });
    this.bowler.anim = null; this.keeperBall = false;
    this.emit('ready', { id: this.bowler.id });
  }
  task(id) {
    if (this.batter.id === id) return { title: 'You are batting', hint: 'Swing when the ring closes. Down = drive, sideways = pull or cut, up = big six.', act: false };
    if (this.bowler.id === id) return this.state === 'wait' ? { title: 'Point, then tap', hint: 'Point your phone to move the target on the pitch. Tap the screen to start your run-up.', act: true, mode: 'aim' } : this.state === 'runup' ? { title: 'Swing to bowl!', hint: 'Swing over your shoulder as you reach the line. Harder is faster, sideways spins it.' } : { title: 'Bowling', hint: '' };
    return { title: 'Fielding', hint: `${this.batter.name} is batting.` };
  }
  swing(id, s) {
    s = { kind: s.kind, power: clamp(+s.power || 0, 0, 1), aim: clamp(+s.aim || 0, -1, 1), t: this.t, ago: clamp(+s.ago / 1000 || 0, 0, 0.25) };
    if (id === this.bowler.id && this.state === 'runup' && !this.pending && this.t > this.releaseAt - 0.5) { this.pending = s; return true; }
    if (id === this.batter.id && this.state === 'flight' && !this.shotTaken) { if (s.ago && this.delivery.at - this.t + s.ago > 0.3) return false; /* only a backlift */ this.shotTaken = true; this.tryBat(s); return true; }
    return false;
  }
  hold(id, on) { if (id !== this.bowler.id || this.state !== 'wait' || this.stateT < 0.5) return; if (on) this.pressed = true; else if (this.pressed) { this.pressed = false; this.startRun(); } } // a tap; dragging can still aim
  startRun() { this.go('runup'); this.pending = null; this.releaseAt = this.t + (PITCH.bowl - RUNUP) / RUN_SPEED; this.act(this.bowler, 'bowl', this.releaseAt); this.cue = { id: this.bowler.id, at: this.releaseAt }; this.emit('turn', { id: this.bowler.id, inSec: this.releaseAt - this.t }); this.emit('runup', { id: this.bowler.id }); }
  release() {
    const p = this.bowler, s = this.pending ?? { kind: 'over', power: 0.35, aim: 0, t: this.releaseAt, weak: true }, b = this.ball;
    const err = p.bot ? this.gauss() * 0.08 : Math.abs(s.t - (s.ago ?? 0) - 0.1 - p.lag - this.releaseAt), q = s.weak ? 0.45 : clamp(1.15 - Math.abs(err) / (0.3 * this.level), 0.15, 1);
    const spin = s.kind === 'flat' ? (s.aim || 0.5) : 0, spot = { x: this.spot.x + this.gauss() * 0.4 * (1 - q), z: clamp(this.spot.z + this.gauss() * 2 * (1 - q), 2.4, 8.6) };
    const speed = (spin ? 12 + s.power * 3 : 12.5 + 8.5 * s.power) * (0.8 + 0.2 * q) / Math.sqrt(this.level) * (this.batter.bot ? 1 : 0.86);
    const kind = spin ? 'spin' : spot.z > 7.4 ? 'yorker' : s.power > 0.5 ? 'fast ball' : 'slower ball';
    Object.assign(b, { x: p.x - 0.2, y: 2.1, z: PITCH.bowl + 0.5 });
    const time = (spot.z - b.z) / speed; b.vx = (spot.x - b.x) / time; b.vz = speed; b.vy = (0.04 - b.y + 0.5 * G * time * time) / time;
    const after = speed * 0.88, t2 = (PITCH.bat - 0.55 - spot.z) / after, up = clamp(3.7 - (spot.z - 4) * 0.62, 0.9, 3.8), toStumps = (PITCH.crease - spot.z) / after;
    const line = clamp(spot.x + b.vx * 0.88 * toStumps + spin * 0.55, -0.7, 0.7);
    this.delivery = { kind, bounced: false, at: this.t + time + t2, after, up, vx: (line - spot.x) / Math.max(0.08, toStumps), kmh: Math.round(speed * 6), line, spot };
    this.cue = { id: this.batter.id, at: this.delivery.at };
    this.go('flight');
    this.emit('delivery', { id: this.bowler.id, ball: kind, kmh: this.delivery.kmh });
    this.emit('turn', { id: this.batter.id, inSec: this.delivery.at - this.t });
    if (this.batter.bot) this.botAt = this.rng() < 0.08 ? null : this.delivery.at + this.gauss() * 0.13;
  }
  tryBat(s) {
    const p = this.batter, lag = p.bot ? 0 : 0.1 + p.lag + s.ago, off = s.t - lag - this.delivery.at, err = Math.abs(off), window = 0.27 * this.level;
    this.act(p, s.kind === 'under' ? 'loft' : s.kind === 'flat' ? (s.aim < 0 ? 'pull' : 'cut') : 'drive', this.t + 0.1);
    this.emit('swing', { id: p.id, kind: s.kind, power: s.power });
    if (err > window * 1.5) { this.emit('miss', { id: p.id, why: off < 0 ? 'Too early' : 'Too late' }); return; }
    s.off = off; s.quality = clamp(1 - Math.max(0, err - 0.07) / window, 0, 1);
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
    this.emit('hit', { id: p.id, shot, kmh: Math.round(v * 5), quality: q, big: v > 21, why: q > 0.8 ? '' : s.off < 0 ? 'a bit early' : 'a bit late', x: b.x, y: b.y, z: b.z });
    this.cue = null; this.field();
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
      this.walk(bowl, 0.35, RUNUP, dt, 6); bowl.face = undefined; this.cue = null;
      Object.assign(b, { x: bowl.x - 0.2, y: 1.05, z: bowl.z + 0.3 });
      if (bowl.bot) { this.spot ??= { x: this.gauss() * 0.25, z: 4 + this.rng() * 4.4 }; if (this.stateT > 1.6) { this.startRun(); this.pending = { kind: this.rng() < 0.3 ? 'flat' : 'over', power: this.rng(), aim: this.gauss() * 0.8, t: this.releaseAt }; } }
      else { this.spot = { x: (bowl.px ?? 0) * -0.55, z: 5.6 + (bowl.py ?? 0) * -3 }; if (this.stateT > 14) this.startRun(); } // seen from behind the batter, left on the phone is left on screen
    } else if (this.state === 'runup') {
      bowl.vz = RUN_SPEED; bowl.vx = 0; bowl.z = Math.min(PITCH.bowl, bowl.z + RUN_SPEED * dt); if (bowl.z >= PITCH.bowl) bowl.vz = 1;
      Object.assign(b, { x: bowl.x - 0.24, y: 1.2, z: bowl.z });
      if (this.t >= this.releaseAt && (this.pending || this.t > this.releaseAt + 0.16 + bowl.lag)) this.release(); // give a distant phone a moment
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

/* ---------- free kicks ---------- */
export const GOAL = { z: -11, w: 3.66, h: 2.44 };
// Where each round's ball lies (sideways, metres from goal) and how many defenders stand in the wall.
const SPOTS = [[0, 12, 0], [-2.5, 17, 3], [3.5, 17, 3], [-6, 16, 4], [5.5, 19, 4], [0, 21, 5], [-4, 19, 5]], GAP = 6.5;
export const swell = t => 1 - Math.abs(((t * 0.75) % 2) - 1); // power bar: fills, then empties again
export class Penalties extends Contest {
  constructor(o) {
    super(o);
    this.rounds = { short: 3, normal: 5, long: 7 }[o.length] ?? 5;
    this.kick = 0;
    this.ball = { x: 0, y: 0.11, z: 0, vx: 0, vy: 0, vz: 0 };
    this.extras = Array.from({ length: 5 }, (_, i) => ({ id: 'wall' + i, name: '', extra: true, wall: true, index: i, team: 9, side: -1, x: 0, y: 0, z: 0, vx: 0, vz: 0, bot: true, anim: null }));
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
    this.dive = null; this.shot = null; this.outcome = null; this.charge = null; this.cue = null; this.jumpAt = null;
    this.go('aim');
    this.emit('ready', { id: this.shooter.id });
  }
  task(id) {
    if (id === this.shooter?.id) return this.state === 'aim' ? { title: 'Point, hold, let go', hint: 'Point your phone at the goal. Hold the screen for power and let go to shoot. Tilt your wrist to curl it round the wall.', act: true, mode: 'aim', power: true } : { title: 'Shot taken', hint: '' };
    if (id === this.keeper?.id) return { title: 'You are in goal', hint: 'When the ball is kicked, swing left or right to dive. Up = high, down = low.', act: false };
    return { title: 'Watching', hint: `${this.shooter?.name} to shoot.` };
  }
  /** What the shooter is lining up right now. */
  get target() { const p = this.shooter; return { x: (p.px ?? 0) * 4, y: clamp(1.15 + (p.py ?? 0) * 1.7, 0.15, 2.9), curl: Math.abs(p.roll ?? 0) < 0.12 ? 0 : (p.roll ?? 0) * 3.2 }; }
  get power() { return this.charge === null ? 0 : swell(this.t - this.charge); }
  path(to, power, f) { const a = this.spot, bend = 4 * f * (1 - f), arc = (0.25 + to.y * 0.42 + (1 - power) * 0.9) * (this.wall ? 1.15 : 0.6); return { x: a.x + (to.x - a.x) * f - this.dir.rx * to.curl * bend * 0.62, y: 0.11 + (to.y - 0.11) * f + arc * bend, z: a.z + (GOAL.z - a.z) * f - this.dir.rz * to.curl * bend * 0.62 }; }
  blocked(to, power, lift = 0) { const w = this.wall; if (!w) return false; const q = this.path(to, power, w.f), off = Math.abs((q.x - w.x) * this.dir.rx + (q.z - w.z) * this.dir.rz); return off < w.half && q.y < 1.88 + lift && q.y > lift - 0.05; }
  hold(id, on) {
    if (id !== this.shooter.id || this.state !== 'aim' || this.stateT < 0.6) return;
    if (on) this.charge ??= this.t; else if (this.charge !== null) this.shoot(this.target, Math.max(0.12, this.power));
  }
  shoot(to, power) {
    const p = this.shooter, wild = 0.12 + Math.max(0, power - 0.85) * 3.2; this.shot = { to: { x: to.x + this.gauss() * wild, y: Math.max(0.12, to.y + this.gauss() * wild * 0.6), curl: to.curl }, power }; this.charge = null;
    this.go('runup'); this.kickAt = this.t + 0.6; this.from = { x: p.x, z: p.z }; this.act(p, 'kick', this.kickAt);
    if (this.keeper.bot) { const read = this.rng() < 0.42 / this.level; this.botDive = { late: 0.1 + this.rng() * 0.16, x: read ? this.shot.to.x + this.gauss() * 0.5 : (this.rng() * 2 - 1) * 3, y: read ? this.shot.to.y : this.rng() * 2.2 }; }
  }
  swing(id, s) {
    const p = this.keeper, aim = clamp(+s.aim || 0, -1, 1); if (id !== p.id || this.dive || !(this.state === 'flight' || (this.state === 'runup' && this.t > this.kickAt - 0.2))) return false;
    const x = Math.abs(aim) < 0.2 ? p.x : Math.sign(aim) * (1.5 + 1.5 * Math.abs(aim)); this.leap(x, { over: 0.4, flat: 1.15, under: 2 }[s.kind] ?? 1.1, clamp(+s.ago / 1000 || 0, 0, 0.25) + 0.08 + p.lag); return true;
  }
  leap(x, y, early = 0) { const p = this.keeper, away = x - p.x; this.dive = { t: this.t - Math.min(0.3, early), from: p.x, x: Math.abs(away) < 0.55 ? p.x : clamp(x, -3.3, 3.3), y }; p.anim = { name: Math.abs(away) < 0.55 ? 'block' : 'dive', at: this.t, hold: true, right: away < 0, high: y, reach: Math.min(3, Math.abs(away)) }; }
  step(dt) {
    const b = this.ball, p = this.shooter, k = this.keeper;
    if (this.state === 'aim') {
      const x = this.keepX + Math.sin(this.t * 1.4) * 0.3; k.vx = (x - k.x) / dt; k.x = x;
      if (p.bot && this.stateT > 1.9) { for (let i = 0; i < 12; i++) { const to = { x: (this.rng() * 2 - 1) * 3.3, y: 0.3 + this.rng() * 1.9, curl: this.wall ? (this.rng() * 2 - 1) * 3 : 0 }, power = 0.55 + this.rng() * 0.35; if (i === 11 || !this.blocked(to, power, 0.2)) { this.shoot(to, power); break; } } }
      else if (this.stateT > 18) this.shoot(this.target, 0.6);
    } else if (this.state === 'runup') {
      const f = clamp(1 - (this.kickAt - this.t) / 0.6, 0, 1), d = this.dir, x = this.from.x + (this.spot.x - d.fx * 0.28 - d.rx * 0.24 - this.from.x) * f, z = this.from.z + (this.spot.z - d.fz * 0.28 - d.rz * 0.24 - this.from.z) * f;
      p.vx = (x - p.x) / dt; p.vz = (z - p.z) / dt; p.x = x; p.z = z; k.vx = 0;
      if (this.t >= this.kickAt) {
        p.vx = p.vz = 0; const s = this.shot, far = Math.hypot(this.spot.x, this.spot.z - GOAL.z);
        this.time = (0.72 - 0.3 * s.power) * (far / 12) ** 0.6 * Math.sqrt(this.level) * (k.bot ? 1.05 : 1.7); this.start = this.t; this.arrive = this.t + this.time; this.jumpAt = this.t; this.hop = this.rng() < 0.6 ? 0.42 : 0;
        this.go('flight'); this.cue = { id: k.id, at: this.arrive - 0.25 };
        this.emit('hit', { id: p.id, shot: Math.abs(s.to.curl) > 0.6 ? 'curler' : s.to.y < 0.5 ? 'ground shot' : s.to.y > 1.8 ? 'top corner shot' : 'driven shot', kmh: Math.round(62 + 55 * s.power), quality: 1, big: s.power > 0.75, x: b.x, y: 0.2, z: b.z });
        this.emit('turn', { id: k.id, inSec: 0.1 });
      }
    } else if (this.state === 'flight') {
      const f = clamp((this.t - this.start) / this.time, 0, 1), o = { x: b.x, y: b.y, z: b.z }, q = this.path(this.shot.to, this.shot.power, f); Object.assign(b, q); b.vx = (b.x - o.x) / dt; b.vy = (b.y - o.y) / dt; b.vz = (b.z - o.z) / dt;
      if (this.wall && !this.shot.past && f >= this.wall.f) { this.shot.past = true; if (this.blocked(this.shot.to, this.shot.power, this.lift())) return this.decide('wall'); }
      if (k.bot && this.botDive && this.t >= this.start + this.botDive.late) { this.leap(this.botDive.x, this.botDive.y); this.botDive = null; }
      if (f >= 1 && (this.dive || k.bot || this.t > this.arrive + Math.min(0.2, k.lag))) this.decide();
    } else if (this.state === 'result') {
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
    const saved = !why && !wide && b.x > low - 0.5 && b.x < high + 0.5 && (d ? Math.abs(b.y - d.y) < 1.1 || Math.abs(b.x - d.from) < 0.4 && b.y < 2 : b.y < 1.9);
    this.outcome = why ?? (wide ? (Math.abs(Math.abs(b.x) - GOAL.w) < 0.12 && b.y < GOAL.h ? 'post' : 'wide') : saved ? 'save' : 'goal'); this.cue = null;
    p.marks.push(this.outcome === 'goal');
    if (this.outcome === 'goal') { p.points++; b.vz = -7; p.anim = { name: 'cheer', at: this.t, hold: true }; }
    else { p.anim = { name: 'sad', at: this.t, hold: true }; if (saved) { k.saves++; b.vz = 5; b.vx *= 0.4; b.vy = 2.5; } else if (why || this.outcome === 'post') { b.vz *= -0.35; b.vx *= -0.3; b.vy = 2; } else { b.vz = Math.min(b.vz, -9); } }
    this.go('result');
    this.emit('kick', { key: this.outcome, id: p.id, keeper: k.id });
  }
  note() { return this.state === 'over' ? '' : this.round > this.rounds ? 'Sudden death' : `Round ${this.round} of ${this.rounds}${this.wall ? `, ${Math.round(Math.hypot(this.spot.x, this.spot.z - GOAL.z))} m with a wall of ${this.wall.n}` : ', no wall'}`; }
  summary() { const k = this.players.reduce((a, p) => p.saves > a.saves ? p : a); return k.saves ? `Best keeper: ${k.name}, ${k.saves} ${k.saves === 1 ? 'save' : 'saves'}` : ''; }
}
