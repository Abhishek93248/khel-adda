import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';

const PORT = 4100 + Math.floor(Math.random() * 300), TLS = PORT + 400;
let child;
before(async () => {
  child = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT, HTTPS_PORT: TLS, PUBLIC_URL: '' } });
  await new Promise((ok, no) => { child.stdout.on('data', d => String(d).includes('Big screen') && ok()); child.on('exit', no); child.stderr.on('data', d => console.error(String(d))); });
});
after(() => child.kill());

function client(hello, { tls = false, origin } = {}) {
  const ws = new WebSocket(`${tls ? 'wss' : 'ws'}://localhost:${tls ? TLS : PORT}/ws`, { rejectUnauthorized: false, origin });
  const got = [], waits = [];
  ws.on('message', d => { got.push(JSON.parse(d)); for (const w of [...waits]) w(); });
  ws.on('error', () => {});
  ws.on('open', () => ws.send(JSON.stringify(hello)));
  const next = pred => new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error('timed out; got ' + JSON.stringify(got))), 7000);
    const check = () => { const i = got.findIndex(pred); if (i >= 0) { clearTimeout(timer); waits.splice(waits.indexOf(check), 1); ok(got.splice(i, 1)[0]); } };
    waits.push(check); check();
  });
  return { ws, next, send: m => ws.send(JSON.stringify(m)) };
}
const token = n => String(n).padStart(32, 'a');
const poll = body => fetch(`http://localhost:${PORT}/api/poll`, { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());

test('four phones join over https and messages pass both ways; a fifth is refused', async () => {
  const d = client({ t: 'display' }), room = await d.next(m => m.t === 'room');
  assert.match(room.bases[0].base, /^https:/);
  const phones = [];
  for (let i = 0; i < 4; i++) { const p = client({ t: 'hello', room: room.code, token: token(i), name: `<b>P${i}` }, { tls: true }); p.id = (await p.next(m => m.t === 'ok')).id; phones.push(p); }
  assert.equal((await d.next(m => m.t === 'join' && m.id === phones[2].id)).name, 'bP2');
  const extra = client({ t: 'hello', room: room.code, token: token(9), name: 'late' });
  assert.match((await extra.next(m => m.t === 'err')).why, /4 phones/);
  phones[1].send({ t: 'm', m: { t: 'swing', power: 0.5 } });
  assert.deepEqual(await d.next(m => m.t === 'm'), { t: 'm', id: phones[1].id, m: { t: 'swing', power: 0.5 } });
  d.send({ t: 'to', id: phones[3].id, m: { t: 'cue', k: 'hit' } });
  assert.equal((await phones[3].next(m => m.t === 'cue')).k, 'hit');
  phones[0].ws.close();
  assert.equal((await d.next(m => m.t === 'drop')).id, phones[0].id);
  const back = client({ t: 'hello', room: room.code, token: token(0), name: 'P0' });
  assert.equal((await back.next(m => m.t === 'ok')).id, phones[0].id, 'same seat after reconnecting');
  for (const c of [d, ...phones, back]) c.ws.close();
});

test('polling phones work and time out when they stop', async () => {
  const d = client({ t: 'display' }), { code, key } = await d.next(m => m.t === 'room');
  const me = { room: code, token: token(5), name: 'Poll' };
  const [ok] = await poll({ ...me, hello: true });
  assert.equal(ok.t, 'ok');
  await poll({ ...me, out: [{ t: 'm', m: { t: 'ready' } }] });
  assert.equal((await d.next(m => m.t === 'm')).m.t, 'ready');
  d.send({ t: 'to', id: ok.id, m: { t: 'state' } });
  await new Promise(r => setTimeout(r, 100));
  assert.deepEqual(await poll(me), [{ t: 'state' }]);
  assert.equal((await d.next(m => m.t === 'drop')).id, ok.id);
  d.ws.close();
  const again = client({ t: 'display', room: code, key });
  assert.equal((await again.next(m => m.t === 'room')).code, code, 'a refreshed big screen keeps its room');
  again.ws.close();
});

test('bad requests are refused', async () => {
  const lost = client({ t: 'hello', room: 'ZZZZ', token: token(1) });
  assert.match((await lost.next(m => m.t === 'err')).why, /no longer running/);
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/vendor/../package.json', '/.cert/cert.json', '/qr.svg?room=NOPE'])
    assert.equal((await fetch(`http://localhost:${PORT}${p}`)).status, 404, p);
  assert.equal((await fetch(`http://localhost:${PORT}/api/poll`, { method: 'POST', body: '{bad' })).status, 400);
  const foreign = client({ t: 'display' }, { origin: 'https://evil.example' });
  await new Promise(r => foreign.ws.on('close', r));
});

test('hosted mode: no certificate server, public address in the code, rooms survive a restart', async () => {
  const port = PORT + 800, env = { ...process.env, PORT: port, HTTPS_PORT: TLS, PUBLIC_URL: '', RENDER_EXTERNAL_URL: 'https://game.example.com' };
  const boot = async () => {
    const c = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env });
    await new Promise((ok, no) => { c.stdout.on('data', d => String(d).includes('Big screen') && ok()); c.on('exit', () => no(new Error('server exited'))); });
    return c;
  };
  const open = hello => new Promise((ok, no) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`, { origin: 'https://game.example.com' });
    ws.on('open', () => ws.send(JSON.stringify(hello))); ws.on('error', no);
    ws.on('message', d => ok({ ws, msg: JSON.parse(d) }));
  });
  let c = await boot(); // TLS port is already taken by the other server, so this also proves it is not used
  try {
    assert.equal(await (await fetch(`http://localhost:${port}/healthz`)).text(), 'ok');
    const a = await open({ t: 'display' });
    assert.equal(a.msg.hosted, true);
    assert.deepEqual(a.msg.bases.map(b => b.base), ['https://game.example.com']);
    const id = (await open({ t: 'hello', room: a.msg.code, token: token(3), name: 'A' })).msg.id;
    c.kill(); await new Promise(r => c.on('exit', r));
    c = await boot();
    assert.equal((await open({ t: 'hello', room: a.msg.code, token: token(3) })).msg.gone, true);
    assert.equal((await open({ t: 'display', room: a.msg.code, key: a.msg.key })).msg.code, a.msg.code);
    assert.equal((await open({ t: 'hello', room: a.msg.code, token: token(3), name: 'A' })).msg.id, id);
  } finally { c.kill(); }
});

