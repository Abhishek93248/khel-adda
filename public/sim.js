// The rally engine behind badminton, table tennis, tennis and volleyball.
// No DOM and no rendering, so it can be tested in Node. Metres and seconds.
// x runs across the court, y up, z along it; the net is z = 0.
// Team 0 defends z > 0 (side +1), team 1 defends z < 0 (side -1).
import { POWERS, has, spend, give, pick } from './power.js';
const DT = 1 / 120, G = 9.81;
const EASE = 0.25; // game time spent easing out of a hurried stretch
export const SMASH = 0.4; // how hard a swing must be to count as a smash
const HUMAN = 1.15; // people get slightly quicker feet than computer players
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const LEVELS = {
  easy:   { label: 'Easy',   pace: 0.78, window: 1.2,  botMiss: 1.6 },
  normal: { label: 'Normal', pace: 1,    window: 1,    botMiss: 1 },
  pro:    { label: 'Pro',    pace: 1.3,  window: 0.85, botMiss: 0.6 },
};

/*
 * drag: a = drag * v². bounce: null, or [height kept, speed kept]. surface: height of the playing surface.
 * likes(y): how good a contact height is. shots: startDeg is the flattest launch angle to try, dip pulls a spinning ball down in flight.
 * stand: how far beside the ball a forehand is hit, and how far behind it. back: how far beside it a backhand is hit.
 * turn: how far to their left a ball must pass before the player takes it on the backhand (low balls, high balls).
 */
export const COURTS = {
  badminton: {
    halfL: 6.7, halfW: 3.05, singleW: 2.59, short: 1.98, longD: 5.94, net: 1.55, surface: 0, drag: G / 46.2, bounce: null,
    pace: 0.53, window: 0.19, reach: 2, chest: 1.4, run: [4.6, 4.2, 3.7], home: 3.7, stand: [0.38, 0.5], back: 0.46, turn: [0.15, 1.15], jumpTo: 2.85,
    likes: y => Math.min(y, 2.35), low: 0.3, high: 2.5,
    shots: {
      smash: { startDeg: -27, margin: 0.06, depth: 4.4, max: 62 }, 'jump smash': { startDeg: -32, margin: 0.06, depth: 3.9, max: 68 },
      'half smash': { startDeg: -20, margin: 0.08, depth: 3.4, max: 34 }, clear: { startDeg: 36, depth: 5.8 }, 'attacking clear': { startDeg: 18, depth: 5.7 },
      drop: { startDeg: -3, margin: 0.14, depth: 2.1 }, drive: { startDeg: 0, max: 45, depth: 4.9 }, push: { startDeg: 8, depth: 4.2 },
      'net shot': { startDeg: 34, depth: 1.0 }, 'sliced drop': { startDeg: -6, margin: 0.09, depth: 1.9 }, 'punch clear': { startDeg: 13, depth: 5.8 }, 'flick lift': { startDeg: 38, depth: 5.6 }, 'spinning net shot': { startDeg: 32, margin: 0.06, depth: 0.75 }, 'net kill': { startDeg: -40, margin: 0.05, depth: 3, max: 40 }, lift: { startDeg: 54, depth: 5.7 }, block: { startDeg: 14, depth: 1.7 },
      'attacking lift': { startDeg: 40, depth: 5.5 }, 'cross net shot': { startDeg: 30, margin: 0.07, depth: 0.95 }, 'counter drive': { startDeg: 4, max: 38, depth: 4.4 },
    },
  },
  table: {
    halfL: 1.37, halfW: 0.7625, singleW: 0.7625, short: 0, longD: 1.37, net: 0.9125, surface: 0.76, drag: 0.126, bounce: [0.95, 0.84],
    pace: 0.4, window: 0.17, reach: 1.45, chest: 1.1, run: [3.6, 3.3, 3.2], home: 2.05, stand: [0.36, 0.45], back: 0.24, turn: [0.02, 0.5], minZ: 1.78, jumpTo: 0,
    likes: y => -Math.abs(y - 1.22) * 1.6, low: 0.62, high: 1.95,
    shots: {
      smash: { startDeg: -16, margin: 0.03, depth: 1.05, max: 17 }, 'topspin loop': { startDeg: 33, margin: 0.24, depth: 1.05, dip: 3 }, drive: { startDeg: 20, margin: 0.14, depth: 1.0, max: 15 },
      flick: { startDeg: 24, margin: 0.1, depth: 0.95, max: 12, dip: 2 }, push: { startDeg: 30, margin: 0.1, depth: 0.75 }, 'counter drive': { startDeg: 14, margin: 0.1, depth: 1.08, max: 16 },
      chop: { startDeg: 34, margin: 0.18, depth: 0.92, dip: -1.2 }, 'drop shot': { startDeg: 40, margin: 0.1, depth: 0.45 }, lob: { startDeg: 62, depth: 1.0 }, block: { startDeg: 32, margin: 0.18, depth: 0.88 },
    },
  },
  tennis: { // a club court, a little shorter than the real thing so that the players are closer to you
    halfL: 9.6, halfW: 4.6, singleW: 3.6, short: 0, longD: 5.2, net: 0.95, surface: 0, drag: 0.024, bounce: [0.76, 0.7],
    pace: 0.5, window: 0.2, reach: 2, chest: 1.15, run: [5.6, 5.2, 4.8], home: 9.5, stand: [0.62, 0.55], back: 0.58, turn: [0.2, 0.9], jumpTo: 0,
    likes: y => -Math.abs(y - 1.0) * 0.9, low: 0.3, high: 2.3,
    shots: {
      smash: { startDeg: -14, margin: 0.1, depth: 6.8, max: 34 }, 'topspin drive': { startDeg: 9, margin: 0.55, depth: 7.6, dip: 4.5 }, 'flat drive': { startDeg: 2, margin: 0.14, depth: 7.8, max: 30, dip: 1 },
      slice: { startDeg: 9, margin: 0.18, depth: 6.6, dip: -2.2 }, 'drop shot': { startDeg: 32, margin: 0.14, depth: 1.9 }, lob: { startDeg: 45, depth: 8.1 }, 'topspin lob': { startDeg: 42, depth: 8, dip: 3 }, block: { startDeg: 16, margin: 0.22, depth: 5.8 },
      volley: { startDeg: -2, margin: 0.14, depth: 6.4, max: 21 }, 'drop volley': { startDeg: 24, margin: 0.1, depth: 1.6 }, 'half-volley': { startDeg: 14, margin: 0.18, depth: 6 }, 'rolled angle': { startDeg: 20, margin: 0.22, depth: 3.7, dip: 4 },
    },
  },
  volleyball: {
    halfL: 8, halfW: 4, singleW: 4, short: 0, longD: 8, net: 2.3, surface: 0, drag: 0.035, bounce: null, touches: 3,
    pace: 0.66, window: 0.27, reach: 2.2, chest: 1.5, run: [5.4, 5.2, 4.6], home: 4.6, stand: [0.05, 0.45], jumpTo: 2.95,
    likes: y => Math.min(y, 2.3) * 0.5, low: 0.45, high: 2.5,
    shots: {
      'power spike': { startDeg: -34, margin: 0.06, depth: 5.8, max: 24 }, 'line spike': { startDeg: -32, margin: 0.06, depth: 5.6, max: 21 }, 'cross spike': { startDeg: -34, margin: 0.06, depth: 4.8, max: 21 },
      'cut shot': { startDeg: 6, margin: 0.14, depth: 2.3, max: 14 }, 'roll shot': { startDeg: 24, margin: 0.2, depth: 6.4 }, 'rainbow shot': { startDeg: 46, margin: 0.5, depth: 7.2 }, tip: { startDeg: 32, margin: 0.18, depth: 1.8 }, poke: { startDeg: 26, margin: 0.4, depth: 4.4 }, dump: { startDeg: 10, margin: 0.12, depth: 3 },
      'free ball': { startDeg: 48, depth: 6 }, dig: { startDeg: 74, own: 2, rise: 4.0 }, pass: { startDeg: 74, own: 1.7, rise: 4.0 }, 'overhead pass': { startDeg: 74, own: 1.5, rise: 4.0 },
      'high set': { startDeg: 74, own: 1.15, rise: 4.4 }, 'quick set': { startDeg: 74, own: 0.95, rise: 3.6 }, 'back set': { startDeg: 74, own: 1.15, rise: 4.2 },
    },
  },
};
export const COURT = COURTS.badminton;
export const isServe = shot => shot.includes('serve');

