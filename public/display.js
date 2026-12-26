import { Match } from '/sim.js';
import { Stage, colorOf, TEAM_COLORS } from '/scene.js';
import { unlockAudio, setMuted, sound } from '/audio.js';

const $ = id => document.getElementById(id);
const stage = new Stage($('view'));
const SIDES = ['Red', 'Blue'];
let ws, room = null, players = [], match = null, paused = null, muted = false, botCount = 0;
// players: { id, name, bot, online, team }  (two per side at most)

/* ---------- server link ---------- */
const store = { get: () => { try { return JSON.parse(sessionStorage.getItem('room')) || {}; } catch { return {}; } }, set: v => { try { sessionStorage.setItem('room', JSON.stringify(v)); } catch { /* fine */ } } };
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { $('offline').hidden = true; const s = store.get(); ws.send(JSON.stringify({ t: 'display', room: s.code, key: s.key })); };
  ws.onmessage = e => receive(JSON.parse(e.data));
  ws.onclose = e => {
    $('offline').hidden = false;
    if (e.code === 4001) { $('offline').textContent = 'This game is open in another tab.'; return; }
    setTimeout(connect, 1500);
  };
}
const tell = (id, m) => { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'to', id, m })); };

function receive(msg) {
  if (msg.t === 'room') {
    room = msg; store.set({ code: msg.code, key: msg.key });
    $('net').replaceChildren(...msg.bases.map((b, i) => new Option(b.label, i)));
    $('netRow').hidden = msg.bases.length < 2;
    $('note').hidden = msg.hosted;
    showCode();
    const known = new Set(msg.phones.map(p => p.id));
    for (const p of players.filter(p => !p.bot && !known.has(p.id))) gone(p.id);
    for (const p of msg.phones) { join(p.id, p.name); if (!p.online) drop(p.id); }
  } else if (msg.t === 'join') join(msg.id, msg.name);
  else if (msg.t === 'drop') drop(msg.id);
  else if (msg.t === 'gone') gone(msg.id);
  else if (msg.t === 'm') fromPhone(msg.id, msg.m);
}
function showCode() {
  const i = +$('net').value || 0;
  $('qr').src = `/qr.svg?room=${room.code}&net=${i}`;
  $('link').textContent = `${room.bases[i].base}/play?room=${room.code}`;
}

/* ---------- players ---------- */
const team = t => players.filter(p => p.team === t);
const inMatch = id => match?.player(id);
function join(id, name) {
  let p = players.find(p => p.id === id);
  if (p) { p.online = true; p.name = name; }
  else {
    if (players.length >= 4) { // a person takes a computer's seat
      const bot = !match && players.findLast(p => p.bot);
      if (bot) players = players.filter(p => p !== bot);
    }
    p = { id, name, bot: false, online: true, team: team(0).length <= team(1).length ? 0 : 1 };
    players.push(p);
  }
  if (paused?.id === id) resume();
  refresh();
}
function drop(id) {
  const p = players.find(p => p.id === id); if (!p) return;
  p.online = false;
  if (inMatch(id) && !inMatch(id).bot && match.state !== 'over' && !paused) pause(p);
  refresh();
}
function gone(id) {
  if (inMatch(id) && match.state !== 'over') return drop(id); // the seat waits for a decision
  players = players.filter(p => p.id !== id);
  refresh();
}
function pause(p) {
  paused = p;
  overlay(`${p.name} lost connection`, 'The match continues when their phone reconnects.', 'Let the computer play', () => {
    const q = inMatch(p.id); q.bot = true; q.botAt = null;
    if (match.plan?.id === q.id) q.botAt = match.plan.at;
    resume();
  }, 'End match', toLobby);
}
function resume() {
  paused = null; $('overlay').hidden = true;
  const other = players.find(p => !p.bot && !p.online && inMatch(p.id) && !inMatch(p.id).bot);
  if (other && match.state !== 'over') pause(other);
  refresh();
}

