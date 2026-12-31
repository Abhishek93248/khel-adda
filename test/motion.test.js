import test from 'node:test';
import assert from 'node:assert/strict';
import { poseFromAngles, headingOf, toPlayer, recentre, SwingDetector } from '../public/motion.js';
import { Smoother, GuardPose, Calibrator, untilt } from '../public/motion.js';
import { Match, COURTS } from '../public/sim.js';
import { aimFrom } from '../public/learn.js';
import { Golf } from '../public/golf.js';

// Swing the racket through pitch angles (degrees up from horizontal) in `ms`, sampled at 60 Hz.
function swing(path, { yaw = 0, sensitivity = 1 } = {}) {
  const d = new SwingDetector(sensitivity), out = [];
  let t = 0;
  const at = (pitch, rot) => {
    const p = pitch * Math.PI / 180, y = yaw * Math.PI / 180;
    const s = d.feed(t, rot, [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)]);
    if (s) out.push(s);
    t += 1000 / 60;
  };
  for (let i = 0; i < 20; i++) at(path[0][0], 5);
  for (const [from, to, ms] of path) {
    const n = Math.round(ms / (1000 / 60));
    for (let i = 1; i <= n; i++) { const f = i / n; at(from + (to - from) * (f * f * (3 - 2 * f)), Math.abs(to - from) / (ms / 1000) * 6 * f * (1 - f)); }
  }
  for (let i = 0; i < 20; i++) at(path.at(-1)[1], 5);
  return out;
}

