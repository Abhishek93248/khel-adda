import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LESSONS, Trial, aimFrom } from '../public/learn.js';
const read = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
test('every game has a tutorial, with a gesture and a movement that exist', () => {
  const ids = [...read('games.js').matchAll(/(?:rally\(|id: )'([a-z]+)'/g)].map(m => m[1]), css = read('gesture.css'), body = read('animate.js');
  assert.equal(ids.length, 11); assert.deepEqual(ids.toSorted(), Object.keys(LESSONS).toSorted());
  for (const [id, steps] of Object.entries(LESSONS)) for (const s of steps) { assert.ok(css.includes(`[data-move=${s.move}]`), `${id}: ${s.move}`); const n = s.show.name.replace(/[RL]$/, 'R'); assert.ok(new RegExp(`\\b${n}: \\[|'${n}'`).test(body), `${id}: ${n}`); assert.ok(s.text && s.test); }
});
test('each step can be done, and not by the wrong movement', () => {
  const doIt = { up: [{ t: 'swing', kind: 'under', power: 0.6 }], side: [{ t: 'swing', kind: 'flat', power: 0.5 }], down: [{ t: 'swing', kind: 'over', power: 0.6 }], beat: Array(3).fill({ t: 'swing', kind: 'over', power: 0.4 }), point: [{ t: 'aim', x: -0.8, y: 0, roll: 0 }, { t: 'aim', x: 0.8, y: 0, roll: 0 }], tilt: [{ t: 'aim', x: 0, y: 0, roll: -0.7 }, { t: 'aim', x: 0, y: 0, roll: 0.7 }], hold: [{ t: 'hold', on: true }, { t: 'hold', on: false }], tap: [{ t: 'hold', on: true }, { t: 'hold', on: false }, { t: 'swing', kind: 'over', power: 0.5 }], pump: Array(10).fill({ t: 'run', e: 0.8 }), upright: [{ t: 'aim', x: 0, y: 1, roll: 0, up: true }] };
  for (const [id, steps] of Object.entries(LESSONS)) for (const s of steps) { const t = new Trial(s); for (const m of doIt[s.move]) t.input(m, 0.05); assert.ok(t.done, `${id}: ${s.title}`); const w = new Trial(s); w.input({ t: 'swing', kind: 'none', power: 0.1 }, 5); if (s.test.kind !== 'any') assert.ok(!w.done, `${id}: ${s.title} passed by a wobble`); }
});
test('phone direction: pointing, tilting and holding upright', () => {
  const flat = [0, 1, 0]; assert.ok(Math.abs(aimFrom([0, 0, 1], flat).x) < 0.01); assert.ok(aimFrom([0.4, 0, 0.9], flat).x > 0.8); assert.ok(aimFrom([0, 0.4, 0.9], flat).y > 0.5);
  assert.ok(aimFrom([0, 0, 1], [0.6, 0.8, 0]).roll > 0.6); assert.equal(aimFrom([0, 0.95, 0.3], [0, 0.3, -0.95]).up, true);
});