function refresh() {
  for (const t of [0, 1]) {
    const rows = team(t).map(p => {
      const li = document.createElement('li'); li.className = p.online ? '' : 'off';
      const who = document.createElement('div'); who.className = 'who';
      const b = document.createElement('b'), s = document.createElement('small');
      b.textContent = p.name; s.textContent = p.bot ? 'Computer' : !p.online ? 'Reconnecting…' : p.ready ? (p.touch ? 'Playing with swipes' : 'Racket ready') : 'Getting ready';
      who.append(b, s);
      const sw = document.createElement('button'); sw.textContent = 'Switch side'; sw.disabled = team(1 - t).length >= 2; sw.onclick = () => { p.team = 1 - t; refresh(); };
      li.append(who, sw);
      if (p.bot || !p.online) { const x = document.createElement('button'); x.textContent = 'Remove'; x.onclick = () => { players = players.filter(q => q !== p); refresh(); }; li.append(x); }
      return li;
    });
    while (rows.length < 2) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = rows.length ? 'Optional partner' : 'Waiting for a player'; rows.push(li); }
    $('team' + t).replaceChildren(...rows);
  }
  const n = [team(0).length, team(1).length], ok = canStart();
  $('start').disabled = !ok;
  $('addBot').disabled = players.length >= 4;
  $('need').textContent = !players.length ? 'Scan the code with 2, 3 or 4 phones.' : !n[0] || !n[1] ? 'Each side needs a player. Add another phone or a computer player.'
    : !ok ? `Waiting for ${players.filter(p => !p.bot && !(p.online && p.ready)).map(p => p.name).join(', ')}.` : n[0] + n[1] === 3 ? '2 against 1. The solo player defends a narrower court and moves a little faster than a pair.' : n[0] === 2 ? 'Doubles, 2 against 2.' : 'Singles, 1 against 1.';
  sendStates();
}
const canStart = () => team(0).length > 0 && team(1).length > 0 && players.every(p => p.bot || (p.online && p.ready));
function sendStates() {
  const people = players.filter(p => !p.bot && p.online);
  for (const p of people) {
    const q = inMatch(p.id), live = match && match.state !== 'over', over = match?.state === 'over';
    tell(p.id, {
      t: 'state', name: p.name, screen: over && q ? 'over' : live ? (q ? (paused ? 'paused' : 'play') : 'wait') : 'lobby',
      color: ['#b93a28', '#1f65b8'][q ? q.team : p.team],
      score: match && q ? [match.score[q.team], match.score[1 - q.team]] : null,
      won: over && q ? match.winner === q.team : false,
      serving: !!live && match.state === 'serve' && match.server.id === p.id,
      canStart: !live && canStart(),
      need: canStart() ? '' : $('need').textContent,
    });
  }
}
function fromPhone(id, m) {
  const p = players.find(p => p.id === id); if (!p) return;
  if (m.t === 'pong') { // round trip; the fastest of the last few is the steadiest estimate
    p.trips = [...(p.trips ?? []), performance.now() - m.n].slice(-6);
    p.lag = Math.min(...p.trips) / 2000;
    match?.setLag(id, p.lag);
  } else if (m.t === 'ready') { p.ready = true; p.touch = !!m.touch; refresh(); }
  else if (m.t === 'swing') { if (match && !paused && inMatch(id) && !inMatch(id).bot) match.swing(id, m); }
  else if (m.t === 'pose') { const ok = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite); if (ok(m.s) && ok(m.n)) stage.pose(id, m.s, m.n); }
  else if (m.t === 'start' && canStart()) { if (!match) begin(); else if (match.state === 'over') again(); }
}

/* ---------- match ---------- */
function begin() {
  if (!canStart()) return;
  match = new Match({ teams: [team(0), team(1)], target: +$('target').value, level: $('level').value });
  for (const p of players) if (!p.bot) match.setLag(p.id, p.lag);
  paused = null;
  stage.setMatch(match);
  const view = $('viewMode').value, people = t => team(t).some(p => !p.bot);
  stage.split = view === 'split' || (view === 'auto' && people(0) && people(1));
  $('hud').classList.toggle('split', stage.split);
  $('lobby').hidden = $('overlay').hidden = true; $('hud').hidden = false; $('speed').textContent = '';
  for (const t of [0, 1]) $('names' + t).textContent = team(t).map(p => p.name).join(' & ');
  sound('whistle');
  board(); refresh();
}
function again() {
  if (players.length === 3) { // take turns being the solo player
    const pair = team(0).length === 2 ? 0 : 1, solo = team(1 - pair)[0], next = team(pair)[0];
    next.team = 1 - pair; solo.team = pair;
    players = [...players.filter(p => p !== solo), solo];
  }
  begin();
  if (!match || match.state === 'over') toLobby();
}
function toLobby() {
  match = null; paused = null; stage.setMatch(null); stage.split = false;
  players = players.filter(p => p.bot || p.online);
  $('overlay').hidden = $('hud').hidden = true; $('lobby').hidden = false;
  refresh();
}
function overlay(title, text, main, onMain, alt, onAlt) {
  $('ovTitle').textContent = title; $('ovText').textContent = text;
  $('ovMain').textContent = main; $('ovMain').onclick = onMain; $('ovAlt').textContent = alt; $('ovAlt').onclick = onAlt;
  $('overlay').hidden = false; $('ovMain').focus();
}
function board() {
  for (const t of [0, 1]) { $('s' + t).textContent = match.score[t]; $('s' + t).parentElement.classList.toggle('serving', match.serving === t); }
}
let callTimer;
function call(text, ms = 1500, color = '') { $('call').textContent = text; $('call').style.color = color; $('call').classList.add('on'); clearTimeout(callTimer); callTimer = setTimeout(() => $('call').classList.remove('on'), ms); }

