import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, solveShot, stepShuttle, COURT, COURTS } from '../public/sim.js';

export function seeded(seed) {
  return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const bots = (a, b) => [a, b].map((n, t) => Array.from({ length: n }, (_, i) => ({ id: `t${t}${i}`, name: `B${t}${i}`, bot: true })));
function play(m, onEvent = () => {}, limit = 3600) {
  for (let s = 0; s < limit && m.state !== 'over'; s += 1 / 30) { m.update(1 / 30); for (const e of m.takeEvents()) onEvent(e); }
  return m;
}

test('solved shots clear the net and land on target', () => {
  for (const [from, to, startDeg] of [
    [{ x: 1, y: 2.5, z: 4 }, { x: -2, z: -4.8 }, -27], [{ x: 0, y: 2.4, z: 6 }, { x: 2, z: -5.8 }, 36],
    [{ x: 0, y: 0.5, z: 1 }, { x: 0.5, z: -1.3 }, 34], [{ x: 2, y: 1, z: 2.4 }, { x: -1, z: -5.5 }, 54]]) {
    const s = { ...from, ...solveShot(from, to, { startDeg }) };
    let net = null;
    while (s.y > 0) net ??= stepShuttle(s);
    assert.equal(net, null);
    assert.ok(Math.hypot(s.x - to.x, s.z - to.z) < 0.35, `landed ${s.x},${s.z} wanted ${to.x},${to.z}`);
  }
});

for (const sport of Object.keys(COURTS)) for (const [a, b] of [[1, 1], [2, 1], [2, 2]]) test(`${sport} ${a} v ${b} finishes with legal play`, () => {
  let rallies = 0, hits = 0;
  const reasons = {}, shots = {};
  for (let seed = 1; seed <= 3; seed++) {
    let prev = null, run = 0;
    const m = new Match({ sport, teams: bots(a, b), target: 11, rng: seeded(seed) });
    play(m, e => {
      if (e.type === 'serve') { prev = null; run = 0; const p = m.player(e.id); assert.equal(p.team, m.serving); }
      if (e.type === 'hit') { hits++; shots[e.shot] = (shots[e.shot] ?? 0) + 1; const t = m.player(e.id).team; run = t === prev ? run + 1 : 1; assert.ok(run <= (COURTS[sport].touches ?? 1), 'too many touches on one side'); prev = t; }
      if (e.type === 'point') { rallies++; reasons[e.reason] = (reasons[e.reason] ?? 0) + 1; }
    });
    assert.equal(m.state, 'over');
    const [hi, lo] = [Math.max(...m.score), Math.min(...m.score)];
    assert.ok(hi >= 11 && (hi - lo >= 2 || hi === m.cap), m.score.join('-'));
  }
  console.log(sport, `${a}v${b}`, 'avg rally', (hits / rallies).toFixed(1), JSON.stringify(reasons), JSON.stringify(shots));
  assert.ok(hits / rallies > 2.5 && hits / rallies < 30);
  assert.ok(Object.keys(shots).length >= 6, 'a variety of shots');
});

test('a well-timed human rallies; swinging constantly is worse', () => {
  const run = (mode, seed) => {
    const teams = [[{ id: 'h', name: 'H' }], bots(1, 1)[1]];
    const m = new Match({ teams, target: 11, rng: seeded(seed) });
    const rng = seeded(seed + 99);
    let clean = 0, hits = 0, at = null;
    for (let s = 0; s < 3600 && m.state !== 'over'; s += 1 / 60) {
      if (m.state === 'serve' && m.server.id === 'h' && m.stateT > 1.2) m.swing('h', { kind: 'under', power: 0.8, aim: 0 });
      if (mode === 'timed' && m.state === 'rally' && at !== null && m.t >= at) { m.swing('h', { kind: rng() < 0.7 ? 'over' : 'under', power: rng(), aim: rng() * 1.6 - 0.8 }); at = null; }
      if (mode === 'spam' && m.state === 'rally') m.swing('h', { kind: 'over', power: 0.45, aim: rng() - 0.5 });
      m.update(1 / 60);
      for (const e of m.takeEvents()) {
        if (e.type === 'turn' && e.id === 'h') at = m.plan.at + 0.07 + (rng() - 0.5) * 0.15;
        if (e.type === 'hit' && e.id === 'h' && !e.shot.includes('serve')) { hits++; clean += e.quality; }
      }
    }
    assert.equal(m.state, 'over');
    return { q: clean / hits, hits, score: m.score[0] - m.score[1] };
  };
  const sum = mode => [1, 2, 3, 4, 5].map(s => run(mode, s)).reduce((a, r) => ({ q: a.q + r.q / 5, score: a.score + r.score }), { q: 0, score: 0 });
  const timed = sum('timed'), spam = sum('spam');
  console.log('timed', timed, 'spam', spam);
  assert.ok(timed.q > 0.8);
  assert.ok(timed.q > spam.q + 0.2);
  assert.ok(timed.score > spam.score + 15);
});

test('doubles service: right court on even scores, only the receiver may return', () => {
  const m = new Match({ teams: bots(2, 2), target: 21, rng: seeded(5) });
  let firstReturn = null, serves = 0;
  play(m, e => {
    if (e.type === 'serve') {
      serves++;
      firstReturn = m.receiver.id;
      assert.equal(m.court, m.score[m.serving] % 2 === 0 ? 1 : -1);
      assert.equal(Math.sign(m.server.toX), m.server.side * m.court);
      assert.equal(Math.sign(m.receiver.toX), -Math.sign(m.server.toX)); // diagonal
    }
    if (e.type === 'hit' && !e.shot.includes('serve') && firstReturn) { assert.equal(e.id, firstReturn); firstReturn = null; }
  });
  assert.ok(serves > 20);
});

test('a lone player defends the singles court, a pair the full width', () => {
  const m = new Match({ teams: bots(2, 1), rng: seeded(1) });
  const between = (COURT.singleW + COURT.halfW) / 2;
  assert.equal(m.isIn(between, 5, 0, false), true);
  assert.equal(m.isIn(between, -5, 1, false), false);
});

test('internet delay is compensated', () => {
  const run = (delay, told) => {
    let q = 0, hits = 0, turns = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const m = new Match({ level: 'pro', teams: [[{ id: 'h', name: 'H' }], bots(1, 1)[1]], rng: seeded(seed) });
      m.setLag('h', told);
      let at = null;
      for (let s = 0; s < 1500 && m.state !== 'over'; s += 1 / 60) {
        if (m.state === 'serve' && m.server.id === 'h' && m.stateT > 1.2) m.swing('h', { kind: 'under', power: 0.8, aim: 0 });
        if (at !== null && s >= at) { m.swing('h', { kind: 'over', power: 0.45, aim: 0 }); at = null; }
        m.update(1 / 60);
        for (const e of m.takeEvents()) {
          if (e.type === 'turn' && e.id === 'h') { at = s + e.inSec + 0.09 + delay; turns++; }
          if (e.type === 'hit' && e.id === 'h' && !e.shot.includes('serve')) { hits++; q += e.quality; }
        }
      }
    }
    return { quality: q / hits, returned: hits / turns };
  };
  const lan = run(0, 0), raw = run(0.12, 0), fixed = run(0.12, 0.12);
  console.log('no delay', lan, '| 120 ms ignored', raw, '| 120 ms compensated', fixed);
  assert.ok(fixed.quality > raw.quality + 0.1 && fixed.returned > raw.returned);
  assert.ok(fixed.returned > lan.returned - 0.12);
});

