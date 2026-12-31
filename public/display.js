import { GAMES, LINES } from '/games.js';
import { Stage, colorOf, cells, TEAM_COLORS } from '/scene.js';
import { unlockAudio, setMuted, sound, soundReady, music, motor, say, hush, talking, prepare } from '/audio.js';
import { LESSONS, Trial, aimFrom } from '/learn.js';
import { gesture } from '/gesture.js';
import { POWERS, active } from '/power.js';
import { everybody } from '/human.js';
import { EMOTES, GEAR } from '/style.js';
import { swell } from '/solo.js';
import { dice, Sender, Follower } from '/mirror.js';

const $ = id => document.getElementById(id);
const stage = new Stage($('view'));
const SIDES = ['Red', 'Blue'];
const SOLO_INK = ['#b3301f', '#1f65b8', '#95600a', '#1f7350']; // phone backgrounds, dark enough for white text
const BOTS = [['Sharma Ji', 2], ['Pinky', 1], ['Bittu', 3], ['Chotu', 5]];
let ws, room = null, players = [], match = null, demo = null, paused = null, muted = false, voice = true, tune = true, botCount = 0, lesson = null, tryout = null;
/* One computer hosts: it runs the match and decides everything. Any other computer that opens the shared link shows a copy. */
let hosting = true, sid = '', screens = [], sender = null, follower = null, setup = null, hostClock = 0, sinceTick = 0, news = [], poses = {}, screenLag = {};
const page = Math.random().toString(36).slice(2), linked = (new URLSearchParams(location.search).get('room') ?? '').toUpperCase().match(/^[A-Z]{4}$/)?.[0];
let game = GAMES.find(g => g.id === localStorage.getItem('game')) ?? GAMES[0];
// players: { id, name, bot, online, team, look, wins }  (two per side at most)

/* What everybody may change in the lobby. The graphics setting is not one of them: each computer has its own. */
const SETTINGS = ['target', 'level', 'viewMode', 'powers'];
/** The portrait of a character. */
const face = look => { const i = document.createElement('img'); i.className = 'face'; i.alt = ''; i.src = `/art/look-${'abcdefgh'[look % 8]}.webp`; return i; };

/* ---------- server link ---------- */
const store = { get: () => { try { return JSON.parse(sessionStorage.getItem('room')) || {}; } catch { return {}; } }, set: v => { try { sessionStorage.setItem('room', JSON.stringify(v)); } catch { /* fine */ } } };
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    $('offline').hidden = true; const s = store.get(), code = room?.code ?? linked, own = !code || s.code === code;
    ws.send(JSON.stringify({ t: 'display', room: code ?? s.code, key: own ? s.key : undefined, sid: sid || s.sid, page, watch: !!code }));
  };
  ws.onmessage = e => receive(JSON.parse(e.data));
  ws.onclose = e => {
    if (ended) return; $('offline').hidden = false;
    if (e.code === 4001) { $('offline').textContent = 'This game is open in another tab.'; return; }
    setTimeout(connect, 1500);
  };
}
const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const tell = (id, m) => { if (hosting) send({ t: 'to', id, m }); };
/** To the other computers. */
const share = (m, id) => { if (hosting && screens.length > 1) send({ t: 'see', id, m }); };

let ended = false, misses = 0;
function receive(msg) {
  if (msg.t === 'room') {
    const was = hosting; room = { ...room, ...msg }; hosting = msg.role === 'host'; sid = msg.sid; screens = msg.screens; misses = 0; store.set({ code: msg.code, key: msg.key, sid });
    history.replaceState(null, '', `/?room=${msg.code}`); // so that the address itself can be shared
    const net = Math.max(0, $('net').selectedIndex); $('net').replaceChildren(...msg.bases.map((b, i) => new Option(b.label, i))); $('net').value = Math.min(net, msg.bases.length - 1);
    $('netRow').hidden = msg.bases.length < 2; $('note').hidden = msg.hosted; showCode(); showScreens();
    if (!hosting) return;
    if (!was) takeOver();
    const known = new Set(msg.phones.map(p => p.id));
    for (const p of players.filter(p => !p.bot && !known.has(p.id))) gone(p.id);
    for (const p of msg.phones) { join(p.id, p.name, p.screen); if (!p.online) drop(p.id); }
    refresh();
  } else if (msg.t === 'screens') { screens = msg.screens; for (const k in screenLag) if (!screens.includes(k)) delete screenLag[k]; showScreens(); if (hosting) { if (msg.fresh) welcome(msg.fresh); refresh(); } else if (match) seat(); }
  else if (msg.t === 'none') { // the link is older than the game, or the server is only just waking up
    if (++misses < 4 && !msg.why) return; ended = true; ws.close(); overlay(msg.why ?? 'That game has ended', msg.why ? '' : 'Start a new one, then share its link.', 'Start a new game', () => { location.href = '/'; }, 'Try again', () => location.reload());
  } else if (!hosting) fromHost(msg);
  else if (msg.t === 'join') join(msg.id, msg.name, msg.screen);
  else if (msg.t === 'drop') drop(msg.id);
  else if (msg.t === 'gone') gone(msg.id);
  else if (msg.t === 'm') fromPhone(msg.id, msg.m);
  else if (msg.t === 'act') { if (msg.a[0] === 'pong') { const ms = performance.now() - msg.a[1]; if (ms > 0 && ms < 4000) { screenLag[msg.id] = Math.min(ms / 2000, (screenLag[msg.id] ?? 9) * 1.05); setLags(); } } else if (Object.hasOwn(ACTS, msg.a[0])) ACTS[msg.a[0]](...msg.a.slice(1)); }
}
const viewLink = () => `${/^(localhost|127\.)/.test(location.hostname) ? room.bases[+$('net').value || 0].view : location.origin}/?room=${room.code}`;
function showCode() {
  const i = +$('net').value || 0;
  $('qr').src = `/qr.svg?room=${room.code}&net=${i}&s=${sid}`;
  $('link').textContent = `${room.bases[i].base}/play?room=${room.code}`; $('share').value = viewLink(); $('code').textContent = room.code;
}
function showScreens() { const n = screens.length; $('screens').textContent = n > 1 ? `${n} screens are showing this game${hosting ? '' : '. You are watching the same game as the others'}.` : 'Send this link. They see the same game and scan the code on their own screen.'; }

/* ---------- several computers ---------- */
/** What the host does when somebody presses something, on this computer or on another one. */
const ACTS = {
  game: id => chooseGame(id), open: () => { if (canStart() && !match && !lesson) open(); }, teach: () => teach(), next: () => { if (lesson) nextStep(); }, skip: () => { if (lesson) endLesson(true); }, real: () => endTryout(),
  bot: () => { if (!match && players.length < 4) { newBot(smaller()); refresh(); showDemo(); } }, look: id => { const p = players.find(p => p.id === id); if (p && !match) changeLook(p); },
  side: id => { const p = players.find(p => p.id === id); if (!p || match || team(1 - p.team).length >= 2) return; p.team = 1 - p.team; refresh(); showDemo(); },
  remove: id => { if (match) return; players = players.filter(p => p.id !== id || (!p.bot && p.online)); refresh(); showDemo(); },
  set: (key, i) => { if (SETTINGS.includes(key) && $(key).options[i]) { $(key).selectedIndex = i; refresh(); } },
  main: () => { if (!$('overlay').hidden) $('ovMain').onclick(); }, alt: () => { if (!$('overlay').hidden) $('ovAlt').onclick(); }, lobby: () => toLobby(),
};
const act = (name, ...a) => hosting ? ACTS[name](...a) : send({ t: 'act', a: [name, ...a] });

/** Everything on screen that is not the match itself. */
const look = () => ({
  game: game.id, result, set: SETTINGS.map(k => $(k).selectedIndex), phase: lesson ? 'teach' : match ? 'match' : 'lobby',
  players: players.map(({ id, name, bot, online, ready, up, touch, team, look, gear, wins, lag, screen }) => ({ id, name, bot, online, ready, up, touch, team, look, gear, wins, lag, screen })),
  lesson: lesson && { i: lesson.i, then: !!lesson.then, trials: [...lesson.trials].map(([id, t]) => [id, { count: t.count, level: t.level, done: t.done }]) },
  tryout: tryout && [...tryout.count], paused: paused?.id ?? null,
  overlay: $('overlay').hidden ? null : ['ovTitle', 'ovText', 'ovMain', 'ovAlt'].map(k => $(k).textContent),
});
let lookSent = '', lookWait = 0;
function shareLook(dt) { if (!hosting || screens.length < 2 || (lookWait -= dt) > 0) return; lookWait = 0.1; const now = JSON.stringify(look()); if (now !== lookSent) { lookSent = now; share({ t: 'look', ...JSON.parse(now) }); } }
/** A computer has just opened the link: give it everything. */
function welcome(id) {
  share({ t: 'look', ...look() }, id); if (!match || !sender) return;
  flush(); share({ t: 'match', setup, h: hostClock, r: match.rng.s, d: sender.full() }, id);
}
/** What happened since the last message. */
function flush() { sinceTick = 0; const d = sender.delta(); share({ t: 'tick', h: +hostClock.toFixed(4), r: match.rng.s, d, ...(news.length && { ev: news }), ...(Object.keys(poses).length && { poses }) }); news = []; poses = {}; }
function setLags() { if (match) for (const p of players) if (!p.bot) match.setLag(p.id, (p.lag ?? 0) + viewLag(p)); }
/** Somebody watching on another computer sees everything a little later. */
const viewLag = p => p.screen && p.screen !== sid ? screenLag[p.screen] ?? 0 : 0;

