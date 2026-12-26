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

export class SwingDetector {
  constructor(sensitivity = 1) { this.sensitivity = sensitivity; this.reset(); }
  reset() { this.history = []; this.active = null; this.armed = true; this.quietUntil = 0; }

  /** t in ms, rot in deg/s, shaft in right/up/forward. Returns a swing once, near its fastest point. */
  feed(t, rot, shaft) {
    this.history.push({ t, shaft });
    while (this.history.length > 2 && t - this.history[0].t > 400) this.history.shift();
    rot *= this.sensitivity;

    if (!this.active) {
      if (rot < 170) this.armed = true;
      if (!this.armed || t < this.quietUntil || rot < 260) return null;
      const from = this.history.find(h => t - h.t <= 130) ?? this.history[0];
      this.active = { t, peak: rot, from: from.shaft };
      return null;
    }
    const s = this.active;
    s.peak = Math.max(s.peak, rot);
    if (rot > s.peak * 0.82 && t - s.t < 120) return null;

    this.active = null;
    if (s.peak < 330) return null;                                   // a wobble
    if (shaft[2] - s.from[2] < -0.35 && s.peak < 900) return null;    // the wind-up before a swing
    this.armed = false;
    this.quietUntil = t + 380;
    const rise = shaft[1] - s.from[1];
    const flat = Math.hypot(shaft[0], shaft[2]);
    return {
      kind: s.from[1] * 0.6 - rise * 0.5 > 0 ? 'over' : 'under',
      power: clamp((s.peak - 300) / 800, 0.05, 1),
      aim: flat < 0.3 ? 0 : clamp(shaft[0] / flat * 1.3, -1, 1),
    };
  }
}