test('every sport sends the ball where the player aims, for every kind of swing', () => {
  for (const sport of Object.keys(COURTS)) for (const kind of ['over', 'flat', 'under']) for (const power of [0.15, 0.45, 0.95]) {
    const land = {};
    for (const aim of [-1, 0, 1]) {
      const m = new Match({ sport, teams: bots(1, 1), rng: () => 0.5 }), p = m.teams[0][0], c = m.c;
      for (const q of m.players) q.bot = false;
      m.state = 'rally'; m.stats.rally = 4; m.lastHitter = m.teams[1][0]; m.lastShot = 'clear'; m.track = []; m.touches = c.touches ? c.touches - 1 : 0; m.bounces = c.bounce ? 1 : 0; m.landAt = 0;
      Object.assign(p, { x: 0, z: c.home }); Object.assign(m.shuttle, { x: 0.3, y: sport === 'table' ? 1.05 : 2.2, z: c.home - 0.4, vx: 0, vy: -1, vz: 1 });
      m.plan = { id: p.id, at: m.t }; p.swing = { t: m.t + 0.1 * m.level.pace, kind, power, aim };
      m.tryHit(p);
      assert.equal(m.lastHitter, p);
      land[aim] = m.landing.x;
      assert.equal(m.landing.out, false, `${sport} ${m.lastShot} aimed ${aim} went out`);
    }
    assert.ok(land[1] - land[0] > 0.4 * m0(sport) && land[0] - land[-1] > 0.4 * m0(sport), `${sport} ${kind} ${JSON.stringify(land)}`);
  }
});
const m0 = sport => COURTS[sport].singleW;

