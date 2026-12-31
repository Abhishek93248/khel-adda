// Turns raw phone sensor data into a racket pose and swings. No DOM, so it can be tested.
const RAD = Math.PI / 180;

/** Racket shaft (top edge of the phone) and face normal (the screen) in east/north/up. */
export function poseFromAngles(alpha, beta, gamma) {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
  return {
    shaft: [-sa * cb, ca * cb, sb],
    normal: [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg],
  };
}

/** Compass direction the player faces while holding the phone towards the screen. */
export function headingOf({ shaft, normal }) {
  // Flat phone: its top edge points forward. Upright phone: its back does.
  const w = Math.max(0, shaft[2]);
  const x = shaft[0] - normal[0] * w, y = shaft[1] - normal[1] * w;
  const l = Math.hypot(x, y);
  return l < 0.05 ? [0, 1] : [x / l, y / l];
}

/** Rewrite an east/north/up vector as right/up/forward for a player facing `heading`. */
export const toPlayer = (v, [fx, fy]) => [v[0] * fy - v[1] * fx, v[2], v[0] * fx + v[1] * fy];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Where the player's hand faces. An upright phone hardly moves its top edge when swept sideways, but its back turns. */
const frontOf = (shaft, normal) => { const w = normal ? Math.max(0, shaft[1]) : 0, v = w ? shaft.map((x, i) => x - normal[i] * w) : shaft, l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l, 0, v[2] / l]; };

/**
 * Keeps "straight ahead" true while the phone's compass drifts. steering: 'point' (the phone aims at things) lets the
 * player push the edge of the range along with them; otherwise the heading eases towards where a calm phone points.
 */
export function recentre(heading, pose, dt, { point = false, calm = true } = {}) {
  const to = headingOf(pose), off = Math.atan2(to[0] * heading[1] - to[1] * heading[0], to[0] * heading[0] + to[1] * heading[1]); // positive = to the right
  let by = 0; if (point) by = Math.abs(off) < 1.1 ? Math.sign(off) * Math.max(0, Math.abs(off) - 0.55) : 0; else if (calm && Math.abs(off) < 1.3) by = off * Math.min(1, dt / 2.5);
  const c = Math.cos(by), s = Math.sin(by); return [heading[0] * c + heading[1] * s, heading[1] * c - heading[0] * s];
}

/** What the tip of the racket did between two moments: stroke kind and left-right direction. */
export function readStroke(from, to, frontFrom, frontTo) {
  if (frontFrom && from[1] > 0.6 && to[1] > 0.6) { // upright all the way: a sweep turns the phone instead of tipping it
    const turn = Math.atan2(frontTo[0] * frontFrom[2] - frontTo[2] * frontFrom[0], frontTo[0] * frontFrom[0] + frontTo[2] * frontFrom[2]);
    if (Math.abs(turn) > 0.3) return { kind: 'flat', aim: clamp(turn / 0.9, -1, 1) };
  }
  const right = to[0] - from[0], up = to[1] - from[1], len = Math.hypot(right, up, to[2] - from[2]) || 1;
  // Direction is where the swing travels sideways, not where the racket happens to point.
  const across = right / len, a = Math.abs(across) < 0.14 ? 0 : Math.sign(across) * (Math.abs(across) - 0.14) / 0.5;
  const steep = up / len;
  // A level sweep is a flat drive unless the racket started clearly high or low.
  const kind = Math.abs(steep) < 0.38 && Math.abs(from[1]) < 0.55 ? 'flat' : from[1] * 0.5 - steep > 0 ? 'over' : 'under';
  return { kind, aim: clamp(a, -1, 1) };
}

export class SwingDetector {
  constructor(sensitivity = 1) { this.sensitivity = sensitivity; this.reset(); }
  reset() { this.history = []; this.active = null; this.held = null; this.armed = true; this.quietUntil = 0; }

