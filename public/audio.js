// All sound is synthesised, so there are no audio files.
let ctx = null, master, noise, crowd;
export function unlockAudio() {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    src.buffer = noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.5;
    crowd = ctx.createGain(); crowd.gain.value = 0.018;
    src.connect(f).connect(crowd).connect(master); src.start();
  }
  ctx.resume();
}
export function setMuted(m) { if (ctx) master.gain.value = m ? 0 : 0.5; }
function tone(from, to, len, vol, type = 'triangle', delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
}
function hiss(freq, len, vol) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + len);
}
export function sound(name) {
  if (!ctx || ctx.state !== 'running') return;
  if (name === 'smash') { hiss(1900, 0.12, 1); tone(720, 90, 0.14, 0.9); }
  else if (name === 'hit') { hiss(2600, 0.06, 0.5); tone(520, 170, 0.08, 0.5); }
  else if (name === 'tick') { hiss(3400, 0.025, 0.5); tone(1250, 900, 0.035, 0.4); }
  else if (name === 'thock') { hiss(1200, 0.07, 0.6); tone(330, 140, 0.1, 0.8); }
  else if (name === 'thud') { hiss(500, 0.06, 0.6); tone(190, 70, 0.13, 0.9, 'sine'); }
  else if (name === 'bat') { hiss(1700, 0.04, 1); tone(480, 210, 0.07, 0.9, 'square'); }
  else if (name === 'gun') { hiss(1400, 0.35, 1.6); tone(160, 40, 0.25, 1); }
  else if (name === 'swish') hiss(900, 0.14, 0.18);
  else if (name === 'net') { hiss(420, 0.22, 0.5); }
  else if (name === 'land') tone(170, 70, 0.07, 0.4);
  else if (name === 'whistle') { tone(2300, 2250, 0.28, 0.12, 'sine'); tone(2380, 2330, 0.28, 0.1, 'sine'); }
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 0.99, 0.4, 0.25, 'triangle', i * 0.13));
  else if (name === 'cheer') {
    const t = ctx.currentTime; crowd.gain.cancelScheduledValues(t);
    crowd.gain.setValueAtTime(crowd.gain.value, t); crowd.gain.linearRampToValueAtTime(0.28, t + 0.2); crowd.gain.setTargetAtTime(0.018, t + 0.7, 0.45);
  }
}
