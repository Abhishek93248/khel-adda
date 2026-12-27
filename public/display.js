import { GAMES, LINES } from '/games.js';
import { Stage, colorOf, TEAM_COLORS } from '/scene.js';
import { unlockAudio, setMuted, sound, soundReady, music, motor } from '/audio.js';
import { LESSONS, Trial, aimFrom } from '/learn.js';
import { gesture } from '/gesture.js';
import { swell } from '/solo.js';

const $ = id => document.getElementById(id);
const stage = new Stage($('view'));
const SIDES = ['Red', 'Blue'];
const SOLO_INK = ['#b3301f', '#1f65b8', '#95600a', '#1f7350']; // phone backgrounds, dark enough for white text
const BOTS = [['Sharma Ji', 2], ['Pinky', 1], ['Bittu', 3], ['Chotu', 5]];
let ws, room = null, players = [], match = null, demo = null, paused = null, muted = false, voice = true, tune = true, botCount = 0, lesson = null;
let game = GAMES.find(g => g.id === localStorage.getItem('game')) ?? GAMES[0];
// players: { id, name, bot, online, team, look, wins }  (two per side at most)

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
const smaller = () => team(0).length <= team(1).length ? 0 : 1;
const freeLook = () => [0, 4, 7, 6, 1, 2, 3, 5].find(l => !players.some(p => p.look === l)) ?? 0;
function join(id, name) {
  let p = players.find(p => p.id === id);
  if (p) { p.online = true; p.name = name; }
  else {
    if (players.length >= 4) { // a person takes a computer's seat
      const bot = !match && players.findLast(p => p.bot);
      if (bot) players = players.filter(p => p !== bot);
    }
    p = { id, name, bot: false, online: true, wins: 0, look: freeLook(), team: smaller() };
    players.push(p);
  }
  if (paused?.id === id) resume();
  refresh(); if (!match) showDemo();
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
  $('teams').classList.toggle('solo', !game.teams);
  for (const b of $('games').children) b.setAttribute('aria-pressed', b.dataset.id === game.id);
  $('viewRow').hidden = !game.rally && game.id !== 'rickshaw';
  const card = p => {
    const li = document.createElement('li'); li.className = p.online ? '' : 'off';
    const who = document.createElement('div'); who.className = 'who';
    const b = document.createElement('b'), s = document.createElement('small');
    b.textContent = p.name; s.textContent = (p.bot ? 'Computer' : !p.online ? 'Reconnecting…' : p.ready ? (p.touch ? 'Playing with swipes' : 'Ready') : 'Getting ready') + (p.wins ? `, ${p.wins} ${p.wins === 1 ? 'win' : 'wins'}` : '');
    who.append(b, s); li.append(who);
    const button = (text, onclick, disabled = false) => { const x = document.createElement('button'); Object.assign(x, { textContent: text, onclick, disabled }); li.append(x); };
    button('Look', () => changeLook(p));
    if (game.teams) button('Switch side', () => { p.team = 1 - p.team; refresh(); showDemo(); }, team(1 - p.team).length >= 2);
    if (p.bot || !p.online) button('Remove', () => { players = players.filter(q => q !== p); refresh(); showDemo(); });
    return li;
  };
  for (const t of [0, 1]) {
    const rows = (game.teams ? team(t) : players.filter((_, i) => i % 2 === t)).map(card);
    while (rows.length < 2) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = game.teams && rows.length ? 'Optional partner' : 'Free place'; rows.push(li); }
    $('team' + t).replaceChildren(...rows);
  }
  if (lesson) lessonPlayers();
  const n = [team(0).length, team(1).length], lone = players.length > 0 && (game.teams ? !n[0] || !n[1] : players.length < 2);
  $('start').disabled = !canStart();
  $('addBot').disabled = players.length >= 4;
  $('need').textContent = !players.length ? 'Scan the code with 1 to 4 phones.'
    : !canStart() ? `Waiting for ${players.filter(p => !p.bot && !(p.online && p.ready)).map(p => p.name).join(', ') || 'a phone'}.`
    : lone ? 'A computer player will fill the empty side.' : !game.teams ? `${players.length} players, everyone for themselves.`
    : n[0] + n[1] === 3 ? '2 against 1. The solo player defends a narrower court and is a little faster.' : n[0] === 2 ? 'Doubles, 2 against 2.' : 'Singles, 1 against 1.';
  sendStates();
}
const canStart = () => players.length > 0 && players.every(p => p.bot || (p.online && p.ready));
function changeLook(p) { p.look = (p.look + 1) % 8; showDemo(); }
function chooseGame(id) {
  const g = GAMES.find(g => g.id === id); if (!g || lesson || (match && match.state !== 'over')) return;
  game = g; try { localStorage.setItem('game', id); } catch { /* fine */ }
  const keep = $('target').selectedIndex; $('target').replaceChildren(...g.lengths.map((l, i) => new Option(l, ['short', 'normal', 'long'][i]))); $('target').selectedIndex = keep < 0 ? 1 : keep;
  if (match) toLobby(); else { refresh(); showDemo(); }
}
/** Computer players warm up behind the lobby, wearing the looks everyone picked. */
let demoTimer;
function showDemo() { clearTimeout(demoTimer); demoTimer = setTimeout(startDemo, 60); }
function startDemo() {
  if (match || lesson) return;
  const cast = players.map(p => ({ ...p, bot: true })), add = t => cast.push({ id: 'demo' + cast.length, name: '', bot: true, look: BOTS[cast.length % 4][1], team: t });
  if (game.teams) for (const t of [0, 1]) { if (!cast.some(p => p.team === t)) add(t); } else while (cast.length < 2) add(cast.length % 2);
  demo = game.make({ teams: [0, 1].map(t => cast.filter(p => p.team === t)), players: cast, length: 'normal', level: 'normal' });
  stage.demo = true; stage.split = false; stage.setGame(demo, game.id, { label: false });
}
function sendStates() {
  const people = players.filter(p => !p.bot && p.online);
  for (const p of people) {
    const q = inMatch(p.id), over = match?.state === 'over', live = match && !over;
    const serving = !!live && game.rally && match.state === 'serve' && match.server.id === p.id;
    const task = !live || !q ? null : game.rally ? (serving ? { title: 'Your serve', hint: game.id === 'volleyball' || game.id === 'tennis' ? 'Swing to serve. Left or right aims it.' : 'Swing up to serve. Harder goes longer.', act: true } : { title: 'Ready', hint: HINTS[game.id] }) : match.task(p.id);
    const score = match && q ? (game.teams ? `${match.score[q.team]} – ${match.score[1 - q.team]}` : String(match.board()[q.index].score)) : '';
    tell(p.id, {
      t: 'state', name: p.name, learn: lesson && trialOf(p) ? { n: lesson.i + 1, of: lesson.steps.length, title: lesson.step.title, text: lesson.step.text, move: lesson.step.move, meter: lesson.step.meter ?? 0, done: trialOf(p).done } : null, screen: lesson ? (trialOf(p) ? 'learn' : 'lobby') : over && q ? 'over' : live ? (q ? (paused ? 'paused' : 'play') : 'wait') : 'lobby',
      color: game.teams ? ['#b93a28', '#1f65b8'][q ? q.team : p.team] : SOLO_INK[q ? q.index : players.indexOf(p)],
      score, input: game.input, task, won: over && q ? (game.teams ? match.winner === q.team : match.winners.includes(q)) : false,
      canStart: !live && !lesson && canStart(), need: canStart() ? '' : $('need').textContent,
      games: live || lesson ? null : GAMES.map(g => [g.id, g.name]), game: game.id,
    });
  }
}
const HINTS = {
  badminton: 'Down = smash or clear. Up = lift or net shot. Sideways = drive. Left or right aims.', table: 'Sideways = drive. Down = smash or chop. Up = topspin loop.',
  tennis: 'Sideways = groundstroke. Up = topspin lob. Down = slice or smash.', volleyball: 'Up = dig or set. Down hard = spike.',
};
function fromPhone(id, m) {
  const p = players.find(p => p.id === id); if (!p) return;
  if (m.t === 'pong') { // round trip; the fastest of the last few is the steadiest estimate
    p.trips = [...(p.trips ?? []), performance.now() - m.n].slice(-6);
    p.lag = Math.min(...p.trips) / 2000;
    match?.setLag(id, p.lag);
  } else if (m.t === 'ready') { p.ready = true; p.touch = !!m.touch; refresh(); }
  else if (m.t === 'skip') { if (lesson?.trials.has(id)) { lesson.trials.delete(id); learned(p); judge(); sendStates(); } }
  else if (lesson && m.t === 'pose') { if (fine(m)) trial(p, { t: 'aim', ...aimFrom(m.s, m.n) }); }
  else if (lesson && ['swing', 'run', 'jump', 'hold', 'aim'].includes(m.t)) trial(p, m);
  else if (m.t === 'swing') { if (match && !paused && inMatch(id) && !inMatch(id).bot) match.swing(id, m); }
  else if (m.t === 'run') { if (match && !paused) match.run?.(id, m.e); }
  else if (m.t === 'jump') { if (match && !paused) match.jump?.(id); }
  else if (m.t === 'hold') { if (match && !paused) match.hold?.(id, !!m.on); }
  else if (m.t === 'aim') { if (match && !paused) match.aim?.(id, +m.x || 0, +m.y || 0, 0, false); }
  else if (m.t === 'look') { if (!match || match.state === 'over') changeLook(p); }
  else if (m.t === 'game') chooseGame(m.id);
  else if (m.t === 'pose') { if (!fine(m)) return; stage.pose(id, m.s, m.n); if (match?.aim && !paused) { const a = aimFrom(m.s, m.n); match.aim(id, a.x, a.y, a.roll, a.up); } }
  else if (m.t === 'start' && canStart() && !lesson) { if (!match) open(); else if (match.state === 'over') again(); }
}