function fromHost(m) {
  if (m.t === 'remark') { if (voice && !talking()) say(m.k); return; }
  if (m.t === 'look') copyLook(m);
  else if (m.t === 'match') { setup = m.setup; game = GAMES.find(g => g.id === setup.game); match = build(setup); follower = new Follower(match); follower.take(m); enter(); if (!m.h && setup.intro) startIntro(); }
  else if (m.t === 'tick') { if (!follower || !match) return; if (intro > 0) { intro = 0; $('intro').hidden = true; } // the host is off already
    follower.take(m); for (const id in m.poses) stage.pose(id, ...m.poses[id]); for (const e of m.ev ?? []) onEvent(e); }
  else if (m.t === 'ping') act('pong', m.n);
  else if (m.t === 'meme') showMeme(m);
  else if (m.t === 'call') call(...m.a);
  else if (m.t === 'sound') sound(m.k);
  else if (m.t === 'emote') emote(m.id, m.k);
}
let copied = {};
function copyLook(u) {
  if (u.game !== game.id) { game = GAMES.find(g => g.id === u.game); lengths(); }
  SETTINGS.forEach((k, i) => { $(k).selectedIndex = u.set[i] ?? 0; }); result = u.result ?? null;
  players = u.players.map(p => Object.assign(players.find(q => q.id === p.id) ?? {}, p));
  const was = copied; copied = u; paused = u.paused ? players.find(p => p.id === u.paused) ?? {} : null;
  if (u.phase !== 'match' && match) { match = follower = null; stage.split = false; stage.viewers = null; $('panels').replaceChildren(); panels = []; motor(null); $('hud').hidden = $('intro').hidden = $('wipe').hidden = true; intro = 0; if (tune) music('lobby'); }
  if (u.phase !== was.phase) { $('lobby').hidden = u.phase !== 'lobby'; $('teach').hidden = u.phase !== 'teach'; }
  if (u.lesson) {
    const steps = LESSONS[game.id].steps, step = steps[u.lesson.i], fresh = !lesson || lesson.i !== u.lesson.i || was.game !== u.game;
    if (!lesson || !demo) startDemo(); lesson = { steps, i: u.lesson.i, step, then: u.lesson.then ? practice : null, trials: new Map(u.lesson.trials.map(([id, t]) => [id, { ...t, step }])), beat: 1.9, clock: fresh ? 0 : lesson.clock }; if (fresh) showStep(); else lessonPlayers();
  } else if (lesson) { lesson = null; stage.coach(null); hush(); if (!match) startDemo(); }
  tryout = u.tryout ? { goals: LESSONS[game.id].play, count: new Map(u.tryout) } : null; $('tryout').hidden = !tryout; $('hud').classList.toggle('trying', !!tryout); if (tryout) showTryout();
  if (u.overlay) { const [a, b, c, d] = u.overlay; if ($('overlay').hidden || $('ovTitle').textContent !== a) overlay(a, b, c, () => act('main'), d, () => act('alt')); } else $('overlay').hidden = true;
  const cast = l => JSON.stringify([l.game, l.players?.map(p => [p.id, p.team, p.look, p.bot])]); refresh(); if (!match && !lesson && (cast(was) !== cast(u) || !demo)) showDemo();
}
/** The host left, and this computer was chosen to carry on. The copied match simply becomes the real one. */
function takeOver() {
  screenLag = {}; if (match) { sender = new Sender(match); follower = null; hostClock = 0; news = []; }
  if (lesson) { const back = lesson.then; lesson = null; stage.coach(null); $('teach').hidden = true; $('lobby').hidden = false; void back; } // the tutorial starts over
  if (!$('overlay').hidden) { if (match?.state === 'over') overlay($('ovTitle').textContent, $('ovText').textContent, 'Play again', again, 'Choose another game', toLobby); else { $('overlay').hidden = true; paused = null; } }
  for (const p of players) if (p.bot) botCount = Math.max(botCount, +p.id.slice(3) || 0); lookSent = ''; refresh(); if (!match) showDemo();
}

/* ---------- players ---------- */
const team = t => players.filter(p => p.team === t);
const inMatch = id => match?.player(id);
const smaller = () => team(0).length <= team(1).length ? 0 : 1;
const freeLook = () => [0, 4, 7, 6, 1, 2, 3, 5].find(l => !players.some(p => p.look === l)) ?? 0;
function join(id, name, screen = '') {
  let p = players.find(p => p.id === id);
  if (p) { p.online = true; p.name = name; if (screen !== p.screen) { p.screen = screen; if (match) seat(); } }
  else {
    if (players.length >= 4) { // a person takes a computer's seat
      const bot = !match && players.findLast(p => p.bot);
      if (bot) players = players.filter(p => p !== bot);
    }
    p = { id, name, screen, bot: false, online: true, wins: 0, look: freeLook(), team: smaller() };
    players.push(p); if (!match && !lesson) remark('join');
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
  document.body.dataset.game = game.id;
  $('teams').classList.toggle('solo', !game.teams); $('gameName').textContent = game.name; $('gameBlurb').textContent = LESSONS[game.id].goal; if (!$('overlay').hidden) showResult();
  for (const b of $('games').children) b.setAttribute('aria-pressed', b.dataset.id === game.id);
  $('viewRow').hidden = !game.rally;
  const card = p => {
    const li = document.createElement('li'); li.className = `${p.online ? '' : 'off'}${p.up ? ' up' : ''}`; li.style.setProperty('--c', game.teams ? TEAM_COLORS[p.team] : colorOf({ index: players.indexOf(p) }, true));
    const who = document.createElement('div'); who.className = 'who';
    const b = document.createElement('b'), s = document.createElement('small');
    b.textContent = p.name; s.textContent = (p.bot ? 'Computer' : !p.online ? 'Reconnecting…' : p.up ? 'Ready!' : p.ready ? (p.touch ? 'In, with swipes' : 'In') : 'Getting ready') + (p.wins ? `, ${p.wins} ${p.wins === 1 ? 'win' : 'wins'}` : '');
    who.append(b, s); const acts = document.createElement('div'); acts.className = 'acts'; li.append(face(p.look), who, acts);
    const button = (text, onclick, disabled = false) => { const x = document.createElement('button'); Object.assign(x, { textContent: text, onclick, disabled }); acts.append(x); };
    button('Look', () => act('look', p.id));
    if (game.teams) button('Switch side', () => act('side', p.id), team(1 - p.team).length >= 2);
    if (p.bot || !p.online) button('Remove', () => act('remove', p.id));
    return li;
  };
  for (const t of [0, 1]) {
    const rows = (game.teams ? team(t) : players.filter((_, i) => i % 2 === t)).map(card);
    while (rows.length < 2) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = game.teams && rows.length ? 'Room for a partner' : 'Free place'; rows.push(li); }
    $('team' + t).replaceChildren(...rows);
  }
  if (lesson) lessonPlayers();
  $('quit').textContent = hosting ? 'End match' : 'Leave'; 
  const n = [team(0).length, team(1).length], lone = players.length > 0 && (game.teams ? !n[0] || !n[1] : players.length < 2);
  $('start').disabled = !canStart();
  $('addBot').disabled = players.length >= 4;
  $('need').textContent = !players.length ? 'Scan the code with 1 to 4 phones.'
    : !canStart() ? `Waiting for ${players.filter(p => !p.bot && !(p.online && p.ready)).map(p => p.name).join(', ') || 'a phone'}.`
    : lone ? 'A computer player will fill the empty side.' : !game.teams ? `${players.length} players, everyone for themselves.`
    : n[0] + n[1] === 3 ? '2 against 1. The solo player defends a narrower court and is a little faster.' : n[0] === 2 ? 'Doubles, 2 against 2.' : 'Singles, 1 against 1.';
  sendStates();
}
/** Everybody has pressed the button on the phone: go. */
let upTimer = 0;
function readyUp() {
  clearTimeout(upTimer); refresh(); const people = players.filter(p => !p.bot && p.online); if (!people.length || people.some(p => !p.up) || lesson || (match && match.state !== 'over')) return;
  upTimer = setTimeout(() => { for (const p of players) p.up = false; if (!canStart() || lesson) return refresh(); if (!match) open(); else if (match.state === 'over') again(); }, 900);
}
const canStart = () => players.length > 0 && players.every(p => p.bot || (p.online && p.ready));
function changeLook(p) { p.look = (p.look + 1) % 8; showDemo(); }
function chooseGame(id) {
  const g = GAMES.find(g => g.id === id); if (!g || lesson || (match && match.state !== 'over')) return;
  game = g; try { localStorage.setItem('game', id); } catch { /* fine */ }
  lengths();
  if (match) toLobby(); else { refresh(); showDemo(); }
}
function lengths() { const keep = $('target').selectedIndex; $('target').replaceChildren(...game.lengths.map((l, i) => new Option(l, ['short', 'normal', 'long'][i]))); $('target').selectedIndex = keep < 0 ? 1 : keep; }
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
  if (!hosting) return;
  const people = players.filter(p => !p.bot && p.online);
  for (const p of people) {
    const q = inMatch(p.id), over = match?.state === 'over', live = match && !over;
    const serving = !!live && game.rally && match.state === 'serve' && match.server.id === p.id;
    const task = !live || !q ? null : game.rally ? (serving ? { title: 'Your serve', hint: game.id === 'volleyball' || game.id === 'tennis' ? 'Swing to serve. Left or right aims it.' : 'Swing up to serve. Harder goes longer.', act: true } : q.ability ? { title: `Tap: ${POWERS[q.ability].name}`, hint: POWERS[q.ability].hint, power: q.ability } : { title: 'Ready', hint: HINTS[game.id] }) : match.task(p.id);
    const score = match && q ? (game.teams ? `${match.score[q.team]} – ${match.score[1 - q.team]}` : String(match.board()[q.index].score)) : '';
    tell(p.id, {
      t: 'state', name: p.name, known: !!p.ready, learn: lesson && trialOf(p) ? { n: lesson.i + 1, of: lesson.steps.length, title: lesson.step.title, text: lesson.step.text, need: lesson.step.need ?? 1, move: lesson.step.move, meter: lesson.step.meter ?? 0, done: trialOf(p).done } : null, screen: lesson ? (trialOf(p) ? 'learn' : 'lobby') : over && q ? 'over' : live ? (q ? (paused ? 'paused' : 'play') : 'wait') : 'lobby',
      color: game.teams ? ['#b93a28', '#1f65b8'][q ? q.team : p.team] : SOLO_INK[q ? q.index : players.indexOf(p)],
      score, task, practice: !!tryout, won: over && q ? (game.teams ? match.winner === q.team : match.winners.includes(q)) : false,
      canStart: !live && !lesson && canStart(), up: !!p.up, ups: people.filter(q => q.up).length, people: people.length, gear: p.gear ?? '', ability: q?.ability ?? '', need: canStart() ? '' : $('need').textContent,
      games: live || lesson ? null : GAMES.map(g => [g.id, g.name]), game: game.id,
    });
  }
}
const HINTS = {
  badminton: 'Down = smash or clear. Up = lift or net shot. Sideways = drive. Left or right aims.', table: 'High ball? Swing down hard to smash. Sideways = drive. Up = topspin.',
  tennis: 'Sideways = groundstroke. Up = topspin lob. Down = slice or smash.', volleyball: 'First swing passes it up. Then swing down hard to spike.',
};
function fromPhone(id, m) {
  const p = players.find(p => p.id === id); if (!p) return; if (['swing', 'tap', 'hold'].includes(m.t)) moved[id] = performance.now();
  if (m.t === 'pong') { // round trip; the fastest of the last few is the steadiest estimate
    const ms = performance.now() - m.n; if (!(ms > 0 && ms < 4000)) return; // from before this computer took over
    p.trips = [...(p.trips ?? []), ms].slice(-6);
    p.lag = Math.min(...p.trips) / 2000;
    match?.setLag(id, p.lag + viewLag(p));
  } else if (m.t === 'ready') { p.ready = true; p.touch = !!m.touch; refresh(); }
  else if (m.t === 'skip') { if (tryout) endTryout(); else if (lesson?.trials.has(id)) { lesson.trials.delete(id); learned(p); judge(); sendStates(); } }
  else if (lesson && m.t === 'pose') { if (fine(m)) trial(p, { t: 'aim', ...aimFrom(m.s, m.n, gain(m)) }); }
  else if (lesson && ['swing', 'tap', 'hold', 'aim'].includes(m.t)) trial(p, m);
  else if (m.t === 'swing') { if (match && !paused && inMatch(id) && !inMatch(id).bot) match.swing(id, m); }
  else if (m.t === 'tap') { if (match && !paused && inMatch(id) && !inMatch(id).bot) match.tap?.(id); }
  else if (m.t === 'hold') { if (match && !paused) match.hold?.(id, !!m.on, !!p.touch); }
  else if (m.t === 'guard') { if (match && !paused) match.guard?.(id, !!m.on); }
  else if (m.t === 'up') { p.up = !!m.on; readyUp(); }
  else if (m.t === 'aim') { if (match && !paused) match.aim?.(id, +m.x || 0, +m.y || 0, 0, false, true); }
  else if (m.t === 'emote') { const now = performance.now(); if (!Object.hasOwn(EMOTES, m.k) || now - (p.emoted ?? -9e9) < 1500) return; p.emoted = now; share({ t: 'emote', id, k: m.k }); emote(id, m.k); }
  else if (m.t === 'gear') { if (GEAR.some(g => g[0] === m.k)) { p.gear = m.k; refresh(); } }
  else if (m.t === 'look') { if (!match || match.state === 'over') changeLook(p); }
  else if (m.t === 'game') chooseGame(m.id);
  else if (m.t === 'pose') { if (!fine(m)) return; stage.pose(id, m.s, m.n); if (match && screens.length > 1) poses[id] = [m.s, m.n].map(v => v.map(x => +x.toFixed(3))); if (match?.aim && !paused) { const a = aimFrom(m.s, m.n, gain(m)); match.steers ? match.aim(id, a.steer, a.y, a.steer) : match.aim(id, a.x, a.y, a.roll, a.up); } }
  else if (m.t === 'start' && canStart() && !lesson) { if (!match) open(); else if (match.state === 'over') again(); }
}

