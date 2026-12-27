import test from 'node:test';
import assert from 'node:assert/strict';
import { Boxing, Bowling, Rickshaw, Tug, tenpin } from '../public/arcade.js';
const seeded = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const people = (n, human = 0) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, bot: i >= human }));
const make = (Game, n, seed, human = 0, length = 'normal') => { const players = people(n, human); return new Game({ players, teams: [players.filter((_, i) => i % 2 === 0), players.filter((_, i) => i % 2)], rng: seeded(seed), length }); };
const play = (m, each = () => {}, limit = 1500) => { let s = 0; for (; s < limit && m.state !== 'over'; s += 1 / 60) { each(null, s); m.update(1 / 60); for (const e of m.takeEvents()) each(e, s); } return s; };

for (const [name, Game] of Object.entries({ Boxing, Bowling, Rickshaw, Tug })) for (const n of [2, 3, 4]) test(`${name} with ${n} players finishes`, () => {
  const seen = {}, secs = [], points = [];
  for (let seed = 1; seed <= 6; seed++) { const m = make(Game, n, seed); secs.push(play(m, e => { if (e) { const k = e.key ?? e.how ?? e.what ?? e.type; seen[k] = (seen[k] ?? 0) + 1; } })); assert.equal(m.state, 'over'); points.push((m.score ?? m.players.map(p => p.points)).join('-')); assert.ok(m.players.every(p => Number.isFinite(p.x + p.z + p.points))); assert.ok(m.board().length && typeof m.summary() === 'string' && m.winners.length); }
  console.log(name, n, 'secs', secs.map(Math.round).join(), points.join(' '), JSON.stringify(seen));
});
test('ten-pin scoring', () => {
  assert.equal(tenpin([[10], [10], [10, 10, 10]], 3), 90);
  assert.equal(tenpin([[7, 3], [4, 2]], 5), 20);
  assert.equal(tenpin([[3, 4], [10], [2, 5]], 5), 31);
});
test('boxing: a guard stops jabs, an uppercut gets through, tired arms do little', () => {
  const hit = (kind, guard) => { const m = make(Boxing, 2, 4, 2); while (m.state !== 'fight') m.update(1 / 60); if (guard) m.hold('p1', true); m.update(1 / 60); m.swing('p0', { kind, power: 0.8, aim: 0.5 }); for (let i = 0; i < 60; i++) m.update(1 / 60); return 100 - m.players[1].health; };
  assert.ok(hit('over', true) < hit('over', false) / 4); assert.ok(hit('under', true) > hit('over', true) * 4); assert.ok(hit('under', false) > hit('over', false));
});
test('bowling: down the middle knocks many pins, wide goes in the gutter', () => {
  const roll = x => { const m = make(Bowling, 2, 3, 2); let n = null; for (let s = 0; s < 12 && n === null; s += 1 / 60) { m.aim('p0', x, 0, 0); if (m.stateT > 1.2 && m.state === 'aim') m.swing('p0', { kind: 'under', power: 0.7, aim: 0 }); m.update(1 / 60); for (const e of m.takeEvents()) if (e.type === 'pins') n = e.n; } return n; };
  const all = [-0.2, -0.14, -0.07, 0, 0.07, 0.14, 0.2].map(roll); console.log('pins by line', all.join(' ')); assert.ok(Math.max(...all) >= 9 && Math.min(...all) >= 4); assert.equal(roll(1), 0);
});
test('rickshaw: steering moves, the horn clears cows, chai is faster', () => {
  const m = make(Rickshaw, 2, 5, 1); while (m.state !== 'race') m.update(1 / 60); const p = m.players[0], cow = { kind: 'cow', x: p.x, z: p.z - 20, vx: 0, hit: false }; m.things = [cow]; m.swing('p0', {}); for (let i = 0; i < 60; i++) { m.aim('p0', 0, 0, -0.8); m.update(1 / 60); }
  assert.ok(Math.abs(cow.x) > 2.5); assert.ok(p.x < -1.5); const v = p.speed; m.hold('p0', true); for (let i = 0; i < 40; i++) m.update(1 / 60); assert.ok(p.speed > v + 4);
});
test('tug of war: pulling on the beat beats pulling at random', () => {
  const win = timed => { let w = 0; for (let seed = 1; seed <= 10; seed++) { const m = make(Tug, 2, seed, 1); const at = []; const rng = seeded(seed + 50); play(m, (e, s) => { if (e?.type === 'turn') at.push(s + e.inSec + 0.1 + (rng() - 0.5) * 0.16); if (!e && (timed ? s >= at[0] : rng() < 0.03)) { m.swing('p0', { kind: 'over', power: 0.6 }); at.shift(); } }); w += m.winner === 0; } return w; };
  const a = win(true), b = win(false); console.log('tug wins of 10: on the beat', a, 'at random', b); assert.ok(a >= 8 && b <= 4);
});