const fine = m => [m.s, m.n].every(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite));

/* ---------- tutorial ---------- */
let taught = {}; try { taught = JSON.parse(localStorage.getItem('taught')) || {}; } catch { /* first visit */ }
const learned = p => { taught[game.id] = [...new Set([...(taught[game.id] ?? []), p.id])].slice(-40); try { localStorage.setItem('taught', JSON.stringify(taught)); } catch { /* fine */ } };
const trialOf = p => lesson?.trials.get(p.id);
/** Start pressed: anyone who has not played this game yet gets the tutorial first. */
function open() { const fresh = players.filter(p => !p.bot && p.online && !(taught[game.id] ?? []).includes(p.id)); fresh.length ? teach(begin) : begin(); }
function teach(then = null) {
  if (match || lesson) return; clearTimeout(demoTimer); startDemo();
  lesson = { steps: LESSONS[game.id], i: -1, then, trials: new Map(players.filter(p => !p.bot && p.online).map(p => [p.id, null])), beat: 1.9, clock: 0 };
  $('lobby').hidden = true; $('teach').hidden = false; nextStep();
}
function nextStep() {
  clearTimeout(lesson.timer); if (++lesson.i >= lesson.steps.length) return endLesson();
  const s = lesson.step = lesson.steps[lesson.i]; lesson.timer = null; lesson.clock = 0; for (const id of lesson.trials.keys()) lesson.trials.set(id, new Trial(s));
  $('teachStep').textContent = `${game.name}, ${lesson.i + 1} of ${lesson.steps.length}`; $('teachTitle').textContent = s.title; $('teachText').textContent = s.text; gesture($('teachMove'), s.move);
  $('teachNext').textContent = lesson.i === lesson.steps.length - 1 ? (lesson.then ? 'Start the game' : 'Done') : 'Next';
  const first = players.find(p => lesson.trials.has(p.id)); stage.coach(demo[s.who]?.id ?? first?.id, { every: 1.9, ...s.show }); sound('click'); lessonPlayers(); sendStates();
}
function lessonPlayers() {
  $('teachWho').replaceChildren(...players.filter(p => trialOf(p)).map(p => { const t = trialOf(p), li = document.createElement('li'), n = document.createElement('span'), m = document.createElement('div'), e = document.createElement('em'), i = document.createElement('i'); li.className = t.done ? 'done' : ''; n.textContent = p.name; e.textContent = t.done ? 'Got it' : 'Try it'; m.className = 'meter'; i.style.width = `${t.level * 100}%`; m.append(i); if (t.step.meter) { i.className = t.level >= t.step.meter ? 'hot' : ''; const b = document.createElement('b'); b.style.left = `${t.step.meter * 100}%`; m.append(b); } li.append(n, m, e); return li; }));
}
function trial(p, m) {
  const t = trialOf(p); if (!t) return; const was = t.done, level = t.level, w = lesson.beat, late = lesson.clock % w, off = Math.min(Math.abs(late - 0.1 - (p.lag ?? 0) - (m.ago ?? 0) / 1000), Math.abs(late - w - 0.1 - (p.lag ?? 0)));
  t.input(m, off); if (m.t === 'swing') sound('swish'); if (t.level !== level || t.done !== was) lessonPlayers();
  if (t.done && !was) { sound('good'); tell(p.id, { t: 'cue', k: 'say', title: 'Shabash!', good: true, ms: 1100 }); sendStates(); judge(); }
  else if (!t.done && m.t === 'swing' && t.step.test.beat) tell(p.id, { t: 'cue', k: 'say', title: late < w / 2 && late > 0.1 ? 'A bit late' : 'Too early', ms: 700 });
}
function judge() { if (!lesson) return; if (!lesson.trials.size) return endLesson(); if ([...lesson.trials.values()].every(t => t.done)) { clearTimeout(lesson.timer); lesson.timer = setTimeout(nextStep, 1300); } lessonPlayers(); }
function endLesson() {
  const { then, trials, timer } = lesson; clearTimeout(timer); for (const p of players) if (trials.has(p.id)) learned(p);
  lesson = null; stage.coach(null); $('teach').hidden = true;
  if (then && canStart()) return then(); $('lobby').hidden = false; refresh(); startDemo();
}
/** The practice ring: phones are told about each beat a little ahead, like in a match. */
function lessonTick(dt) { const w = lesson.beat, was = Math.floor(lesson.clock / w); lesson.clock += dt; if (lesson.step.test.beat && (Math.floor(lesson.clock / w) !== was || lesson.clock === dt)) { sound('tick'); for (const [id, t] of lesson.trials) if (!t.done) tell(id, { t: 'cue', k: 'turn', text: 'Now!', inSec: w - (lesson.clock % w) - (players.find(p => p.id === id)?.lag ?? 0) }); } }

