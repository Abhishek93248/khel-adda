// Badminton rules and shuttle flight. No DOM and no rendering, so it can be tested in Node.
// Units are metres and seconds. x runs across the court, y up, z along it; the net is z = 0.
// Team 0 defends z > 0 (side +1), team 1 defends z < 0 (side -1).
export const COURT = { halfL: 6.7, halfW: 3.05, singleW: 2.59, short: 1.98, longD: 5.94, net: 1.55 };
const G = 9.81, TERMINAL = 6.8, K = G / (TERMINAL * TERMINAL); // a shuttle falls at about 6.8 m/s
const DT = 1 / 120;
const REACH = 1.9, CHEST = 1.4;
const RUN = 4.6, RUN_SOLO = 4.2, RUN_PAIR = 3.7, REACT = 0.2; // chosen so 2 v 1 comes out even in simulation
export const LEVELS = {
  easy:   { label: 'Easy',   pace: 0.62, window: 0.21, botMiss: 1.6 },
  normal: { label: 'Normal', pace: 0.78, window: 0.19, botMiss: 1 },
  pro:    { label: 'Pro',    pace: 1,    window: 0.17,  botMiss: 0.6 },
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Advance the shuttle one step. Returns 'net' when it hits the net. */
export function stepShuttle(s, dt = DT) {
  const drag = K * Math.hypot(s.vx, s.vy, s.vz);
  s.vx -= drag * s.vx * dt; s.vy -= (G + drag * s.vy) * dt; s.vz -= drag * s.vz * dt;
  const z0 = s.z, y0 = s.y, x0 = s.x;
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  if (z0 !== 0 && z0 * s.z <= 0) {
    const f = z0 / (z0 - s.z), y = y0 + (s.y - y0) * f, x = x0 + (s.x - x0) * f;
    if (y < COURT.net && Math.abs(x) < COURT.halfW + 0.05) {
      s.z = Math.sign(z0) * 0.06; s.x = x; s.y = y;
      s.vz *= -0.06; s.vx *= 0.1; s.vy = Math.min(0, s.vy * 0.2);
      return 'net';
    }
  }
  return null;
}

// Flat 2D flight: how far a shot travels, and its height at distance `netAt`.
function flight(h, angle, speed, netAt) {
  let x = 0, y = h, vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed, netY = -1;
  const dt = 1 / 90;
  for (let i = 0; i < 900 && y > 0; i++) {
    const d = K * Math.hypot(vx, vy);
    vx -= d * vx * dt; vy -= (G + d * vy) * dt;
    const px = x, py = y;
    x += vx * dt; y += vy * dt;
    if (px < netAt && x >= netAt) netY = py + (y - py) * (netAt - px) / (x - px);
  }
  return { range: x, netY };
}

/** Velocity that lands on `to` with the flattest path from `startDeg` upward that clears the net. */
export function solveShot(from, to, { startDeg, maxSpeed = 90, margin = 0.12 }) {
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz) || 0.01;
  const netAt = dist * Math.abs(from.z) / (Math.abs(from.z) + Math.abs(to.z));
  let best = null;
  for (let deg = startDeg; deg <= 80; deg += 3) {
    const a = deg * Math.PI / 180;
    if (flight(from.y, a, maxSpeed, netAt).range < dist) continue;
    let lo = 0.5, hi = maxSpeed;
    for (let i = 0; i < 13; i++) {
      const mid = (lo + hi) / 2;
      if (flight(from.y, a, mid, netAt).range < dist) lo = mid; else hi = mid;
    }
    best = { a, v: hi };
    if (flight(from.y, a, hi, netAt).netY > COURT.net + margin) break;
  }
  best ??= { a: Math.PI / 4, v: maxSpeed };
  const h = Math.cos(best.a) * best.v;
  return { vx: dx / dist * h, vy: Math.sin(best.a) * best.v, vz: dz / dist * h };
}

