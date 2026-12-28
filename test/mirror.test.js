import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { dice, Sender, Follower } from '../public/mirror.js';

register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return n(s.startsWith('/') && s.endsWith('.js') ? new URL('../public' + s, ${JSON.stringify(import.meta.url)}).href : s, c); }`));
const { GAMES } = await import('../public/games.js');
const cast = [0, 1, 2, 3].map(i => ({ id: 'p' + i, name: 'P' + i, look: i, bot: true, team: i % 2 }));
const options = seed => ({ teams: [0, 1].map(t => cast.filter(p => p.team === t)), players: cast, length: 'short', level: 'normal', rng: dice(seed) });

for (const g of GAMES) test(`${g.name}: a second computer sees the same match, also when it joins late`, () => {
  const host = g.make(options(7)), out = new Sender(host), a = new Follower(g.make(options(7)));
  let h = 0, b = null, bytes = 0, worst = 0, ticks = 0, events = 0;
  a.take(JSON.parse(JSON.stringify({ h, r: host.rng.s, d: (out.delta(), out.full()) })));
  const shape = m => JSON.stringify({ state: m.state, board: m.board(), anim: m.players.map(p => p.anim?.name) });
  for (let i = 0; i < 60 * 150 && host.state !== 'over'; i++) {
    const dt = 1 / 60; host.update(dt); h += dt; a.step(dt * 1.01); b?.step(dt);
    for (const e of host.takeEvents()) { events++; assert.doesNotThrow(() => JSON.stringify(e), e.type); }
    if (i % 3) continue;
    const msg = JSON.stringify({ h, r: host.rng.s, d: out.delta() }); bytes += msg.length; ticks++; worst = Math.max(worst, msg.length);
    if (i % 2) continue; // messages arrive in bunches
  }
  assert.ok(events > 3);
  // the copy missed those on purpose; a late joiner starts from the whole state and then follows
  out.delta(); b = new Follower(g.make(options(7))); b.take(JSON.parse(JSON.stringify({ h, r: host.rng.s, d: out.full() }))); assert.equal(shape(b.match), shape(host));
  const fresh = g.make(options(9)), send = new Sender(fresh), copy = new Follower(g.make(options(9))); send.delta(); copy.take(JSON.parse(JSON.stringify({ h: 0, r: fresh.rng.s, d: send.full() })));
  let far = 0; const same = i => { assert.equal(shape(copy.match), shape(fresh), `after ${i}`); fresh.players.forEach((p, k) => { const q = copy.match.players[k]; assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.01, `${p.id} after ${i}`); }); };
  for (let i = 0; i < 60 * 40; i++) {
    fresh.update(1 / 60); copy.step(1 / 60); fresh.takeEvents();
    if (i % 4 === 0) { far = Math.max(far, ...fresh.players.map((p, k) => Math.hypot(p.x - copy.match.players[k].x, p.z - copy.match.players[k].z))); copy.take(JSON.parse(JSON.stringify({ h: (i + 1) / 60, r: fresh.rng.s, d: send.delta() }))); same(i); }
  }
  assert.ok(far < 2.5, `players drifted ${far.toFixed(2)} m between messages`);
  assert.ok(bytes / ticks < 6000, `${Math.round(bytes / ticks)} bytes per message on average, ${worst} at most`);
  if (process.env.SHOW) console.log(g.id, Math.round(bytes / ticks), 'avg', worst, 'max', JSON.stringify(out.full()).length, 'full', far.toFixed(2), 'm drift');
});