function emote(id, k) { stage.emote(id, k); sound(EMOTES[k].noise); }
stage.gearOf = id => players.find(p => p.id === id)?.gear;
const gain = m => Math.min(2, Math.max(0.5, +m.g || 1));
const fine = m => [m.s, m.n].every(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite));

/* ---------- tutorial ---------- */
let taught = {}; try { taught = JSON.parse(localStorage.getItem('taught')) || {}; } catch { /* first visit */ }
const learned = p => { taught[game.id] = [...new Set([...(taught[game.id] ?? []), p.id])].slice(-40); try { localStorage.setItem('taught', JSON.stringify(taught)); } catch { /* fine */ } };
const trialOf = p => lesson?.trials.get(p.id);
/** Start pressed: anyone who has not played this game yet gets the tutorial first. */
function open() { const fresh = players.filter(p => !p.bot && p.online && !(taught[game.id] ?? []).includes(p.id)); fresh.length ? teach(practice) : begin(); }
function teach(then = null) {
  if (match || lesson) return; clearTimeout(demoTimer); startDemo();
  lesson = { steps: LESSONS[game.id].steps, i: -1, then, trials: new Map(players.filter(p => !p.bot && p.online).map(p => [p.id, null])), beat: 1.9, clock: 0 };
  $('lobby').hidden = true; $('teach').hidden = false; nextStep();
}
function nextStep() {
  clearTimeout(lesson.timer); if (++lesson.i >= lesson.steps.length) return endLesson();
  const s = lesson.step = lesson.steps[lesson.i]; lesson.timer = null; lesson.clock = 0; for (const id of lesson.trials.keys()) lesson.trials.set(id, new Trial(s));
  showStep(); sendStates();
}
function showStep() {
  const s = lesson.step;
  $('teachStep').textContent = `${game.name}, ${lesson.i + 1} of ${lesson.steps.length}`; $('teachGoal').textContent = LESSONS[game.id].goal; $('teachTitle').textContent = s.title; $('teachText').textContent = s.text; if (s.say && voice) say(`teach-${s.say}`, { wait: 0.35 }); gesture($('teachMove'), s.move);
  $('teachNext').textContent = lesson.i === lesson.steps.length - 1 ? 'Practice game' : 'Next';
  const first = players.find(p => lesson.trials.has(p.id)); stage.coach(demo[s.who]?.id ?? first?.id, { every: 1.9, ...s.show }); sound('click'); lessonPlayers();
}
function lessonPlayers() {
  $('teachWho').replaceChildren(...players.filter(p => trialOf(p)).map(p => { const t = trialOf(p), li = document.createElement('li'), n = document.createElement('span'), m = document.createElement('div'), e = document.createElement('em'), i = document.createElement('i'); li.className = t.done ? 'done' : ''; n.textContent = p.name; e.textContent = t.done ? 'Got it' : (t.step.need ?? 1) > 1 ? `${t.count} of ${t.step.need}` : 'Try it'; m.className = 'meter'; i.style.width = `${t.level * 100}%`; m.append(i); if (t.step.meter) { i.className = t.level >= t.step.meter ? 'hot' : ''; const b = document.createElement('b'); b.style.left = `${t.step.meter * 100}%`; m.append(b); } li.append(n, m, e); return li; }));
}
function trial(p, m) {
  const t = trialOf(p); if (!t) return; const was = t.done, level = t.level, w = lesson.beat, late = lesson.clock % w, off = Math.min(Math.abs(late - 0.1 - (p.lag ?? 0) - (m.ago ?? 0) / 1000), Math.abs(late - w - 0.1 - (p.lag ?? 0)));
  t.input(m, off); if (m.t === 'swing') sound('swish'); if (t.level !== level || t.done !== was || t.step.need) lessonPlayers();
  if (t.done && !was) { sound('good'); tell(p.id, { t: 'cue', k: 'say', title: 'Shabash!', good: true, ms: 1100 }); sendStates(); judge(); }
  else if (!t.done && m.t === 'swing' && t.step.test.beat) tell(p.id, { t: 'cue', k: 'say', title: late < w / 2 && late > 0.1 ? 'A bit late' : 'Too early', ms: 700 });
}
function judge() { if (!lesson) return; if (!lesson.trials.size) return endLesson(); if ([...lesson.trials.values()].every(t => t.done)) { clearTimeout(lesson.timer); lesson.timer = setTimeout(nextStep, 1300); } lessonPlayers(); }
function endLesson(cancel) {
  const { trials, timer } = lesson, then = lesson.then === practice && cancel === true ? begin : lesson.then; clearTimeout(timer); hush(); for (const p of players) if (trials.has(p.id)) learned(p);
  lesson = null; stage.coach(null); $('teach').hidden = true;
  if ((then || cancel !== true) && canStart()) return (then ?? practice)(); $('lobby').hidden = false; refresh(); startDemo();
}
/** The practice ring: phones are told about each beat a little ahead, like in a match. */
function lessonTick(dt) { const w = lesson.beat, was = Math.floor(lesson.clock / w); lesson.clock += dt; if (lesson.step.test.beat && (Math.floor(lesson.clock / w) !== was || lesson.clock === dt)) { sound('tick'); if (hosting) for (const [id, t] of lesson.trials) if (!t.done) tell(id, { t: 'cue', k: 'turn', text: 'Now!', inSec: w - (lesson.clock % w) - (players.find(p => p.id === id)?.lag ?? 0) }); } }

/* ---------- practice: the real game, nothing counts, until everyone has done the basics ---------- */
function practice() {
  const goals = LESSONS[game.id].play, people = players.filter(p => !p.bot && p.online); tryout = { goals, count: new Map(people.map(p => [p.id, goals.map(() => 0)])) }; begin(); if (!match) { tryout = null; return; }
  $('tryout').hidden = false; $('hud').classList.add('trying'); showTryout();
}
function showTryout() {
  $('tryList').replaceChildren(...[...tryout.count].map(([id, c]) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = players.find(p => p.id === id)?.name ?? ''; li.append(b, ...tryout.goals.map(([, n, words], i) => { const s = document.createElement('span'); s.className = c[i] >= n ? 'done' : ''; s.textContent = `${c[i] >= n ? '✓' : '○'} ${words}${n > 1 ? ` (${Math.min(c[i], n)}/${n})` : ''}`; return s; })); return li; }));
}
function tally(e) {
  const c = tryout.count.get(e.id); if (!c || (e.type === 'hit' && e.shot.includes('serve'))) return; let news = false; tryout.goals.forEach(([type, n], i) => { if (e.type === type && c[i] < n) { c[i]++; news = true; if (c[i] === n) { sound('good'); tell(e.id, { t: 'cue', k: 'say', title: 'Shabash!', good: true, ms: 900 }); } } }); if (!news) return; showTryout();
  if ([...tryout.count.values()].every(c => c.every((v, i) => v >= tryout.goals[i][1]))) { tryout.done = true; call('You are ready!', 1800, '#f6d743'); share({ t: 'call', a: ['You are ready!', 1800, '#f6d743'] }); setTimeout(() => { if (tryout?.done) endTryout(); }, 2000); }
}
function endTryout() { if (!tryout) return; tryout = null; $('tryout').hidden = true; $('hud').classList.remove('trying'); match = sender = null; if (canStart()) begin(); else toLobby(); }

