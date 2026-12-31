import test from 'node:test';
import assert from 'node:assert/strict';
import { Bowling, tenpin } from '../public/bowling.js';
import { Archery } from '../public/archery.js';
import { Rickshaw } from '../public/race.js';
import { Golf, HOLES } from '../public/golf.js';
import { Fruit, LANE } from '../public/fruit.js';
import { Rope, PIT } from '../public/rope.js';
const seeded = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const people = (n, human = 0) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, bot: i >= human }));
const make = (Game, n, seed, human = 0, length = 'normal') => { const players = people(n, human); return new Game({ players, teams: [players.filter((_, i) => i % 2 === 0), players.filter((_, i) => i % 2)], rng: seeded(seed), length }); };
const play = (m, each = () => {}, limit = 1500) => { let s = 0; for (; s < limit && m.state !== 'over'; s += 1 / 60) { each(null, s); m.update(1 / 60); for (const e of m.takeEvents()) each(e, s); } return s; };

for (const [name, Game] of Object.entries({ Bowling, Archery, Rickshaw, Golf, Fruit, Rope })) for (const n of [2, 3, 4]) test(`${name} with ${n} players finishes`, () => {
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
/** A fruit game with one wave of the wanted shape hanging in the air in front of the first player. */
const hang = shape => { const m = make(Fruit, 2, 3, 2); until(m, 'slice'); m.things = []; m.waveAt = 1e9; m.hapusAt = 1e9; m.deck = [shape]; m.throwWave(); run(m, 1.25); return m; };
const cut = (m, s) => { m.swing('p0', { aim: 0, power: 0.4, ...s }); return run(m, 0.05); };
test('fruit: the direction of the swing is the direction of the cut', () => {
  const n = (shape, kind) => cut(hang(shape), { kind }).find(e => e.type === 'slice')?.count ?? 0;
  assert.equal(n('row', 'flat'), 3); assert.equal(n('row', 'over'), 1); assert.equal(n('stack', 'over'), 3); assert.equal(n('stack', 'under'), 3); assert.equal(n('stack', 'flat'), 1);
  const same = hang('row'); assert.equal(same.things.filter(o => o.lane === 0).map(o => o.kind).join(), same.things.filter(o => o.lane === 1).map(o => o.kind).join()); // the same fruit for everyone
});
test('fruit: bombs hurt only the wrong cut, and doing nothing when there are only bombs is right', () => {
  const bang = (shape, kind) => { const m = hang(shape); m.players[0].points = 20; const e = cut(m, { kind }); return [e.some(x => x.type === 'sutli'), e.some(x => x.type === 'slice')]; };
  assert.deepEqual(bang('rowbomb', 'flat'), [false, true]); assert.deepEqual(bang('stackbomb', 'over'), [false, true]); assert.equal(bang('stackbomb', 'flat')[0], true); assert.equal(bang('bombs', 'over')[0], true);
  const m = hang('bombs'); m.players[0].points = 20; m.players[0].chain = 3; run(m, 2); assert.equal(m.players[0].points, 20); assert.equal(m.players[0].chain, 3);
});
test('fruit: a coconut takes one hard swing or two soft ones, a late phone still counts, juice brings the storm', () => {
  assert.ok(cut(hang('big'), { kind: 'over', power: 0.8 }).some(e => e.type === 'slice')); const m = hang('big'); assert.ok(cut(m, { kind: 'over', power: 0.3 }).some(e => e.type === 'nick')); run(m, 0.2); assert.ok(cut(m, { kind: 'over', power: 0.3 }).some(e => e.type === 'slice'));
  const l = hang('row'); run(l, 0.2); assert.equal(cut(l, { kind: 'flat', ago: 200 }).find(e => e.type === 'slice').sweet, true);
  const j = hang('row'), p = j.players[0]; j.tap('p0'); assert.equal(p.fever, 0); p.juice = 1; j.tap('p0'); assert.ok(p.fever > 0); const before = j.things.length; run(j, 1); assert.ok(j.things.filter(o => o.lane === 0).length > 2, `${before}`);
  for (const o of j.things) assert.ok(Math.abs(j.where(o, o.top).x - j.players[o.lane].x) < LANE.gap / 2 + 0.2); // nobody's fruit hangs in front of someone else
});
const tug = () => { const m = make(Rope, 2, 4, 2); until(m, 'pull'); m.orbAt = 1e9; const beat = (kind = 'pull', at = 0.8) => { m.beats = [{ n: (m.beats.at(-1)?.n ?? 0) + 1, at: m.t + at, kind, rung: true, told: true }]; for (let i = 1; i < 4; i++) m.beats.push({ n: m.beats[0].n + i, at: m.t + at + 5 * i, kind: 'pull', rung: true, told: true }); }; return { m, beat, a: m.players[0], b: m.players[1] }; };
const pull = (o, off, id = 'p0', kind) => { o.beat(kind); run(o.m, 0.8 + off); o.m.swing(id, { kind: 'under', power: 0.6 }); return run(o.m, 0.05).filter(e => e.id === id).map(e => e.grade ?? e.type); };
test('tug of war: pulling on the beat moves the knot, off the beat does not, a red hand trips you', () => {
  const g = tug(); assert.deepEqual(pull(g, 0), ['perfect']); run(g.m, 0.4); assert.ok(g.m.lead(g.a) > 0.2 && g.m.lead(g.b) < -0.2); assert.deepEqual(pull(tug(), 0.2), ['good']); assert.deepEqual(pull(tug(), -0.6), ['offbeat']); const f = tug(); assert.deepEqual(pull(f, 0, 'p0', 'stop'), ['foul']); assert.ok(f.a.trip > 0); run(f.m, 0.4); assert.ok(f.m.lead(f.a) < 0);
  const far = dug => { const t = tug(); if (dug) t.m.hold('p1', true); pull(t, 0); run(t.m, 0.6); return t.m.lead(t.a); }; assert.ok(far(true) < far(false) * 0.7); // heels dug in
  const l = tug(); l.beat(); run(l.m, 1); l.m.swing('p0', { kind: 'flat', power: 0.6, ago: 200 }); assert.equal(run(l.m, 0.05).find(e => e.type === 'heave').grade, 'perfect'); // a slow phone is not punished
});
test('tug of war: a quick tap makes the puller fall, holding does not, and being dragged in ends the round', () => {
  const trick = secs => { const t = tug(); t.beat(); run(t.m, 0.75 - secs); t.m.hold('p1', true); run(t.m, secs); t.m.hold('p1', false); run(t.m, 0.05); t.m.swing('p0', { kind: 'under', power: 0.6 }); return run(t.m, 0.05).some(e => e.type === 'tricked'); }; assert.equal(trick(0.1), true); assert.equal(trick(0.5), false);
  const t = tug(); Object.assign(t.m.knot, { x: t.a.dx * (PIT.slide + 0.1), z: 0 }); const e = run(t.m, 0.1); assert.deepEqual([e.find(x => x.type === 'mud')?.id, e.find(x => x.type === 'champ')?.id], ['p1', 'p0']); assert.ok(t.a.points > t.b.points);
});
test('ten-pin scoring', () => {
  assert.equal(tenpin([[10], [10], [10, 10, 10]], 3), 90); assert.equal(tenpin([[7, 3], [4, 2]], 5), 20); assert.equal(tenpin([[3, 4], [10], [2, 5]], 5), 31);
});
test('new tricks: Agni baan, shield, passenger, golden pin and coins', () => {
  const a = make(Archery, 2, 1, 2); until(a, 'shoot'); a.swing('p0', { kind: 'under', power: 0.5 }); assert.equal(a.players[0].fire, true); const T = a.players[0].targets[0]; a.windBase = a.wind = 0; a.angles = p => ({ yaw: 0, pitch: Math.atan2(T.y - 1.62 - a.dropAt(a.now.d), a.now.d) }); a.tap('p0'); run(a, 1); a.tap('p0'); const hit = run(a, 1.5).find(e => e.type === 'arrow' && e.id === 'p0'); assert.equal(hit.n, hit.base * 2); assert.equal(a.players[0].agni, 0);
  const r = make(Rickshaw, 2, 5, 2); until(r, 'race'); r.things = []; const [p, q] = r.players; Object.assign(q, { s: p.s + 12, d: p.d, shield: 5 }); p.item = 'chappal'; r.swing('p0', { kind: 'over', power: 0.8 }); assert.ok(run(r, 2).some(e => e.type === 'shielded')); assert.equal(q.spin, 0);
  p.fare = { to: p.s + 5, d: p.d }; p.nitro = 0; assert.ok(run(r, 3).some(e => e.type === 'paid')); assert.ok(p.nitro > 0.5);
  const g = make(Golf, 2, 1, 2); until(g, 'play'); const w = g.players[0]; g.coins = [{ x: w.ball.x, z: w.ball.z - 1, got: false }]; const n = w.points; g.swing('p0', { kind: 'under', power: 0.4 }); run(g, 2); assert.equal(w.points, n + 1);
});