test('a player who swings down hard on time gets smashes, soon enough and with fair warning', () => {
  for (const sport of ['badminton', 'tennis', 'table']) {
    const m = new Match({ sport, teams: [[{ id: 'h', name: 'H' }], bots(1, 1)[1]], target: 21, rng: seeded(3) });
    let clock = 0, due = null, hits = 0, smashes = 0, longest = 0, worst = 0;
    for (; clock < 900 && m.state !== 'over'; clock += 1 / 60) {
      if (m.state === 'serve' && m.server.id === 'h' && m.stateT > 1.2) m.swing('h', { kind: 'under', power: 0.6, aim: 0 });
      const plan = m.plan; m.update(1 / 60);
      if (due && plan && plan === m.plan && m.t >= plan.at && !due.seen) { due.seen = true; worst = Math.max(worst, Math.abs(clock - due.at)); }
      if (due && clock >= due.at + 0.1) { due = null; m.swing('h', { kind: 'over', power: 0.6, aim: 0.3 }); }
      for (const e of m.takeEvents()) {
        if (e.type === 'turn' && e.id === 'h') { due = { at: clock + e.inSec }; longest = Math.max(longest, e.inSec); }
        if (e.type === 'hit' && e.id === 'h' && !/serve/.test(e.shot)) { hits++; smashes += /smash|kill/.test(e.shot); }
      }
    }
    assert.ok(smashes / hits > (sport === 'badminton' ? 0.5 : 0.2), `${sport}: ${smashes} smashes in ${hits} hits`);
    assert.ok(longest < 3.9, `${sport}: waited ${longest}`);
    assert.ok(worst < 0.06, `${sport}: the cue was ${worst} s off`);
  }
});

test('power-ups are fair: both sides get them, nobody runs dry, matches still end', () => {
  const got = [0, 0], seen = new Set(); let low = 1;
  for (let seed = 1; seed <= 4; seed++) { const m = new Match({ teams: bots(1, 1), rng: seeded(seed), powers: true }), side = id => m.player(id).team; play(m, e => { if (['powered', 'charged'].includes(e.type)) { got[side(e.id)]++; seen.add(e.type); } low = Math.min(low, ...m.players.map(p => p.stam)); }); assert.equal(m.state, 'over'); assert.ok(m.players.every(p => p.stam >= 0 && p.stam <= 1 && p.energy >= 0 && p.energy <= 1)); }
  assert.ok(seen.has('powered') && seen.has('charged')); assert.ok(Math.min(...got) > 0.25 * Math.max(...got), `${got}`); assert.ok(low < 0.9, 'running costs stamina');
});
test('a short press sets off a charged ability, once', () => {
  const m = new Match({ teams: [[{ id: 'a', name: 'A' }], bots(1, 1)[1]], rng: seeded(3), powers: true }), p = m.player('a'); p.energy = 1; p.ability = 'reach'; m.hold('a', true); m.update(1 / 30); m.hold('a', false); assert.equal(p.ability, null); assert.equal(p.energy, 0); assert.ok(p.fx.reach); m.hold('a', true); m.hold('a', false); assert.equal(p.ability, null);
});

test('backhands: chosen by where the ball comes, or by the player, and every stroke has one', () => {
  for (const sport of ['badminton', 'table', 'tennis']) {
    const count = { fore: 0, back: 0 }; for (let seed = 1; seed <= 3; seed++) play(new Match({ sport, teams: bots(1, 1), target: 7, rng: seeded(seed) }), e => { if (e.type === 'hit' && e.hand) { count[e.hand]++; assert.equal(e.hand === 'back', e.shot.startsWith('backhand'), e.shot); } });
    assert.ok(count.back > 0.2 * (count.back + count.fore), `${sport} ${JSON.stringify(count)}`); assert.ok(count.fore > count.back * 0.7, `${sport} ${JSON.stringify(count)}`);
    const m = new Match({ sport, teams: [[{ id: 'h', name: 'H' }], bots(1, 1)[1]], target: 7, rng: seeded(4) }); let asked = 0, got = 0, want = null, due = null; // the racket held out to one side decides
    for (let s = 0; s < 400 && m.state !== 'over'; s += 1 / 60) {
      if (m.state === 'serve' && m.server.id === 'h' && m.stateT > 1.2) m.swing('h', { kind: 'under', power: 0.6, aim: 0 });
      if (due && m.t >= due) { due = null; m.swing('h', { kind: 'flat', power: 0.5, aim: 0 }); }
      m.update(1 / 60); for (const e of m.takeEvents()) { if (e.type === 'turn' && e.id === 'h') { want = e.hand === 'back' ? 'fore' : 'back'; due = m.plan.at + 0.07; if (!m.side('h', want)) want = null; } if (e.type === 'hit' && e.id === 'h' && e.hand && want) { asked++; got += e.hand === want; want = null; } }
    }
    assert.ok(asked > 5 && got === asked, `${sport}: ${got} of ${asked}`);
  }
});
