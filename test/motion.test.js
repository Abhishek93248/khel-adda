import test from 'node:test';
import assert from 'node:assert/strict';
import { poseFromAngles, headingOf, toPlayer, SwingDetector } from '../public/motion.js';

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
