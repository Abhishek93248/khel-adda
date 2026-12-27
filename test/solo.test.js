import test from 'node:test';
import assert from 'node:assert/strict';
import { Hurdles, Cricket, Penalties, GOAL } from '../public/solo.js';
const seeded = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const people = (n, human = 0) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, bot: i >= human }));
const play = (m, each = () => {}, limit = 1800) => { let s = 0; for (; s < limit && m.state !== 'over'; s += 1 / 60) { m.update(1 / 60); for (const e of m.takeEvents()) each(e, s); } return s; };

for (const [name, Game] of Object.entries({ Hurdles, Cricket, Penalties })) for (const n of [2, 3, 4]) test(`${name} with ${n} players finishes`, () => {
  const seen = {}, secs = [], points = [];
  for (let seed = 1; seed <= 6; seed++) { const m = new Game({ players: people(n), rng: seeded(seed), length: 'normal' }); secs.push(play(m, e => { const k = e.key ?? e.type; seen[k] = (seen[k] ?? 0) + 1; })); assert.equal(m.state, 'over'); points.push(m.players.map(p => p.points).join('-')); assert.ok(m.players.every(p => Number.isFinite(p.x + p.z + p.points))); }
  console.log(name, n, 'secs', Math.round(secs.reduce((a, b) => a + b) / 6), points.join(' '), JSON.stringify(seen));
});
test('cricket: aim chooses the side, swinging up clears the rope, no swing can be bowled', () => {
  const ball = (swing, seed = 3) => { const m = new Cricket({ players: people(2, 2), rng: seeded(seed) }); let hit = null, res = null, at = null;
    for (let s = 0; s < 30 && !res; s += 1 / 60) { if (m.state === 'wait' && m.stateT > 1) { m.hold('p1', true); m.hold('p1', false); } if (m.state === 'runup' && m.t > m.releaseAt) m.swing('p1', { kind: 'over', power: 0.5, aim: 0 }); if (at !== null && s >= at && swing) { m.swing('p0', swing); at = null; }
      m.update(1 / 60); for (const e of m.takeEvents()) { if (e.type === 'turn') at = s + e.inSec + 0.1; if (e.type === 'hit') hit = { vx: m.ball.vx, vz: m.ball.vz, q: e.quality }; if (e.type === 'ball') res = e; } }
    return { hit, res }; };
  const left = ball({ kind: 'over', power: 0.7, aim: -1 }), right = ball({ kind: 'over', power: 0.7, aim: 1 }), straight = ball({ kind: 'over', power: 0.7, aim: 0 });
  assert.ok(left.hit.vx < -10 && right.hit.vx > 10 && straight.hit.vz < -10 && Math.abs(straight.hit.vx) < 5);
  assert.equal(ball({ kind: 'under', power: 1, aim: 0.1 }).res.runs, 6);
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8].some(s => ball(null, s).res.key === 'bowled'));
});
test('free kicks: point, hold and let go; the wall blocks, curl beats it, the right dive saves', () => {
  const kick = ({ x = 0, y = 0, roll = 0, hold = 1.1 }, dive, round = 0) => { const m = new Penalties({ players: people(2, 2), rng: () => 0.5 }); m.kick = round * 2; m.next(); m.takeEvents(); let res = null, at = null, down = false;
    for (let s = 0; s < 20 && !res; s += 1 / 60) { m.aim('p0', x, y, roll); if (m.state === 'aim' && m.stateT > 1 && !down) { m.hold('p0', true); down = true; } if (down && m.state === 'aim' && m.stateT > 1 + hold) m.hold('p0', false);
      if (at !== null && s >= at) { m.swing('p1', dive); at = null; } m.update(1 / 60); for (const e of m.takeEvents()) { if (e.type === 'turn') at = s + 0.3; if (e.type === 'kick') res = e.key; } }
    return res; };
  const left = { kind: 'flat', power: 0.8, aim: -0.8 }, right = { kind: 'flat', power: 0.8, aim: 0.8 };
  assert.equal(kick({ x: -0.6 }, left), 'save');
  assert.equal(kick({ x: -0.6 }, right), 'goal');
  assert.equal(kick({ x: 1 }, left), 'wide');
  assert.equal(kick({ x: 0 }, left, 1), 'wall'); // straight at the wall
  assert.ok(['goal', 'save'].includes(kick({ x: 0, roll: 0.95 }, left, 1))); // bent round it
});
test('hurdles: effort sets speed, a missed jump costs time', () => {
  const race = (energy, jump) => { const m = new Hurdles({ players: people(2, 1), rng: seeded(2), length: 'short' }); play(m, () => {}, 0); for (let s = 0; s < 70 && m.players[0].time === null; s += 1 / 60) { m.run('p0', energy); const p = m.players[0], h = [16, 28, 40, 52, 64, 76, 88][p.next]; if (jump && h - p.dist < p.speed * 0.3) m.jump('p0'); m.update(1 / 60); } return m.players[0].time; };
  const fast = race(1, true), slow = race(0.4, true), clumsy = race(1, false);
  console.log('race times', fast.toFixed(1), slow.toFixed(1), clumsy.toFixed(1));
  assert.ok(fast < slow - 3 && fast < clumsy - 2);
});