test('phone axes map to the racket', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} vs ${b}`));
  near(poseFromAngles(0, 0, 0).shaft, [0, 1, 0]);
  near(poseFromAngles(0, 90, 0).shaft, [0, 0, 1]);
  near(poseFromAngles(0, 90, 0).normal, [0, -1, 0]);
  for (const beta of [0, 45, 80]) { // same heading whether held flat or upright
    const pose = poseFromAngles(90, beta, 0), h = headingOf(pose);
    near(h, [-1, 0]);
    assert.ok(Math.abs(toPlayer(pose.shaft, h)[0]) < 1e-9);
  }
  near(toPlayer([1, 0, 0], [0, 1]), [1, 0, 0]);
});
test('overhead and underhand swings are told apart', () => {
  assert.deepEqual(swing([[70, -40, 220]]).map(s => s.kind), ['over']);
  assert.deepEqual(swing([[-60, 60, 260]]).map(s => s.kind), ['under']);
});
test('harder swings give more power', () => {
  const soft = swing([[60, 0, 200]])[0], hard = swing([[80, -50, 160]])[0];
  assert.ok(soft.power < 0.45 && hard.power > 0.8, `${soft.power} ${hard.power}`);
});
test('a wind-up does not count, the swing after it does', () => {
  const out = swing([[20, 120, 330], [120, -20, 200]]);
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, 'over');
});
test('slow movement is ignored', () => assert.equal(swing([[70, -40, 900]]).length, 0));
const deg = Math.PI / 180, dir = (yaw, pitch) => [Math.sin(yaw * deg) * Math.cos(pitch * deg), Math.sin(pitch * deg), Math.cos(yaw * deg) * Math.cos(pitch * deg)];
function sweep(from, to, ms) { // [yaw, pitch] to [yaw, pitch]
  const d = new SwingDetector(), n = Math.round(ms / 16); let t = 0, last = dir(...from), out = null;
  for (let i = 0; i < 20; i++) d.feed(t += 16, 5, last);
  for (let i = 1; i <= n + 15; i++) { const f = Math.min(1, i / n), k = f * f * (3 - 2 * f), v = dir(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k);
    const rot = Math.acos(Math.min(1, v[0] * last[0] + v[1] * last[1] + v[2] * last[2])) / deg / 0.016; last = v; out ??= d.feed(t += 16, rot, v); }
  return out;
}
test('swings go left, straight and right, for every kind of stroke', () => {
  for (const [kind, a, b] of [['over', 65, -30], ['under', -50, 45], ['flat', 5, 5]]) {
    const right = sweep([-45, a], [45, b], 220), left = sweep([45, a], [-45, b], 220);
    assert.ok(right.aim > 0.5, `${kind} right ${JSON.stringify(right)}`); assert.ok(left.aim < -0.5, `${kind} left ${JSON.stringify(left)}`);
    assert.equal(right.kind, kind); assert.equal(left.kind, kind);
    if (kind !== 'flat') assert.equal(sweep([0, a], [0, b], 220).aim, 0, kind + ' straight');
  }
});
test('a sideways sweep from pointing at the screen counts, with its delay reported', () => {
  for (const x of [-1, 1]) for (const ms of [150, 200, 240]) { const s = sweep([0, 10], [x * 85, 10], ms); assert.ok(s && Math.sign(s.aim) === x && Math.abs(s.aim) > 0.5, `${x} ${ms} ${JSON.stringify(s)}`); assert.equal(s.kind, 'flat'); assert.ok(s.ago === undefined || s.ago < 220); }
});
test('raising the racket back is never a swing', () => { for (const ms of [170, 220, 300]) assert.equal(sweep([0, 10], [-15, 95], ms), null); });
test('a slightly wrong compass still gives straight shots', () => {
  for (const yaw of [-15, 15]) assert.ok(Math.abs(sweep([yaw, 65], [yaw, -30], 200).aim) < 0.35);
});
test('an ordinary hard flick is a smash', () => assert.ok(sweep([0, 65], [0, -25], 200).power > 0.52));

// Whole chain: arm movement, detector, match. The ball must go the way of the main stroke, whatever the arm does around it.
const seeded = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const face = (yaw, pitch) => [-Math.sin(yaw * deg) * Math.sin(pitch * deg), Math.cos(pitch * deg), -Math.cos(yaw * deg) * Math.sin(pitch * deg)];
const arms = { // [seconds from contact, length, yaw, pitch]
  'wind-up, then hit': w => [[-0.75, 0.25, -55 * w, 15], [-0.13, 0.22, 60 * w, 15], [0.35, 0.35, 0, 10]], 'quick wind-up': w => [[-0.45, 0.25, -55 * w, 15], [-0.13, 0.22, 60 * w, 15], [0.35, 0.35, 0, 10]],
  'early, then back': w => [[-0.45, 0.2, 75 * w, 10], [-0.1, 0.3, 0, 10]], 'upright phone': w => [[-0.75, 0.25, -50 * w, 75], [-0.13, 0.22, 60 * w, 75], [0.35, 0.35, 0, 75]],
};
for (const sport of Object.keys(COURTS)) test(`${sport}: the ball goes the way of the stroke, not of the wind-up or the way back`, () => {
  for (const [name, arm] of Object.entries(arms)) {
    const r = seeded(1), m = new Match({ sport, teams: [[{ id: 'h', name: 'H' }], [{ id: 'b', name: 'B', bot: true }]], target: 11, rng: seeded(51) }), d = new SwingDetector(); let moves = [], yaw = 0, pitch = 10, v0 = dir(0, 10), n0 = face(0, 10), want = 0, ok = 0, bad = 0, turns = 0;
    for (let c = 0; c < 100 && m.state !== 'over'; c += 1 / 60) {
      if (m.state === 'serve' && m.server.id === 'h' && m.stateT > 1.2) m.swing('h', { kind: 'under', power: 0.4, aim: 0 });
      const mv = moves.find(q => c >= q.a && c < q.a + q.len); if (mv) { mv.y0 ??= yaw; mv.p0 ??= pitch; const f = Math.min(1, (c - mv.a + 1 / 60) / mv.len), k = f * f * (3 - 2 * f); yaw = mv.y0 + (mv.y - mv.y0) * k; pitch = mv.p0 + (mv.p - mv.p0) * k; }
      const v = dir(yaw, pitch), n = face(yaw, pitch), turn = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / deg * 60, s = d.feed(c * 1000, Math.max(turn(v, v0), turn(n, n0)), v, n); v0 = v; n0 = n; if (s) m.swing('h', s);
      m.update(1 / 60);
      for (const e of m.takeEvents()) { if (e.type === 'turn' && e.id === 'h') { turns++; want = r() < 0.5 ? -1 : 1; moves = [...moves.filter(q => q.a + q.len > c && q.a < c + e.inSec - 0.8), ...arm(want).map(([a, len, y, p]) => ({ a: c + e.inSec + a, len, y, p }))]; } if (e.type === 'hit' && e.id === 'h' && !/serve/.test(e.shot)) e.aim * want > 0.1 ? ok++ : bad++; }
    }
    assert.ok(turns > 8 && bad <= turns * 0.05 && ok >= turns * 0.85, `${name}: ${ok} right, ${bad} wrong of ${turns}`);
  }
});
test('compass drift is followed while aiming keeps its full range', () => {
  const at = yaw => ({ shaft: [Math.sin(yaw * deg), Math.cos(yaw * deg), 0], normal: [0, 0, 1] }), off = (h, yaw) => Math.atan2(...(([x, , z]) => [x, z])(toPlayer(at(yaw).shaft, h))) / deg;
  let h = [0, 1]; for (let i = 0; i < 600; i++) h = recentre(h, at(40), 1 / 60); assert.ok(Math.abs(off(h, 40)) < 2); // rally games: calm phone means straight ahead
  h = [0, 1]; for (let i = 0; i < 600; i++) h = recentre(h, at(25), 1 / 60, { point: true }); assert.ok(Math.abs(off(h, 25) - 25) < 0.1); // holding an aim does not move it
  for (let y = 0; y <= 50; y++) h = recentre(h, at(y), 1 / 60, { point: true }); assert.ok(off(h, 50) < 33 && off(h, 0) < -15);
});
test('leaning steers the same way however the phone is held, whatever the compass says', () => {
  for (const s of [-1, 1]) { const a = s * 0.4, S = Math.sin(a), C = Math.cos(a);
    for (const turn of [0, 0.5, -0.5]) assert.equal(Math.sign(aimFrom([Math.sin(turn) , 0, Math.cos(turn)], [S * Math.cos(turn), C, -S * Math.sin(turn)]).steer), s); // like a remote
    assert.equal(Math.sign(aimFrom([S, C, 0], [0, 0, -1]).steer), s); // upright
    assert.equal(Math.sign(aimFrom([-C, S, 0], [0, 0, -1]).steer), s); assert.equal(Math.sign(aimFrom([C, -S, 0], [0, 0, -1]).steer), s); } // sideways, both ways round
  assert.ok(Math.abs(aimFrom([-1, 0, 0], [0, 0, -1]).steer) < 0.01);
});
test('golf: right on the phone is right on the screen, going up or coming back', () => {
  const g = new Golf({ players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B', bot: true }], length: 'short' }), p = g.players[0];
  for (const base of [0, Math.PI, 3, -3]) { p.base = base; assert.ok(Math.sin(g.angle(p, 0.5)) > Math.sin(g.angle(p, 0)) && Math.sin(g.angle(p, -0.5)) < Math.sin(g.angle(p, 0))); }
});

test('calibration finds the resting tilt and how hard this person swings', () => {
  const lean = 0.3, pose = { shaft: [0, 1, 0], normal: [Math.sin(lean), 0, Math.cos(lean)] }, run = peak => { const c = new Calibrator(); let got = null, t = 0; for (; t < 1500; t += 16) got ??= c.feed(t, 8, pose, [0, 1]); assert.equal(c.phase, 'swing'); for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++, t += 16) got ??= c.feed(t, i < 12 ? peak * Math.sin(i / 12 * Math.PI) : 20, pose, [0, 1]); return got; };
  const got = run(700); assert.ok(Math.abs(got.tilt - lean) < 0.02); assert.ok(Math.abs(aimFrom(untilt([0, 0, 1], got.tilt, got.pitch), untilt([Math.sin(lean), Math.cos(lean), 0], got.tilt, got.pitch)).roll) < 0.03); assert.ok(run(400).swing > got.swing && run(1300).swing < got.swing);
  const b = 0.4, r = aimFrom(untilt([0, Math.sin(b), Math.cos(b)], 0, b), untilt([0, Math.cos(b), -Math.sin(b)], 0, b)); assert.ok(Math.abs(r.y) < 0.12 && Math.abs(r.x) < 0.01); // holding it pointing up a little becomes the middle
  const c = new Calibrator(); for (let t = 0; t < 4000; t += 16) assert.equal(c.feed(t, 90, pose, [0, 1]), null); assert.equal(c.phase, 'still'); // a moving hand is not still
});
test('a still hand is smoothed, a fast one is not held back', () => {
  const still = new Smoother(), fast = new Smoother(); let w = 0; for (let i = 0; i < 200; i++) { const v = still.feed([(i % 2 ? 1 : -1) * 0.05, 0, 1], 5, 1 / 60)[0]; if (i > 60) w = Math.max(w, Math.abs(v)); } assert.ok(w < 0.012, `${w}`);
  fast.feed([0, 0, 1], 0, 1 / 60); let v; for (let i = 0; i < 4; i++) v = fast.feed([1, 0, 0], 400, 1 / 60); assert.ok(v[0] > 0.97);
});
test('holding the phone upright is a shield, swinging through it is not', () => {
  const g = new GuardPose(), out = []; for (let t = 0; t < 600; t += 16) { const r = g.feed(t, 20, 0.95); if (r !== null) out.push([r, t]); } assert.equal(out.length, 1); assert.ok(out[0][0] && out[0][1] < 300); assert.equal(g.feed(620, 20, 0.2), false);
  const h = new GuardPose(); for (let t = 0; t < 600; t += 16) assert.equal(h.feed(t, 400, 0.95), null);
});