/** Advance the ball one step. Returns 'net' when it hits the net. */
export function stepShuttle(s, dt = DT, c = COURT) {
  const d = c.drag * Math.hypot(s.vx, s.vy, s.vz);
  s.vx -= d * s.vx * dt; if (s.curve) s.vx += s.curve * dt; if (c.wind) s.vx += c.wind * dt; s.vy -= (G + (s.dip ?? 0) + d * s.vy) * dt; s.vz -= d * s.vz * dt;
  const z0 = s.z, y0 = s.y, x0 = s.x;
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  if (z0 !== 0 && z0 * s.z <= 0) {
    const f = z0 / (z0 - s.z), y = y0 + (s.y - y0) * f, x = x0 + (s.x - x0) * f;
    if (y < c.net && y > c.surface * 0.9 && Math.abs(x) < c.halfW + 0.1) {
      s.z = Math.sign(z0) * 0.06; s.x = x; s.y = y;
      s.vz *= -0.06; s.vx *= 0.1; s.vy = Math.min(0, s.vy * 0.2);
      return 'net';
    }
  }
  return null;
}
/** The ball comes up off the ground: topspin kicks up and on, backspin stays low and holds back. */
export function rebound(s, c) { const k = s.spin ?? 0; s.vy *= -c.bounce[0] * (1 + 0.1 * k); s.vx *= c.bounce[1]; s.vz *= c.bounce[1] * (1 + 0.14 * k); s.curve = 0; s.dip = 0; s.spin = 0; }
const overTable = (s, c) => c.surface > 0 && Math.abs(s.x) <= c.halfW + 0.02 && Math.abs(s.z) <= c.halfL + 0.02;
/** Height at which the ball next meets something: the table, or the floor. */
const floorAt = (s, c) => overTable(s, c) && s.y > c.surface - 0.06 ? c.surface : 0;

// Flat 2D flight: how far a shot travels, and its height at distance `netAt`.
function flight(h, angle, speed, netAt, c) {
  let x = 0, y = h, vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed, netY = -1;
  const dt = 1 / 90;
  for (let i = 0; i < 900 && (y > c.surface || vy > 0); i++) {
    const d = c.drag * Math.hypot(vx, vy);
    vx -= d * vx * dt; vy -= (G + (c.dip ?? 0) + d * vy) * dt;
    const px = x, py = y;
    x += vx * dt; y += vy * dt;
    if (px < netAt && x >= netAt) netY = py + (y - py) * (netAt - px) / (x - px);
  }
  return { range: x, netY };
}

/** Velocity that lands on `to` with the flattest path from `startDeg` upward that clears the net. */
export function solveShot(from, to, { startDeg, max = 90, margin = 0.12, dip = 0 }, c = COURT) {
  if (dip) c = { ...c, dip };
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz) || 0.01;
  const crosses = from.z * to.z < 0, netAt = crosses ? dist * Math.abs(from.z) / (Math.abs(from.z) + Math.abs(to.z)) : -1;
  let best = null;
  for (let deg = startDeg; deg <= 82; deg += 3) {
    const a = deg * Math.PI / 180;
    if (flight(from.y, a, max, netAt, c).range < dist) continue;
    let lo = 0.3, hi = max;
    for (let i = 0; i < 13; i++) {
      const mid = (lo + hi) / 2;
      if (flight(from.y, a, mid, netAt, c).range < dist) lo = mid; else hi = mid;
    }
    best = { a, v: hi };
    if (!crosses || flight(from.y, a, hi, netAt, c).netY > c.net + margin) break;
  }
  best ??= { a: Math.PI / 4, v: max };
  const h = Math.cos(best.a) * best.v;
  return { vx: dx / dist * h, vy: Math.sin(best.a) * best.v, vz: dz / dist * h };
}

/** What each kind of hit takes out of a player, and what a player can be given: by charging up, or from a capsule over the net. */
const TOLL = { badminton: 1, table: 0.35, tennis: 0.75, volleyball: 0.85 }, SIZE = { badminton: 1, table: 0.42, tennis: 1.35, volleyball: 1 };
export const ABILITIES = ['super', 'slow', 'speed', 'reach', 'curve'], CAPSULES = ['speed', 'super', 'slow', 'double', 'confuse', 'freeze', 'life', 'reach', 'curve', 'shield'];
/** Turns a straight shot into one that swings through the air and still lands in the same place. */
export function bendShot(from, v, curve, c) {
  const fly = (vx, k) => { const s = { ...from, ...v, vx, curve: k, dip: c.dip ?? 0 }; let t = 0; while (t < 6 && !(s.vy < 0 && s.y <= c.surface + 0.02)) { stepShuttle(s, 1 / 60, { ...c, net: -1 }); t += 1 / 60; } return [s.x, t]; };
  const [want] = fly(v.vx, 0); let vx = v.vx; for (let i = 0; i < 7; i++) { const [x, t] = fly(vx, curve); vx += (want - x) / t * 1.15; } return { ...v, vx };
}

