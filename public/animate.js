// Brings a Human to life: footwork, stroke preparation, contact and follow-through, jumps, dives, celebrations.
import * as THREE from 'three';
import { Human, LOOKS } from '/human.js';
import { makeAuto } from '/kit.js';
import { SKY } from '/kite.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

const BASE = { h: [0.24, 1.06, 0.38], l: [-0.24, 1.1, 0.34], s: [-0.12, 0.8, 0.58], n: [0, -0.5, 0.85], tw: 0, ln: 0.2, sd: 0, cr: 0.09, rf: null, lf: null };
const key = (t, o) => ({ t, ...o });
/*
 * Strokes. t: seconds from contact. h/l: right and left hand, s: racket shaft, n: racket face, all right/up/forward.
 * tw: chest turn (+ right), ln: lean forward, sd: lean right, cr: crouch, rf/lf: planted foot offsets.
 */
export const STROKES = {
  overhead: [
    key(-0.45, { h: [0.32, 1.42, -0.12], l: [-0.22, 1.62, 0.34], s: [0.15, 0.95, -0.2], tw: 0.85, ln: -0.05, cr: 0.1 }),
    key(-0.2, { h: [0.34, 1.62, -0.24], l: [-0.2, 1.88, 0.36], s: [0.1, 0.6, -0.8], tw: 0.95, ln: -0.16, sd: 0.1, cr: 0.06 }),
    key(-0.09, { h: [0.33, 1.78, -0.14], l: [-0.24, 1.6, 0.3], s: [0.1, -0.62, -0.75], n: [0, -0.8, 0.5], tw: 0.45, ln: -0.08, cr: 0 }),
    key(0, { h: [0.2, 2.0, 0.17], l: [-0.22, 1.2, 0.14], s: [0.02, 0.93, 0.36], n: [0, -0.35, 0.93], tw: -0.1, ln: 0.12, sd: -0.14, cr: -0.03 }),
    key(0.09, { h: [0.06, 1.66, 0.5], l: [-0.24, 1.05, 0.05], s: [-0.18, -0.1, 0.97], n: [0, -0.95, -0.1], tw: -0.5, ln: 0.34, cr: 0.03 }),
    key(0.24, { h: [-0.22, 1.02, 0.4], l: [-0.3, 1.0, -0.08], s: [-0.55, -0.75, 0.2], tw: -0.75, ln: 0.42, cr: 0.12 }),
    key(0.6, {}),
  ],
  under: [
    key(-0.42, { h: [0.42, 1.12, 0.12], l: [-0.32, 1.15, 0.15], s: [0.4, 0.75, -0.4], tw: 0.3, ln: 0.25, cr: 0.16 }),
    key(-0.14, { h: [0.44, 0.78, 0.22], l: [-0.42, 1.12, -0.12], s: [0.35, -0.6, -0.55], n: [0, 0.5, 0.8], tw: 0.25, ln: 0.42, cr: 0.27, rf: [0.2, 0, 0.6], lf: [-0.16, 0, -0.42] }),
    key(0, { h: [0.32, 0.74, 0.6], l: [-0.48, 1.18, -0.3], s: [0.1, -0.3, 0.95], n: [0, 0.75, 0.6], tw: 0, ln: 0.5, cr: 0.3, rf: [0.18, 0, 0.72], lf: [-0.16, 0, -0.45] }),
    key(0.12, { h: [0.12, 1.3, 0.62], l: [-0.46, 1.15, -0.25], s: [-0.15, 0.75, 0.62], tw: -0.25, ln: 0.35, cr: 0.24, rf: [0.18, 0, 0.72], lf: [-0.16, 0, -0.45] }),
    key(0.3, { h: [-0.08, 1.62, 0.36], l: [-0.35, 1.1, 0], s: [-0.4, 0.85, -0.1], tw: -0.4, ln: 0.18, cr: 0.14, rf: [0.18, 0, 0.45], lf: [-0.17, 0, -0.25] }),
    key(0.65, {}),
  ],
  forehand: [
    key(-0.42, { h: [0.55, 1.2, -0.08], l: [-0.05, 1.22, 0.42], s: [0.45, 0.75, -0.45], tw: 0.9, ln: 0.12, cr: 0.12, rf: [0.26, 0, -0.18], lf: [-0.18, 0, 0.2] }),
    key(-0.14, { h: [0.58, 1.02, -0.12], l: [-0.12, 1.2, 0.42], s: [0.6, 0.05, -0.8], n: [0.7, 0, 0.7], tw: 0.8, ln: 0.18, cr: 0.17, rf: [0.26, 0, -0.18], lf: [-0.18, 0, 0.24] }),
    key(0, { h: [0.42, 1.06, 0.44], l: [-0.3, 1.18, 0.16], s: [0.82, 0.08, 0.5], n: [-0.35, 0, 0.93], tw: 0.05, ln: 0.22, cr: 0.14, rf: [0.24, 0, -0.18], lf: [-0.18, 0, 0.24] }),
    key(0.12, { h: [0.0, 1.3, 0.56], l: [-0.36, 1.15, 0.02], s: [-0.45, 0.45, 0.75], n: [-0.8, 0, 0.1], tw: -0.6, ln: 0.2, cr: 0.08, rf: [0.22, 0, 0.02], lf: [-0.18, 0, 0.2] }),
    key(0.3, { h: [-0.28, 1.5, 0.22], l: [-0.3, 1.12, 0.05], s: [-0.6, 0.35, -0.7], tw: -0.9, ln: 0.12, cr: 0.07 }),
    key(0.65, {}),
  ],
  backhand: [
    key(-0.42, { h: [-0.1, 1.2, 0.3], l: [-0.34, 1.28, 0.2], s: [-0.6, 0.7, -0.35], tw: -0.75, ln: 0.18, cr: 0.12, rf: [0.12, 0, 0.26] }),
    key(-0.14, { h: [-0.3, 1.08, 0.16], l: [-0.42, 1.18, 0.02], s: [-0.7, 0.05, -0.7], n: [0.6, 0, -0.8], tw: -1, ln: 0.24, cr: 0.17, rf: [0.08, 0, 0.36] }),
    key(0, { h: [-0.2, 1.1, 0.56], l: [-0.46, 1.15, -0.12], s: [-0.8, 0.12, 0.55], n: [-0.4, 0, -0.9], tw: -0.4, ln: 0.24, cr: 0.15, rf: [0.08, 0, 0.36] }),
    key(0.12, { h: [0.24, 1.3, 0.56], l: [-0.5, 1.12, -0.24], s: [0.5, 0.4, 0.75], tw: 0.1, ln: 0.18, cr: 0.1, rf: [0.1, 0, 0.32] }),
    key(0.3, { h: [0.5, 1.48, 0.22], l: [-0.46, 1.1, -0.2], s: [0.8, 0.5, -0.1], tw: 0.45, ln: 0.1, cr: 0.07 }),
    key(0.65, {}),
  ],
  defend: [
    key(-0.42, { h: [0.12, 0.86, 0.48], l: [-0.34, 0.98, 0.26], s: [-0.25, 0.35, 0.9], ln: 0.42, cr: 0.3, rf: [0.34, 0, 0.06], lf: [-0.34, 0, 0.02] }),
    key(-0.08, { h: [0.1, 0.84, 0.44], l: [-0.4, 0.95, 0.2], s: [-0.2, 0, 0.98], ln: 0.45, cr: 0.33, rf: [0.36, 0, 0.06], lf: [-0.36, 0, 0.02] }),
    key(0, { h: [0.08, 0.95, 0.62], l: [-0.44, 0.98, 0.1], s: [-0.12, 0.3, 0.94], ln: 0.42, cr: 0.32, rf: [0.36, 0, 0.06], lf: [-0.36, 0, 0.02] }),
    key(0.14, { h: [0.06, 1.12, 0.64], l: [-0.42, 1.0, 0.1], s: [-0.1, 0.8, 0.6], ln: 0.36, cr: 0.26, rf: [0.34, 0, 0.06], lf: [-0.34, 0, 0.02] }),
    key(0.5, {}),
  ],
  dig: [
    key(-0.42, { h: [0.2, 0.86, 0.46], l: [-0.2, 0.86, 0.46], ln: 0.45, cr: 0.27, rf: [0.3, 0, 0.12], lf: [-0.3, 0, -0.06] }),
    key(-0.12, { h: [0.035, 0.68, 0.48], l: [-0.035, 0.68, 0.48], ln: 0.52, cr: 0.36, rf: [0.32, 0, 0.16], lf: [-0.32, 0, -0.08] }),
    key(0, { h: [0.035, 0.88, 0.6], l: [-0.035, 0.88, 0.6], ln: 0.36, cr: 0.24, rf: [0.32, 0, 0.16], lf: [-0.32, 0, -0.08] }),
    key(0.16, { h: [0.04, 1.12, 0.62], l: [-0.04, 1.12, 0.62], ln: 0.18, cr: 0.1, rf: [0.3, 0, 0.14], lf: [-0.3, 0, -0.06] }),
    key(0.5, {}),
  ],
  set: [
    key(-0.42, { h: [0.17, 1.56, 0.2], l: [-0.17, 1.56, 0.2], ln: 0, cr: 0.12 }),
    key(-0.1, { h: [0.13, 1.66, 0.18], l: [-0.13, 1.66, 0.18], ln: -0.06, cr: 0.16 }),
    key(0, { h: [0.12, 1.82, 0.22], l: [-0.12, 1.82, 0.22], ln: -0.04, cr: 0.04 }),
    key(0.15, { h: [0.15, 2.02, 0.26], l: [-0.15, 2.02, 0.26], ln: 0, cr: -0.05 }),
    key(0.5, {}),
  ],
  serve: [
    key(-0.5, { h: [0.4, 1.0, -0.12], l: [-0.14, 1.08, 0.46], s: [0.4, 0.45, -0.8], tw: 0.6, ln: 0.05, cr: 0.05, rf: [0.16, 0, -0.22], lf: [-0.13, 0, 0.18] }),
    key(-0.12, { h: [0.4, 0.78, 0.08], l: [-0.18, 1.1, 0.46], s: [0.3, -0.75, -0.4], tw: 0.35, ln: 0.12, cr: 0.07, rf: [0.16, 0, -0.22], lf: [-0.13, 0, 0.18] }),
    key(0, { h: [0.24, 0.84, 0.44], l: [-0.28, 1.1, 0.3], s: [0.02, -0.45, 0.9], n: [0, 0.7, 0.7], tw: 0, ln: 0.18, cr: 0.07, rf: [0.16, 0, -0.22], lf: [-0.13, 0, 0.18] }),
    key(0.2, { h: [-0.04, 1.5, 0.44], l: [-0.3, 1.05, 0.12], s: [-0.4, 0.88, 0.1], tw: -0.4, ln: 0.08, cr: 0.03 }),
    key(0.6, {}),
  ],
  // Golf: the player stands beside the ball, so the shot goes to their left.
  address: [key(-1, { h: [0.05, 0.84, 0.3], l: [-0.02, 0.92, 0.27], s: [0.02, -0.95, 0.24], n: [-1, 0, 0], ln: 0.44, cr: 0.1, rf: [0.2, 0, 0], lf: [-0.2, 0, 0] })],
  putt: [
    key(-0.16, { h: [0.24, 0.88, 0.24], l: [0.16, 0.95, 0.22], s: [0.62, -0.75, 0.16], n: [-1, 0, 0], tw: 0.35, ln: 0.44, cr: 0.1, rf: [0.2, 0, 0], lf: [-0.2, 0, 0] }),
    key(0, { h: [0.03, 0.84, 0.3], l: [-0.04, 0.92, 0.27], s: [0, -0.96, 0.24], n: [-1, 0, 0], ln: 0.44, cr: 0.1, rf: [0.2, 0, 0], lf: [-0.2, 0, 0] }),
    key(0.2, { h: [-0.3, 0.98, 0.26], l: [-0.36, 1.05, 0.22], s: [-0.75, -0.5, 0.2], n: [-0.6, 0.6, 0], tw: -0.5, ln: 0.34, cr: 0.07, rf: [0.2, 0, 0], lf: [-0.2, 0, 0] }), key(0.7, {}),
  ],
  // Archery: bow in the right hand, the left draws the string to the cheek.
  archer: [key(-1, { h: [0.2, 1.18, 0.5], l: [0.02, 1.08, 0.36], s: [-0.25, 0.95, 0.1], n: [0, 0, 1], tw: -0.45, ln: 0.05, cr: 0.04, rf: [0.12, 0, 0.2], lf: [-0.12, 0, -0.2] })],
  draw: [key(-1, { h: [0.13, 1.5, 0.66], l: [-0.06, 1.52, 0.1], s: [0, 1, 0], n: [0, 0, 1], tw: -0.95, ln: 0.0, cr: 0.03, rf: [0.12, 0, 0.24], lf: [-0.12, 0, -0.24] })],
  loose: [key(-1, { h: [0.15, 1.46, 0.66], l: [-0.3, 1.5, -0.16], s: [0, 0.97, 0.2], n: [0, 0, 1], tw: -1.05, ln: -0.03, cr: 0.03, rf: [0.12, 0, 0.24], lf: [-0.12, 0, -0.24] })],
  // Pillows are swung with both hands.
  whackflat: [key(-0.14, { h: [0.5, 1.25, -0.1], l: [0.32, 1.3, 0.06], s: [0.6, 0.35, -0.7], tw: 1, ln: 0.1, cr: 0.12, rf: [0.24, 0, -0.2], lf: [-0.2, 0, 0.22] }), key(0, { h: [0.2, 1.25, 0.52], l: [0.08, 1.22, 0.5], s: [0.45, 0.05, 0.9], tw: 0, ln: 0.26, cr: 0.12, rf: [0.22, 0, -0.2], lf: [-0.2, 0, 0.26] }), key(0.12, { h: [-0.3, 1.25, 0.34], l: [-0.36, 1.2, 0.26], s: [-0.9, 0.1, 0.1], tw: -0.95, ln: 0.26, cr: 0.12 }), key(0.42, {})],
  whackback: [key(-0.14, { h: [-0.3, 1.25, 0.08], l: [-0.48, 1.25, -0.08], s: [-0.6, 0.35, -0.7], tw: -1, ln: 0.1, cr: 0.12, rf: [0.2, 0, 0.22], lf: [-0.24, 0, -0.2] }), key(0, { h: [-0.06, 1.25, 0.52], l: [-0.2, 1.22, 0.5], s: [-0.45, 0.05, 0.9], tw: 0, ln: 0.26, cr: 0.12, rf: [0.2, 0, 0.26], lf: [-0.22, 0, -0.2] }), key(0.12, { h: [0.38, 1.25, 0.32], l: [0.26, 1.2, 0.36], s: [0.9, 0.1, 0.1], tw: 0.95, ln: 0.26, cr: 0.12 }), key(0.42, {})],
  whackspin: [key(-0.2, { h: [0.5, 1.2, 0.02], l: [0.3, 1.2, 0.16], s: [0.98, 0.05, 0.1], tw: 0.7, ln: 0.12, cr: 0.2 }), key(0, { h: [0.42, 1.2, 0.42], l: [0.26, 1.2, 0.4], s: [0.9, 0.05, 0.4], tw: 0.2, ln: 0.16, cr: 0.18, rf: [0.3, 0, 0], lf: [-0.3, 0, 0] }), key(0.4, { h: [0.42, 1.24, 0.42], l: [0.26, 1.24, 0.4], s: [0.9, 0.1, 0.4], tw: 0, ln: 0.14, cr: 0.14 }), key(0.65, {})],
  whackguard: [key(-1, { h: [0.17, 1.3, 0.42], l: [-0.13, 1.18, 0.44], s: [-0.45, 0.88, 0.14], n: [0, 0, 1], ln: 0.24, cr: 0.17, rf: [0.24, 0, -0.18], lf: [-0.2, 0, 0.2] })],
  whackfull: [key(-1, { h: [0.4, 1.5, -0.24], l: [0.2, 1.5, -0.14], s: [0.35, 0.5, -0.8], tw: 0.8, ln: -0.1, cr: 0.16, rf: [0.26, 0, -0.22], lf: [-0.22, 0, 0.24] })],
  hang: [key(-1, { h: [0.26, 1.78, 0.28], l: [-0.26, 1.78, 0.28], s: [0.2, 0.2, 0.9], ln: 0.1, cr: -0.03, rf: [0.12, 0.02, -0.14], lf: [-0.12, 0.12, -0.02] })],
  climb: [key(-0.1, { h: [0.24, 0.6, 0.5], l: [-0.24, 0.6, 0.5], ln: 1.0, cr: 0.4, rf: [0.2, 0.2, 0.3], lf: [-0.16, 0, -0.4] }), key(0.25, { ln: 0.5, cr: 0.2, rf: [0.2, 0, 0.2], lf: [-0.2, 0, -0.2] }), key(0.5, {})],
  lunge: [key(-0.1, { h: [0.6, 0.62, 0.42], l: [-0.42, 0.7, -0.2], s: [0.7, -0.1, 0.7], ln: 0.62, cr: 0.36, rf: [0.5, 0, 0.55], lf: [-0.34, 0, -0.62] }), key(0.15, { h: [0.66, 0.5, 0.5], l: [-0.46, 0.55, -0.1], s: [0.7, 0.3, 0.6], ln: 0.78, cr: 0.46, rf: [0.54, 0, 0.6], lf: [-0.36, 0.04, -0.7] }), key(0.7, { ln: 0.35, cr: 0.3, rf: [0.25, 0, 0.2], lf: [-0.25, 0, -0.2] }), key(1, {})],
  lungeback: [key(-0.1, { h: [-0.5, 0.62, 0.45], l: [-0.5, 0.5, -0.1], s: [-0.8, -0.1, 0.6], tw: -0.5, ln: 0.62, cr: 0.36, rf: [0.34, 0, -0.62], lf: [-0.5, 0, 0.55] }), key(0.15, { h: [-0.56, 0.52, 0.52], l: [-0.5, 0.42, 0], s: [-0.8, 0.3, 0.5], tw: -0.5, ln: 0.78, cr: 0.46, rf: [0.36, 0.04, -0.7], lf: [-0.54, 0, 0.6] }), key(0.7, { ln: 0.35, cr: 0.3, rf: [0.25, 0, -0.2], lf: [-0.25, 0, 0.2] }), key(1, {})],
  whackover: [key(-0.2, { h: [0.1, 1.95, -0.06], l: [-0.06, 1.95, -0.04], s: [0, 0.35, -0.93], ln: -0.22, cr: -0.02 }), key(0, { h: [0.08, 1.42, 0.56], l: [-0.06, 1.4, 0.55], s: [0, 0.2, 0.98], ln: 0.42, cr: 0.14, rf: [0.2, 0, -0.24], lf: [-0.18, 0, 0.32] }), key(0.12, { h: [0.06, 0.86, 0.5], l: [-0.06, 0.86, 0.48], s: [0, -0.7, 0.7], ln: 0.66, cr: 0.24, rf: [0.2, 0, -0.24], lf: [-0.18, 0, 0.32] }), key(0.5, {})],
  whackunder: [key(-0.18, { h: [0.36, 0.72, -0.12], l: [0.22, 0.78, 0], s: [0.3, -0.6, -0.72], tw: 0.7, ln: 0.42, cr: 0.32 }), key(0, { h: [0.14, 1.12, 0.56], l: [0.02, 1.12, 0.54], s: [0, 0.45, 0.88], tw: 0, ln: 0.12, cr: 0.08 }), key(0.13, { h: [-0.1, 1.9, 0.26], l: [-0.18, 1.86, 0.22], s: [-0.1, 0.97, -0.2], tw: -0.5, ln: -0.16, cr: -0.06 }), key(0.46, {})],
  kick: [
    key(-0.24, { h: [0.42, 1.18, -0.24], l: [-0.52, 1.36, 0.2], tw: 0.35, ln: -0.05, cr: 0.08, rf: [0.16, 0.44, -0.62], lf: [-0.17, 0, 0.12] }),
    key(-0.08, { h: [0.4, 1.12, 0], l: [-0.56, 1.36, 0.05], tw: 0.15, ln: 0.12, cr: 0.11, rf: [0.14, 0.2, -0.3], lf: [-0.17, 0, 0.12] }),
    key(0, { h: [0.42, 1.2, 0.2], l: [-0.56, 1.3, -0.16], tw: -0.12, ln: 0.2, cr: 0.1, rf: [0.08, 0.07, 0.3], lf: [-0.17, 0, 0.12] }),
    key(0.14, { h: [0.42, 1.3, 0.3], l: [-0.5, 1.2, -0.32], tw: -0.4, ln: -0.08, cr: 0.03, rf: [-0.08, 0.72, 0.68], lf: [-0.17, 0, 0.12] }),
    key(0.36, { h: [0.34, 1.12, 0.2], l: [-0.4, 1.1, -0.1], tw: -0.25, ln: 0.12, cr: 0.07, rf: [0.08, 0.1, 0.42], lf: [-0.17, 0, 0] }),
    key(0.7, {}),
  ],
  keeper: [key(-1, { h: [0.42, 0.96, 0.34], l: [-0.42, 0.96, 0.34], ln: 0.42, cr: 0.25, rf: [0.34, 0, 0], lf: [-0.34, 0, 0] })],
  ouch: [key(0, { h: [0.24, 1.3, 0.3], l: [-0.22, 1.32, 0.3], ln: -0.24, tw: 0.35, sd: 0.12, cr: 0.09 }), key(0.12, { h: [0.28, 1.24, 0.24], l: [-0.26, 1.28, 0.26], ln: -0.3, tw: 0.42, sd: 0.14, cr: 0.12 }), key(0.34, { h: [0.15, 1.44, 0.28], l: [-0.15, 1.44, 0.32], ln: 0.14, cr: 0.1 })],
  clap: [key(-0.2, {}), key(0.1, { h: [0.2, 1.4, 0.42], l: [-0.2, 1.4, 0.42], ln: 0.05, cr: 0.03 })],
  wall: [key(-1, { h: [0.05, 0.92, 0.17], l: [-0.05, 0.9, 0.17], ln: 0.06, cr: 0.03, rf: [0.13, 0, 0], lf: [-0.13, 0, 0] })],
  roll: [
    key(-0.6, { h: [0.2, 1.2, 0.34], l: [-0.02, 1.16, 0.36], ln: 0.16, cr: 0.06 }),
    key(-0.32, { h: [0.32, 0.92, 0.34], l: [-0.3, 1.12, 0.3], ln: 0.3, cr: 0.12 }),
    key(-0.14, { h: [0.3, 0.98, -0.5], l: [-0.5, 1.2, 0.12], ln: 0.62, tw: 0.3, cr: 0.24, rf: [0.14, 0, -0.3], lf: [-0.1, 0, 0.42] }),
    key(0, { h: [0.24, 0.34, 0.28], l: [-0.58, 1.1, -0.05], ln: 0.78, tw: 0.05, cr: 0.36, rf: [-0.2, 0.05, -0.72], lf: [-0.06, 0, 0.42] }),
    key(0.2, { h: [0.12, 1.4, 0.62], l: [-0.55, 1.12, -0.12], ln: 0.52, tw: -0.12, cr: 0.27, rf: [-0.26, 0.05, -0.74], lf: [-0.06, 0, 0.42] }),
    key(0.6, { h: [0.12, 1.55, 0.5], l: [-0.45, 1.1, -0.05], ln: 0.3, cr: 0.15, rf: [-0.18, 0.03, -0.5], lf: [-0.08, 0, 0.3] }), key(1, {}),
  ],
  sad: [key(-0.2, {}), key(0.45, { h: [0.15, 1.66, 0.14], l: [-0.15, 1.66, 0.14], s: [0.2, 0.3, -0.9], ln: 0.3, cr: 0.06 })],
};
/** Which body movement plays each named shot. */
export function strokeFor(shot, sport, across) {
  const side = across < -0.02 ? 'backhand' : 'forehand';
  if (sport === 'volleyball') return /spike|roll|tip|serve/.test(shot) ? 'overhead' : shot === 'set' ? 'set' : 'dig';
  if (shot.includes('serve')) return sport === 'tennis' ? 'overhead' : sport === 'table' ? side : 'serve';
  if (sport === 'badminton') return /smash|clear|drop|kill/.test(shot) ? 'overhead' : shot === 'block' ? 'defend' : /drive|push/.test(shot) ? side : 'under';
  if (sport === 'tennis' && shot === 'smash') return 'overhead';
  return side;
}
/** Showing off. t: seconds since it began. Every one of them works standing still. */
const SHOW = {
  naagin: t => { const a = Math.sin(t * 5), b = Math.cos(t * 5); return { h: [0.05 + a * 0.16, 1.92 + b * 0.05, 0.2], l: [-0.05 + a * 0.16, 1.9 + b * 0.05, 0.2], ln: 0.08 + b * 0.12, sd: a * 0.3, tw: a * 0.4, cr: 0.14 + b * 0.09, rf: [0.17, 0, 0.05], lf: [-0.17, 0, -0.05] }; },
  laugh: t => { const a = Math.abs(Math.sin(t * 11)); return { h: [0.12, 0.98, 0.24], l: [-0.12, 1.0, 0.24], ln: 0.42 + a * 0.12, cr: 0.12 + a * 0.05, rf: [0.17, 0, 0], lf: [-0.17, 0, 0] }; },
  come: t => { const a = Math.sin(t * 9); return { h: [0.26, 1.28 + a * 0.12, 0.5 - a * 0.1], l: [-0.32, 1.0, 0.02], ln: 0.06, tw: -0.2, cr: 0.05, rf: [0.2, 0, 0.14], lf: [-0.2, 0, -0.1] }; },
  flex: t => { const a = Math.min(1, t * 4), b = Math.sin(t * 7) * 0.03; return { h: [0.45, 1.5 + 0.2 * a + b, 0.02], l: [-0.45, 1.5 + 0.2 * a + b, 0.02], ln: -0.08, sd: Math.sin(t * 2.6) * 0.16, tw: Math.sin(t * 2.6) * 0.35, cr: 0.08, rf: [0.26, 0, 0], lf: [-0.26, 0, 0] }; },
  namaste: t => { const a = Math.sin(Math.min(1, t / 1.6) * Math.PI); return { h: [0.03, 1.3 - a * 0.14, 0.24], l: [-0.03, 1.3 - a * 0.14, 0.24], ln: 0.05 + a * 0.5, cr: 0.03, rf: [0.1, 0, 0], lf: [-0.1, 0, 0] }; },
  shock: t => ({ h: [0.14, 1.6, 0.16], l: [-0.14, 1.6, 0.16], ln: -0.14 + Math.sin(t * 24) * 0.015, cr: 0.08, rf: [0.2, 0, -0.06], lf: [-0.2, 0, 0.1] }),
  sleep: t => { const a = Math.min(1, t * 2.5); return { h: [0.06 + (1 - a) * 0.2, 1.1 + a * 0.46, 0.16], l: [-0.5, 1.2 + a * 0.55, -0.06], ln: -0.1, sd: 0.12, cr: 0.04, rf: [0.14, 0, 0], lf: [-0.14, 0, 0] }; },
  kneel: t => { const b = Math.abs(Math.sin(t * 3)); return { h: [0.22, 0.42 + b * 0.24, 0.5], l: [-0.22, 0.42 + b * 0.24, 0.5], ln: 0.85 - b * 0.2, cr: 0.5, rf: [0.14, 0.02, -0.42], lf: [-0.14, 0.02, -0.42] }; },
  facepalm: t => ({ h: [0.05, 1.6, 0.15], l: [-0.1, 1.08, 0.24], ln: 0.24, sd: Math.sin(t * 3.4) * 0.05, cr: 0.05, rf: [0.13, 0, 0], lf: [-0.13, 0, 0] }),
  faint: t => { const w = Math.min(1, t / 0.9); return { h: [0.3 + w * 0.2, 1.5, -0.1], l: [-0.3 - w * 0.2, 1.5, -0.1], ln: -0.12, cr: 0.02, sd: w < 1 ? Math.sin(t * 9) * 0.1 : 0, rf: [0.16, 0, 0], lf: [-0.16, 0, 0], drop: Math.min(1, Math.max(0, t - 0.75) / 0.5) ** 2 }; },
};
const WINNERS = ['bhangra', 'naagin', 'flex'], LOSERS = ['sad', 'kneel', 'facepalm', 'faint'], CALM = new Set([null, undefined, 'cheer', 'sad', 'bhangra', 'clap', 'fly', 'address', 'keeper', 'archer', 'serve', 'tossing', 'fallen']);
const FIELDS3 = ['h', 'l', 's', 'n'], FIELDS1 = ['tw', 'ln', 'sd', 'cr'];
function sample(list, t, feet) {
  let i = 0; while (i < list.length - 1 && t > list[i + 1].t) i++;
  const a = { ...BASE, ...list[i] }, b = { ...BASE, ...(list[Math.min(i + 1, list.length - 1)]) };
  let k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0; if (Math.abs(a.t) > 0.15) k = k * k * (3 - 2 * k);
  const o = {};
  for (const f of FIELDS3) o[f] = mix3(a[f], b[f], k);
  for (const f of FIELDS1) o[f] = mix(a[f], b[f], k);
  o.rf = mix3(a.rf ?? feet.R, b.rf ?? feet.R, k); o.lf = mix3(a.lf ?? feet.L, b.lf ?? feet.L, k);
  o.plant = (a.rf ? 1 - k : 0) + (b.rf ? k : 0);
  return o;
}

