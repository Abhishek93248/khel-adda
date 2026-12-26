import { poseFromAngles, headingOf, toPlayer, SwingDetector } from '/motion.js';

const $ = id => document.getElementById(id);
const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let token = store.get('racket.token');
if (!/^[a-f0-9]{32}$/.test(token || '')) {
  token = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  store.set('racket.token', token);
}
$('name').value = store.get('racket.name') || '';

const FEEL = [['soft', 1.35], ['normal', 1], ['hard', 0.75]];
let feel = Math.max(0, FEEL.findIndex(f => f[0] === store.get('racket.feel')));
if (!store.get('racket.feel')) feel = 1;
const detector = new SwingDetector(FEEL[feel][1]);
let name = '', joined = false, closed = false, touch = false, screen = 'join';
let pose = null, heading = [0, 1], sawMotion = false, lastPoseSent = 0, info = { screen: 'lobby' };

function show(id) { screen = id; for (const s of ['join', 'grip', 'racket']) $(s).hidden = s !== id; }

/* ---------- connection: websocket, or polling if the phone refuses it ---------- */
let ws = null, polling = false, outbox = [], retry = 0, everOpen = false;
const hello = () => ({ t: 'hello', room, token, name });

function send(msg) {
  if (polling) { if (outbox.length < 60) outbox.push(msg); }
  else if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
}
const toGame = m => send({ t: 'm', m });

function connect() {
  if (closed || polling) return;
  const sock = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const giveUp = setTimeout(() => sock.close(), 3000);
  sock.onopen = () => { clearTimeout(giveUp); everOpen = true; retry = Math.min(retry, 2); sock.send(JSON.stringify(hello())); };
  sock.onmessage = e => receive(JSON.parse(e.data));
  sock.onclose = e => {
    clearTimeout(giveUp);
    if (ws !== sock || closed) return;
    if (e.code === 4001) { closed = true; return status('Playing in another tab', 'This phone joined from a newer tab.'); }
    if (!everOpen) { polling = true; return poll(true); }
    status('Reconnecting…');
    setTimeout(connect, Math.min(4000, 300 * 2 ** retry++));
  };
}

async function poll(first) {
  let fails = 0;
  while (!closed) {
    const out = outbox.splice(0);
    try {
      const r = await fetch('/api/poll', { method: 'POST', body: JSON.stringify({ ...hello(), hello: first, out }) });
      for (const m of await r.json()) receive(m);
      first = false; fails = 0;
    } catch {
      if (++fails === 3) joined ? status('Reconnecting…') : fail('Could not reach the game. Check this phone is on the same Wi-Fi as the big screen.');
      await new Promise(d => setTimeout(d, 700));
    }
    await new Promise(d => setTimeout(d, info.screen === 'play' ? 35 : 250));
  }
}

let lostSince = 0;
function receive(m) {
  if (m.t === 'ok') {
    if (!joined) { joined = true; show('grip'); }
    if (screen === 'racket') toGame({ t: 'ready', touch });
    lostSince = 0;
  } else if (m.t === 'ping') toGame({ t: 'pong', n: m.n });
  else if (m.t === 'err' && m.gone && joined && performance.now() - (lostSince ||= performance.now()) < 45000) status('Reconnecting…'); // the server restarted; the big screen will bring the room back
  else if (m.t === 'err') { closed = true; joined = false; fail(m.why); }
  else if (m.t === 'closed') { closed = true; status('Game closed', 'Scan the code again to rejoin.'); }
  else if (m.t === 'state') { info = m; render(); }
  else if (m.t === 'cue') cue(m);
}
function fail(text) { show('join'); $('joinMsg').textContent = text; $('form').querySelector('button').disabled = false; }

/* ---------- what the player sees ---------- */
let cueTimer = 0, nowTimer = 0;
function status(title, hint = '') { $('cue').textContent = title; $('hint').textContent = hint; }
function idle() {
  $('racket').classList.remove('now');
  if (info.screen === 'play') status(info.serving ? 'Your serve' : 'Ready', info.serving ? (touch ? 'Swipe up to serve' : 'Swing up to serve') : (touch ? 'Swipe down for overhead, up for underhand' : 'Racket up for overhead, down for underhand'));
  else if (info.screen === 'paused') status('Paused', 'A player lost connection.');
  else if (info.screen === 'wait') status('Next match', 'A match is running. You will be in the next one.');
  else if (info.screen === 'over') status(info.won ? 'You won!' : 'Good game', '');
  else status("You're in", info.canStart ? 'Start when everyone has joined.' : info.need || 'Waiting for another player.');
}
let notice = 0; // while a longer message is showing, state updates must not wipe it
function render() {
  document.documentElement.style.setProperty('--team', info.color || '#1b6b5c');
  $('who').textContent = info.name || name;
  $('score').textContent = info.score ? info.score.join(' – ') : '';
  $('go').hidden = !info.canStart;
  $('go').textContent = info.screen === 'over' ? 'Play again' : 'Start match';
  if (performance.now() > notice || info.screen === 'play') idle();
}
function flash(title, hint, ms) { clearTimeout(cueTimer); status(title, hint); cueTimer = setTimeout(idle, ms); }
function cue(m) {
  clearTimeout(nowTimer); $('racket').classList.remove('now');
  if (m.k === 'turn') {
    clearTimeout(cueTimer);
    status('Get ready', '');
    nowTimer = setTimeout(() => { status('Swing!', ''); $('racket').classList.add('now'); nowTimer = setTimeout(idle, 380); }, Math.max(0, m.inSec * 1000 - 130));
  } else if (m.k === 'hit') { buzz(m.quality > 0.7 ? [35] : [15, 30, 15]); thwack(m.shot === 'smash'); flash(m.quality > 0.85 ? 'Perfect' : m.quality > 0.55 ? 'Good' : 'Mistimed', m.shot === 'smash' ? `Smash, ${m.kmh} km/h` : m.shot, 900); }
  else if (m.k === 'miss') flash('Missed', '', 700);
  else if (m.k === 'point') { buzz(m.won ? [60, 60, 60] : [120]); flash(m.won ? 'Point!' : 'Point lost', '', 1700); }
}
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* unsupported */ } };