/* ---------- match ---------- */
function newBot(t) {
  const [name, look] = BOTS.find(([n]) => !players.some(p => p.bot && p.name === n));
  players.push({ id: 'bot' + ++botCount, name, look, bot: true, online: true, wins: 0, team: t });
}
function begin() {
  if (!canStart()) return; for (const p of players) p.up = false;
  if (game.teams) { for (const t of [0, 1]) if (!team(t).length) { if (players.length < 4) newBot(t); else team(1 - t)[1].team = t; } } else if (players.length < 2) newBot(1);
  const cast = players.map(({ id, name, bot, look }) => ({ id, name, bot: !!bot, look }));
  setup = { game: game.id, seed: Math.random() * 2 ** 32 | 0, cast, teams: [0, 1].map(t => team(t).map(p => p.id)), length: $('target').value, level: tryout ? 'easy' : $('level').value, powers: $('powers').value !== 'off', intro: !tryout };
  trail = [0, 0]; match = build(setup); sender = new Sender(match); hostClock = 0; news = []; poses = {}; sender.delta();
  share({ t: 'look', ...look() }); share({ t: 'match', setup, h: 0, r: match.rng.s, d: sender.full() });
  setLags(); paused = null; result = null; enter(); if (setup.intro) startIntro();
}
/** The same match on every computer. */
const build = s => GAMES.find(g => g.id === s.game).make({ players: s.cast, teams: s.teams.map(t => t.map(id => s.cast.find(p => p.id === id))), length: s.length, level: s.level, powers: s.powers, rng: dice(s.seed) });
/** Shows the match that has just been made. */
function enter() {
  demo = null; clearTimeout(demoTimer); stage.demo = false; stage.coach(null); stage.setGame(match, game.id); motor(null); music(null); seat();
  $('power').hidden = true; $('board').classList.toggle('many', !game.teams);
  $('lobby').hidden = $('overlay').hidden = true; $('hud').hidden = false; $('speed').textContent = ''; $('call').classList.remove('on'); $('meme').classList.remove('on');
  sound(game.rally || game.id === 'penalty' ? 'whistle' : 'dhol');
  prepare(`${VOICES[game.id]} streak hot over`.split(' ').flatMap(k => LINES[k].lines.map((_, i) => `${k}-${i}`)));
  board(); refresh(); if (hosting && !tryout) { told.clear(); for (const k in form) delete form[k]; remark('start'); }
}
/* ---------- before, between and after ---------- */
/** The line-up and a countdown. The match stands still until it is over, on every computer. */
let intro = 0, counted = 0;
function startIntro() {
  intro = 2.4; counted = 0; const sides = game.teams ? match.teams : [match.players.filter((_, i) => i % 2 === 0), match.players.filter((_, i) => i % 2)];
  document.querySelectorAll('#intro .cast').forEach((el, t) => el.replaceChildren(...sides[t].map(p => { const d = document.createElement('div'), n = document.createElement('b'); d.style.setProperty('--c', colorOf(p, !game.teams)); n.textContent = p.name; d.append(face(p.look), n); return d; })));
  $('intro').hidden = false; $('intro').classList.remove('go'); for (const p of match.players) if (!p.bot) tell(p.id, { t: 'cue', k: 'say', title: 'Get ready!', hint: '', good: true, ms: 2600 });
}
function introStep(dt) {
  intro -= dt; const n = Math.ceil(intro / 0.8); if (n === counted || n > 3) return; counted = n; const c = $('count'); c.textContent = n > 0 ? n : 'Khelo!'; c.className = ''; void c.offsetWidth; c.className = 'on'; sound(n > 0 ? 'tick' : 'bell');
  if (n <= 0) { intro = 0; $('intro').classList.add('go'); setTimeout(() => { if (!intro) $('intro').hidden = true; }, 650); }
}
/** A striped banner that sweeps across the screen between rounds. */
let wipeTimer, wiped = '';
function wipe(title, sub = '') { const el = $('wipe'); el.querySelector('b').textContent = title; el.querySelector('span').textContent = sub; el.hidden = true; void el.offsetWidth; el.hidden = false; sound('swish'); clearTimeout(wipeTimer); wipeTimer = setTimeout(() => { el.hidden = true; }, 1500); }
/** The result card: who came where, what was special, and who wants to play again. */
let result = null;
function makeResult(won) {
  const s = match.stats ?? {}, wins = q => players.find(p => p.id === q.id)?.wins ?? 0, one = (list, score, place) => ({ ids: list.map(p => p.id), names: list.map(p => p.name).join(' & '), looks: list.map(p => p.look), color: colorOf(list[0], !game.teams), score, place, wins: Math.max(...list.map(wins)) });
  const rows = game.teams ? [0, 1].map(t => one(match.teams[t], match.score[t], match.teams[t].some(p => won.some(w => w.id === p.id)) ? 1 : 2)).sort((a, b) => a.place - b.place)
    : [...match.players].sort((a, b) => b.points - a.points).map((p, i, l) => one([p], game.id === 'rickshaw' ? '' : p.points, game.id === 'rickshaw' ? i + 1 : l.findIndex(q => q.points === p.points) + 1));
  const facts = game.rally ? [`Longest rally: ${s.longest} shots`, s.fastest ? `Fastest smash: ${s.fastestBy}, ${s.fastest} km/h` : '', players.length === 3 ? 'Next match, someone else plays solo.' : ''] : (match.summary?.() ?? '').split('\n');
  return { rows, facts: facts.filter(Boolean) };
}
function showResult() {
  const on = !!result && match?.state === 'over'; $('overlay').classList.toggle('result', on); $('ovRows').hidden = $('ovKicker').hidden = !on; $('ovUps').textContent = ''; if (!on) return;
  $('ovKicker').textContent = game.name; const key = JSON.stringify(result.rows); if ($('ovRows').dataset.key !== key) { $('ovRows').dataset.key = key; $('ovRows').replaceChildren(...result.rows.map((r, i) => {
    const li = document.createElement('li'), pl = document.createElement('i'), who = document.createElement('div'), n = document.createElement('b'), w = document.createElement('small'), sc = document.createElement('strong'); li.className = `place${r.place}`; li.style.setProperty('--c', r.color); li.style.animationDelay = `${0.25 + (result.rows.length - i) * 0.14}s`; pl.textContent = ['1st', '2nd', '3rd', '4th'][r.place - 1]; n.textContent = r.names; w.textContent = r.wins ? `${r.wins} ${r.wins === 1 ? 'win' : 'wins'} today` : ''; who.className = 'who'; who.append(n, w); sc.textContent = r.score; li.append(pl, ...r.looks.map(face), who, sc); return li; })); }
  const people = players.filter(p => !p.bot && p.online), up = people.filter(p => p.up); $('ovUps').textContent = !people.length ? '' : up.length ? `Ready for a rematch: ${up.map(p => p.name).join(', ')} (${up.length} of ${people.length})` : 'Press “Rematch!” on your phone to go again.';
}

