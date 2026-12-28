import { poseFromAngles, headingOf, toPlayer, recentre, SwingDetector } from '/motion.js';
import { gesture } from '/gesture.js';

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
const hello = () => ({ t: 'hello', room, token, name, screen: new URLSearchParams(location.search).get('s') ?? '' }); // whose code was scanned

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
    await new Promise(d => setTimeout(d, acting2() ? 35 : 250));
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
// The same instructions, worded for people who swipe instead of moving the phone.
const WORDS = [[/\b([Ss])wing\b/g, '$1wipe'], ['Point at the target.', 'Drag to look at the target.'], [/(moves with|follows) the phone/g, '$1 your finger'], ['Point your phone at', 'Drag towards'], ['Point your phone to', 'Drag to'], [/follows? your phone/g, m => m.replace('phone', 'finger')], ['Hold the phone like a handlebar and tilt it.', 'Drag left and right.'], ['Tilt the phone left, right, forwards or back.', 'Drag a finger the way you want to go.'], ['bring the phone down fast', 'swipe down fast'], ['Bring the phone down fast', 'Swipe down fast'], ['Move the phone like a racket, from low to high.', 'From low to high on the screen.'], ['Tilt the phone left', 'Drag left'], ['the phone towards you', 'down'], [/\b(Point|Tilt your wrist|Tilt)\b/g, 'Drag'], [/\bpoint\b/g, 'drag']];
const swipes = s => touch ? WORDS.reduce((t, [a, b]) => t.replace(a, b), s ?? '') : s ?? '';
const acting2 = () => info.screen === 'play' || info.screen === 'learn';
function power(v) { const min = info.learn?.meter || 0.4; $('fill').style.width = `${v * 100}%`; $('fill').className = v >= min ? 'hot' : ''; $('line').style.left = `${min * 100}%`; }
function idle() {
  $('racket').classList.remove('now');
  if (info.screen === 'learn') { const l = info.learn; return l.done ? status('Shabash!', l.n < l.of ? 'Next one coming up.' : 'You are ready to play.') : status(swipes(l.title), swipes(l.text)); }
  if (info.screen === 'play') status(swipes(info.task?.title ?? 'Ready'), swipes(info.task?.hint));
  else if (info.screen === 'paused') status('Paused', 'A player lost connection.');
  else if (info.screen === 'wait') status('Next match', 'A match is running. You will be in the next one.');
  else if (info.screen === 'over') status(info.won ? 'You won!' : 'Good game', '');
  else status("You're in", info.canStart ? (touch ? 'Start when everyone has joined.' : 'Try a swing now to see how it reads.') : info.need || 'Waiting for another player.');
}
let shown = '', acting = false, notice = 0; // while a longer message is showing, state updates must not wipe it
function render() {
  document.documentElement.style.setProperty('--team', info.color || '#1b6b5c');
  $('who').textContent = info.name || name;
  $('score').textContent = info.score || '';
  $('go').hidden = !info.canStart;
  $('go').textContent = info.screen === 'over' ? 'Play again' : 'Start';
  $('pick').hidden = !info.games;
  const l = info.learn; $('racket').classList.toggle('learn', !!l); $('move').hidden = !l; $('skip').hidden = !l && !info.practice; $('skip').textContent = l ? 'Skip tutorial' : 'Practice game. Start the real match'; $('meter').hidden = !l?.meter; if (l) { gesture($('move'), l.move, touch); if (l.n + l.title !== shown) { shown = l.n + l.title; power(0); buzz([30]); clearTimeout(cueTimer); notice = 0; } }
  if (info.games && document.activeElement !== $('game')) { if ($('game').length !== info.games.length) $('game').replaceChildren(...info.games.map(([id, n]) => new Option(n, id))); $('game').value = info.game; }
  if (info.task?.act && !acting) buzz([40, 50, 40]); acting = !!info.task?.act;
  if (performance.now() > notice) idle();
}
function flash(title, hint, ms) { clearTimeout(cueTimer); notice = performance.now() + ms - 20; status(title, hint); cueTimer = setTimeout(idle, ms); }
function cue(m) {
  clearTimeout(nowTimer); $('racket').classList.remove('now');
  if (m.k === 'turn') {
    notice = 0;
    clearTimeout(cueTimer);
    if (info.learn) idle(); else status('Get ready', '');
    if (m.chance && !info.learn) status('High ball!', touch ? 'Swipe down fast to smash.' : 'Swing down hard to smash.');
    nowTimer = setTimeout(() => { status(swipes(m.text || 'Swing!'), ''); $('racket').classList.add('now'); nowTimer = setTimeout(idle, 380); }, Math.max(0, m.inSec * 1000 - 130));
  } else if (m.k === 'hit') { buzz(m.big ? [90] : m.quality > 0.7 ? [35] : [15, 30, 15]); thwack(m.big); if (m.big) { $('racket').classList.remove('big'); void $('racket').offsetWidth; $('racket').classList.add('big'); } flash(m.word ?? (m.quality > 0.85 ? 'Perfect' : m.quality > 0.55 ? 'Good' : 'Mistimed'), (m.big && m.kmh ? `${m.shot}, ${m.kmh} km/h` : m.shot) + (m.why ? `, ${m.why}` : ''), 1100); }
  else if (m.k === 'miss') flash('Missed', m.why ?? '', 800);
  else if (m.k === 'say') { buzz(m.good ? [60, 60, 60] : [120]); flash(m.title, m.hint ?? '', m.ms ?? 1700); }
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
let rate = 0, lastTurn = 0;
function onOrientation(e) {
  if (e.alpha === null || e.beta === null) return;
  pose = poseFromAngles(e.alpha, e.beta, e.gamma || 0);
  sawMotion = true;
  const now = performance.now(), gap = Math.min(0.1, (now - lastTurn) / 1000); lastTurn = now;
  if (screen === 'racket' && !touch && acting2()) heading = recentre(heading, pose, gap, { point: info.learn ? info.learn.move === 'point' : !!info.task?.mode, calm: rate < 60 });
  if (screen === 'racket' && !touch && acting2() && now - lastPoseSent > 33) {
    lastPoseSent = now;
    const r = v => toPlayer(v, heading).map(x => Math.round(x * 100) / 100);
    toGame({ t: 'pose', s: r(pose.shaft), n: r(pose.normal) });
  }
}
function onMotion(e) {
  const r = e.rotationRate;
  if (!r || r.alpha === null || !pose || screen !== 'racket' || touch) return;
  rate = Math.hypot(r.alpha, r.beta, r.gamma);
  const s = detector.feed(performance.now(), rate, toPlayer(pose.shaft, heading), toPlayer(pose.normal, heading));
  if (s) swung(s);
}
/** A finished swing or swipe. */
function swung(s) { toGame({ t: 'swing', ...s, touch }); if (info.screen === 'learn') power(s.power); else if (info.screen !== 'play') practice(s); }
let lastSeen = null;
/** Shows how a swing was read, so players can check direction and strength before a match. */
function practice(s) {
  const now = performance.now(); if (lastSeen && s.aim * lastSeen.aim < 0 && s.power < lastSeen.power && now - lastSeen.t < 900) return; lastSeen = { t: now, aim: s.aim, power: s.power }; // the arm coming back is not a new swing
  const way = s.aim < -0.12 ? 'to the left' : s.aim > 0.12 ? 'to the right' : 'straight', hard = s.power >= 0.4 ? 'Hard' : s.power > 0.2 ? 'Medium' : 'Gentle';
  flash({ over: s.power >= 0.4 ? 'Smash' : 'Down', under: 'Up', flat: 'Sideways' }[s.kind], `${hard}, ${way}`, 1600);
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
const clip = v => Math.max(-1, Math.min(1, v));
// 'free': the finger works like a stick and a quick flick is a swing. 'aim': the finger points at a place and lets go to shoot.
const mode = () => info.learn ? { point: 'free', tilt: 'free', hold: 'aim' }[info.learn.move] : info.task?.mode, springy = () => info.learn ? info.learn.move === 'tilt' : !!info.task?.spring;
const stick = { x: 0, y: 0, rest: 0 }, sendStick = () => toGame({ t: 'aim', x: Math.round(stick.x * 100) / 100, y: Math.round(stick.y * 100) / 100, touch: true });
setInterval(() => { if (!touch || !acting2() || mode() !== 'free') return; if (start && !start.used) sendStick(); else if (stick.rest > 0) { stick.rest--; sendStick(); } }, 33);
let lastDrag = 0; const drag = e => { const now = performance.now(); if (now - lastDrag < 33) return; lastDrag = now; const r = $('pad').getBoundingClientRect(); toGame({ t: 'aim', x: clip((e.clientX - r.left) / r.width * 2.4 - 1.2), y: clip(1.2 - (e.clientY - r.top) / r.height * 2.4), touch: true }); };
const press = on => { if (acting2()) { toGame({ t: 'hold', on }); $('racket').classList.toggle('held', on && ['aim', 'guard'].includes(mode())); if (on) buzz([15]); } };
const tapped = () => { if (acting2()) { toGame({ t: 'tap' }); buzz([18]); } };
const swipe = (dx, dy, ms) => { const d = Math.hypot(dx, dy); return { kind: Math.abs(dx) > Math.abs(dy) * 1.6 ? 'flat' : dy < 0 ? 'under' : 'over', power: Math.min(1, Math.max(0.05, d / Math.max(8, ms) / 2.6)), aim: Math.abs(dx) < d * 0.16 ? 0 : clip(dx / d * 1.4) }; };
$('pad').addEventListener('pointerdown', e => {
  start = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), t0: performance.now(), from: springy() ? { x: 0, y: 0 } : { x: stick.x, y: stick.y }, last: [] }; $('pad').setPointerCapture(e.pointerId);
  press(true); if (!touch) tapped(); else if (mode() === 'aim') drag(e); // with motion the finger only ever taps, so it counts at once
});
$('pad').addEventListener('pointermove', e => {
  if (!touch || !start) return; const now = performance.now();
  if (mode() === 'aim') return drag(e);
  if (mode() === 'free') {
    if (start.used) return; const w = $('pad').clientWidth, k = springy() ? 0.26 : 0.42; stick.x = clip(start.from.x + (e.clientX - start.x) / (w * k)); stick.y = clip(start.from.y - (e.clientY - start.y) / (w * k));
    start.last.push({ x: e.clientX, y: e.clientY, t: now }); while (start.last.length > 2 && now - start.last[0].t > 110) start.last.shift(); const a = start.last[0], dx = e.clientX - a.x, dy = e.clientY - a.y;
    if (Math.hypot(dx, dy) > 60 && Math.hypot(dx, dy) / Math.max(8, now - a.t) > 0.85) { Object.assign(stick, start.from, { rest: 6 }); start.used = true; swung(swipe(dx, dy, now - a.t)); } return;
  }
  const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.hypot(dx, dy) < 70 || (start.used && now - start.t < 260)) return;
  swung(swipe(dx, dy, now - start.t)); Object.assign(start, { x: e.clientX, y: e.clientY, t: now, used: true });
});
for (const ev of ['pointerup', 'pointercancel']) $('pad').addEventListener(ev, e => { if (touch && start && !start.used && performance.now() - start.t0 < 280 && Math.hypot(e.clientX - start.x0, e.clientY - start.y0) < 16) tapped(); if (springy()) Object.assign(stick, { x: 0, y: 0, rest: 8 }); press(false); start = null; });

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
$('game').onchange = () => { toGame({ t: 'game', id: $('game').value }); $('game').blur(); };
$('skip').onclick = () => toGame({ t: 'skip' });
$('look').onclick = () => toGame({ t: 'look' });
$('go').onclick = () => toGame({ t: 'start' });
const label = () => { $('feel').textContent = `Swing: ${FEEL[feel][0]}`; };
label();
if (!room) fail('Scan the QR code on the big screen to join.');