const SHOTS = {
  smash: { startDeg: -27, margin: 0.06, depth: 4.6 },
  clear: { startDeg: 36, depth: 5.8 },
  drop:  { startDeg: -3, margin: 0.14, depth: 2.2 },
  drive: { startDeg: 0, maxSpeed: 45, depth: 4.9 },
  net:   { startDeg: 34, depth: 1.3 },
  lift:  { startDeg: 52, depth: 5.7 },
};

export class Match {
  /** teams: two arrays of 1-2 players { id, name, bot }. */
  constructor({ teams, target = 11, level = 'normal', rng = Math.random }) {
    this.level = LEVELS[level] ?? LEVELS.normal;
    this.target = target;
    this.cap = target + Math.ceil(target * 0.4);
    this.rng = rng;
    this.teams = teams.map((list, t) => list.map((p, i) => ({
      id: p.id, name: p.name, bot: !!p.bot, team: t, index: i, side: t ? -1 : 1,
      x: 0, z: 0, vx: 0, vz: 0, toX: 0, toZ: 0, swing: null, coolUntil: 0, frozenUntil: 0, lag: 0, botAt: null,
    })));
    this.players = this.teams.flat();
    this.score = [0, 0];
    this.right = [0, 0];            // which player of each pair stands in the right-hand service court
    this.serving = this.rng() < 0.5 ? 0 : 1;
    this.shuttle = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0 };
    this.t = 0;
    this.acc = 0;
    this.events = [];
    this.stats = { rally: 0, longest: 0, fastest: 0, fastestBy: '' };
    this.setupServe();
    for (const p of this.players) { p.x = p.toX; p.z = p.toZ; }
  }

  gauss() { return (this.rng() + this.rng() + this.rng() - 1.5) * 1.15; }
  emit(type, data) { this.events.push({ type, ...data }); }
  takeEvents() { return this.events.splice(0); }
  player(id) { return this.players.find(p => p.id === id); }
  width(team) { return this.teams[team].length > 1 ? COURT.halfW : COURT.singleW; }

  // Everyone tires as a rally goes on, which is what ends rallies between good players.
  get fatigue() { return Math.min(1, this.stats.rally / 22); }
  runSpeed(team) {
    const mates = this.teams[team].length, base = mates < this.teams[1 - team].length ? RUN_SOLO : mates > 1 ? RUN_PAIR : RUN;
    return base * (1 - 0.5 * this.fatigue);
  }

  occupant(team, court) { // court +1 right, -1 left
    const list = this.teams[team];
    return list.length === 1 ? list[0] : list[court > 0 ? this.right[team] : 1 - this.right[team]];
  }

  setupServe() {
    this.state = 'serve';
    this.stateT = 0;
    this.court = this.score[this.serving] % 2 === 0 ? 1 : -1;
    this.server = this.occupant(this.serving, this.court);
    this.receiver = this.occupant(1 - this.serving, this.court);
    this.isServe = true;
    this.plan = null;
    this.landing = null;
    this.lastHitter = null;
    this.stats.rally = 0;
    for (const p of this.players) {
      const mine = p === this.server || p === this.receiver ? this.court : -this.court;
      p.toX = p.side * mine * (p === this.server ? 0.75 : 1.3);
      p.toZ = p.side * (p === this.server ? 2.35 : p.team === this.serving ? 4.7 : 3.7);
      p.swing = null; p.botAt = null;
    }
    this.serverReadyAt = this.t + 0.9;
    this.pendingServe = null;
    this.emit('serve', { id: this.server.id });
  }

  /** One-way delay, in seconds, between a player's phone and the game. */
  setLag(id, seconds) { const p = this.player(id); if (p) p.lag = clamp(+seconds || 0, 0, 0.35); }

  /** A swing from a phone or a bot. kind 'over' | 'under', power 0-1, aim -1 (left) to 1 (right). */
  swing(id, { kind, power, aim }) {
    const p = this.player(id);
    if (!p || this.t < p.coolUntil) return false;
    const s = { t: this.t, kind: kind === 'under' ? 'under' : 'over', power: clamp(+power || 0, 0, 1), aim: clamp(+aim || 0, -1, 1) };
    p.coolUntil = this.t + 0.42;
    this.emit('swing', { id, kind: s.kind, power: s.power });
    if (this.state === 'serve') { if (p === this.server) this.pendingServe = s; } // an early swing serves as soon as it is allowed
    else if (this.state === 'rally') p.swing = s;
    return true;
  }

  holdShuttle() {
    const p = this.server;
    Object.assign(this.shuttle, { x: p.x - p.side * 0.25, y: 1.05, z: p.z - p.side * 0.45, vx: 0, vy: 0, vz: 0 });
  }

  serviceBox(team) { // the box the current serve must land in
    const side = team ? -1 : 1;
    return { sign: side * this.court, w: this.width(team), near: COURT.short, far: this.teams[team].length > 1 ? COURT.longD : COURT.halfL };
  }

  serve(p, s) {
    this.holdShuttle();
    const box = this.serviceBox(1 - p.team), long = s.power > 0.45;
    const depth = long ? box.far - 0.55 : box.near + 0.6;
    const sideways = p.side * s.aim * box.w * 0.35 * box.sign; // towards the outer line when positive
    const x = box.sign * clamp(box.w / 2 + sideways + this.gauss() * 0.15, 0.25, box.w - 0.25);
    const v = solveShot(this.shuttle, { x, z: -p.side * (depth + this.gauss() * 0.15) }, { startDeg: long ? 54 : 18, margin: 0.12 });
    this.launch(p, v, long ? 'long serve' : 'short serve', 1);
    this.isServe = true;
    this.state = 'rally';
    this.stateT = 0;
  }

  launch(p, v, shot, quality) {
    Object.assign(this.shuttle, v);
    const kmh = Math.round(Math.hypot(v.vx, v.vy, v.vz) * 3.6);
    this.track = [];
    this.landAt = 0;
    this.lastHitter = p;
    this.lastShot = shot;
    this.isServe = false;
    this.touchedNet = false;
    this.stats.rally++;
    this.stats.longest = Math.max(this.stats.longest, this.stats.rally);
    if (shot === 'smash' && kmh > this.stats.fastest) { this.stats.fastest = kmh; this.stats.fastestBy = p.name; }
    for (const q of this.players) q.swing = null;
    this.emit('hit', { id: p.id, shot, kmh, quality, x: this.shuttle.x, y: this.shuttle.y, z: this.shuttle.z });
    this.goHome(p.team);
    this.planReceive(1 - p.team, shot);
  }

  goHome(team) {
    const list = this.teams[team], side = team ? -1 : 1;
    if (list.length === 1) { list[0].toX = 0; list[0].toZ = side * 3.7; return; }
    const [a, b] = list[0].x <= list[1].x ? list : [list[1], list[0]];
    a.toX = -1.5; b.toX = 1.5; a.toZ = b.toZ = side * 3.7;
  }

  /** Work out where the shuttle will go, who should take it, and the ideal moment. */
  planReceive(team, shot) {
    this.plan = null;
    const side = team ? -1 : 1, s = { ...this.shuttle }, path = [];
    let t = 0;
    while (s.y > 0.02 && t < 8) { stepShuttle(s); t += DT; path.push({ t, x: s.x, y: s.y, z: s.z }); }
    const end = path[path.length - 1];
    this.landing = { x: end.x, z: end.z, out: !this.isIn(end.x, end.z, team, this.stats.rally === 1), t: this.t + end.t };
    if (end.z * side <= 0) return; // it will not cross the net

    const who = this.stats.rally === 1 ? [this.receiver] : this.teams[team];
    const speed = this.runSpeed(team);
    let best = null;
    for (const p of who) for (const c of path) {
      if (c.z * side < 0.2 || c.y < 0.3 || c.y > 2.5) continue;
      const x = c.x - side * (c.y > 1.8 ? 0.3 : 0.6), z = c.z + side * 0.45;
      const late = Math.max(0, Math.hypot(x - p.x, z - p.z) - speed * Math.max(0, c.t - REACT));
      const value = Math.min(c.y, 2.4) - c.t * 0.25 - late * 3 - Math.hypot(x - p.x, z - p.z) * 0.05;
      if (!best || value > best.value) best = { value, p, x, z, at: this.t + c.t, y: c.y, late };
    }
    if (!best) return;
    const { p } = best;
    p.frozenUntil = this.t + REACT;
    p.toX = best.x; p.toZ = Math.max(0.35, best.z * side) * side;
    this.plan = { id: p.id, at: best.at, from: this.t, y: best.y };
    this.emit('turn', { id: p.id, inSec: (best.at - this.t) / this.level.pace });
    if (p.bot) {
      const miss = (0.03 + this.stats.rally * 0.006 + (shot === 'smash' ? 0.16 : 0)) * this.level.botMiss;
      const leave = this.landing.out && this.rng() < 0.85;
      p.botAt = leave || this.rng() < miss ? null : best.at + this.gauss() * 0.13 * this.level.botMiss;
    }
  }

  isIn(x, z, team, serve) {
    const depth = Math.abs(z), pad = 0.04;
    if (z * (team ? -1 : 1) <= 0) return false;
    if (serve) {
      const b = this.serviceBox(team), across = x * b.sign;
      return across > -pad && across < b.w + pad && depth > b.near - pad && depth < b.far + pad;
    }
    return Math.abs(x) < this.width(team) + pad && depth < COURT.halfL + pad;
  }

  tryHit(p) {
    const s = p.swing, b = this.shuttle;
    if (!s) return;
    if (this.t - s.t > 0.26) { p.swing = null; this.emit('miss', { id: p.id }); return; }
    if (this.lastHitter.team === p.team || this.touchedNet) return;
    // A swing that took time to arrive counts if the shuttle was in reach when it was made.
    const near = c => c && c.z * p.side >= 0.05 && c.y >= 0.12 && Math.hypot(c.x - p.x, c.y - CHEST, c.z - p.z) <= REACH;
    const then = near(b) ? null : this.track[this.track.length - 1 - Math.round(p.lag * this.level.pace / DT)];
    if (then && near(then)) Object.assign(b, then); else if (!near(b)) return;
    if (this.stats.rally === 1 && p !== this.receiver) return;

    // People see the screen, swing, and their phone reports it a moment later.
    const lag = p.bot ? 0 : (0.09 + p.lag) * this.level.pace;
    const err = this.plan ? Math.abs(s.t - lag - this.plan.at) : 0.2;
    // Smashes and long rallies demand better timing.
    const window = this.level.window * (1 - 0.6 * this.fatigue) * (this.lastShot === 'smash' ? 0.65 : 1);
    const quality = clamp(1 - Math.max(0, err - 0.04) / window, 0.08, 1);

    let shot;
    if (s.kind === 'over') shot = b.y < 1.75 ? 'drive' : s.power > 0.6 ? 'smash' : s.power > 0.28 ? 'clear' : 'drop';
    else shot = s.power > 0.35 ? 'lift' : 'net';
    const spec = SHOTS[shot], w = this.width(1 - p.team), wild = 0.12 + (1 - quality) * 1.9;
    const to = {
      x: p.side * s.aim * (w - 0.45) + this.gauss() * wild,
      z: -p.side * Math.max(0.5, spec.depth + (shot === 'smash' ? s.power * 0.8 : 0) + this.gauss() * wild),
    };
    const v = solveShot(b, to, shot === 'smash' ? { ...spec, maxSpeed: 40 + s.power * 40 } : spec);
    if (quality < 0.4 && this.rng() < 0.5) { v.vx *= 0.5; v.vy *= 0.5; v.vz *= 0.5; } // mistimed: into the net
    this.launch(p, v, shot, quality);
  }

  award(team, reason) {
    this.score[team]++;
    this.state = 'point';
    this.stateT = 0;
    this.plan = null;
    for (const p of this.players) { p.swing = null; p.botAt = null; p.toX = p.x; p.toZ = p.z; }
    if (team === this.serving) { if (this.teams[team].length > 1) this.right[team] = 1 - this.right[team]; }
    else this.serving = team;
    const [a, b] = this.score, top = Math.max(a, b);
    this.winner = (top >= this.target && Math.abs(a - b) >= 2) || top >= this.cap ? (a > b ? 0 : 1) : null;
    this.emit('point', { team, reason, score: [a, b], rally: this.stats.rally, over: this.winner !== null });
  }

  substep() {
    this.t += DT;
    this.stateT += DT;
    for (const p of this.players) {
      const dx = p.toX - p.x, dz = p.toZ - p.z, d = Math.hypot(dx, dz);
      const top = this.t < p.frozenUntil ? 0 : this.runSpeed(p.team);
      const want = this.state === 'point' ? 0 : Math.min(top, d * 9);
      const k = Math.min(1, DT * 16);
      p.vx += ((d > 0.01 ? dx / d * want : 0) - p.vx) * k;
      p.vz += ((d > 0.01 ? dz / d * want : 0) - p.vz) * k;
      p.x += p.vx * DT; p.z += p.vz * DT;
    }
    if (this.state === 'serve') {
      this.holdShuttle();
      if (this.pendingServe && this.t >= this.serverReadyAt) { this.serve(this.server, this.pendingServe); this.pendingServe = null; }
      else if (this.server.bot && this.stateT > 1.5 && !this.pendingServe) this.swing(this.server.id, { kind: 'under', power: this.rng() < 0.45 ? 0.2 : 0.8, aim: this.rng() * 2 - 1 });
    } else if (this.state === 'rally') {
      for (const p of this.players) if (p.bot && p.botAt !== null && this.t >= p.botAt) {
        p.botAt = null;
        const high = this.shuttle.y > 1.75, r = this.rng();
        this.swing(p.id, { kind: high || r < 0.2 ? 'over' : 'under', aim: this.rng() * 1.8 - 0.9, power: high ? (r < 0.35 ? 0.85 : r < 0.75 ? 0.45 : 0.15) : (r < 0.65 ? 0.7 : 0.15) });
      }
      this.track.push({ x: this.shuttle.x, y: this.shuttle.y, z: this.shuttle.z });
      for (const p of this.players) this.tryHit(p);
      if (this.landAt) { if (this.state === 'rally' && this.t >= this.landAt) this.land(); return; }
      if (stepShuttle(this.shuttle) === 'net') { this.touchedNet = true; this.emit('net', { x: this.shuttle.x, y: this.shuttle.y }); }
      if (this.shuttle.y <= 0.02) {
        // Wait for a swing that may still be on its way from a distant phone.
        const p = !this.touchedNet && this.plan && this.player(this.plan.id), wait = p && !p.bot ? p.lag * this.level.pace : 0;
        if (wait > 0) this.landAt = this.t + wait; else this.land();
      }
    } else if (this.state === 'point') {
      if (this.shuttle.y > 0.05) stepShuttle(this.shuttle);
      if (this.stateT > 2.1) {
        if (this.winner !== null) { this.state = 'over'; this.emit('over', { team: this.winner }); }
        else this.setupServe();
      }
    }
  }

  land() {
    this.landAt = 0;
    const b = this.shuttle, hitter = this.lastHitter.team, other = 1 - hitter;
    b.y = 0.03; b.vx = b.vy = b.vz = 0;
    const good = !this.touchedNet && this.isIn(b.x, b.z, other, this.stats.rally === 1);
    this.emit('land', { x: b.x, z: b.z, good });
    if (good) this.award(hitter, this.stats.rally === 1 ? 'ace' : 'winner');
    else this.award(other, this.touchedNet || b.z * (hitter ? -1 : 1) > 0 ? 'net' : 'out');
  }

  update(realDt) {
    this.acc += Math.min(realDt, 0.1) * this.level.pace;
    while (this.acc >= DT && this.state !== 'over') { this.acc -= DT; this.substep(); }
    if (this.state === 'over') this.acc = 0;
  }
}