/** The people sitting at this computer: those who scanned the code on its screen. If there are none, everybody. */
function here() { const all = players.filter(p => !p.bot && match.player(p.id)), mine = all.filter(p => p.screen === sid || (hosting && !screens.includes(p.screen))); return mine.length ? mine : all; }
/** Whose view this computer shows: people who sit at different computers do not have to share a screen. */
function seat() {
  const seats = here().map(p => match.player(p.id)), view = $('viewMode').value, people = t => seats.some(p => p.team === t);
  stage.mine = seats; stage.viewers = null;
  stage.split = !!game.rally && (view === 'split' || (view === 'auto' && people(0) && people(1)));
  stage.home = game.rally && !people(0) && people(1) ? 1 : 0;
  if (['rickshaw', 'archery'].includes(game.id) && seats.length) { stage.viewers = seats; stage.split = seats.length > 1; } // everyone gets their own view
  stage.fresh(); layPanels(seats); $('hud').classList.toggle('split', stage.split);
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
  match = sender = null; paused = null; result = null; intro = 0; $('intro').hidden = $('wipe').hidden = true; stage.split = false; tryout = null; $('tryout').hidden = true; $('hud').classList.remove('trying'); $('panels').replaceChildren(); panels = [];
  players = players.filter(p => p.bot || p.online);
  $('overlay').hidden = $('hud').hidden = true; $('lobby').hidden = false;
  motor(null); if (tune) music('lobby'); refresh(); startDemo();
}
function overlay(title, text, main, onMain, alt, onAlt) {
  $('ovTitle').textContent = title; $('ovText').textContent = text;
  $('ovMain').textContent = main; $('ovMain').onclick = onMain; $('ovAlt').textContent = alt; $('ovAlt').onclick = onAlt;
  $('overlay').hidden = false; showResult(); $('ovMain').focus();
}
let shown = [];
function board() {
  const were = shown; shown = match.board().map(r => String(r.score));
  $('board').replaceChildren(...match.board().map((r, i) => {
    const d = document.createElement('div'), n = document.createElement('span'), b = document.createElement('b'); d.className = 'side' + (r.active ? ' serving' : '');
    d.style.setProperty('--c', game.teams ? TEAM_COLORS[r.team] : colorOf(match.players[i], true));
    n.textContent = r.name; b.textContent = r.score; if (were.length === shown.length && were[i] !== shown[i]) b.className = 'bump'; const pic = face((game.teams ? match.teams[r.team][0] : match.players[i]).look);
    const marks = match.players[i]?.marks; if (marks) { const m = document.createElement('small'); m.textContent = marks.slice(-5).map(x => x ? '●' : '○').join('') || '\u00a0'; n.append(m); }
    d.append(...(game.teams && i ? [b, n, pic] : [pic, n, b])); return d;
  }));
  $('progress').textContent = match.note?.() ?? '';
}
let callTimer, memeTimer;
function call(text, ms = 1500, color = '') { $('call').textContent = text; $('call').style.color = color ? `color-mix(in srgb, ${color} 62%, white)` : ''; $('call').classList.remove('on'); void $('call').offsetWidth; $('call').classList.add('on'); clearTimeout(callTimer); callTimer = setTimeout(() => $('call').classList.remove('on'), ms); }
/* Desi commentary: a caption and a recorded voice. The host picks the line, so that everybody hears the same joke. */
const said = {}, form = {}, told = new Set(), AT_OTHER = new Set(['fell', 'kati', 'chappal', 'shove', 'ram', 'big', 'clack', 'block', 'save', 'peel']);
const GOOD = new Set(['winner', 'smash', 'ace', 'goal', 'hoop', 'strike', 'spare', 'bull', 'pot', 'birdie', 'hole1', 'kati', 'last1', 'combo', 'block', 'prize']), BAD = new Set(['out', 'net', 'dropped', 'wide', 'wall', 'none', 'gutter', 'missed', 'oops', 'splash', 'scare', 'wallhit', 'cow', 'pothole', 'cone', 'slip', 'bogey']);
/** key: which moment. who: n did it, m is the other one. */
function meme(key, who = {}, ms = 2600) {
  if (!hosting) return; const at = AT_OTHER.has(key) ? who.m : who.n, p = players.find(p => p.name === at && !p.bot);
  if (p) { const f = form[p.id] ??= { good: 0, bad: 0 }; if (BAD.has(key)) { f.good = 0; if (++f.bad === 3) { key = 'streak'; f.bad = 0; } } else if (GOOD.has(key)) { f.bad = 0; if (++f.good === 3) { key = 'hot'; f.good = 0; } } }
  const l = LINES[key]; if (!l || (talking() && !['over', 'robot', 'start'].includes(key))) return; // one joke at a time
  const n = l.lines.length, i = said[key] = said[key] === undefined ? Math.floor(Math.random() * n) : (said[key] + 1 + (n > 3 ? Math.floor(Math.random() * 2) : 0)) % n, m = { t: 'meme', key, i, at: at ?? '', color: p && match?.player(p.id) ? colorOf(match.player(p.id), !game.teams) : '', ms };
  share(m); showMeme(m);
}
const once = (key, who) => { if (told.has(key)) return false; told.add(key); meme(key, who, 3000); return true; };
function showMeme({ key, i, at, color, ms }) {
  const l = LINES[key], line = l?.lines[i]; if (!line) return; const el = $('meme'); el.querySelector('b').textContent = l.face; el.querySelector('em').textContent = at; el.querySelector('em').hidden = !at; el.style.setProperty('--who', color || '#15251f'); el.querySelector('span').textContent = line.text;
  el.className = ''; void el.offsetWidth; el.className = `on tilt${Math.floor(Math.random() * 3)}`; if (l.noise) sound(l.noise); clearTimeout(memeTimer); memeTimer = setTimeout(() => el.classList.remove('on'), ms); if (voice) say(`${key}-${i}`, { wait: l.noise ? 0.3 : 0 });
}
/** Only heard, for example in the lobby. */
function remark(key) { if (!hosting || !LINES[key]) return; const i = Math.floor(Math.random() * LINES[key].lines.length); share({ t: 'remark', k: `${key}-${i}` }); if (voice && !talking()) say(`${key}-${i}`); }
const VOICES = { badminton: 'smash winner out net dropped ace', table: 'smash winner out net ace dropped', tennis: 'smash winner out net ace dropped', volleyball: 'smash winner out net dropped block', brawl: 'big combo parry slip fell bull2 cooker last1', kites: 'kati loot crow eagle zap', rickshaw: 'cow cart pothole wallhit shove ram chappal peel shield fare paid bus', golf: 'splash bonk gate clack par birdie bogey', archery: 'bull missed pot oops prize agni scare', bowling: 'strike spare none gutter split gold blocked', penalty: 'goal save wide wall post hoop rebound' };
const cap = s => s[0].toUpperCase() + s.slice(1);
const REASON = { winner: 'Winner!', ace: 'Ace!', out: 'Out', net: 'Into the net', dropped: 'Nobody took it' };
const KICK = { goal: 'GOAL!', hoop: 'Through the ring! 2 goals', save: 'Saved!', wide: 'Off target', post: 'Off the post!', wall: 'Into the wall!' };
const PINS = { strike: 'STRIKE!', spare: 'Spare!', none: 'Nothing…', split: 'Split!' };
const GIFT = { rocket: 'Rocket', ghost: 'Bhoot ball', magnet: 'Magnet', chappal: 'Flying chappal', freeze: 'Freeze', confuse: 'Chakkar', double: 'Double points', life: 'Free shot' }, GRAB = { bigpillow: 'Big pillow!', chappal: 'Chappal! Swing to throw', chai: 'Chai: healed and fast', kela: 'Kela!' }, ITEM = { chappal: ['Chappal!', 'Swing down to throw it.'], kela: ['Banana peel!', 'Swing down to drop it behind you.'], nimbu: ['Nimbu mirchi!', 'Swing down: it blocks the next hit.'], bhopu: ['Mega horn!', 'Swing down when others are near.'] };