export class Match {
  /** teams: two arrays of 1-2 players { id, name, bot }. */
  constructor({ teams, target = 11, level = 'normal', sport = 'badminton', rng = Math.random, powers = false }) {
    this.sport = sport;
    this.c = sport === 'volleyball' ? { ...COURTS[sport], wind: 0 } : COURTS[sport];
    const l = LEVELS[level] ?? LEVELS.normal;
    this.level = { base: l.pace * this.c.pace, pace: l.pace * this.c.pace, window: this.c.window * l.window, botMiss: l.botMiss };
    this.target = target; this.powers = powers; this.tempo = this.level.base; this.orb = null; this.orbAt = 3 * this.tempo; this.fierce = false;
    this.cap = target + Math.ceil(target * 0.4);
    this.rng = rng;
    this.teams = teams.map((list, t) => list.map((p, i) => ({
      id: p.id, name: p.name, look: p.look, bot: !!p.bot, team: t, index: i, side: t ? -1 : 1,
      x: 0, y: 0, z: 0, vx: 0, vz: 0, toX: 0, toZ: 0, swing: null, coolUntil: 0, frozenUntil: 0, lag: 0, botAt: null, jumpAt: -9, jumpFor: 0.4, stam: 1, energy: 0, ability: null, held: null, row: 0, fx: {}, anim: null,
    })));
    this.players = this.teams.flat();
    this.score = [0, 0];
    this.right = [0, 0];            // which player of each pair stands in the right-hand service court
    this.serving = this.rng() < 0.5 ? 0 : 1;
    this.shuttle = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, curve: 0, dip: 0, spin: 0 };
    this.t = 0;
    this.acc = 0;
    this.events = [];
    this.stats = { rally: 0, longest: 0, fastest: 0, fastestBy: '' };
    this.setupServe();
    for (const p of this.players) { p.x = p.toX; p.z = p.toZ; }
  }

  get ball() { return this.shuttle; }
  gauss() { return (this.rng() + this.rng() + this.rng() - 1.5) * 1.15; }
  emit(type, data) { this.events.push({ type, ...data }); }
  takeEvents() { return this.events.splice(0); }
  player(id) { return this.players.find(p => p.id === id); }
  width(team) { return this.teams[team].length > 1 ? this.c.halfW : this.c.singleW; }

  /** People get slow motion when it matters: facing a smash, or lining one up. Lasts until the next hit. */
  setPace(p, incoming, high) {
    this.rush = null;
    this.level.pace = this.level.base * (!p || p.bot ? 1 : /smash|spike|kill|power|jump serve/.test(incoming) ? (this.sport === 'volleyball' ? 0.42 : 0.55) : high ? 0.8 : 1) * (p && has(this, p, 'slow') ? 0.62 : 1);
  }

  /** Jump so that the top of the jump is at time `at`. A jump lasts 0.8 real seconds at any pace. */
  /** High balls hang for seconds: play that part faster, then ease into normal speed with enough time left to get ready. */
  hurry(at) {
    if (this.sport === 'volleyball') return;
    const slow = this.level.pace, fast = this.level.base * 1.7, end = at - 1.3 * slow;
    if (end - EASE > this.t) this.rush = { fast, from: end - EASE, end };
  }
  /** How fast the game runs at moment t. */
  rate(t = this.t) {
    const r = this.rush, slow = this.level.pace;
    return !r || t >= r.end ? slow : t <= r.from ? r.fast : r.fast + (slow - r.fast) * (t - r.from) / EASE;
  }
  /** Real seconds from now until the game reaches moment `at`. */
  secondsTo(at) {
    const r = this.rush, slow = this.level.pace;
    if (!r || this.t >= r.end) return (at - this.t) / slow;
    const now = this.rate(), ease = Math.log(now / slow) * EASE / (r.fast - slow);
    return Math.max(0, r.from - this.t) / r.fast + ease + (at - r.end) / slow;
  }

  leap(p, at) { p.jumpFor = 0.8 * this.level.pace; p.jumpAt = at - p.jumpFor * 0.5; }

  /** Which side the player takes the ball on. Taking the racket back on that side is enough: the feet follow. hand: 'fore' or 'back'. */
  side(id, hand) {
    const p = this.player(id), q = this.plan, c = this.c; if (!q || q.id !== id || q.hand === hand || !c.back || this.state !== 'rally') return false; const time = q.at - Math.max(this.t, p.frozenUntil); if (time < 0.06 * this.level.pace) return false;
    const x = q.bx - p.side * (hand === 'back' ? -c.back : c.stand[0]); if (Math.abs(x - p.x) > this.legs(p) * 1.5 * time + 0.35) return false; // no time to get round it
    q.hand = hand; q.across = (q.bx - x) * p.side; p.toX = x; p.dart = true; return true;
  }

  /** One-way delay, in seconds, between a player's phone and the game. */
  setLag(id, seconds) { const p = this.player(id); if (p) p.lag = clamp(+seconds || 0, 0, 0.35); }

  // Everyone tires as a rally goes on, which is what ends rallies between good players.
  get fatigue() { return Math.min(1, this.stats.rally / 22); }
  runSpeed(team) {
    const [one, solo, pair] = this.c.run, mates = this.teams[team].length;
    return (mates < this.teams[1 - team].length ? solo : mates > 1 ? pair : one) * (1 - 0.5 * this.fatigue);
  }

  /** How fast one player runs right now. */
  legs(p) { return has(this, p, 'freeze') ? 0.001 : this.runSpeed(p.team) * (p.bot ? 1 : HUMAN) * (p.stam < 0.15 ? 0.86 : 1) * (has(this, p, 'speed') ? 1.45 : 1); }
  tire(p, v) { const was = p.stam; p.stam = Math.max(0, p.stam - v * TOLL[this.sport]); if (was >= 0.15 && p.stam < 0.15) this.emit('tired', { id: p.id }); }
  /** Good timing charges a player up. When full, a tap sets off the ability. */
  charge(p, v) { if (!this.powers || p.ability) return; p.energy = Math.min(1, p.energy + v); if (p.energy >= 1) { p.ability = pick(this.rng, ABILITIES); this.emit('charged', { id: p.id, what: p.ability }); } }
  unleash(p) { if (!p?.ability || this.state === 'over') return false; const what = p.ability; p.ability = null; p.energy = 0; give(this, p, what, this.teams[1 - p.team]); if (this.plan?.id === p.id && what === 'slow') this.level.pace *= 0.62; return true; }
  /** A finger on the screen. A short press sets off the ability; keeping it down while swinging disguises the shot. */
  hold(id, on) {
    const p = this.player(id); if (!p || p.bot) return; if (on) { p.held = this.t; p.used = false; return; }
    const quick = p.held !== null && !p.used && this.t - p.held < 0.35 * this.level.pace; p.held = null; if (quick) this.unleash(p);
  }

  occupant(team, court) { // court +1 right, -1 left
    const list = this.teams[team];
    return list.length === 1 ? list[0] : list[court > 0 ? this.right[team] : 1 - this.right[team]];
  }

  setupServe() {
    const c = this.c;
    this.state = 'serve';
    this.stateT = 0;
    this.court = this.score[this.serving] % 2 === 0 ? 1 : -1;
    this.server = this.occupant(this.serving, this.court);
    this.receiver = this.occupant(1 - this.serving, this.court);
    this.plan = null;
    this.landing = null;
    this.lastHitter = null;
    this.lastOf = [];
    this.stats.rally = 0;
    this.touches = 0;
    if (this.sport === 'volleyball') { const strong = Math.min(1, (this.score[0] + this.score[1]) / 8); this.c.wind = Math.round((this.rng() * 2 - 1) * (0.5 + 1.3 * strong) * 10) / 10; } // the sea breeze picks up and turns
    const spots = {
      badminton: { server: [0.75, 2.35], mate: [1.3, 4.7], receive: [1.3, 3.7], other: [1.3, 3.7] },
      table: { server: [0.35, 1.95], mate: [0.75, 2.6], receive: [0.3, 2.05], other: [0.8, 2.6] },
      tennis: { server: [0.8, 9.8], mate: [2.3, 3.2], receive: [2.5, 9.9], other: [2.3, 5.4] },
      volleyball: { server: [1.4, 8.3], mate: [1.6, 3.6], receive: [1.7, 5], other: [1.7, 5] },
    }[this.sport];
    for (const p of this.players) {
      const active = p === this.server || p === this.receiver, mine = active ? this.court : -this.court;
      const [x, z] = spots[p === this.server ? 'server' : p === this.receiver ? 'receive' : p.team === this.serving ? 'mate' : 'other'];
      p.toX = p.side * mine * (this.teams[p.team].length === 1 && this.sport === 'volleyball' && p !== this.server ? 0.01 : x);
      p.toZ = p.side * z;
      p.swing = null; p.botAt = null; p.jumpAt = -9; p.guard = null; p.anim = null; p.atNet = false; p.dart = false; this.shuttle.curve = this.shuttle.dip = this.shuttle.spin = 0; this.fierce = false;
    }
    this.serverReadyAt = this.t + 0.9 * c.pace;
    this.pendingServe = null;
    this.emit('serve', { id: this.server.id });
  }

  /** kind 'over' | 'under' | 'flat', power 0-1, aim -1 (left) to 1 (right). */
  swing(id, { kind, power, aim, ago = 0, trick = false, hand = null }) {
    const p = this.player(id);
    const again = p && !p.bot && this.state === 'rally' && p.swing; // a better swing may replace one that has not met the ball yet
    if (!p || (this.t < p.coolUntil && !again && p.bot)) return false;
    ago = clamp(+ago / 1000 || 0, 0, 0.5) * this.level.pace; // the phone held it back to rule out a wind-up
    if (ago && this.state === 'rally' && (this.plan?.id !== id || this.plan.at - this.t + ago > 0.55 * this.level.pace)) return false; // it was one
    if (!p.bot && p.held !== null && this.t - p.held > 0.25 * this.level.pace) { trick = true; p.used = true; }
    if (has(this, p, 'confuse')) aim = -aim;
    const s = { t: this.t, ago, trick, kind: ['under', 'flat'].includes(kind) ? kind : 'over', power: clamp(+power || 0, 0, 1), aim: clamp(+aim || 0, -1, 1) };
    if (!p.bot) {
      // Around the real stroke the arm also winds up and comes back, both the other way. Those must not become the shot.
      const real = this.level.pace, old = p.last; if (old && s.aim * old.aim < 0 && this.t - old.t < 0.9 * real && s.power < old.power * 0.9) return false; // coming back
      if (this.state === 'rally') {
        if (p.hitAt && this.t - p.hitAt < 0.5 * real) return false;
        p.last = { t: this.t, aim: s.aim, power: s.power };
        const early = this.plan?.id === id ? this.plan.at - (this.t - p.lag * real - ago - 0.1 * real) : 0; // game seconds before the ideal moment
        if (this.plan?.id !== id && this.lastHitter?.team === p.team && !this.touches) return false;
        const n = p.tries?.plan === this.plan ? p.tries : p.tries = { plan: this.plan, n: 0, at: -9 }; if (this.t - n.at > 0.3 * real) { n.n++; n.at = this.t; }
        s.wild = n.n > 3; // a wind-up and a correction are fine, waving non-stop is not
        if (early > 0.6 * real) return false; // far too early for this ball: the arm getting ready
        if (again && s.power < again.power * 0.9) return false;
        s.early = early > 0.14 * real;
      } else { if (this.t < p.coolUntil && s.power < (old?.power ?? 0)) return false; p.last = { t: this.t, aim: s.aim, power: s.power }; }
    }
    p.coolUntil = this.t + 0.5 * this.level.pace;
    if (!p.bot && this.state === 'rally') { // a swing across the body from the left is a backhand
      const way = ['fore', 'back'].includes(hand) ? hand : s.kind !== 'over' && Math.abs(s.aim) > 0.45 ? (s.aim > 0 ? 'back' : 'fore') : null; if (way) this.side(id, way);
    }
    this.emit('swing', { id, kind: s.kind, power: s.power });
    if (this.state === 'serve') { if (p === this.server) { if (!p.bot && !this.pendingServe) this.serverReadyAt = Math.max(this.serverReadyAt, this.t + 0.28 * this.level.pace); this.pendingServe = s; } } // an early swing serves as soon as it is allowed
    else if (this.state === 'rally') p.swing = s;
    return true;
  }

  /** Volleyball: run to the net and jump with the other side's spike. It stops a spike but leaves the sand behind open to a tip. */
  tap(id) {
    const p = this.player(id), plan = this.plan, foe = plan?.attack && this.player(plan.id); if (this.sport !== 'volleyball' || this.state !== 'rally' || !foe || !p || foe.team === p.team || p.guard) return p?.held === null && this.unleash(p);
    p.used = true;
    p.guard = { at: plan.at }; p.toX = clamp(this.landingX(plan), -this.c.halfW + 0.4, this.c.halfW - 0.4); p.toZ = p.side * 0.55; p.frozenUntil = 0; this.leap(p, plan.at + 0.1 * this.level.pace); this.emit('dash', { id }); return true;
  }
  landingX(plan) { const foe = this.player(plan.id); return foe.toX + foe.side * plan.across; }
  /** The ball has just passed over the net: is somebody's wall of hands there? */
  wallAt(b) {
    if (!/spike/.test(this.lastShot)) return false; const team = 1 - this.lastHitter.team, p = this.teams[team].find(p => p.guard && p.y > 0.12 && Math.abs(p.z) < 1.5 && Math.abs(p.x - b.x) < 0.95 && b.y < 3.35); if (!p) return false;
    const off = this.rng() < 0.22; // sometimes the ball flies off the hands, far out of the court
    b.z = p.side * 0.08; this.launch(p, off ? { vx: (this.rng() < 0.5 ? -1 : 1) * 6, vy: 5, vz: p.side * 7 } : { vx: (this.rng() - 0.5) * 3, vy: 1.5 + this.rng() * 1.8, vz: -p.side * (4 + this.rng() * 2.4) }, 'block', 1, { aim: 0, power: 0.6 }); this.emit('blocked', { id: p.id, to: this.lastSpiker, off }); return true;
  }

  holdShuttle() {
    const p = this.server, s = p.side, at = { badminton: [-0.22, 1.02, 0.5], table: [-0.15, 1.08, 0.42], tennis: [-0.2, 1.2, 0.4], volleyball: [-0.15, 1.15, 0.45] }[this.sport];
    Object.assign(this.shuttle, { x: p.x + s * at[0], y: at[1], z: p.z - s * at[2], vx: 0, vy: 0, vz: 0 });
  }

  serviceBox(team) { // the box the current serve must land in; sign 0 means the whole width
    const side = team ? -1 : 1, c = this.c, pair = this.teams[team].length > 1;
    if (this.sport === 'volleyball' || (this.sport === 'table' && !pair)) return { sign: 0, w: c.halfW, near: 0, far: c.halfL };
    if (this.sport === 'table') return { sign: side * this.court, w: c.halfW, near: 0, far: c.halfL };
    if (this.sport === 'tennis') return { sign: side * this.court, w: c.singleW, near: 0, far: c.longD };
    return { sign: side * this.court, w: this.width(team), near: c.short, far: pair ? c.longD : c.halfL };
  }

  serve(p, s) {
    const c = this.c, box = this.serviceBox(1 - p.team), hard = s.power > 0.45, side = p.side;
    this.holdShuttle();
    let depth, spec, name;
    if (this.sport === 'badminton') {
      const flick = hard && s.power < 0.65; name = !hard ? 'short serve' : flick ? 'flick serve' : 'long serve';
      depth = hard ? box.far - 0.55 : box.near + 0.6; spec = { startDeg: !hard ? 18 : flick ? 34 : 54, margin: 0.12 };
    } else if (this.sport === 'table') { name = hard ? 'fast serve' : 'short serve'; depth = hard ? 1.12 : 0.5; spec = { startDeg: hard ? 14 : 30, margin: 0.03 }; }
    else if (this.sport === 'tennis') {
      Object.assign(this.shuttle, { y: 2.65, x: p.x + side * 0.2, z: p.z - side * 0.5 });
      name = hard ? (Math.abs(s.aim) > 0.5 ? 'wide serve' : 'power serve') : 'kick serve'; depth = hard ? 4.6 : 4.1; spec = { startDeg: hard ? -6 : 8, margin: hard ? 0.1 : 0.35, max: 34 };
    } else {
      Object.assign(this.shuttle, { y: hard ? 2.75 : 2.3, x: p.x + side * 0.15, z: p.z - side * 0.45 }); if (hard) this.leap(p, this.t);
      name = hard ? 'jump serve' : 'float serve'; depth = hard ? 6.6 : 5.4; spec = { startDeg: hard ? 4 : 22, margin: 0.15 };
    }
    let x;
    if (box.sign) x = box.sign * clamp(box.w / 2 + side * s.aim * box.w * 0.36 * box.sign + this.gauss() * box.w * 0.05, box.w * 0.1, box.w * 0.9);
    else x = side * s.aim * box.w * 0.7 + this.gauss() * box.w * 0.05;
    const to = { x, z: -side * (depth + this.gauss() * c.halfL * 0.022) };
    let v;
    if (this.sport === 'table') { // first bounce on the server's own half
      const b = { x: this.shuttle.x + (x - this.shuttle.x) * 0.25, y: c.surface + 0.02, z: side * 0.95 }, time = 0.2;
      v = { vx: (b.x - this.shuttle.x) / time, vy: (b.y - this.shuttle.y + 0.5 * G * time * time) / time, vz: (b.z - this.shuttle.z) / time };
      this.nextV = solveShot(b, to, spec, c);
    } else v = solveShot(this.shuttle, to, spec, c);
    this.state = 'rally';
    this.stateT = 0;
    this.launch(p, v, name, 1, s);
  }

  launch(p, v, shot, quality, s) {
    const c = this.c, passing = !!c.shots[shot]?.own;
    Object.assign(this.shuttle, v); Object.assign(this.shuttle, { curve: v.curve ?? 0, dip: s.dip ?? 0, spin: s.spin ?? 0 }); this.fierce = !!s.fierce;
    if (!isServe(shot)) this.nextV = null;
    const fast = this.nextV && isServe(shot) ? this.nextV : v, kmh = Math.round(Math.hypot(fast.vx, fast.vy, fast.vz) * 3.6);
    this.track = [];
    this.landAt = 0;
    this.bounces = 0;
    this.touches = passing ? this.touches + 1 : 0;
    this.lastHitter = p;
    (this.lastOf ??= [])[p.team] = p;
    this.lastShot = shot;
    this.touchedNet = false;
    this.stats.rally++;
    this.stats.longest = Math.max(this.stats.longest, this.stats.rally);
    const big = /smash|spike|kill/.test(shot);
    if (big && kmh > this.stats.fastest) { this.stats.fastest = kmh; this.stats.fastestBy = p.name; }
    for (const q of this.players) { q.swing = null; q.guard = null; q.dart = false; } if (/spike/.test(shot)) { this.lastSpiker = p.id; for (const q of this.players) if (q.team !== p.team && q.y > 0) q.guard = { at: this.t }; }
    const off = s.off ?? 0; this.emit('hit', { id: p.id, shot, kmh, quality, big, why: quality > 0.8 || isServe(shot) ? '' : off < 0 ? 'a bit early' : 'a bit late', aim: s.aim, power: s.power, perfect: !!s.perfect, hand: s.hand ?? null, trick: !!s.trick, fierce: !!s.fierce, dive: !!s.dive, row: p.row, x: this.shuttle.x, y: this.shuttle.y, z: this.shuttle.z });
    if (this.sport === 'tennis' && !isServe(shot)) p.atNet = !/lob/.test(shot) && Math.abs(p.z) < (p.atNet ? 6.8 : 5.6); // a short ball draws you in, and there you stay
    p.hitAt = this.t; this.goHome(p.team, passing ? p : null);
    this.planReceive(passing ? p.team : 1 - p.team, shot, !!s.trick);
  }

  goHome(team, passer) {
    const list = this.teams[team], side = team ? -1 : 1, z = this.c.home;
    if (list.length === 1) { if (!passer) { list[0].toX = 0; list[0].toZ = side * (list[0].atNet ? 3.4 : z); } return; }
    const w = this.c.halfW / 2, [a, b] = list[0].x <= list[1].x ? list : [list[1], list[0]];
    a.toX = -w; b.toX = w; for (const p of list) p.toZ = side * (p.atNet ? 3.4 : z);
  }

  /** Work out where the ball will go, who should take it, and the ideal moment. */
  planReceive(team, shot, trick = false) {
    this.plan = null; this.setPace(null);
    const c = this.c, side = team ? -1 : 1, s = { ...this.shuttle }, path = [];
    let t = 0, bounces = 0, first = null, next = this.nextV, hitNet = false;
    while (t < 8) {
      hitNet ||= stepShuttle(s, DT, c) === 'net'; t += DT;
      const floor = floorAt(s, c);
      if (s.y <= floor + 0.02 && s.vy < 0) {
        if (next) { Object.assign(s, next); s.y = floor + 0.021; next = null; continue; }
        first ??= { x: s.x, z: s.z, t };
        if (!c.bounce || bounces >= 1 || (c.surface && floor === 0)) break;
        bounces++; s.y = floor + 0.021; rebound(s, c);
      }
      path.push({ t, x: s.x, y: s.y, z: s.z, vy: s.vy, air: bounces === 0, ok: !c.bounce || bounces === 1 || (this.sport === 'tennis' && this.stats.rally > 1 && bounces === 0) });
    }
    first ??= { x: s.x, z: s.z, t };
    const pass = !!c.shots[shot]?.own;
    this.landing = { x: first.x, z: first.z, y: overTable(first, c) ? c.surface : 0, out: !pass && !this.isIn(first.x, first.z, team, this.stats.rally === 1), t: this.t + first.t };
    if (first.z * side <= 0 || hitNet) return; // it will not cross the net

    let who = this.stats.rally === 1 && this.sport !== 'volleyball' ? [this.receiver] : this.teams[team];
    if (pass && who.length > 1) who = who.filter(p => p !== this.lastHitter);
    if (this.sport === 'table' && who.length > 1 && this.lastOf?.[team]) who = who.filter(p => p !== this.lastOf[team]); // partners take turns
    const react = (pass ? 0.05 : 0.2 * Math.min(1, c.pace * 1.5)) + (trick ? 0.24 * c.pace : 0), attack = pass && this.touches === c.touches - 1;
    const top = c.jumpTo && (attack || /lift|clear|long serve|free|lob/.test(shot)) ? c.jumpTo : c.high;
    let best = null; const legs = new Map(who.map(p => [p, this.legs(p)]));
    for (const p of who) for (const b of path) {
      if (!b.ok || b.z * side < 0.2 || b.y < c.low || b.y > top || (pass && b.vy > 0)) continue;
      if (b.air && c.bounce && (Math.abs(p.z) > 6.2 || b.z * side > 5.4 || b.y < 0.55)) continue; // only somebody at the net takes it out of the air
      const rel = (b.x - p.x) * side, high = b.y > c.chest + 0.45, hand = c.back && rel < -c.turn[high ? 1 : 0] ? 'back' : 'fore';
      const x = b.x - side * (hand === 'back' ? -c.back : c.stand[0]), z = Math.max(c.minZ ?? 0.35, b.z * side + c.stand[1]) * side;
      const late = Math.max(0, Math.hypot(x - p.x, z - p.z) - legs.get(p) * Math.max(0, b.t - react));
      const likes = attack ? b.y * 2 : pass ? -Math.abs(b.y - 2.1) : top > c.high && b.y > c.high ? c.likes(c.high) + (b.y - c.high) * 0.8 : c.likes(b.y) + (!p.bot && this.sport === 'badminton' && b.y > 1.85 && Math.abs(b.z) > 1.6 ? 0.7 : 0) + (!p.bot && this.sport === 'tennis' && b.y > 1.6 && /lob/.test(shot) ? 1.2 : 0) + (!p.bot && this.sport === 'table' && b.y > 1.4 ? 0.9 : 0); // people get smash chances whenever the shuttle allows it
      const value = likes + (b.air && c.bounce ? 0.9 : 0) - b.t * 0.25 - late * 3 - Math.hypot(x - p.x, z - p.z) * (who.length > 1 ? 0.25 : 0.05);
      if (!best || value > best.value) best = { value, p, x, z, at: this.t + b.t, y: b.y, bx: b.x, hand, air: !!c.bounce && b.air, round: high && hand === 'fore' && rel < -0.15 };
    }
    if (!best) return;
    const { p } = best;
    p.frozenUntil = this.t + react;
    p.toX = best.x; p.toZ = best.z;
    const chance = attack || (best.y > 1.9 && this.sport === 'badminton') || (best.y > 1.55 && this.sport === 'tennis') || (best.y > 1.32 && this.sport === 'table');
    this.setPace(p, shot, chance); this.hurry(best.at);
    if (best.y > c.high) this.leap(p, best.at);
    // Which stroke the body should prepare: high, low, or to the player's left or right.
    this.plan = { id: p.id, at: best.at, from: this.t, y: best.y, touch: this.touches, across: (best.bx - best.x) * side, bx: best.bx, hand: best.hand, air: best.air, round: best.round, attack, chance };
    this.emit('turn', { id: p.id, inSec: this.secondsTo(best.at), touch: this.touches, high: best.y > 1.8, attack, chance, hand: c.back ? best.hand : null, air: best.air, incoming: /smash|spike|kill/.test(shot) });
    if (attack) for (const q of this.teams[1 - team]) { if (q.bot) { q.blockAt = this.rng() < 0.42 / this.level.botMiss && q === this.nearestTo(best.bx, 1 - team) ? this.t + (best.at - this.t) * 0.35 : null; } else this.emit('guard', { id: q.id, inSec: this.secondsTo(best.at) }); }
    if (p.bot) {
      const kind = (this.sport === 'table' || this.sport === 'volleyball') && this.teams[1 - team].some(q => !q.bot); // these two are hard on people, so the computer is more human there
      const miss = ((kind ? 0.1 : 0.03) + this.stats.rally * 0.006 + (/smash|spike|kill/.test(shot) ? 0.16 : 0) + (this.fierce ? 0.22 : 0) + (trick ? 0.1 : 0)) * this.level.botMiss * (pass ? 0.3 : 1);
      if (p.ability && this.rng() < 0.4) this.unleash(p);
      const leave = this.landing.out && this.rng() < 0.85;
      p.botAt = leave || this.rng() < miss ? null : best.at + this.gauss() * 0.6 * Math.min(0.11 * this.level.window / this.c.window, this.level.window) * this.level.botMiss * (pass ? 0.4 : 1); // an easy window is a favour to people, not a reason for the computer to be sloppy
    }
  }

  nearestTo(x, team) { return [...this.teams[team]].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; }

  isIn(x, z, team, serve) {
    const c = this.c, depth = Math.abs(z), pad = 0.04;
    if (z * (team ? -1 : 1) <= 0) return false;
    if (serve) {
      const b = this.serviceBox(team), across = b.sign ? x * b.sign : Math.abs(x);
      return across > -pad && across < b.w + pad && depth > b.near - pad && depth < b.far + pad;
    }
    return Math.abs(x) < this.width(team) + pad && depth < c.halfL + pad;
  }

  /** Which shot a swing produces, given where the ball is. Seven strengths and directions of swing, two sides of the body, high or low, near or far. */
  chooseShot(p, s, b) {
    const hard = s.power > SMASH, soft = s.power < 0.2, { kind } = s, air = this.t > p.jumpAt && this.t < p.jumpAt + p.jumpFor, wide = Math.abs(s.aim) > 0.6;
    const incoming = /smash|spike|kill|power/.test(this.lastShot), close = Math.abs(b.z);
    if (this.sport === 'badminton') {
      if (s.trick && b.y > 0.5) { // the arm says one thing, the shuttle does another
        if (kind === 'over' && b.y > 1.65) return hard ? 'sliced drop' : 'punch clear';
        if (kind === 'under' && b.y < 1.9) return s.power > 0.34 ? (close < 3.4 ? 'spinning net shot' : 'push') : 'flick lift';
        if (kind === 'flat') return close < 3.4 ? 'spinning net shot' : 'drop';
      }
      if (kind === 'over') {
        if (b.y > 1.6 && close < 2.1) return 'net kill';
        if (b.y < 1.65) return hard ? 'drive' : 'push';
        return hard ? (air || s.power > 0.75 ? 'jump smash' : 'smash') : s.power > 0.32 ? 'half smash' : soft ? 'drop' : 'clear';
      }
      if (kind === 'flat') return incoming ? (hard ? 'counter drive' : 'block') : b.y > 1.9 ? (hard ? 'smash' : 'attacking clear') : hard ? 'drive' : soft && close < 3.4 ? 'cross net shot' : 'push';
      return incoming && !hard ? 'block' : s.power > 0.34 ? (b.y > 1.9 ? 'clear' : s.power > 0.7 ? 'attacking lift' : 'lift') : close < 3.4 ? (wide ? 'cross net shot' : 'net shot') : 'push';
    }
    if (this.sport === 'table') {
      if (s.trick) return 'drop shot'; const short = close < 1.15;
      if (kind === 'over') return hard ? 'smash' : soft ? (short ? 'push' : 'drop shot') : 'chop';
      if (kind === 'flat') return incoming ? (hard ? 'counter drive' : 'block') : s.power > 0.8 ? 'smash' : short && !hard ? 'flick' : 'drive';
      return s.power > 0.85 ? 'lob' : soft ? 'drop shot' : 'topspin loop';
    }
    if (this.sport === 'tennis') {
      const volley = this.bounces === 0, up = close < 6.2;
      if (volley && b.y < 1.75) return s.trick || soft ? 'drop volley' : 'volley'; if (s.trick) return 'drop shot';
      if (kind === 'over') return b.y > 1.5 && hard ? 'smash' : soft ? 'drop shot' : 'slice';
      if (kind === 'flat') return b.y > 1.75 && hard ? 'smash' : incoming && !hard ? 'block' : b.y < 0.5 && !hard ? 'half-volley' : hard ? 'flat drive' : wide && up ? 'rolled angle' : 'topspin drive';
      return s.power > 0.8 ? 'lob' : s.power > 0.62 ? 'topspin lob' : soft ? 'drop shot' : 'topspin drive';
    }
    const n = this.touches, last = n >= this.c.touches - 1; // pass, set, attack
    if (last || (n === this.c.touches - 2 && kind === 'over' && hard && b.y > 1.9 && close < 2.6)) {
      if (!last) return 'dump'; // over on the second touch, when nobody expects it
      if (b.y < 1.9) return 'free ball'; if (s.trick) return hard ? 'poke' : 'tip';
      if (kind === 'under') return s.power > 0.3 ? 'rainbow shot' : 'tip'; if (kind === 'flat') return hard ? 'cut shot' : 'poke';
      return hard ? (s.power > 0.8 && !wide ? 'power spike' : b.x * p.side * s.aim >= 0 ? 'line spike' : 'cross spike') : soft ? 'tip' : 'roll shot';
    }
    if (n === 0) return incoming ? 'dig' : b.y > 1.7 ? 'overhead pass' : 'pass';
    return b.y < 1.45 ? 'pass' : wide && s.aim * p.side * (b.x || 1) > 0 ? 'back set' : soft || kind === 'flat' ? 'quick set' : 'high set';
  }

  tryHit(p) {
    const s = p.swing, b = this.shuttle, c = this.c;
    if (!s) return;
    if (this.t - s.t > 0.36 * Math.sqrt(this.level.pace) && !(s.early && this.t < this.plan?.at + 0.2 * this.level.pace)) { p.swing = null; this.emit('miss', { id: p.id, why: this.plan?.id === p.id && this.t < this.plan.at ? 'Too early' : 'Out of reach' }); return; }
    if (this.touchedNet || (this.lastHitter.team === p.team && (!this.touches || (p === this.lastHitter && this.teams[p.team].length > 1)))) return;
    if (c.bounce && this.bounces !== 1 && !(this.bounces === 0 && this.plan?.air && this.plan.id === p.id)) return;
    if (this.touches && b.vy > 0) return; // let your own pass rise first
    // A swing that took time to arrive counts if the ball was in reach when it was made.
    const long = has(this, p, 'reach'), reach = c.reach * (long ? 1.45 : 1), near = q => q && q.z * p.side >= 0.05 && q.y >= 0.12 && Math.hypot(q.x - p.x, q.y - c.chest - p.y, q.z - p.z) <= reach;
    const then = near(b) ? null : this.track[this.track.length - 1 - Math.round((p.lag * this.level.pace + (s.ago ?? 0)) / DT)];
    if (then && near(then)) Object.assign(b, then);
    else if (!near(b)) { // one last chance: throw yourself at it
      const far = Math.hypot(b.x - p.x, b.y - c.chest, b.z - p.z); if (!c.jumpTo || this.touches || p.y > 0.05 || p.stam < 0.22 || b.y > 1.25 || b.y < 0.14 || b.vy > 0 || b.z * p.side < 0.15 || far > reach * 1.5 || this.plan?.id !== p.id || this.t < this.plan.at - 0.03) return;
      s.dive = true;
    }
    if (this.stats.rally === 1 && p !== this.receiver && this.sport !== 'volleyball') return;
    // Early swings wait for the ball to come to the racket rather than reaching out for it.
    if (this.plan?.id === p.id && this.t < this.plan.at - 0.05 && this.t - s.t < 0.2 * Math.sqrt(this.level.pace)) return;

    if (s.early && this.plan?.id === p.id && this.t < this.plan.at + 0.04 * this.level.pace) return; // leaves room for the real stroke after a wind-up
    // People see the screen, swing, and their phone reports it a moment later.
    const lag = p.bot ? 0 : (0.1 + p.lag) * this.level.pace + (s.ago ?? 0);
    s.off = this.plan ? s.t - lag - this.plan.at : -0.2; const err = Math.abs(s.off);
    // Smashes and long rallies demand better timing.
    const window = this.level.window * (1 - 0.6 * this.fatigue) * (/smash|spike/.test(this.lastShot) ? 0.65 : 1);
    const quality = clamp(1 - Math.max(0, err - 0.22 * this.level.window) / window - (s.wild ? 0.55 : 0), 0.08, 1);

    if (quality < 0.4) { s.power = Math.min(s.power, 0.3); } // no smash without timing
    s.perfect = !s.wild && !s.dive && err < 0.24 * this.level.window; p.row = s.perfect ? p.row + 1 : 0;
    if (s.dive) { s.power = Math.min(s.power, 0.45); s.kind = 'under'; s.trick = false; this.tire(p, 0.24); const d = Math.hypot(b.x - p.x, b.z - p.z) || 1, k = Math.min(0.9, d - 0.6); p.anim = { name: (b.x - p.x) * p.side >= 0 ? 'lunge' : 'lungeback', at: this.t }; p.x += (b.x - p.x) / d * k; p.z += (b.z - p.z) / d * k; p.frozenUntil = this.t + 0.55 * this.level.pace; this.emit('dive', { id: p.id, x: p.x, z: p.z }); }
    if (p.stam < 0.15 && s.power > 0.38) s.power = 0.38; // out of breath: no big smash
    let shot = this.chooseShot(p, s, b), spec = c.shots[shot]; const back = !!c.back && (this.plan?.id === p.id ? this.plan.hand === 'back' : (b.x - p.x) * p.side < -0.05), plain = shot; const size = c.halfL / 6.7, big = /smash|spike|kill/.test(shot); s.hand = c.back ? (back ? 'back' : 'fore') : null;
    if (back && big) spec = { ...spec, max: (spec.max ?? 60) * 0.8, startDeg: spec.startDeg + 3 }; else if (back && /clear/.test(shot)) spec = { ...spec, depth: spec.depth - 0.4 }; // the backhand is the weaker side up high
    s.dip = spec.dip ?? 0; s.spin = /topspin|loop|flick|rolled/.test(shot) ? 1 : /slice$|chop|drop shot|push/.test(shot) ? -1 : 0;
    this.tire(p, big ? (/jump|spike/.test(shot) ? 0.2 : 0.15) : s.trick ? 0.08 : 0.03); this.charge(p, (s.perfect ? 0.26 + Math.min(3, p.row) * 0.04 : 0.13 * quality) * (p.bot ? 0.6 : 1));
    if (big && has(this, p, 'super') && quality > 0.4) { spend(this, p, 'super'); s.fierce = true; spec = { ...spec, max: spec.max * 1.35, startDeg: spec.startDeg - 4 }; shot = this.sport === 'volleyball' ? 'thunder spike' : 'thunder smash'; }
    else if (s.perfect && big) spec = { ...spec, max: (spec.max ?? 90) * 1.1, startDeg: spec.startDeg - 2 };
    if (spec.own) {
      const wild = 0.15 + (1 - quality) * (quality < 0.4 ? 3.4 : 1.5), mate = this.teams[p.team].find(q => q !== p);
      const to = { x: clamp((mate && this.touches ? (mate.x + b.x) / 2 : mate ? mate.x * 0.7 : b.x * 0.6) + p.side * s.aim * 1.6 + this.gauss() * wild, -3.4, 3.4), z: p.side * Math.max(0.6, spec.own + this.gauss() * wild * 0.6) };
      const rise = spec.rise, vy = Math.sqrt(2 * G * Math.max(0.6, rise - b.y)) * 1.06, time = vy / G + Math.sqrt(2 * (rise - 0.1) / G);
      return this.launch(p, { vx: (to.x - b.x) / time * 1.12, vy, vz: (to.z - b.z) / time * 1.12 }, shot, quality, s);
    }
    const w = this.width(1 - p.team), wild = (0.1 + (1 - quality) * 1.9) * size, line = s.perfect && Math.abs(s.aim) > 0.8 ? 0.22 : 0.42, sideways = Math.min(wild, w * 0.4);
    const to = {
      x: p.side * s.aim * (w - line * Math.min(1, size + 0.1)) + this.gauss() * sideways,
      z: -p.side * Math.max(0.3 * size, spec.depth * (/drop|net|tip|cut|block/.test(shot) ? 1 : 0.95 + s.power * 0.07) + (/smash|spike/.test(shot) ? s.power * 0.6 * size : 0) + this.gauss() * wild * 0.8),
    };
    let v = solveShot(b, to, spec, c);
    const spin = has(this, p, 'curve') ? (Math.abs(s.aim) > 0.15 ? Math.sign(s.aim) : this.rng() < 0.5 ? -1 : 1) * { badminton: 13, table: 9, tennis: 9, volleyball: 8 }[this.sport] : /slice$|chop/.test(plain) && Math.abs(s.aim) > 0.3 ? s.aim * 2.2 : 0;
    if (spin) { const curve = -p.side * spin; v = { ...bendShot(b, v, curve, { ...c, dip: s.dip }), curve }; } // starts wide and swings back in
    if (this.sport === 'badminton' && Math.abs(to.x - b.x) > w * 1.15 && /^(smash|drop|drive|half smash)$/.test(shot)) shot = `cross-court ${shot}`;
    if (back) shot = `backhand ${shot}`; else if (this.sport === 'badminton' && this.plan?.round && /^(jump smash|smash|clear|drop|half smash)$/.test(shot)) shot = `round-the-head ${shot}`; else if (c.back && c.bounce && /drive|slice|loop|volley|flick|chop|push/.test(shot)) shot = `forehand ${shot}`;
    if (quality < 0.4 && this.rng() < 0.75 - quality) { v.vx *= 0.5; v.vy *= 0.5; v.vz *= 0.5; } // mistimed: into the net
    this.launch(p, v, shot, quality, s);
  }

  award(team, reason) {
    const again = this.teams[1 - team].find(p => has(this, p, 'life')); this.pointTo = null;
    if (again) { spend(this, again, 'life'); this.emit('saved', { id: again.id }); this.state = 'point'; this.stateT = 0; this.plan = null; this.winner = null; this.setPace(null); for (const p of this.players) { p.swing = null; p.botAt = null; p.toX = p.x; p.toZ = p.z; } return; } // the rally is played again
    const twice = this.teams[team].find(p => has(this, p, 'double')); if (twice) spend(this, twice, 'double');
    this.score[team] += twice ? 2 : 1;
    this.state = 'point';
    this.stateT = 0;
    this.plan = null; this.setPace(null);
    for (const p of this.players) { p.swing = null; p.botAt = null; p.toX = p.x; p.toZ = p.z; }
    if (team === this.serving) { if (this.teams[team].length > 1) this.right[team] = 1 - this.right[team]; }
    else this.serving = team;
    const [a, b] = this.score, top = Math.max(a, b);
    this.winner = (top >= this.target && Math.abs(a - b) >= 2) || top >= this.cap ? (a > b ? 0 : 1) : null;
    this.pointTo = team;
    this.emit('point', { team, reason, score: [a, b], rally: this.stats.rally, shot: this.lastShot, double: !!twice, over: this.winner !== null });
  }

  botSwing(p) {
    const high = this.shuttle.y > 1.7, r = this.rng(), aim = this.rng() * 1.4 - 0.7, table = this.sport === 'table';
    if (this.sport === 'volleyball' && this.touches >= this.c.touches - 1 && this.teams[1 - p.team].some(q => q.guard) && r < 0.6) return { kind: 'over', aim, power: r < 0.35 ? 0.15 : 0.4 }; // over the block
    if (this.sport === 'volleyball') { if (this.touches < this.c.touches - 1) return this.touches && r < 0.07 ? { kind: 'over', aim, power: 0.6 } : { kind: 'under', aim: aim * (r < 0.3 ? 1.2 : 0.3), power: r > 0.75 ? 0.15 : 0.4 }; return r < 0.6 ? { kind: 'over', aim: aim * 1.4, power: r < 0.25 ? 0.9 : 0.6 } : r < 0.72 ? { kind: 'flat', aim: Math.sign(aim) * 0.9, power: 0.5 } : { kind: r < 0.86 ? 'over' : 'under', aim, power: r < 0.8 ? 0.3 : r < 0.86 ? 0.15 : 0.5 }; }
    // Against people the computer often sends the ball up high: a smash is the best part of the game, so there must be balls to smash.
    const feed = this.teams[1 - p.team].some(q => !q.bot) && this.rng() < Math.min(0.8, 0.25 + 0.3 * this.level.botMiss) * (table ? 0.7 : this.sport === 'tennis' ? 0.55 : 1);
    if (this.rng() < 0.1 && this.sport !== 'volleyball') return { kind: r < 0.6 ? 'over' : 'under', aim, power: 0.5, trick: true };
    if (feed) return this.sport === 'badminton' && this.shuttle.y > 1.65 && Math.abs(this.shuttle.z) >= 2.1 ? { kind: 'over', aim, power: 0.26 } : { kind: 'under', aim, power: this.sport === 'badminton' ? 0.6 + this.rng() * 0.2 : 0.95 };
    if (this.sport === 'tennis' && r > 0.8 && r < 0.92) return { kind: 'over', aim, power: 0.3 };
    if (this.sport !== 'badminton') return r < 0.5 ? { kind: 'under', aim, power: 0.5 } : r < 0.8 ? { kind: 'flat', aim, power: 0.4 + this.rng() * 0.4 } : { kind: 'over', aim, power: table && r > 0.92 ? 0.8 : r > 0.95 ? 0.15 : 0.4 };
    return high ? { kind: 'over', aim, power: r < 0.3 ? 0.6 + this.rng() * 0.35 : r < 0.75 ? 0.36 : 0.15 } : { kind: r < 0.25 ? 'flat' : 'under', aim, power: this.rng() < 0.62 ? 0.7 : 0.15 };
  }

  substep() {
    const c = this.c;
    this.t += DT;
    this.stateT += DT / c.pace * 0.75; // pauses last the same real time in every sport
    for (const p of this.players) {
      const dx = p.toX - p.x, dz = p.toZ - p.z, d = Math.hypot(dx, dz);
      p.stam = Math.min(1, p.stam + DT * (this.state === 'rally' ? 0.085 : 0.3) / this.tempo * 0.53); if (p.anim && this.t - p.anim.at > 0.8 * this.tempo) p.anim = null;
      const top = this.t < p.frozenUntil ? 0 : this.legs(p) * (p.dart ? 1.5 : 1) * (this.state === 'serve' ? 1.3 : 1);
      const want = this.state === 'point' ? 0 : Math.min(top, d * 9), k = Math.min(1, DT * 16);
      p.vx += ((d > 0.01 ? dx / d * want : 0) - p.vx) * k;
      p.vz += ((d > 0.01 ? dz / d * want : 0) - p.vz) * k;
      p.x += p.vx * DT; p.z += p.vz * DT;
      const j = (this.t - p.jumpAt) / p.jumpFor; // leaves the floor, peaks as it meets the ball
      p.y = j > 0 && j < 1 ? 0.72 * 4 * j * (1 - j) : 0;
    }
    if (this.state === 'serve') {
      this.holdShuttle();
      if (this.pendingServe && this.t >= this.serverReadyAt) { const s = this.pendingServe; this.pendingServe = null; this.serve(this.server, s); }
      else if (this.server.bot && this.stateT > 1.5 && !this.pendingServe) this.swing(this.server.id, { kind: 'under', power: this.rng() < 0.45 ? 0.2 : 0.8, aim: this.rng() * 2 - 1 });
    } else if (this.state === 'rally') {
      if (this.powers) this.float();
      if (this.sport === 'volleyball') for (const p of this.players) if (p.blockAt && this.t >= p.blockAt) { p.blockAt = null; this.tap(p.id); }
      for (const p of this.players) if (p.bot && p.botAt !== null && this.t >= p.botAt) { p.botAt = null; this.swing(p.id, this.botSwing(p)); }
      this.track.push({ x: this.shuttle.x, y: this.shuttle.y, z: this.shuttle.z });
      for (const p of this.players) this.tryHit(p);
      if (this.landAt) { if (this.state === 'rally' && this.t >= this.landAt) this.land(); return; }
      const from = this.shuttle.z; if (stepShuttle(this.shuttle, DT, c) === 'net') { this.touchedNet = true; this.emit('net', { x: this.shuttle.x, y: this.shuttle.y }); }
      if (from * this.shuttle.z <= 0 && from !== 0 && !this.touchedNet && this.sport === 'volleyball' && this.wallAt(this.shuttle)) return;
      if (from * this.shuttle.z <= 0 && from !== 0 && !this.touchedNet) this.capsule(this.shuttle);
      this.touchDown();
    } else if (this.state === 'point') {
      this.rollOn();
      if (this.stateT > 2.4) {
        if (this.winner !== null) { this.state = 'over'; this.emit('over', { team: this.winner }); }
        else this.setupServe();
      }
    }
  }

  /** A capsule floats over the net now and then. Whoever hits the ball through it gets what is inside. */
  float() {
    if (this.orb) { if (this.t - this.orb.t > 14 * this.tempo * 1.6) { this.orb = null; this.orbAt = this.t + 4 * this.tempo; } return; }
    if (this.t < this.orbAt || this.stats.rally < 2) return; const k = SIZE[this.sport]; this.orb = { what: pick(this.rng, CAPSULES), x: (this.rng() * 1.3 - 0.65) * this.width(0), y: this.c.net + (0.45 + this.rng() * 0.6) * k, z: 0, r: 0.72 * k, k, t: this.t }; this.emit('orb', { what: this.orb.what });
  }
  capsule(b) { const o = this.orb; if (!o || Math.hypot(b.x - o.x, b.y - o.y) > o.r) return; this.orb = null; this.orbAt = this.t + (7 + this.rng() * 6) * this.tempo; const p = this.lastHitter; give(this, p, o.what, this.teams[1 - p.team]); }
  touchDown() {
    const b = this.shuttle, c = this.c, floor = floorAt(b, c);
    if (b.y > floor + 0.02 || b.vy > 0) return;
    if (this.nextV) { Object.assign(b, this.nextV); b.y = floor + 0.021; this.nextV = null; this.emit('bounce', { x: b.x, y: floor, z: b.z }); return; }
    const to = 1 - this.lastHitter.team, first = this.bounces === 0;
    if (c.bounce && first && !this.touchedNet && (!c.surface || floor > 0) && this.isIn(b.x, b.z, to, this.stats.rally === 1)) {
      this.bounces = 1; b.y = floor + 0.021; rebound(b, c);
      this.emit('bounce', { x: b.x, y: floor, z: b.z });
      return;
    }
    // Wait for a swing that may still be on its way from a distant phone.
    const p = !this.touchedNet && this.plan && this.player(this.plan.id), wait = p && !p.bot ? p.lag * this.level.pace : 0;
    if (wait > 0) this.landAt = this.t + wait; else this.land();
  }

  land() {
    const b = this.shuttle, hitter = this.lastHitter.team, other = 1 - hitter, serve = this.stats.rally === 1;
    this.landAt = 0;
    const good = this.bounces > 0 || (!this.touchedNet && !this.touches && !this.c.bounce && this.isIn(b.x, b.z, other, serve));
    this.emit('land', { x: b.x, z: b.z, good });
    if (good) this.award(hitter, serve ? 'ace' : 'winner');
    else this.award(other, this.touches ? 'dropped' : this.touchedNet || b.z * (hitter ? -1 : 1) > 0 ? 'net' : 'out');
  }

  rollOn() { // after the point the ball settles: a shuttle stops dead, a ball bounces away
    const b = this.shuttle, c = this.c, keep = c.drag > 0.2 ? 0 : this.sport === 'volleyball' ? 0.35 : 0.6;
    if (b.y <= 0.04 && Math.abs(b.vy) < 0.4) { b.vy = 0; b.vx *= 0.97; b.vz *= 0.97; b.y = 0.03; b.x += b.vx * DT; b.z += b.vz * DT; return; }
    stepShuttle(b, DT, c);
    const floor = floorAt(b, c);
    if (b.y < floor + 0.03 && b.vy < 0) { b.y = floor + 0.03; b.vy *= -keep; b.vx *= keep; b.vz *= keep; }
  }

  update(realDt) {
    this.acc += Math.min(realDt, 0.1) * this.rate();
    while (this.acc >= DT && this.state !== 'over') { this.acc -= DT; this.substep(); }
    if (this.state === 'over') this.acc = 0;
  }

  note() { const w = this.c.wind; return this.sport === 'volleyball' && this.state !== 'over' && Math.abs(w) >= 0.3 ? `Wind ${w < 0 ? '←' : '→'} ${Math.abs(w).toFixed(1)}` : ''; }

  panel(p) { return { text: p.ability ? 'Tap!' : '', bar: p.stam, hot: p.stam > 0.15, label: p.ability ? POWERS[p.ability].name : p.stam < 0.15 ? 'Out of breath' : p.row > 1 ? `${p.row} perfect in a row` : 'Stamina', bar2: this.powers ? p.energy : undefined, hot2: !!p.ability }; }

  /** Rows for the scoreboard. */
  board() { return [0, 1].map(t => ({ team: t, name: this.teams[t].map(p => p.name).join(' & '), score: this.score[t], active: this.serving === t })); }
}