/* ---------- match ---------- */
function newBot(t) {
  const [name, look] = BOTS.find(([n]) => !players.some(p => p.bot && p.name === n));
  players.push({ id: 'bot' + ++botCount, name, look, bot: true, online: true, wins: 0, team: t });
}
function begin() {
  if (!canStart()) return;
  if (game.teams) { for (const t of [0, 1]) if (!team(t).length) { if (players.length < 4) newBot(t); else team(1 - t)[1].team = t; } } else if (players.length < 2) newBot(1);
  demo = null; clearTimeout(demoTimer); stage.demo = false; stage.coach(null);
  match = game.make({ teams: [team(0), team(1)], players, length: $('target').value, level: $('level').value });
  for (const p of players) if (!p.bot) match.setLag(p.id, p.lag);
  paused = null;
  const view = $('viewMode').value, people = t => team(t).some(p => !p.bot);
  stage.split = !!game.rally && (view === 'split' || (view === 'auto' && people(0) && people(1)));
  stage.home = game.rally && !people(0) && people(1) ? 1 : 0;
  stage.setGame(match, game.id); motor(null); music(null);
  const drivers = players.filter(p => !p.bot); if (game.id === 'rickshaw' && drivers.length < 3 && view !== 'single') { stage.viewers = drivers.map(p => match.player(p.id)); stage.split = drivers.length === 2; if (!drivers.length) stage.viewers = null; }
  stage.fresh();
  $('bars').hidden = game.id !== 'boxing'; $('power').hidden = true;
  $('hud').classList.toggle('split', stage.split); $('board').classList.toggle('many', !game.teams);
  $('lobby').hidden = $('overlay').hidden = true; $('hud').hidden = false; $('speed').textContent = ''; $('call').classList.remove('on'); $('meme').classList.remove('on');
  sound(['boxing', 'bowling'].includes(game.id) ? 'dhol' : 'whistle');
  board(); refresh();
}
function again() {
  if (game.teams && players.length === 3) { // take turns being the solo player
    const pair = team(0).length === 2 ? 0 : 1, solo = team(1 - pair)[0], next = team(pair)[0];
    next.team = 1 - pair; solo.team = pair;
    players = [...players.filter(p => p !== solo), solo];
  } else if (!game.teams) players.push(players.shift()); // someone else goes first
  begin();
  if (!match || match.state === 'over') toLobby();
}
function toLobby() {
  match = null; paused = null; stage.split = false;
  players = players.filter(p => p.bot || p.online);
  $('overlay').hidden = $('hud').hidden = true; $('lobby').hidden = false;
  motor(null); if (tune) music('lobby'); refresh(); startDemo();
}
function overlay(title, text, main, onMain, alt, onAlt) {
  $('ovTitle').textContent = title; $('ovText').textContent = text;
  $('ovMain').textContent = main; $('ovMain').onclick = onMain; $('ovAlt').textContent = alt; $('ovAlt').onclick = onAlt;
  $('overlay').hidden = false; $('ovMain').focus();
}
function board() {
  $('board').replaceChildren(...match.board().map((r, i) => {
    const d = document.createElement('div'), n = document.createElement('span'), b = document.createElement('b'); d.className = 'side' + (r.active ? ' serving' : '');
    d.style.setProperty('--c', game.teams ? TEAM_COLORS[r.team] : colorOf(match.players[i], true));
    n.textContent = r.name; b.textContent = r.score;
    const marks = match.players[i]?.marks; if (marks) { const m = document.createElement('small'); m.textContent = marks.slice(-5).map(x => x ? '●' : '○').join('') || '\u00a0'; n.append(m); }
    d.append(...(game.teams && i ? [b, n] : [n, b])); return d;
  }));
  $('progress').textContent = match.note?.() ?? '';
}
let callTimer, memeTimer;
function call(text, ms = 1500, color = '') { $('call').textContent = text; $('call').style.color = color ? `color-mix(in srgb, ${color} 62%, white)` : ''; $('call').classList.add('on'); clearTimeout(callTimer); callTimer = setTimeout(() => $('call').classList.remove('on'), ms); }
/* Desi commentary: a caption, spoken when the computer has an Indian voice installed. */
const said = {};
function meme(key, ms = 2300) {
  const list = LINES[key]; if (!list) return;
  said[key] = said[key] === undefined ? Math.floor(Math.random() * list.length) : (said[key] + 1) % list.length;
  const text = list[said[key]]; $('meme').textContent = text; $('meme').classList.remove('on'); void $('meme').offsetWidth; $('meme').classList.add('on');
  clearTimeout(memeTimer); memeTimer = setTimeout(() => $('meme').classList.remove('on'), ms);
  if (!voice || muted || !window.speechSynthesis || speechSynthesis.speaking) return;
  const v = speechSynthesis.getVoices().filter(v => /^(hi|en)[-_]IN/i.test(v.lang)).sort((a, b) => b.lang.startsWith('en') - a.lang.startsWith('en'))[0];
  if (v) { const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 1.08; u.pitch = 1.1; speechSynthesis.speak(u); }
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const REASON = { winner: 'Winner!', ace: 'Ace!', out: 'Out', net: 'Into the net', dropped: 'Nobody took it' };
const BALL = { six: 'SIX!', four: 'FOUR!', bowled: 'Bowled!', caught: 'Caught!', dot: 'No run' }, KICK = { goal: 'GOAL!', save: 'Saved!', wide: 'Off target', post: 'Off the post!', wall: 'Into the wall!' };
const PINS = { strike: 'STRIKE!', spare: 'Spare!', none: 'Gutter…' };

function onEvent(e) {
  stage.event(e);
  const person = id => { const p = inMatch(id); return p && !p.bot; }, note = (id, m) => { if (person(id)) tell(id, { t: 'cue', ...m }); };
  const lag = id => players.find(p => p.id === id)?.lag ?? 0, name = id => inMatch(id)?.name, tint = id => colorOf(inMatch(id), !game.teams);
  switch (e.type) {
    case 'serve': board(); call(`${match.server.name} to serve`, 1400, colorOf(match.server)); sendStates(); break;
    case 'call': board(); call(e.text, 1600); sendStates(); break;
    case 'ready': board(); sendStates(); break;
    case 'swing': sound('swish'); break;
    case 'jump': sound('leap'); break;
    case 'turn': note(e.id, { k: 'turn', inSec: e.inSec - lag(e.id), text: game.id === 'penalty' ? 'Dive!' : game.id === 'tug' ? 'Pull!' : e.attack ? 'Jump and spike!' : e.incoming ? 'Defend!' : e.id === match.bowler?.id ? 'Bowl!' : e.chance && e.high ? 'Smash!' : 'Swing!', chance: !!e.chance }); break;
    case 'hit': {
      sound(e.big && game.rally ? 'smash' : game.id === 'badminton' ? 'hit' : { table: 'tick', tennis: 'thock', volleyball: 'thud', cricket: 'bat', penalty: 'thud' }[game.id]);
      $('speed').textContent = `${cap(e.shot)}, ${e.kmh} km/h`;
      if (e.why && person(e.id)) $('speed').textContent += `, ${e.why}`;
      if (e.big && game.rally) call(`${cap(e.shot)}!`, 650, tint(e.id));
      const way = e.aim === undefined || Math.abs(e.aim) < 0.12 ? '' : e.aim < 0 ? ', to the left' : ', to the right';
      note(e.id, { k: 'hit', shot: cap(e.shot) + way, big: e.big, kmh: e.kmh, quality: e.quality, why: e.why });
      if (e.shot.includes('serve') || !game.teams) sendStates(); break; }
    case 'miss': if (person(e.id)) $('speed').textContent = e.why ?? 'Missed'; note(e.id, { k: 'miss', why: e.why }); break;
    case 'net': sound('net'); break;
    case 'land': sound('land'); break;
    case 'bounce': sound(game.id === 'table' ? 'tick' : 'land'); break;
    case 'point': {
      board(); sound('cheer'); sendStates();
      call(`${REASON[e.reason]}\u2002Point ${SIDES[e.team]}`, 1900, TEAM_COLORS[e.team]);
      const lead = Math.max(...e.score); if (!e.over) meme(lead === match.target - 1 && Math.random() < 0.5 ? 'last' : e.score[e.team] === 7 ? 'seven' : e.rally >= 12 ? 'long' : e.reason === 'winner' && /smash|spike|kill/.test(e.shot) ? 'smash' : e.reason);
      for (const p of match.players) note(p.id, { k: 'say', title: p.team === e.team ? 'Point!' : 'Point lost', good: p.team === e.team }); break; }
    case 'delivery': $('speed').textContent = `${cap(e.ball)}, ${e.kmh} km/h`; sound('swish'); sendStates(); break;
    case 'stumps': sound('bat'); break;
    case 'ball': {
      const good = e.runs > 0; board(); sound(e.runs >= 4 || e.out ? 'cheer' : 'land'); sendStates();
      call(BALL[e.key] ?? `${e.runs} ${e.runs === 1 ? 'run' : 'runs'}`, 1700, e.out ? '#ff8a78' : good ? '#f6d743' : ''); meme(e.key);
      note(e.id, { k: 'say', title: BALL[e.key] ?? `${e.runs} ${e.runs === 1 ? 'run' : 'runs'}`, good: !e.out }); if (e.out) note(e.bowler, { k: 'say', title: 'Wicket!', good: true }); break; }
    case 'kick': board(); sound('cheer'); sendStates(); call(KICK[e.key], 1700, e.key === 'goal' ? '#f6d743' : ''); meme(e.key);
      note(e.id, { k: 'say', title: KICK[e.key], good: e.key === 'goal' }); note(e.keeper, { k: 'say', title: e.key === 'save' ? 'You saved it!' : KICK[e.key], good: e.key !== 'goal' }); break;
    case 'gun': sound(game.id === 'rickshaw' ? 'horn' : 'gun'); call(game.id === 'rickshaw' ? 'Chalo!' : 'Bhaago!', 1100, '#f6d743'); sendStates(); for (const p of match.players) note(p.id, game.id === 'rickshaw' ? { k: 'say', title: 'Drive!', hint: 'Tilt to steer. Tap for chai.', good: true } : { k: 'say', title: 'Run!', hint: 'Pump your arm. Tap to jump.', good: true }); break;
    case 'crash': if (e.what) { sound(e.what === 'cow' ? 'moo' : 'clang'); note(e.id, { k: 'say', title: { cow: 'Cow!', cart: 'Mangoes!', cone: 'Cone!', pothole: 'Pothole!' }[e.what], good: false, ms: 700 }); if (person(e.id)) meme(e.what, 1700); break; }
      sound('net'); note(e.id, { k: 'say', title: 'Clipped it', hint: 'Jump a bit earlier or later.', good: false, ms: 700 }); if (person(e.id)) meme('crash', 1400); break;
    case 'finish': board(); sendStates(); if (e.place === 1) { sound('cheer'); call(`${name(e.id)} wins, ${e.time.toFixed(2)} s`, 3000, tint(e.id)); meme('finish'); } break;
    case 'runup': sendStates(); break;
    case 'bell': sound('bell'); call(game.id === 'tug' ? 'Kheencho!' : 'Fight!', 900, '#f6d743'); sendStates(); break;
    case 'punch': { sound(e.blocked ? 'block' : e.big ? 'big' : 'punch'); $('speed').textContent = `${cap(e.shot)}${e.blocked ? ', blocked' : `, ${e.hurt} damage`}`; note(e.id, { k: 'hit', shot: cap(e.shot), quality: e.blocked ? 0.3 : 1, word: e.blocked ? 'Blocked' : e.big ? 'Dhishoom!' : 'Hit!' }); note(e.to, { k: 'say', title: e.blocked ? 'Good block' : 'Ouch!', good: e.blocked, ms: 450 }); if (e.big && Math.random() < 0.3) meme('big', 1300); break; }
    case 'dodge': sound('squeak'); note(e.id, { k: 'say', title: 'Dodged!', good: true, ms: 600 }); break;
    case 'round': board(); sound('bell'); sound('cheer'); sendStates(); call(e.how === 'ko' ? 'Knockout!' : e.how === 'draw' ? 'Drawn round' : `${name(e.id)} on points`, 2200, e.id ? tint(e.id) : ''); if (e.how !== 'draw') meme(e.how, 2800); if (e.id) { note(e.id, { k: 'say', title: 'You won the round!', good: true }); note(e.loser, { k: 'say', title: 'Down you go', good: false }); } break;
    case 'roll': sound('roll'); $('speed').textContent = `${e.kmh} km/h`; sendStates(); break;
    case 'knock': sound('pin'); break;
    case 'gutter': sound('land'); meme('gutter', 1900); break;
    case 'pins': board(); sound(e.n > 6 || e.key === 'spare' ? 'cheer' : 'ooh'); call(PINS[e.key] ?? `${e.n} ${e.n === 1 ? 'pin' : 'pins'}`, 1600, e.key === 'strike' ? '#f6d743' : ''); if (e.key === 'strike' || e.key === 'spare' || (e.key === 'none' && Math.random() < 0.5)) meme(e.key); note(e.id, { k: 'say', title: PINS[e.key] ?? `${e.n} down`, good: e.n > 6 || e.key === 'spare' }); break;
    case 'horn': sound('horn'); break;
    case 'chai': sound('sip'); note(e.id, { k: 'say', title: 'Chai!', hint: 'Tap for a boost.', good: true, ms: 800 }); break;
    case 'boost': sound('boost'); note(e.id, { k: 'say', title: 'Zoom!', good: true, ms: 700 }); break;
    case 'beat': sound('dhol'); break;
    case 'pull': if (e.quality > 0.05) sound('heave'); note(e.id, { k: 'hit', shot: '', quality: e.quality, word: e.quality > 0.8 ? 'Haisha!' : e.quality > 0.05 ? 'Pull!' : 'Off the beat' }); break;
    case 'tug': board(); sound('cheer'); sendStates(); call(`${SIDES[e.team]} side pulls it over!`, 2200, TEAM_COLORS[e.team]); meme('tug', 2600); for (const p of match.players) note(p.id, { k: 'say', title: p.team === e.team ? 'We did it!' : 'Pulled over', good: p.team === e.team }); break;
    case 'over': {
      motor(null); if (tune) music('party'); sound('win'); sound('cheer'); board(); meme('over', 4500);
      const won = game.rally ? match.teams[e.team] : match.winners; for (const w of won) { const p = players.find(p => p.id === w.id); if (p) p.wins = (p.wins ?? 0) + 1; }
      const names = won.map(p => p.name).join(' & '), s = match.stats;
      if (game.rally) overlay(`${names} ${won.length > 1 ? 'win' : 'wins'} ${Math.max(...match.score)}–${Math.min(...match.score)}`,
        `Longest rally: ${s.longest} shots${s.fastest ? `\nFastest smash: ${s.fastestBy}, ${s.fastest} km/h` : ''}${players.length === 3 ? '\nNext match, someone else plays solo.' : ''}`, 'Play again', again, 'Choose another game', toLobby);
      else overlay(won.length > 1 ? `${names} share the win` : `${names} wins`, (game.teams ? match.score.join(' – ') : [...match.players].sort((a, b) => b.points - a.points).map(p => `${p.name}  ${p.points}`).join('\n')) + (match.summary() ? `\n\n${match.summary()}` : ''), 'Play again', again, 'Choose another game', toLobby);
      refresh(); }
  }
}

/* ---------- controls ---------- */
setInterval(() => { for (const p of players) if (!p.bot && p.online) tell(p.id, { t: 'ping', n: performance.now() }); }, 2000);
$('net').onchange = showCode;
$('start').onclick = open;
$('how').onclick = () => teach();
$('teachNext').onclick = nextStep;
$('teachSkip').onclick = endLesson;
$('tune').onclick = () => { tune = !tune; $('tune').textContent = tune ? 'Music on' : 'Music off'; if (!tune) music(null); };
stage.onStep = v => { if (match && Math.random() < 0.8) sound(game.id === 'badminton' && Math.random() < 0.12 ? 'squeak' : 'step'); };
$('addBot').onclick = () => { if (players.length < 4) { newBot(smaller()); refresh(); showDemo(); } };
$('games').replaceChildren(...GAMES.map(g => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'); b.dataset.id = g.id; n.textContent = g.name; s.textContent = g.blurb; b.append(n, s); b.onclick = () => chooseGame(g.id); return b; }));
$('quit').onclick = toLobby;
$('sound').onclick = () => { muted = !muted; setMuted(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; };
$('voice').onclick = () => { voice = !voice; $('voice').textContent = voice ? 'Voice on' : 'Voice off'; if (!voice) window.speechSynthesis?.cancel(); };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
const wake = () => { unlockAudio(); setMuted(muted); if (!match && tune) music('lobby'); };
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
setInterval(() => { $('wake').hidden = soundReady(); }, 700); // browsers keep a page silent until someone clicks on it

let last = performance.now();
function step(dt) {
  if (match && !paused) { match.update(dt); for (const e of match.takeEvents()) onEvent(e); }
  else if (lesson) lessonTick(dt);
  else if (demo) { demo.update(dt); for (const e of demo.takeEvents()) stage.event(e); if (demo.state === 'over' && (demo.stateT ?? 9) > 5) startDemo(); }
  if (match && !paused) live();
  stage.frame(paused ? 0 : dt);
}
/** Bars that change every frame: power, health and the engine note. */
let barsFor = null;
function live() {
  if (game.id === 'penalty') { const on = match.charge !== null && match.state === 'aim'; $('power').hidden = !on; if (on) $('power').firstElementChild.style.transform = `scaleX(${swell(match.t - match.charge)})`; }
  if (game.id === 'rickshaw') { const p = match.players.find(p => !p.bot) ?? match.players[0]; match.state === 'race' ? motor(Math.min(1, p.speed / 24)) : motor(null); }
  if (game.id !== 'boxing') return; const b = match.bars, id = match.bout + b.map(p => p.id).join();
  if (barsFor?.id !== id || barsFor.match !== match) { barsFor = { id, match, fill: [] }; const side = p => { const d = document.createElement('div'), n = document.createElement('span'); n.textContent = p.name; d.append(n); for (let k = 0; k < 2; k++) { const u = document.createElement('u'), i = document.createElement('i'); u.append(i); d.append(u); barsFor.fill.push(i); } return d; }, t = document.createElement('time'); barsFor.time = t; $('bars').replaceChildren(side(b[0]), t, side(b[1])); }
  b.forEach((p, i) => { barsFor.fill[i * 2].style.transform = `scaleX(${p.health / 100})`; barsFor.fill[i * 2 + 1].style.transform = `scaleX(${p.breath / 100})`; });
  const left = String(Math.max(0, Math.ceil(match.clock ?? match.length))); if (barsFor.time.textContent !== left) barsFor.time.textContent = left;
}
function loop(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
window.badminton = { get match() { return match; }, get demo() { return demo; }, chooseGame, begin, open, teach, get lesson() { return lesson; }, fromPhone, get players() { return players; }, stage, step }; // for tests and debugging
window.speechSynthesis?.getVoices();
chooseGame(game.id); connect();