const moved = {}; let trail = [0, 0]; // when each person last did something, and how far behind each side has been
function onEvent(e) {
  stage.event(e); if (tryout && hosting) tally(e);
  const person = id => { const p = inMatch(id); return p && !p.bot; }, note = (id, m) => { if (person(id)) tell(id, { t: 'cue', ...m }); };
  const lag = id => { const p = players.find(p => p.id === id); return p ? (p.lag ?? 0) - viewLag(p) : 0; }, name = id => inMatch(id)?.name, tint = id => colorOf(inMatch(id), !game.teams);
  switch (e.type) {
    case 'serve': board(); call(`${match.server.name} to serve`, 1400, colorOf(match.server)); sendStates(); break;
    case 'call': board(); call(e.text, 1600); sendStates(); break;
    case 'ready': { board(); sendStates(); const [, now, more] = (match.note?.() ?? '').match(/^([^,:|]*)[,:|]?\s*(.*)$/); if (!tryout && !intro && now && now !== wiped && !game.rally && !/^Wind/.test(now)) wipe(now.trim(), game.id === 'bowling' ? '' : more); wiped = now; break; }
    case 'swing': sound('swish'); break;
    case 'jump': sound('leap'); break;
    case 'turn': note(e.id, { k: 'turn', inSec: e.inSec - lag(e.id), text: game.id === 'penalty' ? 'Dive!' : e.attack ? 'Spike!' : e.incoming ? 'Defend!' : e.chance && e.high ? 'Smash!' : 'Swing!', chance: !!e.chance }); break;
    case 'hit': {
      sound(e.big && game.rally ? 'smash' : game.id === 'badminton' ? 'hit' : { table: 'tick', tennis: 'thock', volleyball: 'thud', penalty: 'thud' }[game.id]);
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
      board(); sound('cheer'); sendStates(); for (const p of match.players) note(p.id, { k: 'say', title: p.team === e.team ? 'Point!' : 'Point lost', good: p.team === e.team });
      call(`${REASON[e.reason]}\u2002Point ${SIDES[e.team]}`, 1900, TEAM_COLORS[e.team]);
      const lead = Math.max(...e.score), [a, b] = [e.score[e.team], e.score[1 - e.team]], star = match.teams[e.team][0].name, loser = match.teams[1 - e.team].find(p => !p.bot) ?? match.teams[1 - e.team][0], fail = ['out', 'net', 'dropped'].includes(e.reason), who = fail ? { n: loser.name, m: star } : { n: star, m: loser.name };
      trail[e.team] = Math.max(trail[e.team], b - a + 1); const asleep = !loser.bot && match.t > 25 && performance.now() - (moved[loser.id] ?? 0) > 15000;
      if (e.over) break; if (asleep) { meme('idle', { n: loser.name }); } else if (a === b && trail[e.team] >= 3 && once('comeback', { n: star })); else if (a - b >= 5 && once('crush', { n: loser.name })); else meme(lead === match.target - 1 && Math.random() < 0.5 ? 'last' : a === 7 && Math.random() < 0.5 ? 'seven' : e.rally >= 12 ? 'long' : e.reason === 'winner' && /smash|spike|kill/.test(e.shot) ? 'smash' : e.reason, who); break; }
    case 'rebound': sound('ooh'); call('Loose ball! Tap!', 1000, '#f6d743'); sendStates(); for (const id of [e.id, e.keeper]) note(id, { k: 'turn', inSec: 0.15, text: 'Tap!', chance: true }); break;
    case 'guard': note(e.id, { k: 'say', title: 'Tap to block!', hint: 'Or swing after it to dig.', good: true, ms: 700 }); break;
    case 'blocked': if (game.id === 'volleyball') { sound('block'); sound('cheer'); call('Blocked!', 900, tint(e.id)); note(e.id, { k: 'say', title: 'What a block!', good: true, ms: 900 }); note(e.to, { k: 'say', title: 'Blocked!', good: false, ms: 700 }); if (Math.random() < 0.6) meme('block', { n: name(e.id), m: name(e.to) }, 1700); }
      else { sound('horn'); sound('clang'); note(e.id, { k: 'say', title: e.strong ? 'Pushed it aside!' : 'Auto in the way!', good: e.strong }); if (!e.strong) meme('blocked', { n: name(e.id) }, 1800); } break;
    case 'gold': sound('coin'); call('Golden pin! +5', 1200, '#f6d743'); note(e.id, { k: 'say', title: 'Golden pin! +5', good: true }); if (Math.random() < 0.6) meme('gold', { n: name(e.id) }, 1800); break;
    case 'kick': board(); sound('cheer'); sendStates(); call(e.ring ? KICK.hoop : KICK[e.key], 1700, e.key === 'goal' ? '#f6d743' : ''); meme(e.ring ? 'hoop' : e.again && e.key === 'goal' ? 'rebound' : e.key, { n: name(e.id), m: name(e.keeper) });
      note(e.id, { k: 'say', title: KICK[e.key], good: e.key === 'goal' }); note(e.keeper, { k: 'say', title: e.key === 'save' ? 'You saved it!' : KICK[e.key], good: e.key !== 'goal' }); break;
    case 'bell': board(); sound('bell'); call({ brawl: 'Fight!', kites: 'Udaao!', golf: 'Go!', archery: 'Shoot!' }[game.id], 900, '#f6d743'); sendStates(); break;
    case 'beat': sound('tick'); if (e.n <= 5) call(String(e.n), 700, '#f6d743'); break;
    case 'dash': sound('leap'); break;
    case 'throw': sound({ nimbu: 'shield', bhopu: 'airhorn' }[e.what] ?? 'swish'); sendStates(); break;
    case 'shielded': sound('shield'); note(e.id, { k: 'say', title: 'Nimbu mirchi saved you!', good: true, ms: 900 }); if (person(e.id)) meme('shield', { n: name(e.id) }, 1700); break;
    case 'fare': sound('good'); sendStates(); note(e.id, { k: 'say', title: 'Passenger on board!', hint: 'Drive through the green ring.', good: true, ms: 1300 }); if (person(e.id) && Math.random() < 0.7) meme('fare', { n: name(e.id) }, 1800); break;
    case 'paid': sound('coin'); sendStates(); note(e.id, { k: 'say', title: 'Dropped off! Full nitro', good: true, ms: 1000 }); if (person(e.id)) meme('paid', { n: name(e.id) }, 1700); break;
    case 'unpaid': sound('ooh'); sendStates(); note(e.id, { k: 'say', title: 'You missed the stop!', good: false, ms: 1000 }); break;
    // bowling
    case 'pick': sound('click'); $('speed').textContent = `${e.text}: ${e.note}`; note(e.id, { k: 'say', title: e.text, hint: e.note, good: true, ms: 1300 }); board(); sendStates(); break;
    case 'roll': sound('roll'); $('speed').textContent = `${e.kmh} km/h`; sendStates(); break;
    case 'impact': sound(e.bomb ? 'bomb' : 'crack'); if (e.bomb) meme('bomb', { n: name(e.id) }, 1500); note(e.id, { k: 'hit', shot: '', quality: 1, word: 'Crack!' }); break;
    case 'knock': sound('pin'); break;
    case 'gutter': sound('land'); meme('gutter', { n: name(e.id) }, 1900); break;
    case 'pins': board(); sound(e.n > 6 || e.key === 'spare' ? 'cheer' : 'ooh'); call(PINS[e.key] ?? `${e.n} ${e.n === 1 ? 'pin' : 'pins'}`, 1600, e.key === 'strike' ? '#f6d743' : ''); if (['strike', 'spare', 'split'].includes(e.key) || (e.key === 'none' && Math.random() < 0.6)) meme(e.key, { n: name(e.id) }); note(e.id, { k: 'say', title: PINS[e.key] ?? `${e.n} down`, good: e.n > 6 || e.key === 'spare' }); break;
    // race
    case 'gun': sound('horn'); call('Chalo!', 1100, '#f6d743'); sendStates(); for (const p of match.players) note(p.id, { k: 'say', title: 'Drive!', hint: 'Tilt to steer. Tap for nitro.', good: true }); break;
    case 'places': board(); break;
    case 'lap': board(); note(e.id, { k: 'say', title: e.last ? 'Last lap!' : `Lap ${e.n}`, good: true, ms: 900 }); break;
    case 'boost': sound('boost'); note(e.id, { k: 'say', title: 'Nitro!', good: true, ms: 700 }); break;
    case 'chai': sound('sip'); note(e.id, { k: 'say', title: 'Chai!', hint: 'More nitro.', good: true, ms: 600 }); break;
    case 'item': sound('good'); sendStates(); note(e.id, { k: 'say', title: ITEM[e.what][0], hint: ITEM[e.what][1], good: true, ms: 1200 }); break;
    case 'drift': if (person(e.id)) { sound('skid'); if (Math.random() < 0.12) meme('drift', { n: name(e.id) }, 1500); } break;
    case 'hop': case 'thump': if (person(e.id)) sound(e.type === 'hop' ? 'leap' : 'thud'); break;
    case 'horn': sound('horn'); break;
    case 'crash': if (!person(e.id)) break; sound(e.what === 'cow' ? 'moo' : 'clang'); note(e.id, { k: 'say', title: { cow: 'Cow!', cart: 'Mangoes!', cone: 'Cone!', pothole: 'Pothole!', wall: 'Wall!', bus: 'Bus!', peel: 'Banana peel!' }[e.what], good: false, ms: 700 }); if (Math.random() < (e.what === 'wall' ? 0.3 : 0.8)) meme(e.what === 'wall' ? 'wallhit' : e.what, { n: name(e.id) }, 1700); break;
    case 'bash': sound('big'); sendStates(); note(e.id, { k: 'hit', shot: name(e.to), quality: 1, word: 'Dhakka!' }); note(e.to, { k: 'say', title: { chappal: 'Chappal hit you!', bhopu: 'Blown away by the horn!' }[e.how] ?? 'Shoved!', good: false, ms: 800 }); if (person(e.id) || person(e.to)) meme(e.how === 'bhopu' ? 'shove' : e.how, { n: name(e.id), m: name(e.to) }, 1700); break;
    case 'finish': board(); sendStates(); note(e.id, { k: 'say', title: ['1st!', '2nd', '3rd', '4th'][e.place - 1], good: e.place === 1 }); if (e.place === 1) { sound('cheer'); call(`${name(e.id)} wins, ${e.time.toFixed(1)} s`, 3000, tint(e.id)); meme('finish', { n: name(e.id) }); } break;
    // archery
    case 'draw': if (person(e.id)) sound('creak'); sendStates(); break;
    case 'loose': sound('twang'); sendStates(); break;
    case 'light': sound('fire'); sendStates(); note(e.id, { k: 'say', title: e.on ? 'Agni baan ready!' : 'Normal arrow', hint: e.on ? 'Your next arrow counts double.' : '', good: true, ms: 1100 }); break;
    case 'prize': board(); sound('coin'); sound('cheer'); sendStates(); pop(e.id, `+${e.n}`); call(`${name(e.id)} hit the flying gift! +${e.n}`, 1500, tint(e.id)); note(e.id, { k: 'say', title: `Flying gift! +${e.n}`, good: true }); meme('prize', { n: name(e.id) }, 1800); break;
    case 'arrow': { board(); const good = e.n > 5; if (e.fire) sound('fire'); if (person(e.id) || e.base === 10) sound(e.kind === 'matka' ? 'smashpot' : e.kind === 'balloon' ? 'pop' : e.n ? 'thock' : 'land'); note(e.id, { k: 'say', title: e.n > 0 ? `${e.n}${e.base === 10 ? '!' : ''}` : e.n < 0 ? String(e.n).replace('-', '−') : 'Missed', hint: e.n === 0 ? 'Check the wind and the distance.' : e.fire ? 'Agni baan: double!' : e.streak ? `Streak bonus +${e.streak}` : '', good, ms: 1000 }); pop(e.id, e.n > 0 ? `+${e.n}` : e.n < 0 ? String(e.n).replace('-', '−') : 'Miss'); if (person(e.id) || Math.random() < 0.25) { if (e.fire && e.base > 5) meme('agni', { n: name(e.id) }, 1700); else if (e.base === 10) meme(e.kind === 'matka' ? 'pot' : 'bull', { n: name(e.id) }, 1700); else if (e.n < 0) meme(e.kind === 'scare' ? 'scare' : 'oops', { n: name(e.id) }, 1700); else if (e.n === 0 && Math.random() < 0.6) meme('missed', { n: name(e.id) }, 1700); } break; }
    case 'end': board(); sendStates(); break;
    // golf
    case 'putt': sound('putt'); board(); sendStates(); break;
    case 'wall': if (e.hard > 2.5) sound('tick'); break;
    case 'clack': sound('tick'); if (person(e.to) && e.hard > 3) meme('clack', { n: name(e.id), m: name(e.to) }, 1700); break;
    case 'boing': sound('boing'); break;
    case 'pipe': sound('pipe'); break;
    case 'coin': board(); sound('coin'); note(e.id, { k: 'say', title: 'Coin! +1', good: true, ms: 600 }); break;
    case 'bonk': if (e.kind === 'gate' && Math.random() < 0.4) meme('gate', { n: name(e.id) }, 1700); sound(e.kind === 'cow' ? 'moo' : e.kind === 'auto' ? 'horn' : e.kind === 'gate' ? 'clang' : 'thud'); if (e.kind === 'cow' && Math.random() < 0.5) meme('bonk', { n: name(e.id) }, 1600); break;
    case 'splash': sound('splash'); note(e.id, { k: 'say', title: 'Splash!', hint: 'One extra shot.', good: false, ms: 1100 }); if (person(e.id) || Math.random() < 0.4) meme('splash', { n: name(e.id) }, 1800); break;
    case 'gift': sound('good'); sendStates(); note(e.id, { k: 'say', title: GIFT[e.g], hint: 'Tap to use it.', good: true, ms: 1300 }); break;
    case 'power': sound('boost'); sendStates(); note(e.id, { k: 'say', title: `${GIFT[e.g]} is on`, hint: 'Now putt.', good: true, ms: 1000 }); break;
    case 'picked': sendStates(); note(e.id, { k: 'say', title: 'Ball picked up', hint: 'Eight shots is the limit.' }); if (person(e.id)) meme('picked'); break;
    case 'sunk': board(); sound('cup'); sound('cheer'); sendStates(); call(`${name(e.id)}: ${e.strokes === 1 ? 'hole in one!' : { birdie: 'birdie!', par: 'par', bogey: `${e.strokes} shots` }[e.key]}`, 1700, tint(e.id)); note(e.id, { k: 'say', title: 'In the hole!', hint: `${e.n} points`, good: true }); meme(e.key === 'ace' ? 'hole1' : e.key, { n: name(e.id) }); break;
    case 'holed': board(); sendStates(); break;
    // pillow fight
    case 'charged': if (game.id === 'kites') { sound('good'); sendStates(); note(e.id, { k: 'say', title: 'Special cut ready!', hint: 'Your next cut goes twice as deep.', good: true, ms: 1300 }); break; }
      if (game.rally) { if (person(e.id)) sound('good'); sendStates(); note(e.id, { k: 'say', title: `Tap: ${POWERS[e.what].name}!`, hint: POWERS[e.what].hint, good: true, ms: 1200, power: e.what }); break; } sound('good'); sendStates(); note(e.id, { k: 'say', title: 'Chakri ready!', hint: 'Your next swing hits all around you.', good: true, ms: 1200 }); if (person(e.id)) meme('combo', { n: name(e.id) }, 1700); break;
    case 'chakri': sound('boost'); sendStates(); call('Chakri!', 600, tint(e.id)); break;
    case 'whistle': sound('steam'); break;
    case 'ripe': note(e.id, { k: 'say', title: 'Charged! Swing!', hint: 'Sideways spins, down slams, up launches.', good: true, ms: 900 }); break;
    case 'tired': note(e.id, { k: 'say', title: 'Out of breath', hint: game.rally ? 'No big smashes for a moment. Play soft.' : 'Rest a second: weak swings only.', good: false, ms: 800 }); break;
    case 'move': sound(e.what === 'leap' ? 'leap' : 'boost'); call({ spin: 'Chakri!', leap: 'Flying smash!', slam: 'Bhookamp!', rocket: 'Rocket uppercut!' }[e.what], 700, tint(e.id)); break;
    case 'slam': sound('bomb'); break;
    case 'parry': sound('shield'); sound('boing'); note(e.id, { k: 'say', title: 'Perfect block! Hit back!', hint: 'They are stunned.', good: true, ms: 1000 }); note(e.by, { k: 'say', title: 'Blocked!', good: false, ms: 700 }); if (person(e.id) && Math.random() < 0.6) meme('parry', { n: name(e.id), m: name(e.by) }, 1500); break;
    case 'guarded': sound('pouf'); note(e.id, { k: 'say', title: 'Guarded', good: true, ms: 400 }); break;
    case 'broken': sound('big'); note(e.id, { k: 'say', title: 'Guard broken!', good: false, ms: 800 }); break;
    case 'toy': sound(e.what === 'duck' ? 'boing' : 'pouf'); break;
    case 'hang': sound('squeak'); sendStates(); note(e.id, { k: 'say', title: 'Hold on! Swing up!', hint: 'Or tap to climb back.', good: false, ms: 1400 }); call(`${name(e.id)} is hanging on!`, 1100, tint(e.id)); break;
    case 'climb': sound('leap'); sendStates(); note(e.id, { k: 'say', title: 'Back up!', good: true, ms: 600 }); break;
    case 'saved': sound('good'); sound('cheer'); sendStates(); call('Second chance!', 1100, tint(e.id)); note(e.id, { k: 'say', title: 'Second chance!', good: true, ms: 1000 }); break;
    // power-ups, in every game
    case 'orb': sound('coin'); break;
    case 'dive': sound('leap'); if (person(e.id)) call('What a dive!', 700, tint(e.id)); break;
    case 'turbo': sound('boost'); note(e.id, { k: 'say', title: 'Drift turbo!', good: true, ms: 600 }); break;
    case 'powered': { const q = POWERS[e.what]; sound(q.bad ? 'zap' : 'shield'); sendStates(); call(`${q.name}!`, 700, q.color); note(e.id, { k: 'say', title: `${q.name}!`, hint: q.bad ? (e.to.length ? 'Got them. Attack!' : 'Their shields held.') : q.hint, good: true, ms: 1200, power: e.what }); for (const id of e.to) note(id, { k: 'say', title: e.what === 'freeze' ? 'Frozen!' : 'Chakkar! Everything is mirrored', good: false, ms: 1100, power: e.what }); break; }
    case 'spent': if (e.what === 'shield') { sound('shield'); note(e.id, { k: 'say', title: 'Shield saved you!', good: true, ms: 700 }); } break;
    case 'boom': sound('bomb'); if (Math.random() < 0.7) meme('cooker', {}, 1700); break;
    case 'saand': sound('moo'); sound('gallop'); call('Saand! Get off the red line!', 1500, '#ff5a45'); if (Math.random() < 0.6) meme('bull2', {}, 1900); break;
    case 'whack': if (!e.id) { sound('big'); note(e.to, { k: 'say', title: e.shot === 'cooker' ? 'Cooker blast!' : 'The bull got you!', good: false, ms: 700 }); break; } if (e.shot === undefined) { sound('big'); meme('chappal', { n: name(e.id), m: name(e.to) }, 1700); note(e.to, { k: 'say', title: 'Your ball got whacked!', good: false }); sendStates(); break; }
      sound(e.big ? 'big' : 'pouf'); note(e.id, { k: 'hit', shot: name(e.to), quality: 1, big: e.big, word: e.big ? 'Dhishoom!' : 'Whack!' }); note(e.to, { k: 'say', title: 'Ouch!', good: false, ms: 400 }); if (e.big && Math.random() < 0.35) meme('big', { n: name(e.id), m: name(e.to) }, 1300); break;
    case 'dodge': sound('squeak'); note(e.id, e.neat ? { k: 'say', title: 'Perfect! Hit back!', hint: 'Extra strong for two seconds.', good: true, ms: 1000 } : { k: 'say', title: 'Dodged!', good: true, ms: 600 }); if (e.neat && person(e.id) && Math.random() < 0.6) meme('parry', { n: name(e.id), m: name(e.by) }, 1500); break;
    case 'grab': sound(e.what === 'kela' ? 'slip' : 'good'); sendStates(); note(e.id, { k: 'say', title: GRAB[e.what], good: e.what !== 'kela', ms: 900 }); if (e.what === 'kela') meme('slip', { n: name(e.id) }, 1500); break;
    case 'fell': sound('fall'); sound('ooh'); sendStates(); note(e.id, { k: 'say', title: 'You fell off!', hint: 'Back next round.', good: false }); meme('fell', { m: name(e.id), n: name(e.by) }, 1900); break;
    case 'round': board(); sound('bell'); sound('cheer'); sendStates(); call(`${name(e.id)} is the last one up!`, 2200, tint(e.id)); meme('last1', { n: name(e.id) }, 2600); note(e.id, { k: 'say', title: 'You won the round!', good: true }); break;
    // kites
    case 'crossed': if (person(e.id)) { sound('tick'); note(e.id, { k: 'say', title: 'Pull now!', hint: 'Swing up to cut, down to go slack.', good: true, ms: 700 }); } break;
    case 'saw': sound('saw'); note(e.id, { k: 'hit', shot: '', quality: 1, word: 'Khich!' }); note(e.to, { k: 'say', title: 'They are cutting you!', hint: 'Pull back, or swing down to go slack.', good: false, ms: 700 }); break;
    case 'kati': board(); sound('cheer'); sound('snap'); sendStates(); call(`${name(e.to)}: kati patang!`, 1500, tint(e.to)); meme(e.id ? 'kati' : 'crow', { n: name(e.id), m: name(e.to) }, 2000); note(e.id, { k: 'say', title: 'Kai po che!', good: true }); note(e.to, { k: 'say', title: e.how === 'snap' ? 'Your string snapped!' : 'Kati patang!', hint: e.n ? `${e.n} ${e.n === 1 ? 'kite' : 'kites'} left.` : 'That was your last kite.', good: false }); break;
    case 'knocked': board(); sendStates(); call(`${name(e.id)} is out of kites!`, 1800, tint(e.id)); break;
    case 'sent': sound('caw'); note(e.id, { k: 'say', title: 'Crow sent!', good: true, ms: 700 }); break;
    case 'tight': sound('creak'); note(e.id, { k: 'say', title: 'String too tight!', hint: 'Lift your finger or swing down.', good: false, ms: 900 }); break;
    case 'dheel': sound('swish'); note(e.id, { k: 'say', title: 'Dheel!', hint: 'Slack string: hard to cut.', good: true, ms: 700 }); break;
    case 'slip': note(e.by, { k: 'say', title: 'They went slack!', hint: 'Your own string is fraying.', good: false, ms: 800 }); break;
    case 'special': sound('boost'); sound('saw'); call('Special cut!', 800, tint(e.id)); break;
    case 'gust': sound('swish'); call(e.way < 0 ? '← Gust of wind!' : 'Gust of wind! →', 1200, '#d8f3ff'); break;
    case 'lift': if (person(e.id)) sound('boost'); note(e.id, { k: 'say', title: 'Rising air!', good: true, ms: 600 }); break;
    case 'star': board(); sound('good'); note(e.id, { k: 'say', title: `+${e.n}`, good: true, ms: 500 }); break;
    case 'loot': board(); sound('good'); meme('loot', { n: name(e.id) }, 1500); break;
    case 'glass': sound('shield'); note(e.id, { k: 'say', title: 'Glass string!', hint: 'You cut twice as fast.', good: true, ms: 1200 }); break;
    case 'storm': sound('zap'); call('Storm! Keep out of the cloud', 1500); break;
    case 'eagle': sound('screech'); call('Eagle! It hunts the leader', 1500, '#f6d743'); meme('eagle', {}, 1800); break;
    case 'scared': board(); sound('screech'); note(e.id, { k: 'say', title: 'Eagle chased off!', good: true, ms: 900 }); break;
    case 'zap': sound('zap'); note(e.id, { k: 'say', title: 'Lightning!', hint: 'Fly out of the cloud.', good: false, ms: 900 }); if (person(e.id)) meme('zap', { n: name(e.id) }, 1700); break;
    case 'double': sound('bell'); sound('zap'); call('Toofan! Strings do not mend any more', 2200, '#f6d743'); break;
    case 'peck': sound(e.eagle ? 'screech' : 'caw'); note(e.id, { k: 'say', title: e.eagle ? 'Eagle! Swing at it!' : 'Crow!', good: false, ms: 600 }); if (person(e.id)) meme(e.eagle ? 'eagle' : 'crow', { n: name(e.id) }, 1500); break;
    case 'over': {
      if (!hosting && tryout) break;
      if (tryout?.done) { endTryout(); break; }
      if (tryout) { match = sender = null; begin(); break; } // still learning: go again
      motor(null); if (tune) music('party'); sound('win'); sound('cheer'); board();
      if (!hosting) break; // the host sends the result card
      const won = game.rally ? match.teams[e.team] : match.winners; for (const w of won) { const p = players.find(p => p.id === w.id); if (p) p.wins = (p.wins ?? 0) + 1; }
      const names = won.map(p => p.name).join(' & '), s = match.stats, sad = players.find(p => !p.bot && !won.some(w => w.id === p.id)); hush(); if (won.every(p => p.bot) && sad) meme('robot', { n: sad.name }, 4500); else meme('over', { n: names }, 4500);
      result = makeResult(won); share({ t: 'look', ...look() }); overlay(`${names} ${won.length > 1 ? (game.teams ? 'win!' : 'share the win!') : 'wins!'}`, result.facts.join('\n'), 'Play again', again, 'Choose another game', toLobby);
      refresh(); }
  }
}