let audio = null;
function thwack(hard) {
  if (!audio || audio.state !== 'running') return;
  const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(hard ? 620 : 460, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.09);
  g.gain.setValueAtTime(hard ? 0.9 : 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.15);
}

/* ---------- motion ---------- */
let rate = 0;
function onOrientation(e) {
  if (e.alpha === null || e.beta === null) return;
  pose = poseFromAngles(e.alpha, e.beta, e.gamma || 0);
  sawMotion = true;
  const now = performance.now();
  if (screen === 'racket' && !touch && info.screen === 'play' && now - lastPoseSent > 33) {
    lastPoseSent = now;
    const r = v => toPlayer(v, heading).map(x => Math.round(x * 100) / 100);
    toGame({ t: 'pose', s: r(pose.shaft), n: r(pose.normal) });
  }
}
function onMotion(e) {
  const r = e.rotationRate;
  if (!r || r.alpha === null || !pose || screen !== 'racket' || touch) return;
  rate = Math.hypot(r.alpha, r.beta, r.gamma);
  const s = detector.feed(performance.now(), rate, toPlayer(pose.shaft, heading));
  if (s) toGame({ t: 'swing', ...s });
}
async function enableMotion() {
  if (!window.isSecureContext || !('DeviceMotionEvent' in window)) return false;
  try {
    // iPhones ask the player, and only from a tap. Both requests must start inside that tap.
    const asks = [DeviceMotionEvent, DeviceOrientationEvent].map(E => E.requestPermission ? E.requestPermission() : 'granted');
    if ((await Promise.all(asks)).some(a => a !== 'granted')) return false;
  } catch { return false; }
  addEventListener('deviceorientation', onOrientation);
  addEventListener('devicemotion', onMotion);
  return true;
}

/* ---------- swipes, for phones without motion sensors ---------- */
let start = null;
$('pad').addEventListener('pointerdown', e => { start = { x: e.clientX, y: e.clientY, t: performance.now() }; $('pad').setPointerCapture(e.pointerId); });
$('pad').addEventListener('pointermove', e => {
  if (!touch || !start) return;
  const dx = e.clientX - start.x, dy = e.clientY - start.y, d = Math.hypot(dx, dy);
  if (d < 70) return;
  const speed = d / Math.max(8, performance.now() - start.t); // px per ms
  toGame({ t: 'swing', kind: dy < 0 ? 'under' : 'over', power: Math.min(1, Math.max(0.05, speed / 2.6)), aim: Math.max(-1, Math.min(1, dx / d * 1.4)) });
  start = null;
});
for (const ev of ['pointerup', 'pointercancel']) $('pad').addEventListener(ev, () => { start = null; });

/* ---------- buttons ---------- */
let motionOk = false, lock = null;
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* unsupported */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && joined) keepAwake(); });
document.addEventListener('contextmenu', e => e.preventDefault());

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  $('name').blur();
  name = $('name').value.trim() || 'Player';
  store.set('racket.name', $('name').value.trim());
  $('form').querySelector('button').disabled = true;
  $('joinMsg').textContent = 'Joining…';
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* no sound */ }
  motionOk ||= await enableMotion();
  keepAwake();
  closed = false; polling ? poll(true) : connect();
});
function enterRacket(useTouch) {
  touch = useTouch;
  if (!touch && pose) heading = headingOf(pose);
  detector.reset();
  $('mode').textContent = touch ? 'Use motion' : 'Use swipes';
  $('recentre').hidden = $('feel').hidden = touch;
  show('racket');
  render();
  toGame({ t: 'ready', touch });
}
$('aimed').onclick = () => {
  if (motionOk && sawMotion) return enterRacket(false);
  enterRacket(true);
  notice = performance.now() + 6000;
  flash('Swipe to play', motionOk ? 'This phone is not reporting motion.' : 'Motion access is off. Reload and allow it to swing for real.', 6000);
};
$('useTouch').onclick = () => enterRacket(true);
$('mode').onclick = () => touch ? show('grip') : enterRacket(true);
$('recentre').onclick = () => { if (pose) heading = headingOf(pose); detector.reset(); flash('Aimed', 'That direction is now straight ahead.', 1200); };
$('feel').onclick = () => { feel = (feel + 1) % 3; store.set('racket.feel', FEEL[feel][0]); detector.sensitivity = FEEL[feel][1]; label(); flash(FEEL[feel][0][0].toUpperCase() + FEEL[feel][0].slice(1) + ' swings', ['Small swings hit hard.', 'The standard setting.', 'You need big swings.'][feel], 1500); };
$('go').onclick = () => toGame({ t: 'start' });
const label = () => { $('feel').textContent = `Swing: ${FEEL[feel][0]}`; };
label();
if (!room) fail('Scan the QR code on the big screen to join.');