const REASON = { winner: 'Winner!', ace: 'Ace!', out: 'Out', net: 'Into the net' };
function onEvent(e) {
  stage.event(e);
  const person = id => { const p = inMatch(id); return p && !p.bot; };
  if (e.type === 'serve') { board(); call(`${match.server.name} to serve`, 1400, colorOf(match.server)); sendStates(); }
  else if (e.type === 'swing') sound('swish');
  else if (e.type === 'turn') { if (person(e.id)) tell(e.id, { t: 'cue', k: 'turn', inSec: e.inSec - (players.find(p => p.id === e.id)?.lag ?? 0) }); }
  else if (e.type === 'hit') {
    sound(e.shot === 'smash' ? 'smash' : 'hit');
    $('speed').textContent = `${e.shot[0].toUpperCase()}${e.shot.slice(1)}, ${e.kmh} km/h`;
    if (e.shot === 'smash') call('Smash!', 600);
    if (person(e.id)) { if (e.shot.includes('serve')) sendStates(); tell(e.id, { t: 'cue', k: 'hit', shot: e.shot, kmh: e.kmh, quality: e.quality }); }
  } else if (e.type === 'miss') { if (person(e.id)) tell(e.id, { t: 'cue', k: 'miss' }); }
  else if (e.type === 'net') sound('net');
  else if (e.type === 'land') sound('land');
  else if (e.type === 'point') {
    board(); sound('cheer'); sendStates();
    call(`${REASON[e.reason]}\u2002Point ${SIDES[e.team]}`, 1900, TEAM_COLORS[e.team]);
    for (const p of match.players) if (!p.bot) tell(p.id, { t: 'cue', k: 'point', won: p.team === e.team });
  } else if (e.type === 'over') {
    sound('win'); sound('cheer');
    const s = match.stats, names = match.teams[e.team].map(p => p.name).join(' & ');
    const fast = s.fastest ? `\nFastest smash: ${s.fastestBy}, ${s.fastest} km/h` : '';
    overlay(`${names} ${match.teams[e.team].length > 1 ? 'win' : 'wins'} ${Math.max(...match.score)}–${Math.min(...match.score)}`,
      `Longest rally: ${s.longest} shots${fast}${players.length === 3 ? '\nNext match, someone else plays solo.' : ''}`, 'Play again', again, 'Back to lobby', toLobby);
    refresh();
  }
}

/* ---------- controls ---------- */
setInterval(() => { for (const p of players) if (!p.bot && p.online) tell(p.id, { t: 'ping', n: performance.now() }); }, 2000);
$('net').onchange = showCode;
$('start').onclick = begin;
$('addBot').onclick = () => {
  if (players.length >= 4) return;
  const names = ['Asha', 'Bo', 'Cleo', 'Dev'].filter(n => !players.some(p => p.bot && p.name === n));
  players.push({ id: 'bot' + ++botCount, name: names[0], bot: true, online: true, team: team(0).length <= team(1).length ? 0 : 1 });
  refresh();
};
$('quit').onclick = toLobby;
$('sound').onclick = () => { muted = !muted; setMuted(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
addEventListener('pointerdown', () => { unlockAudio(); setMuted(muted); });
addEventListener('keydown', unlockAudio);

let last = performance.now();
function step(dt) {
  if (match && !paused) { match.update(dt); for (const e of match.takeEvents()) onEvent(e); }
  stage.frame(paused ? 0 : dt);
}
function loop(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
window.badminton = { get match() { return match; }, get players() { return players; }, stage, step }; // for tests and debugging
refresh(); connect();