export class Actor {
  constructor(p, { color, trim, sport, look, number, label, detail = 1 }) {
    const prop = { badminton: 'badminton', tennis: 'tennis', table: 'paddle' }[sport] ?? null;
    this.sport = sport; this.p = p; this.color = color; this.tip = 0;
    this.emote = null; this.human = new Human({ look: LOOKS[(look ?? 0) % LOOKS.length], color, trim, number, name: p.name, prop, detail });
    this.root = this.human.root;
    this.held = prop; this.props = {};
    this.phase = Math.random() * 6; this.stroke = null; this.at = -9; this.face = 0; this.first = true; this.roll = 0;
    this.pos = { ...BASE, rf: [0.2, 0, 0], lf: [-0.2, 0, 0] };
    if (label) this.root.add(this.tag = label);
    this.root.rotation.order = 'YXZ';
  }
  setProp(kind, make) { // some games change what is held
    if (this.held === kind) return; this.held = kind;
    if (this.human.prop) this.human.prop.visible = false;
    if (kind && !this.props[kind]) { this.props[kind] = make(kind, this.color); this.root.add(this.props[kind]); }
    this.human.prop = kind ? this.props[kind] : null; if (this.human.prop) this.human.prop.visible = true;
  }
  swing(kind, across) { if (this.strokeT(this.now) > 0.25 || !this.stroke) this.start(this.guess(kind, across), -0.13); }
  hit(shot, across, ball) { const name = strokeFor(shot, this.sport, across); this.start(name, -0.035); this.ball = ball; this.power = /smash|spike|kill/.test(shot); }
  guess(kind, across) { return this.sport === 'volleyball' ? (kind === 'over' ? 'overhead' : 'dig') : kind === 'over' && this.sport === 'badminton' ? 'overhead' : kind === 'under' && this.sport === 'badminton' ? 'under' : across < -0.02 ? 'backhand' : 'forehand'; }
  start(name, t) { this.stroke = name; this.at = this.now - t; this.ball = null; }
  strokeT(now) { return now - this.at; }

