import test from 'node:test';
import assert from 'node:assert/strict';
import { Bowling, tenpin } from '../public/bowling.js';
import { Archery } from '../public/archery.js';
import { Rickshaw } from '../public/race.js';
import { Golf, HOLES } from '../public/golf.js';
import { Brawl } from '../public/brawl.js';
import { Kites } from '../public/kite.js';
const seeded = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const people = (n, human = 0) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, bot: i >= human }));
const make = (Game, n, seed, human = 0, length = 'normal') => { const players = people(n, human); return new Game({ players, teams: [players.filter((_, i) => i % 2 === 0), players.filter((_, i) => i % 2)], rng: seeded(seed), length }); };
const play = (m, each = () => {}, limit = 1500) => { let s = 0; for (; s < limit && m.state !== 'over'; s += 1 / 60) { each(null, s); m.update(1 / 60); for (const e of m.takeEvents()) each(e, s); } return s; };

for (const [name, Game] of Object.entries({ Bowling, Archery, Rickshaw, Golf, Brawl, Kites })) for (const n of [2, 3, 4]) test(`${name} with ${n} players finishes`, () => {
  const seen = {}, secs = [], points = [];
  for (let seed = 1; seed <= 4; seed++) { const m = make(Game, n, seed); secs.push(play(m, e => { if (e) { const k = e.key ?? e.how ?? e.what ?? e.type; seen[k] = (seen[k] ?? 0) + 1; } })); assert.equal(m.state, 'over'); points.push((m.score ?? m.players.map(p => p.points)).join('-')); assert.ok(m.players.every(p => Number.isFinite(p.x + p.z + p.points))); assert.ok(m.board().length && typeof m.summary() === 'string' && m.winners.length); }
  console.log(name, n, 'secs', secs.map(Math.round).join(), points.join(' '), JSON.stringify(seen));
});
const until = (m, state) => { for (let i = 0; i < 3000 && m.state !== state; i++) m.update(1 / 60); m.takeEvents(); };
const run = (m, secs, each = () => {}) => { const seen = []; for (let i = 0; i < secs * 60; i++) { each(i / 60); m.update(1 / 60); seen.push(...m.takeEvents()); } return seen; };
test('bowling: the pocket is best, wide is a gutter, tilting steers the ball, the bomb clears the deck once', () => {
  const bowl = ({ x = 0, steer = 0, kind = 0 }) => { const m = make(Bowling, 2, 3, 2); m.bowler.kind = kind; let n = null, end = 0; for (let s = 0; s < 14 && n === null; s += 1 / 60) { m.aim('p0', m.state === 'aim' ? x : 0, 0, m.state === 'aim' ? 0 : steer); if (m.stateT > 1.2 && m.state === 'aim') m.swing('p0', { kind: 'under', power: 0.6, aim: 0 }); m.update(1 / 60); if (m.state === 'flight' && m.ball.z > -14.5) end = m.ball.x; for (const e of m.takeEvents()) if (e.type === 'pins') n = e.n; } return { n, end, m }; };
  const all = [-0.3, -0.12, 0, 0.12, 0.3].map(x => bowl({ x }).n); console.log('pins by line', all.join(' ')); assert.ok(Math.max(...all) >= 8 && Math.min(...all) >= 3); assert.equal(bowl({ x: 1 }).n, 0);
  assert.ok(bowl({ steer: 0.9 }).end > bowl({}).end + 0.15 && bowl({ steer: -0.9 }).end < bowl({}).end - 0.15);
  const b = bowl({ x: 0.3, kind: 3 }); assert.equal(b.n, 10); assert.equal(b.m.players[0].bombs, 0); b.m.players[0].kind = 0; b.m.bowler = b.m.players[0]; b.m.state = 'aim'; for (let i = 0; i < 4; i++) { b.m.tap('p0'); assert.notEqual(b.m.players[0].kind, 3); }
});
test('archery: tap draws, tap shoots; wind pushes the arrow, aiming off corrects it', () => {
  const shot = fix => { const m = make(Archery, 2, 1, 1); m.end = 3; m.next(); until(m, 'shoot'); /* 48 m */ m.windBase = 5; m.wind = 5; m.angles = p => ({ yaw: fix ? Math.atan2(-m.driftAt(m.now.d), m.now.d) : 0, pitch: Math.atan2(1.45 - 1.62 - m.dropAt(m.now.d), m.now.d) }); m.tap('p0'); assert.notEqual(m.players[0].drawn, null); run(m, 1); m.tap('p0'); return run(m, 1.5).find(e => e.type === 'arrow' && e.id === 'p0').n; };
  assert.ok(shot(true) >= 9); assert.ok(shot(false) < 8);
});
test('auto race: steering, nitro, shoving and chappals all work', () => {
  const m = make(Rickshaw, 2, 5, 2); until(m, 'race'); m.things = []; const [a, b] = m.players; run(m, 1.5, () => m.aim('p0', 0, 0, -0.6)); assert.ok(a.d < -2.5); m.aim('p0', 0, 0, 0);
  a.nitro = 1; const v = a.speed; m.tap('p0'); run(m, 0.8); assert.ok(a.speed > v + 4);
  Object.assign(b, { s: a.s, d: a.d + 1.8, side2: 0, boost: 0 }); a.boost = 0; const d = b.d; m.swing('p0', { kind: 'flat', aim: 1, power: 0.8 }); run(m, 0.4); assert.ok(b.d > d + 1);
  Object.assign(b, { s: a.s + 12, d: a.d, spin: 0, boost: 0 }); a.spin = 0; a.item = 'chappal'; m.swing('p0', { kind: 'over', power: 0.8 }); assert.ok(run(m, 2).some(e => e.type === 'bash' && e.how === 'chappal'));
});
test('golf: every hole can be finished, and a gentle swing goes less far', () => {
  const done = Object.fromEntries(HOLES.map(h => [h.name, 0])); for (let seed = 1; seed <= 5; seed++) { const m = make(Golf, 4, seed, 0, 'long'); play(m, e => { if (e?.type === 'sunk') done[m.hole.name]++; }); } console.log('holed out of 20', JSON.stringify(done)); assert.ok(Object.values(done).every(n => n >= 8));
  const far = power => { const m = make(Golf, 2, 1, 2); until(m, 'play'); const p = m.players[0], z = p.ball.z; m.swing('p0', { kind: 'under', power }); run(m, 0.7); return z - p.ball.z; }; assert.ok(far(0.1) > 0.3 && far(0.4) > far(0.1) * 1.8);
});
test('pillow fight: hits push further as damage grows, a dodge avoids them', () => {
  const hit = ({ hurt = 0, dodge = false }) => { const m = make(Brawl, 2, 1, 2); until(m, 'fight'); const [a, b] = m.players; Object.assign(a, { x: 0, z: 0 }); Object.assign(b, { x: 0, z: -1.2, hurt }); m.dropAt = 1e9; m.swing('p0', { kind: 'flat', power: 0.6 }); if (dodge) { m.aim('p1', 0, 1); m.tap('p1'); } const seen = run(m, 0.6); return { far: Math.hypot(b.x, b.z), whack: seen.some(e => e.type === 'whack') }; };
  assert.ok(hit({ hurt: 100 }).far > hit({}).far + 0.5); assert.equal(hit({}).whack, true); assert.equal(hit({ dodge: true }).whack, false);
});
test('kites: yanking only cuts a string that is crossed', () => {
  const cut = crossed => { const m = make(Kites, 2, 1, 2); until(m, 'fly'); const [a, b] = m.players; a.safe = b.safe = 0; for (const [p, x] of crossed ? [[a, 7], [b, -7]] : [[a, -7], [b, 7]]) { p.wantX = x; p.wantY = 10; p.kite.x = x; p.kite.y = 10; } m.things = []; m.nextThing = 1e9; let n = 0; for (let i = 0; i < 7; i++) { m.swing('p0', { kind: 'under', power: 1 }); n += run(m, 0.6).filter(e => e.type === 'kati').length; } return n; };
  assert.ok(cut(true) >= 1); assert.equal(cut(false), 0);
});
test('ten-pin scoring', () => {
  assert.equal(tenpin([[10], [10], [10, 10, 10]], 3), 90); assert.equal(tenpin([[7, 3], [4, 2]], 5), 20); assert.equal(tenpin([[3, 4], [10], [2, 5]], 5), 31);
});
test('new tricks: Chakri, neat dodge, Agni baan, shield, passenger, golden pin and coins', () => {
  const b = make(Brawl, 2, 1, 2); until(b, 'fight'); const [x, y] = b.players; b.dropAt = 1e9; for (let i = 0; i < 3; i++) { Object.assign(x, { x: 0, z: 0, kx: 0, kz: 0, stun: 0, hitting: null }); Object.assign(y, { x: 0, z: -1.2, y: 0, hurt: 0, kx: 0, kz: 0, stun: 0 }); b.swing('p0', { kind: 'flat', power: 0.6 }); run(b, 0.8); } assert.equal(x.spin, true);
  const a = make(Archery, 2, 1, 2); until(a, 'shoot'); a.swing('p0', { kind: 'under', power: 0.5 }); assert.equal(a.players[0].fire, true); const T = a.players[0].targets[0]; a.windBase = a.wind = 0; a.angles = p => ({ yaw: 0, pitch: Math.atan2(T.y - 1.62 - a.dropAt(a.now.d), a.now.d) }); a.tap('p0'); run(a, 1); a.tap('p0'); const hit = run(a, 1.5).find(e => e.type === 'arrow' && e.id === 'p0'); assert.equal(hit.n, hit.base * 2); assert.equal(a.players[0].agni, 0);
  const r = make(Rickshaw, 2, 5, 2); until(r, 'race'); r.things = []; const [p, q] = r.players; Object.assign(q, { s: p.s + 12, d: p.d, shield: 5 }); p.item = 'chappal'; r.swing('p0', { kind: 'over', power: 0.8 }); assert.ok(run(r, 2).some(e => e.type === 'shielded')); assert.equal(q.spin, 0);
  p.fare = { to: p.s + 5, d: p.d }; p.nitro = 0; assert.ok(run(r, 3).some(e => e.type === 'paid')); assert.ok(p.nitro > 0.5);
  const g = make(Golf, 2, 1, 2); until(g, 'play'); const w = g.players[0]; g.coins = [{ x: w.ball.x, z: w.ball.z - 1, got: false }]; const n = w.points; g.swing('p0', { kind: 'under', power: 0.4 }); run(g, 2); assert.equal(w.points, n + 1);
});
