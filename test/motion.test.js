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
  assert.ok(soft.power < 0.35 && hard.power > 0.8, `${soft.power} ${hard.power}`);
});
test('a wind-up does not count, the swing after it does', () => {
  const out = swing([[20, 120, 330], [120, -20, 200]]);
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, 'over');
});
test('slow movement is ignored', () => assert.equal(swing([[70, -40, 900]]).length, 0));
test('swinging across aims the shot', () => {
  assert.ok(swing([[60, -30, 200]], { yaw: 40 })[0].aim > 0.5);
  assert.ok(swing([[60, -30, 200]], { yaw: -40 })[0].aim < -0.5);
});