test('many laptops: viewers follow the host, may act, and one takes over when the host leaves', async () => {
  const host = client({ t: 'display', sid: 'aaaaaaaa' }), room = await host.next(m => m.t === 'room'); assert.equal(room.role, 'host');
  const view = client({ t: 'display', room: room.code, watch: true, sid: 'bbbbbbbb' }), seen = await view.next(m => m.t === 'room'); assert.equal(seen.role, 'viewer'); assert.equal(seen.code, room.code); assert.equal(seen.key, undefined, 'a viewer does not get the key');
  assert.equal((await host.next(m => m.t === 'screens' && m.screens.length === 2)).fresh, 'bbbbbbbb');
  const p = client({ t: 'hello', room: room.code, token: token(3), name: 'P', screen: 'bbbbbbbb' }); await p.next(m => m.t === 'ok'); assert.equal((await host.next(m => m.t === 'join')).screen, 'bbbbbbbb');
  view.send({ t: 'act', a: ['game', 'golf'] }); assert.deepEqual((await host.next(m => m.t === 'act')).a, ['game', 'golf']);
  view.send({ t: 'see', m: { t: 'fake' } }); host.send({ t: 'see', m: { t: 'look', n: 1 } }); assert.equal((await view.next(m => m.t === 'look' || m.t === 'fake')).n, 1);
  host.ws.close(); const now = await view.next(m => m.t === 'room'); assert.equal(now.role, 'host'); assert.equal(now.phones.length, 1);
  view.send({ t: 'all', m: { t: 'state' } }); await p.next(m => m.t === 'state');
  const none = client({ t: 'display', room: 'ZZZZ', watch: true }); assert.equal((await none.next(m => m.t === 'none')).t, 'none');
  assert.equal((await fetch(`http://localhost:${PORT}/voice/join-0.mp3`)).headers.get('content-type'), 'audio/mpeg'); for (const c of [view, p, none]) c.ws.close();
});