  /** sim: the match, now: seconds on screen, dt: frame time. */
  update(sim, now, dt) {
    const p = this.p, side = p.side; this.now = now;
    const ahead = sim.c ? sim.acc : 0; this.root.position.set(p.x + p.vx * ahead, p.y, p.z + p.vz * ahead);
    const speed = Math.hypot(p.vx, p.vz), solo = !sim.c;
    // Heading: racket players keep facing the net; runners face where they go.
    const base = side > 0 ? 0 : Math.PI, busy = p.anim && !['cheer', 'sad', 'bhangra'].includes(p.anim.name);
    let want = base; if (sim.facing && p.face !== undefined && sim.state !== 'over') want = -p.face; else if (solo && speed > 1.2 && !busy) want = Math.atan2(-p.vx, -p.vz); else if (p.face !== undefined && speed < 0.5) want = -p.face;
    let d = want - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face = this.first ? want : this.face + d * ease(9, dt); this.root.rotation.y = this.face;
    const cos = Math.cos(this.face), sin = Math.sin(this.face), local = v => [v.x * cos - v.z * sin, v.y, -(v.x * sin + v.z * cos)]; // world offset to right/up/forward
    const mv = local({ x: p.vx, y: 0, z: p.vz });

    // Footwork
    const run = p.vehicle ? 0 : clamp(speed / 5, 0, 1), sprint = solo && speed > 5 && !p.vehicle ? 1 : 0;
    this.phase += dt * (speed * (sprint ? 2.05 : 3.1) + (speed > 0.25 ? 1.5 : 0));
    if (speed > 1.6 && Math.floor(this.phase / Math.PI) !== this.foot) { this.foot = Math.floor(this.phase / Math.PI); if (!p.vehicle) this.onStep?.(speed); }
    const dir = speed > 0.05 ? [mv[0] / speed, mv[2] / speed] : [0, 0], stride = (sprint ? 0.52 : 0.33) * Math.min(1, speed / 3);
    const idle = Math.sin(now * 5.2 + p.index) * 0.012 * (1 - run), wide = sprint ? 0.09 : 0.21;
    const step = (s, ph) => { const f = Math.sin(ph), up = Math.max(0, Math.cos(ph)); return [s * wide + dir[0] * f * stride, up * (sprint ? 0.3 : 0.14) * Math.min(1, speed / 2.5), dir[1] * f * stride + (sprint ? -0.06 : 0)]; };
    const feet = { R: step(1, this.phase), L: step(-1, this.phase + Math.PI) };

    // Choose the stroke and how far through it we are
    let name = this.stroke, t = this.strokeT(now);
    if (p.anim) { name = p.anim.name; if (name === 'archer' && p.drawn !== null) name = 'draw'; else if (name === 'archer' && sim.t - (p.loose ?? -9) < 0.6) name = 'loose'; t = (sim.t - p.anim.at) / (sim.c ? sim.level.pace : 1); if (!p.anim.hold && STROKES[name] && t < STROKES[name][0].t - 0.06) name = null; } // still running in
    else if (sim.plan?.id === p.id && t > 0.3) { // get the racket back while the ball is on its way
      const left = sim.secondsTo(sim.plan.at); const pl = sim.plan;
      if (left < 0.75) { name = this.sport === 'volleyball' ? (pl.attack ? 'overhead' : pl.y > 1.6 && !/spike|serve/.test(sim.lastShot) ? 'set' : 'dig') : this.sport === 'badminton' ? (/smash|kill/.test(sim.lastShot) ? 'defend' : pl.y > 1.75 ? 'overhead' : pl.y > 1.1 ? (pl.across < 0 ? 'backhand' : 'forehand') : 'under') : pl.across < 0 ? 'backhand' : 'forehand'; t = clamp(-left, -0.45, -0.18); }
    } else if (sim.state === 'serve' && sim.server === p) { name = this.sport === 'tennis' || this.sport === 'volleyball' ? 'tossing' : 'serve'; t = -0.4; }
    if (!name && p.prop === 'putter' && speed < 0.6 && !p.done) { name = 'address'; t = 0; }
    if (this.coach) { // the tutorial: this player shows the movement again and again
      const c = this.coach, w = c.every ?? 1.9; name = c.name; t = ((now - c.at) % w) - (c.lead ?? 0.62); this.root.position.set(p.x, 0, p.z); this.ball = null;
      if (c.jump) { const j = clamp((t + 0.4) / 0.8, 0, 1); this.root.position.y = 0.72 * 4 * j * (1 - j); }
    }
    const jumping = this.coach ? (this.coach.jump ? { t: t + 0.4, y: this.root.position.y } : null) : sim.c && p.jumpAt > 0 ? { t: (sim.t - p.jumpAt) / sim.level.pace, y: p.y } : null;
    let o;
    if (this.coach && name === 'run') { this.phase += dt * 15; const a = Math.sin(this.phase), up = f => Math.max(0, Math.cos(f)); o = { ...BASE, rf: [0.09, up(this.phase) * 0.32, a * 0.4 - 0.06], lf: [-0.09, up(this.phase + Math.PI) * 0.32, -a * 0.4 - 0.06], h: [0.24, 1.12 + 0.14 * Math.max(0, -a), 0.05 - a * 0.36], l: [-0.24, 1.12 + 0.14 * Math.max(0, a), 0.05 + a * 0.36], ln: 0.22, cr: 0.05, tw: a * 0.22 }; }
    else if (p.tumble || (p.out && name === 'fallen')) { const f = now * 17 + p.index, a = Math.sin(f), b = Math.cos(f * 0.9); o = { ...BASE, h: [0.52 + a * 0.12, 1.45 + b * 0.35, 0.12 + a * 0.2], l: [-0.52 + b * 0.1, 1.4 - a * 0.35, 0.1 - b * 0.2], rf: [0.28, 0.12 + Math.max(0, a) * 0.3, 0.2 + b * 0.3], lf: [-0.28, 0.12 + Math.max(0, -a) * 0.3, -0.2 - b * 0.3], ln: a * 0.2, cr: 0.05 }; } // arms and legs everywhere
    else if (name === 'fallen') o = { ...BASE, h: [0.35, 0.75, -0.25], l: [-0.35, 0.75, -0.25], rf: [0.2, 0.1, 0.62], lf: [-0.2, 0.05, 0.6], ln: -0.35, cr: 0.62 };
    else if (name === 'fly') o = this.fly(p, sim, now, feet);
    else if (name === 'steer') o = this.drive(p, now, sim);
    else if (name === 'point') o = { ...BASE, rf: feet.R, lf: feet.L, h: [0.22 + Math.sin(now * 1.6) * 0.2, 1.3 + Math.sin(now * 2.3) * 0.1, 0.52], l: [-0.24, 1.05, 0.2], ln: 0.08, cr: 0.05 };
    else if (name === 'bhangra') o = this.bhangra(now, feet);
    else if (name === 'cheer' || (sim.c && ((sim.state === 'point' && sim.pointTo === p.team && sim.stateT > 0.25) || (sim.state === 'over' && sim.winner === p.team)))) o = sim.state === 'over' ? this.bhangra(now, feet) : this.fist(now, feet);
    else if (name === 'dive') o = this.dive(p, t);
    else if (name === 'tossing') o = { ...BASE, rf: feet.R, lf: feet.L, h: [0.3, 1.0, 0.1], l: [-0.12, 1.15, 0.42], s: [0.2, 0.5, 0.8], ln: 0.06, cr: 0.04, plant: 0 };
    else if (name && STROKES[name] && (t < 0.7 || (t < 1 && name.startsWith('lunge')) || name === 'address' || p.anim?.hold)) o = sample(STROKES[name], p.anim?.hold && t > 1 ? 1 : t, feet);
    else { o = { ...BASE, rf: feet.R, lf: feet.L, plant: 0 }; if (this.live && now - this.live.at < 0.6) { const v = this.live.s; o.s = v; o.n = this.live.n; o.h = [0.26 + v[0] * 0.14, 1.06 + v[1] * 0.18, 0.36 + Math.min(0, v[2]) * 0.2]; } } // between shots the racket copies the phone
    if (sim.guards && !this.coach && sim.guards(p)) o = { ...sample(STROKES[p.charge > 0.6 ? 'whackfull' : 'whackguard'], 0, feet), rf: speed > 0.4 ? feet.R : [0.24, 0, -0.18], lf: speed > 0.4 ? feet.L : [-0.2, 0, 0.2] };
    // Pumping arms while running with nothing else to do
    if ((sprint || (solo && speed > 0.8)) && !this.coach && !p.tumble && !p.hang && !sim.guards?.(p) && !['steer', 'roll', 'fallen', 'fly'].includes(name) && (!name || t > 0.7 || p.anim == null)) {
      const a = Math.sin(this.phase), amp = clamp(speed / 5, 0.3, 1); o = { ...o, h: [0.24, 1.12 + 0.12 * Math.max(0, -a) * amp, 0.05 - a * 0.34 * amp], l: [-0.24, 1.12 + 0.12 * Math.max(0, a) * amp, 0.05 + a * 0.34 * amp], tw: a * 0.22 * amp, ln: 0.12 + 0.1 * amp, cr: 0.05 };
    }
    if (jumping) this.leap(o, jumping.t, jumping.y);
    // Showing off when there is time for it, and a different way of winning and losing for everybody
    let show = null, since = 0; const lost = sim.c && ((sim.state === 'point' && sim.pointTo !== null && sim.pointTo !== undefined && sim.pointTo !== p.team && sim.stateT > 0.3) || (sim.state === 'over' && sim.winner !== p.team)), over = sim.state === 'over', begun = p.anim?.at ?? sim.t - sim.stateT;
    if (this.coach || p.tumble || p.hang || p.vehicle || speed > 0.7 || p.y > 0.05) { /* busy */ }
    else if (this.emote && now - this.emote.at < 2.6 && (CALM.has(name) || t > 0.7) && !(sim.c && sim.state === 'rally') && !sim.guards?.(p)) { show = this.emote.kind; since = now - this.emote.at; }
    else if (over && name === 'bhangra') { show = WINNERS[p.index % 3]; since = sim.t - begun; }
    else if (over && (name === 'sad' || lost)) { show = LOSERS[(p.index + (sim.c ? 1 : 0)) % 4]; this.lostAt ??= now; since = now - this.lostAt; }
    else if (lost && sim.stateT < 2) { show = p.index % 2 ? 'facepalm' : 'sad'; since = sim.stateT; }
    if (!over) this.lostAt = undefined;
    if (show === 'sad') o = sample(STROKES.sad, Math.min(1, since), feet); else if (show === 'bhangra') o = this.bhangra(now, feet); else if (show) o = { ...BASE, plant: 0, ...SHOW[show](since, now) };

    // Smooth between movements; quick around contact so the hit snaps
    const quick = t > -0.16 && t < 0.2 ? 55 : 15, q = this.first ? 1 : ease(quick, dt), c = this.pos;
    for (const f of FIELDS3) c[f] = mix3(c[f], o[f], q); for (const f of FIELDS1) c[f] = mix(c[f], o[f] ?? 0, q);
    const fq = this.first ? 1 : ease(26, dt); c.rf = mix3(c.rf, o.rf, fq); c.lf = mix3(c.lf, o.lf, fq); this.first = false;
    const roll = o.roll ?? 0; this.roll += (roll - this.roll) * ease(14, dt); this.tip += ((o.tip ?? 0) - this.tip) * ease(10, dt); this.root.rotation.z = this.roll; this.root.rotation.x = this.tip; this.root.position.y += (o.lift ?? 0);

    if (p.tumble) { // head over heels round the middle of the body
      const k = clamp((sim.t - p.tumble.at) / p.tumble.len, 0, 1), a = p.tumble.way * -Math.PI * 2 * (1 - (1 - k) ** 1.6); this.root.rotation.x = a; const up = 0.95 * (1 - Math.cos(a)), off = -0.95 * Math.sin(a); this.root.position.y += up * 0.9; this.root.position.x += Math.sin(this.face) * off; this.root.position.z += Math.cos(this.face) * off;
    }
    if (o.drop) { this.root.rotation.x = o.drop * 1.5; this.root.position.y += Math.sin(o.drop * Math.PI) * 0.12 + o.drop * 0.12; }
    if (p.out && p.y < -0.9) { const a = (0.9 - p.y) * 0.8; this.root.rotation.x = -a; }
    const spin = name === 'whackspin' && !this.coach ? clamp((t + 0.16) / 0.44, 0, 1) : 0; if (spin > 0 && spin < 1) this.root.rotation.y = this.face - spin * Math.PI * 2;
    if (this.held === 'pillow' && this.human.prop) { // the pillow gives: it folds on a hit and springs back, and swells when charged
      const s = sim.t - (p.struck ?? -9), f = s >= 0 && s < 0.5 ? Math.exp(-s * 7) * Math.cos(s * 26) : 0, big = p.big > 0 ? 1.45 : 1, ch = 1 + (p.charge ?? 0) * 0.22 + ((p.charge ?? 0) > 0.6 ? Math.sin(now * 30) * 0.03 : 0); this.human.prop.scale.set(big * ch * (1 + f * 0.34), big * ch * (1 - f * 0.3), big * ch * (1 + f * 0.45));
    }
    // Meet the ball: near contact, carry the racket head to where the ball really was.
    let hand = c.h, left = c.l; const s = c.s, reach = this.human.prop?.reach ?? 0.06, near = this.ball && !p.anim ? Math.exp(-((t / 0.07) ** 2)) : 0;
    if (near > 0.02) {
      const b = local({ x: this.ball.x - p.x, y: this.ball.y - p.y, z: this.ball.z - p.z }), two = name === 'dig' || name === 'set', n = Math.hypot(...s) || 1;
      const from = two ? mix3(c.h, c.l, 0.5) : [c.h[0] + s[0] / n * reach, c.h[1] + s[1] / n * reach, c.h[2] + s[2] / n * reach], off = [0, 1, 2].map(i => clamp(b[i] - from[i], -0.5, 0.5) * near);
      hand = c.h.map((v, i) => v + off[i]); if (two) left = c.l.map((v, i) => v + off[i]);
    }
    const ball = p.kite && p.back === null ? { x: p.kite.x, y: p.kite.y, z: SKY.z } : p.ball && !p.ball.in ? p.ball : sim.ball, lookAt = ball && sim.state !== 'over' ? local({ x: ball.x - p.x, y: ball.y - 1.6 - p.y, z: ball.z - p.z }) : [0, 0, 1], ll = Math.hypot(...lookAt) || 1;
    if (lookAt[2] < 0.1 * ll) lookAt[2] = 0.35 * ll;
    const string = this.human.prop?.userData.string; if (string) { // the string follows the drawing hand
      const { arrow, rest } = this.human.prop.userData, pull = name === 'draw' ? Math.min(1, (sim.t - (p.drawn ?? sim.t - 1)) / 0.5) : 0, z = rest - pull * 0.42; string.geometry.attributes.position.setZ(1, z); string.geometry.attributes.position.needsUpdate = true; arrow.visible = name !== 'loose' && (p.arrows ?? 1) > 0; arrow.position.z = z + 0.36; }
    const lean = c.ln + (sim.c ? clamp(mv[2] * 0.02, -0.06, 0.1) : 0), pitch = f => clamp(-f[2] * 0.5 - (f[1] > 0.08 ? 0.45 : 0), -0.9, 0.4);
    // Crouching sends the hips back; both feet stay on the floor.
    const down = c.cr + Math.max(0, Math.abs(c.rf[2] - c.lf[2]) - 0.5) * 0.12;
    this.human.pose({
      pelvis: o.seat ? [0, o.seat, 0] : [(c.rf[0] + c.lf[0]) * 0.3 + clamp(mv[0] * 0.012, -0.05, 0.05), 0.95 - down + idle + (sprint ? Math.abs(Math.cos(this.phase)) * 0.04 * run : Math.abs(Math.sin(this.phase)) * 0.025 * run), (c.rf[2] + c.lf[2]) * 0.4 - down * 0.35 - Math.max(0, lean) * 0.06],
      lean, side: c.sd + clamp(mv[0] * 0.02, -0.12, 0.12), twist: c.tw, hands: { R: hand, L: left }, feet: { R: c.rf, L: c.lf }, footPitch: { R: pitch(c.rf), L: pitch(c.lf) },
      shaft: s, face: c.n, look: lookAt, speed, grip: { R: this.human.prop && this.held !== 'gloves' ? 1 : name === 'dig' || name === 'set' ? 0.15 : 0.55, L: ['putter', 'pillow', 'bow'].includes(this.held) || name === 'steer' || name === 'fly' ? 1 : 0.35 },
    });
  }
  /** Jump: sink and swing the arms, drive up, arch and tuck the heels, scissor through the hit, land softly. t in real seconds from take-off. */
  leap(o, t, y) {
    const bend = t > -0.26 && t < 0 ? Math.sin((t + 0.26) / 0.26 * Math.PI) : 0, land = t > 0.76 && t < 1.12 ? Math.sin((t - 0.76) / 0.36 * Math.PI) : 0;
    if (bend) { o.cr += 0.24 * bend; o.ln += 0.2 * bend; o.l = mix3(o.l, [-0.36, 0.92, -0.34], bend * 0.8); }
    if (land) { o.cr += 0.2 * land; o.ln += 0.22 * land; o.rf = mix3(o.rf, [0.22, 0, 0.3], land); o.lf = mix3(o.lf, [-0.22, 0, -0.18], land); }
    if (y > 0.02 && t >= 0 && t <= 0.82) {
      const u = clamp(y / 0.3, 0, 1), before = clamp((0.44 - t) / 0.1, 0, 1); // before the hit the body is a drawn bow
      o.rf = mix3(o.rf, mix3([0.16, -0.02, 0.34], [0.2, 0.34, -0.52], before), u); o.lf = mix3(o.lf, mix3([-0.18, 0.2, -0.46], [-0.16, 0.12, -0.3], before), u);
      o.ln += u * mix(0.24, -0.24, before); o.cr += -0.05 * u; if (before > 0.4) o.l = mix3(o.l, [-0.26, 1.96, 0.36], u * 0.7);
    }
  }
  drive(p, now, sim) {
    if (!this.car) { this.root.add(this.car = makeAuto(this.color, p.name || 'Khel Adda')); if (this.tag) this.tag.position.y = 2.4; }
    const steer = p.steer ?? 0, buzz = p.speed > 1 ? Math.sin(now * 47) * 0.007 : Math.sin(now * 31) * 0.004, spin = p.spin > 0 ? Math.sin(p.spin * 13) * 0.5 : 0, side = p.side2 ?? 0, bend = (p.road?.bend ?? 0) * (p.speed ?? 0);
    this.lean = (this.lean ?? 0) + (clamp(side * 0.012 - bend * 0.16, -0.17, 0.17) - (this.lean ?? 0)) * 0.12; this.car.position.y = buzz; this.car.rotation.z = -this.lean; this.car.rotation.x = p.y > 0 ? clamp(p.vy * 0.03, -0.15, 0.2) : 0;
    this.root.rotation.y = -(p.face ?? 0) - clamp(side * 0.035, -0.3, 0.3) - (p.slide ?? 0) * 0.42 + spin; const honk = sim.t - (p.honk ?? -9) < 0.35;
    return { ...BASE, seat: 0.72 + buzz, rf: [0.17, 0.4, 0.46], lf: [-0.17, 0.4, 0.46], h: honk ? [0.1, 1.12, 0.52] : [0.25, 1.1, 0.47 - steer * 0.1], l: [-0.25, 1.1, 0.47 + steer * 0.1], ln: p.boost > 0 ? -0.12 : 0.1, sd: steer * 0.16, cr: 0 };
  }
  /** Kite flying: hands high on the string, tugging, leaning back on a yank. */
  fly(p, sim, now, feet) {
    const k = p.kite ?? { x: p.x, y: 9 }, side = clamp((k.x - p.x) * 0.02, -0.25, 0.25), since = sim.t - (p.yank ?? -9), y = since < 0.35 ? Math.sin(since / 0.35 * Math.PI) : 0, w = Math.sin(now * 6 + p.index * 2) * 0.05;
    return { ...BASE, rf: feet.R, lf: feet.L, h: [0.1 + side, 1.62 + w - y * 0.5, 0.4 - y * 0.25], l: [-0.08 + side, 1.34 - w - y * 0.2, 0.36 - y * 0.1], ln: -0.1 - y * 0.22, cr: 0.05 + y * 0.1, tw: side, plant: 0 };
  }
  fist(now, feet) { const b = Math.abs(Math.sin(now * 8)); return { ...BASE, rf: feet.R, lf: feet.L, h: [0.3, 1.5 + b * 0.22, 0.22], l: [-0.28, 1.12, 0.3], s: [0.1, 1, 0.1], ln: 0.02, tw: -0.15, cr: 0.05 - b * 0.03, plant: 0 }; }
  bhangra(now) { // both arms up, bouncing, alternate knees
    const b = now * 7.5, s = Math.sin(b), hop = Math.abs(Math.cos(b)), wave = Math.sin(b * 2) * 0.07;
    return { ...BASE, h: [0.38 + wave, 1.86 + 0.1 * hop, 0.1], l: [-0.38 + wave, 1.86 + 0.1 * hop, 0.1], s: [0.2, 1, 0], ln: -0.02, sd: s * 0.14, tw: s * 0.25, cr: 0.1 - hop * 0.06, rf: [0.18, Math.max(0, s) * 0.36, Math.max(0, s) * 0.28], lf: [-0.18, Math.max(0, -s) * 0.36, Math.max(0, -s) * 0.28], lift: hop * 0.09, plant: 1 };
  }
  dive(p, t) { // sideways full stretch; the sim keeps the keeper's feet where they started
    const k = clamp(t / 0.36, 0, 1), e = 1 - (1 - k) ** 2, s = p.anim.right ? 1 : -1, high = p.anim.high, fall = clamp((t - 0.42) / 0.3, 0, 1);
    const slide = Math.max(0, p.anim.reach - 1.75) * e;
    this.root.position.x = p.x + s * p.side * slide; this.root.position.y = (0.25 + high * 0.3) * Math.sin(e * 1.9) * (1 - fall) + fall * 0.16;
    return { ...BASE, h: [s * 0.16 + 0.1, 2.05, 0.2], l: [s * 0.16 - 0.1, 2.05, 0.2], ln: 0.04, cr: 0.02, rf: [0.12, s > 0 ? 0.0 : 0.18, -0.12], lf: [-0.12, s > 0 ? 0.18 : 0.0, -0.2], roll: -s * (1.02 + (high < 0.8 ? 0.42 : high > 1.7 ? -0.3 : 0.1)) * e, plant: 1 };
  }
}
