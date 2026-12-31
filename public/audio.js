// Effects, crowd and the dhol band are synthesised. Only the commentary comes from files: public/voice, made by tools/voices.py.
let booth, ctx = null, duck, master, noise, crowd, engine, band, muted = false, playing = null, wanted = null;
export function unlockAudio() {
  if (!ctx) {
    try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.connect(ctx.destination); // several loud sounds at once must not crackle
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(squash);
    duck = ctx.createGain(); duck.connect(master); band = ctx.createGain(); band.gain.value = 0.5; band.connect(duck);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (freq, q, level) => { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = level; src.connect(f).connect(g).connect(master); src.start(0, Math.random()); return g; };
    crowd = loop(620, 0.5, 0.02); engine = null;
    booth = ctx.createGain(); booth.gain.value = 1.5; booth.connect(master); // the commentator's loudspeaker, with a short echo off the stands
    const echo = ctx.createDelay(0.5), back = ctx.createGain(), dull = ctx.createBiquadFilter(); echo.delayTime.value = 0.13; back.gain.value = 0.2; dull.type = 'lowpass'; dull.frequency.value = 1900; booth.connect(echo).connect(dull).connect(back).connect(master);
  }
  ctx.resume(); if (wanted) music(wanted);
}
export const soundReady = () => ctx?.state === 'running';
export function setMuted(m) { muted = m; if (ctx) master.gain.value = m ? 0 : 0.55; }
function tone(from, to, len, vol, type = 'triangle', delay = 0, out = master) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hiss(freq, len, vol, delay = 0, q = 0.9, out = master, to = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len); f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
}
const swell = (level, up, hold) => { const t = ctx.currentTime, g = crowd.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(level, t + up); g.setTargetAtTime(0.02, t + up + hold, 0.5); };
const SOUNDS = {
  smash() { hiss(2400, 0.05, 1.3); hiss(900, 0.16, 0.9, 0.01); tone(760, 80, 0.16, 1); tone(120, 45, 0.2, 0.8, 'sine'); }, hit() { hiss(2800, 0.045, 0.6); tone(560, 190, 0.07, 0.5); }, tick() { hiss(3600, 0.02, 0.6); tone(1350, 980, 0.035, 0.45); }, thock() { hiss(1200, 0.06, 0.6); tone(340, 140, 0.11, 0.9); },
  thud() { hiss(480, 0.07, 0.7); tone(190, 60, 0.16, 1, 'sine'); }, swish() { hiss(700, 0.16, 0.24, 0, 1.4, master, 2200); }, net() { hiss(420, 0.24, 0.6); }, land() { tone(170, 65, 0.08, 0.45); },
  step() { hiss(240 + Math.random() * 120, 0.045, 0.16); }, squeak() { tone(1500 + Math.random() * 500, 2300, 0.07, 0.05, 'sine'); }, leap() { hiss(300, 0.1, 0.4); hiss(600, 0.3, 0.12, 0.05, 1, master, 1600); },
  whistle() { for (const f of [2300, 2380]) tone(f, f * 0.98, 0.3, 0.12, 'sine'); tone(2340, 2290, 0.45, 0.13, 'sine', 0.36); }, bell() { for (let i = 0; i < 3; i++) for (const f of [820, 1230, 2110]) tone(f, f * 0.995, 0.7, 0.16, 'sine', i * 0.24); },
  big() { hiss(900, 0.09, 1.8); tone(210, 38, 0.26, 1.4, 'sine'); hiss(300, 0.25, 0.7, 0.03); }, block() { hiss(400, 0.05, 0.6); tone(130, 80, 0.06, 0.5, 'sine'); },
  roll() { hiss(170, 1.7, 0.9, 0, 1.2, master, 260); }, pin() { hiss(2100 + Math.random() * 900, 0.05, 0.6); tone(700 + Math.random() * 500, 320, 0.09, 0.4); }, horn() { for (const [d, l] of [[0, 0.12], [0.16, 0.3]]) { tone(415, 410, l, 0.35, 'square', d); tone(523, 517, l, 0.3, 'square', d); } }, moo() { tone(165, 105, 0.8, 0.5, 'sawtooth'); hiss(300, 0.7, 0.2); }, clang() { hiss(1500, 0.22, 1); tone(300, 110, 0.2, 0.7, 'square'); }, sip() { tone(520, 1040, 0.16, 0.3, 'sine'); tone(780, 1560, 0.16, 0.2, 'sine', 0.1); }, boost() { hiss(500, 0.8, 0.8, 0, 1, master, 2600); }, dhol() { drum(0, 1); }, good() { [784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 0.22, 'triangle', i * 0.07)); }, click() { tone(620, 520, 0.05, 0.22); },
  crack() { hiss(2300, 0.05, 2); hiss(1100, 0.2, 1.4, 0.01); for (let i = 0; i < 6; i++) tone(620 + Math.random() * 700, 260, 0.08, 0.5, 'triangle', Math.random() * 0.22); tone(150, 50, 0.2, 1, 'sine'); }, bomb() { hiss(500, 0.9, 2.4, 0, 0.6, master, 90); tone(120, 28, 0.8, 1.6, 'sine'); for (let i = 0; i < 9; i++) hiss(3000, 0.05, 0.7, 0.2 + Math.random() * 0.8); }, skid() { hiss(1250, 0.45, 0.35, 0, 7, master, 950); },
  creak() { tone(170, 235, 0.32, 0.12, 'sawtooth'); }, twang() { tone(330, 170, 0.22, 0.6); hiss(2600, 0.18, 0.5, 0.01, 1.6, master, 900); }, smashpot() { hiss(1700, 0.12, 1.6); for (let i = 0; i < 6; i++) tone(900 + Math.random() * 900, 400, 0.07, 0.35, 'triangle', Math.random() * 0.2); }, pop() { hiss(1900, 0.05, 1.8); tone(700, 120, 0.06, 0.8); },
  coin() { tone(988, 985, 0.08, 0.3, 'square'); tone(1319, 1310, 0.28, 0.26, 'square', 0.08); }, zap() { hiss(3000, 0.12, 1.6); tone(1800, 90, 0.22, 0.5, 'sawtooth'); hiss(260, 0.9, 0.8, 0.12); }, steam() { tone(2500, 2900, 0.4, 0.16, 'sine'); hiss(4200, 0.42, 0.4); }, fire() { hiss(700, 0.5, 0.7, 0, 1, master, 1700); }, gallop() { for (let i = 0; i < 8; i++) tone(120, 55, 0.07, 0.6, 'sine', i * 0.14 + (i % 2) * 0.03); }, shield() { tone(880, 1320, 0.16, 0.24, 'triangle'); tone(1320, 1760, 0.2, 0.2, 'triangle', 0.09); }, screech() { tone(2400, 1300, 0.4, 0.2, 'sawtooth'); },
  putt() { hiss(2100, 0.02, 0.8); tone(720, 420, 0.05, 0.6); }, boing() { tone(170, 520, 0.16, 0.6, 'sine'); tone(520, 210, 0.2, 0.4, 'sine', 0.13); }, pipe() { [392, 311, 262, 208].forEach((f, i) => tone(f, f * 0.9, 0.09, 0.4, 'square', i * 0.08)); }, splash() { hiss(900, 0.45, 1.1, 0, 0.7, master, 300); for (let i = 0; i < 4; i++) tone(420 + i * 120, 900, 0.07, 0.2, 'sine', 0.12 + i * 0.07); }, cup() { for (let i = 0; i < 4; i++) tone(900 - i * 90, 500, 0.05, 0.5, 'triangle', i * 0.07); },
  pouf() { hiss(520, 0.13, 1.3); tone(150, 70, 0.1, 0.8, 'sine'); }, slip() { tone(500, 1700, 0.28, 0.35, 'sine'); }, fall() { tone(1500, 220, 0.9, 0.3, 'sine'); tone(110, 40, 0.3, 1, 'sine', 0.85); }, saw() { for (let i = 0; i < 4; i++) hiss(3400, 0.045, 0.6, i * 0.055, 3); }, snap() { hiss(3200, 0.04, 1.6); tone(1200, 300, 0.08, 0.6); }, caw() { for (const d of [0, 0.24]) { tone(720, 520, 0.16, 0.25, 'sawtooth', d); hiss(1300, 0.14, 0.4, d); } },
  slice() { hiss(3800, 0.09, 0.9, 0, 1.2, master, 1500); hiss(900, 0.09, 0.8, 0.03); tone(320, 120, 0.09, 0.4, 'sine', 0.02); }, squish() { hiss(600, 0.16, 1.2, 0, 1.6, master, 240); tone(260, 70, 0.16, 0.6, 'sine'); hiss(1500, 0.12, 0.4, 0.07); },
  dhol() { tone(135, 52, 0.24, 1.2, 'sine'); hiss(240, 0.05, 0.7); tone(410, 320, 0.05, 0.3, 'triangle', 0.02); }, dhamaka() { for (const d of [0, 0.09, 0.18]) tone(400, 300, 0.06, 0.45, 'triangle', d); tone(120, 40, 0.4, 1.5, 'sine', 0.26); hiss(260, 0.1, 1.1, 0.26); },
  airhorn() { for (const [d, l] of [[0, 0.11], [0.15, 0.11], [0.3, 0.42]]) for (const f of [466, 470, 587]) tone(f, f * 0.985, l, 0.13, 'sawtooth', d); }, sad() { [349, 330, 311].forEach((f, i) => tone(f, f * 0.985, 0.2, 0.22, 'sawtooth', i * 0.22)); tone(294, 262, 0.7, 0.22, 'sawtooth', 0.66); }, boom() { tone(95, 34, 0.8, 1.3, 'sine'); hiss(180, 0.3, 0.7); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f * 0.99, 0.4, 0.25, 'triangle', i * 0.13)); }, cheer() { swell(0.34, 0.18, 0.7); for (let i = 0; i < 16; i++) hiss(1500 + Math.random() * 900, 0.035, 0.22, 0.1 + Math.random() * 1.3); }, ooh() { swell(0.17, 0.12, 0.25); },
};
/* ---------- commentary ---------- */
const clips = new Map(); let speaker = null;
const clip = name => { if (!clips.has(name)) clips.set(name, fetch(`/voice/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && ctx ? ctx.decodeAudioData(b) : null).catch(() => null)); return clips.get(name); };
/** Loads clips ahead, so that a joke is not late. */
export function prepare(names) { if (soundReady()) for (const n of names) clip(n); }
export function hush() { try { speaker?.src?.stop(); } catch { /* it had already ended */ } speaker = null; duck?.gain.setTargetAtTime(1, ctx.currentTime, 0.1); }
export const talking = () => !!speaker;
export async function say(name, { wait = 0 } = {}) {
  if (!soundReady() || muted) return; hush(); const me = speaker = {}; const buffer = await Promise.race([clip(name), new Promise(r => setTimeout(r, 1500, null))]); if (speaker !== me) return; if (!buffer) { speaker = null; return; }
  const src = me.src = ctx.createBufferSource(), t = ctx.currentTime; src.buffer = buffer; src.connect(booth); src.start(t + wait); duck.gain.setTargetAtTime(0.35, t + wait, 0.05); src.onended = () => { if (speaker === me) hush(); };
}
export function sound(name) { if (soundReady() && !muted) SOUNDS[name]?.(); }

/* ---------- dhol band ---------- */
function drum(delay, kind) { if (kind === 1) { tone(125, 52, 0.26, 0.95, 'sine', delay, band); hiss(230, 0.05, 0.5, delay, 0.9, band); } else if (kind === 2) { tone(430, 330, 0.07, 0.4, 'triangle', delay, band); hiss(1900, 0.045, 0.6, delay, 1.2, band); } else hiss(6200, 0.03, 0.2, delay, 0.8, band); }
// Bhangra chaal: 1 = bass side, 2 = treble side, 3 = shaker. The tune is a plain pentatonic riff written for this game.
const BEAT = [1, 3, 2, 2, 3, 2, 1, 2, 1, 3, 2, 2, 3, 2, 2, 2], TUNE = [[0, 0], [2, 2], [3, 3], [4, 2], [6, 0], [8, 3], [10, 4], [11, 3], [12, 2], [14, 0], [16, 4], [18, 5], [19, 4], [20, 3], [22, 2], [24, 3], [26, 2], [28, 1], [30, 0]], SCALE = [293.7, 349.2, 392, 440, 523.3, 587.3];
/** 'lobby' plays the full tune quietly, 'party' is louder and faster, null stops. */
export function music(kind) {
  wanted = kind; if (!ctx || playing?.kind === kind) return; if (playing) { clearInterval(playing.timer); playing = null; } if (!kind) return;
  const beat = kind === 'party' ? 0.118 : 0.142; band.gain.value = kind === 'party' ? 0.42 : 0.2; let at = ctx.currentTime + 0.1, i = 0;
  playing = { kind, timer: setInterval(() => { if (ctx.state !== 'running') return; if (at < ctx.currentTime) at = ctx.currentTime + 0.05; while (at < ctx.currentTime + 0.3) { const d = at - ctx.currentTime; drum(d + (i % 2 ? 0.018 : 0), BEAT[i % 16]); const n = TUNE.find(([s]) => s === i % 32); if (n && i % 128 >= 32) { const f = SCALE[n[1]]; tone(f * 2, f * 2, 0.15, 0.17, 'sawtooth', d, band); tone(f * 2.005, f * 2, 0.24, 0.13, 'square', d, band); } at += beat; i++; } }, 100) };
}
/** Rickshaw engine: level 0 is off, speed 0-1 raises the pitch. */
export function motor(speed) {
  if (!ctx) return; if (speed === null) { if (engine) engine.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1); return; }
  if (!engine) { const a = ctx.createOscillator(), b = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 480; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(master); a.start(); b.start(); engine = { a, b, g }; }
  const t = ctx.currentTime, hz = 42 + speed * 58; engine.a.frequency.setTargetAtTime(hz, t, 0.08); engine.b.frequency.setTargetAtTime(hz * 0.503, t, 0.08); engine.g.gain.setTargetAtTime(0.09, t, 0.1);
}