/* ---------- controls ---------- */
setInterval(() => { if (!hosting) return; for (const p of players) if (!p.bot && p.online) tell(p.id, { t: 'ping', n: performance.now() }); share({ t: 'ping', n: performance.now() }); }, 2000);
for (const k of SETTINGS) $(k).onchange = () => act('set', k, $(k).selectedIndex);
try { $('quality').value = localStorage.getItem('khel.quality') || 'auto'; } catch { /* fine */ } if ($('quality').selectedIndex < 0) $('quality').value = 'auto';
$('quality').onchange = () => { try { localStorage.setItem('khel.quality', $('quality').value); } catch { /* fine */ } stage.setQuality($('quality').value); if (!match) showDemo(); }; stage.setQuality($('quality').value);
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('share').value); } catch { $('share').select(); document.execCommand('copy'); } $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1600); };
$('watch').onsubmit = e => { e.preventDefault(); const c = $('friend').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.href = `/?room=${c}`; };
$('net').onchange = showCode;
$('start').onclick = () => act('open');
$('how').onclick = () => act('teach');
$('teachNext').onclick = () => act('next');
$('teachSkip').onclick = () => act('skip');
$('trySkip').onclick = () => act('real');
$('tune').onclick = () => { tune = !tune; $('tune').textContent = tune ? 'Music on' : 'Music off'; if (!tune) music(null); };
stage.onStep = v => { if (match && Math.random() < 0.8) sound(game.id === 'badminton' && Math.random() < 0.12 ? 'squeak' : 'step'); };
$('addBot').onclick = () => act('bot');
$('games').replaceChildren(...GAMES.map(g => { const b = document.createElement('button'), n = document.createElement('b'), i = document.createElement('img'); b.dataset.id = g.id; b.title = g.blurb; n.textContent = g.name; i.src = `/art/${g.id}.webp`; i.alt = ''; b.append(i, n); b.onclick = () => act('game', g.id); return b; }));
$('quit').onclick = () => { if (hosting) toLobby(); else location.href = '/'; };
$('sound').onclick = () => { muted = !muted; setMuted(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; };
$('voice').onclick = () => { voice = !voice; $('voice').textContent = voice ? 'Voice on' : 'Voice off'; if (!voice) hush(); };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
const wake = () => { unlockAudio(); setMuted(muted); if (!match && tune) music('lobby'); };
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
setInterval(() => { $('wake').hidden = soundReady(); }, 700); // browsers keep a page silent until someone clicks on it

let last = performance.now();
function step(dt) {
  if (intro > 0 && match && !paused) { introStep(dt); shareLook(dt); stage.frame(dt); return; }
  if (match && follower) { if (!paused) follower.step(dt); }
  else if (match && !paused) {
    match.update(dt); hostClock += dt; sinceTick += dt; const list = match.takeEvents(), m = match;
    if (screens.length > 1) { news.push(...list); if (sinceTick >= 0.05 || list.length) flush(); }
    for (const e of list) { if (match !== m) break; onEvent(e); }
  }
  else if (lesson) lessonTick(dt);
  else if (demo) { demo.update(dt); for (const e of demo.takeEvents()) stage.event(e); if (demo.state === 'over' && (demo.stateT ?? 9) > 5) startDemo(); }
  shareLook(dt);
  if (match && !paused) live();
  stage.frame(paused ? 0 : dt);
}
/* A small card for each person: laps and nitro, arrows and wind, damage, string… In split screen it sits in their own view. */
let panels = [];
function layPanels(list) {
  panels = match.panel ? (stage.viewers ? list : match.players).map((p, i) => {
    const d = document.createElement('div'), n = document.createElement('b'), t = document.createElement('span'), m = document.createElement('div'), f = document.createElement('i'), l = document.createElement('small'), m2 = document.createElement('div'), f2 = document.createElement('i'); m2.className = 'meter thin'; m2.append(f2); d.className = `panel${game.rally && p.team ? ' right' : ''}`; d.style.setProperty('--c', colorOf(p, true)); n.textContent = p.name; m.className = 'meter'; m.append(f); d.append(n, t, m, ...(match.panel(p).bar2 === undefined ? [] : [m2]), l);
    const o = { p, d, t, m, f, l, f2, was: '' }; if (!stage.viewers) return o;
    const v = document.createElement('div'), c = cells(list.length)[i]; v.className = `view of${list.length}`; Object.assign(v.style, { left: `${c[0] * 100}%`, top: `${(1 - c[1] - c[3]) * 100}%`, width: `${c[2] * 100}%`, height: `${c[3] * 100}%` }); v.append(d); o.v = v;
    if (game.id === 'archery') { v.insertAdjacentHTML('beforeend', '<svg class="sight" preserveAspectRatio="xMidYMid slice"></svg><i class="dot"></i>'); o.sight = v.querySelector('svg'); o.dot = v.querySelector('.dot'); }
    o.pop = document.createElement('em'); v.append(o.pop); return o;
  }) : [];
  $('panels').className = stage.viewers ? 'split' : ['golf', 'brawl'].includes(game.id) ? 'column' : game.rally ? 'corners' : ''; $('panels').replaceChildren(...panels.map(o => o.v ?? o.d));
}
function pop(id, text) { const o = panels.find(o => o.p.id === id); if (!o?.pop) return; o.pop.textContent = text; o.pop.className = ''; void o.pop.offsetWidth; o.pop.className = 'on'; }
/** Marks in the archery sight, in thousandths of a radian: how far an arrow drops at each distance. */
function sight(o) {
  const d = match.now.d, fov = stage.scope(d) * Math.PI / 180 * 1000, id = d; if (o.sightFor === id) return; o.sightFor = id; const h = fov / 2, u = fov / 100; o.sight.setAttribute('viewBox', `${-h} ${-h} ${fov} ${fov}`);
  const marks = [30, 40, 50, 60].map(m => { const y = -Math.atan(match.dropAt(m) / m) * 1000; return y < h * 0.9 ? `<path d="M${-u * 5} ${y}H${u * 5}"/><text x="${u * 6.5}" y="${y + u * 1.4}" font-size="${u * 4}">${m}</text>` : ''; }).join('');
  o.sight.innerHTML = `<circle r="${h * 1.9}" fill="none" stroke="#0009" stroke-width="${h * 1.95}"/><g fill="none" stroke="#111" stroke-width="${u * 0.45}"><circle r="${h * 0.92}" stroke-width="${u * 1.6}"/><path d="M${-h * 0.92} 0H${-u * 2}M${u * 2} 0H${h * 0.92}M0 ${-h * 0.92}V${-u * 2}M0 ${u * 2}V${h * 0.92}"/>${marks.replaceAll('<text', '<text stroke="none" fill="#111"')}</g><circle r="${u * 0.7}" fill="#e2372b"/>`;
}
/** The power-ups each player has, beside their name on the scoreboard, running down like a clock. */
function chips() {
  if (stage.now - (chips.at ?? -1) < 0.1 && stage.now > chips.at) return; chips.at = stage.now;
  match.players.forEach((p, i) => {
    const side = $('board').children[game.teams ? p.team : i]; if (!side) return; let row = side.querySelector(`.chips[data-id="${p.id}"]`); const list = match.state === 'over' ? [] : active(match, p); if (!list.length) return void row?.remove();
    if (!row) { row = document.createElement('i'); row.className = 'chips'; row.dataset.id = p.id; side.append(row); }
    const key = list.map(q => q[0]).join(); if (row.dataset.key !== key) { row.dataset.key = key; row.innerHTML = list.map(([k]) => `<span style="--p:${POWERS[k].color}" title="${POWERS[k].name}"><svg viewBox="0 0 24 24"><path d="${POWERS[k].icon}"/></svg></span>`).join(''); }
    list.forEach(([, left], n) => row.children[n].style.setProperty('--k', left.toFixed(2)));
  });
}
/** Things that change every frame: power, panels and the engine note. */
function live() {
  if (game.id === 'penalty') { const on = match.charge !== null && match.state === 'aim'; $('power').hidden = !on; if (on) $('power').firstElementChild.style.transform = `scaleX(${swell(match.t - match.charge)})`; }
  if (game.id === 'rickshaw') { const p = stage.mine?.[0] ?? match.players[0]; match.state === 'race' ? motor(Math.min(1, p.speed / 27)) : motor(null); }
  chips();
  const hide = match.state === 'over'; if ($('panels').hidden !== hide) $('panels').hidden = hide; if (hide) return;
  for (const o of panels) {
    const q = match.panel(o.p), id = `${q.text}|${q.label}|${q.hot}|${q.bar === null}`; if (o.was !== id) { o.was = id; o.t.textContent = q.text; o.l.textContent = q.label; o.f.className = q.hot ? 'hot' : ''; o.m.hidden = q.bar === null; if (!o.p.bot && o.said !== q.label && game.id !== 'archery') { o.said = q.label; } }
    if (q.bar !== null) o.f.style.transform = `scaleX(${q.bar.toFixed(3)})`; if (q.bar2 !== undefined) { o.f2.style.transform = `scaleX(${q.bar2.toFixed(3)})`; o.f2.className = q.hot2 ? 'hot' : ''; }
    if (o.sight) { const on = match.state === 'shoot' && (o.p.drawn !== null || stage.now - (o.p.keptAt ?? -9) < match.now.d / 55 + 0.5); if (o.on !== on) { o.on = on; o.sight.style.display = on ? 'block' : 'none'; o.dot.style.display = on || match.state === 'result' ? 'none' : 'block'; } if (match.state === 'result') o.dot.style.display = 'none'; sight(o); }
  }
}
function loop(now) { if (now > last) { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
// Browsers stop drawing a tab nobody looks at. The host must not stop with it: the others are still playing.
const beat = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })));
beat.onmessage = () => { const now = performance.now(); if (document.hidden && hosting && screens.length > 1 && now > last) { const dt = Math.min(0.1, (now - last) / 1000); last = now; stage.asleep = true; step(dt); stage.asleep = false; } };
window.badminton = { get match() { return match; }, get demo() { return demo; }, chooseGame, begin, open, teach, get lesson() { return lesson; }, fromPhone, get players() { return players; }, stage, step }; // for tests and debugging
chooseGame(game.id); connect(); everybody(); // fetches all the people while the lobby is showing