  /** t in ms, rot in deg/s, shaft in right/up/forward. Returns a swing once, just after its fastest point.
   *  `ago` is how long the swing was held back (ms) while checking that it was not a wind-up. */
  feed(t, rot, shaft, normal) {
    const front = frontOf(shaft, normal); this.history.push({ t, shaft, front });
    while (this.history.length > 2 && t - this.history[0].t > 400) this.history.shift();
    rot *= this.sensitivity;

    if (!this.active) {
      if (rot < 160) this.armed = true;
      if (this.held && t - this.held.t > 170) { // nothing followed, so it was the real swing
        const { t: at, swing } = this.held; this.held = null; this.armed = rot < 160;
        return { ...swing, ago: Math.round(t - at) };
      }
      if (!this.armed || t < this.quietUntil || rot < 200) return null;
      const from = this.history.find(h => t - h.t <= 110) ?? this.history[0];
      this.active = { t, peak: rot, from: from.shaft, front: from.front };
      return null;
    }
    const s = this.active;
    s.peak = Math.max(s.peak, rot);
    // Wait until the swing is slowing down: by then its direction is clear.
    if (rot > s.peak * 0.72 && t - s.t < 150) return null;

    this.active = null;
    if (s.peak < 270) return null;                                   // a wobble
    const swing = { ...readStroke(s.from, shaft, normal && s.front, front), power: clamp((s.peak - 250) / 560, 0.05, 1) };
    const upright = normal && s.from[1] > 0.6 && shaft[1] > 0.6, z0 = upright ? s.front[2] : s.from[2], z1 = upright ? front[2] : shaft[2];
    const first = this.held; // two movements, opposite ways: the stronger one was the stroke, the other the wind-up or the way back
    if (first && first.swing.aim * swing.aim < 0 && first.swing.power > swing.power * 1.1) { this.held = null; this.armed = false; this.quietUntil = t + 200; return { ...first.swing, ago: Math.round(t - first.t) }; }
    if (s.peak < 750 && z0 > 0.72 && z1 < z0) {
      // It began pointing at the screen: a sweep to the side, or only the wind-up. Raising the racket
      // back is always a wind-up. Otherwise wait a moment to see whether a swing follows.
      if (s.peak > 380 && !(shaft[1] - s.from[1] > 0.3)) this.held = { t, swing };
      this.armed = false; // speed must drop before the next swing starts
      return null;
    }
    if (z1 - z0 < -0.35 && s.peak < 750) return null;    // the wind-up before a swing
    this.held = null;
    this.armed = false;
    this.quietUntil = t + (s.peak < 750 ? 200 : 330); // a gentle one may have been a wind-up with the real swing right behind it
    return swing;
  }
}

/** Takes out how somebody naturally holds the phone: a = leaning sideways, b = pointing up. */
export const untilt = ([x, y, z], a, b = 0) => { const c = Math.cos(a), s = Math.sin(a), Y = x * s + y * c, C = Math.cos(b), S = Math.sin(b); return [x * c - y * s, Y * C - z * S, Y * S + z * C]; };
/** The resting position to take out, from the phone in player space. */
export const restOf = (shaft, normal) => ({ tilt: clamp(Math.atan2(normal[0], Math.max(0.15, normal[1])), -0.6, 0.6), pitch: clamp(Math.asin(clamp(shaft[1], -1, 1)), -0.6, 0.6) });

/** Takes the shiver out of a hand that is held still, without slowing down a hand that moves. */
export class Smoother {
  constructor() { this.v = null; }
  feed(v, rate, dt) { if (!this.v) return (this.v = [...v]); const k = 1 - Math.exp(-Math.min(0.1, dt) * (9 + Math.max(0, rate - 12) * 0.9)); this.v = this.v.map((a, i) => a + (v[i] - a) * k); return this.v; }
  reset() { this.v = null; }
}

/** Holding the phone upright and still, like a shield. */
export class GuardPose {
  constructor() { this.on = false; this.since = null; }
  /** t in ms, rate in degrees a second, up: how far the top edge points at the ceiling. Returns true or false when it changes, otherwise null. */
  feed(t, rate, up) {
    if (this.on) { if (up < 0.6 || rate > 330) { this.on = false; this.since = null; return false; } return null; }
    if (up < 0.8 || rate > 95) { this.since = null; return null; }
    this.since ??= t; if (t - this.since < 230) return null; this.on = true; return true;
  }
}

/** Learns how this person holds and swings the phone: first held still, then three swings. */
export class Calibrator {
  constructor(swings = 3) { this.need = swings; this.phase = 'still'; this.share = 0; this.list = []; this.peaks = []; this.peak = 0; this.quiet = true; }
  /** normal: the face of the phone in player space. Returns the finished settings, or null while busy. */
  feed(t, rate, pose, heading) {
    if (this.phase === 'still') {
      if (rate > 45) { this.list = []; this.share = 0; return null; }
      this.list.push(pose); this.from = this.list.length === 1 ? t : this.from; this.share = Math.min(1, (t - this.from) / 1300); if (this.share < 1) return null;
      const mean = k => [0, 1, 2].map(i => this.list.reduce((a, p) => a + p[k][i], 0) / this.list.length), p = { shaft: mean('shaft'), normal: mean('normal') }; this.heading = headingOf(p);
      this.rest = restOf(toPlayer(p.shaft, this.heading), toPlayer(p.normal, this.heading)); this.phase = 'swing'; this.share = 0; return null;
    }
    if (this.phase !== 'swing') return null;
    if (rate > 230) { this.peak = Math.max(this.peak, rate); this.last = t; } else if (this.peak && rate < 140 && t - this.last > 160) { this.peaks.push(this.peak); this.peak = 0; this.share = this.peaks.length / this.need; }
    if (this.peaks.length < this.need) return null; this.phase = 'done'; const mid = [...this.peaks].sort((a, b) => a - b)[this.need >> 1];
    return { heading: this.heading, ...this.rest, swing: Math.round(clamp(720 / mid, 0.6, 1.8) * 20) / 20 }; // their usual swing should read as a good, firm one
  }
}
