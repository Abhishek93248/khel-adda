import * as THREE from 'three';
import { Actor } from '/animate.js';
import { buildArena } from '/arenas.js';
import { makeProp } from '/human.js';
import { V, canvasTexture, mergeStatic } from '/mesh.js';
import { PITCH, TRACK } from '/solo.js';
import { LANE } from '/arcade.js';
import { Kit } from '/kit.js';

export const TEAM_COLORS = ['#ff5d47', '#3f9bff'];
const PAIRS = [['#ee4a35', '#ff9a34'], ['#2c86f0', '#7d6bf2']];
const SOLO = ['#ee4a35', '#2c86f0', '#f0a51e', '#2fa36b'];
export const colorOf = (p, solo) => solo ? SOLO[p.index % 4] : PAIRS[p.team][p.index];
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Racket-sport cameras sit behind the player: how far back, how high, where they look. */
const VIEW = {
  badminton: { back: 4.5, high: 2.75, look: [1.25, -1.6], fov: 47, near: 3 }, table: { back: 2.3, high: 2.45, look: [0.8, -0.25], fov: 43, near: 2 },
  tennis: { back: 5.2, high: 3, look: [1.1, -3], fov: 46, near: 11.5 }, volleyball: { back: 5, high: 3, look: [1.75, -1.5], fov: 50, near: 4 },
};
const BALLS = {
  table: [0.02, 1.7, '#ffffff'], tennis: [0.034, 1.7, '#d8f03c'], volleyball: [0.105, 1.15, null], cricket: [0.036, 1.9, '#b3211d'], penalty: [0.11, 1.1, null], bowling: [0.115, 1, '#2b3fb8'],
};

function nameTag(text, color) {
  const map = canvasTexture(256, 64, c => {
    c.font = '700 34px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = Math.min(248, c.measureText(text).width + 32);
    c.fillStyle = color; c.beginPath(); c.roundRect(128 - w / 2, 8, w, 48, 10); c.fill();
    c.fillStyle = '#fff'; c.fillText(text, 128, 34, 236);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
  s.scale.set(0.8, 0.2, 1); s.position.y = 2.1; s.renderOrder = 5;
  return s;
}

function makeShuttle() {
  const g = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8d8d86', side: THREE.DoubleSide });
  const cork = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), new THREE.MeshLambertMaterial({ color: '#f3e3c4', emissive: '#4d4534' })); cork.scale.y = 1.2; g.add(cork);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0132, 0.006, 16), new THREE.MeshLambertMaterial({ color: '#1f7a4b' })); band.position.y = 0.007; g.add(band);
  for (let i = 0; i < 16; i++) { // sixteen separate feathers
    const a = i / 16 * Math.PI * 2, s = new THREE.Shape(); s.moveTo(-0.0012, 0); s.lineTo(-0.0014, 0.028); s.quadraticCurveTo(-0.0085, 0.036, -0.0078, 0.058); s.quadraticCurveTo(0, 0.069, 0.0078, 0.058); s.quadraticCurveTo(0.0085, 0.036, 0.0014, 0.028); s.lineTo(0.0012, 0);
    const f = new THREE.Mesh(new THREE.ShapeGeometry(s, 6), white), h = new THREE.Group(); f.position.set(0, 0.008, 0.011); f.rotation.x = 0.36; h.rotation.y = a; h.add(f); f.castShadow = true; g.add(h);
  }
  mergeStatic(g, { shadows: true }); g.scale.setScalar(2.5); // oversized so it reads across a room
  return g;
}
function makeBall(sport) {
  const [r, scale, color] = BALLS[sport], g = new THREE.Group();
  const map = color ? null : canvasTexture(512, 256, (c, W, H) => {
    if (sport === 'volleyball') { c.fillStyle = '#f7d23c'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d5fb5'; for (let i = 0; i < 4; i++) c.fillRect(i * W / 4, 0, W / 8, H); c.strokeStyle = '#fff'; c.lineWidth = 6; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * W / 8, 0); c.lineTo(i * W / 8, H); c.stroke(); } }
    else { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#15181a'; for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { const cx = (x + (y % 2) / 2 + 0.25) * W / 6, cy = (y + 0.5) * H / 3; c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(cx + Math.cos(k * 1.257 - 1.57) * 21, cy + Math.sin(k * 1.257 - 1.57) * 19); c.fill(); } }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshLambertMaterial({ color: color ?? '#fff', map , emissive: color ?? '#000', emissiveIntensity: 0.25 })); m.castShadow = true; g.add(m);
  if (sport === 'cricket') { const s = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0035, 6, 28), new THREE.MeshLambertMaterial({ color: '#f5ead2' })); g.add(s); }
  g.scale.setScalar(scale); return g;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    r.setPixelRatio(this.sharp = Math.min(devicePixelRatio, 1)); // more detail than this costs far more than it shows
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.debug.checkShaderErrors = false; // checking makes every new material wait for the graphics card
    this.scene = new THREE.Scene();
    this.hemi = new THREE.HemisphereLight('#eaf5ff', '#5a4632', 1); this.sun = new THREE.DirectionalLight('#fff1d6', 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.025;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.fx = new THREE.Group(); this.scene.add(this.fx);
    const disc = (r0, r1, color) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.fx.add(m); return m; };
    this.blob = disc(0, 0.11, '#06201a'); this.mark = disc(0.15, 0.22, '#fff'); this.puff = disc(0.8, 1, '#fff'); this.puffAt = -9;
    this.trail = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); this.fx.add(m); return m; });
    this.rings = Array.from({ length: 4 }, () => [disc(0.5, 0.55, '#fff'), disc(0.94, 1, '#fff')]);
    this.bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 220); this.bits.frustumCulled = false; this.bits.visible = false; this.fx.add(this.bits);
    const c = new THREE.Color(); this.confetti = Array.from({ length: 220 }, (_, i) => { this.bits.setColorAt(i, c.set(['#f6d743', '#ee4a35', '#2c86f0', '#2fa36b', '#ffffff', '#ff8a3c'][i % 6])); return { p: V(), v: V(), s: Math.random() * 9 }; });
    this.cams = [0, 1].map(() => ({ cam: new THREE.PerspectiveCamera(45, 1, 0.1, 400), pos: null, look: V() }));
    this.path = []; this.actors = new Map(); this.now = 0; this.excite = 0; this.shake = 0; this.split = false; this.home = 0; this.match = null;
  }
  setGame(match, sport, { label = true } = {}) {
    if (this.sport !== sport) {
      this.arena?.dispose(); this.arena = buildArena(this.scene, sport); this.sport = sport;
      const e = this.arena.env; this.scene.background = new THREE.Color(e.sky); this.scene.fog = new THREE.Fog(e.sky, ...e.fog);
      this.hemi.intensity = e.ambient * 1.35; this.sun.intensity = e.sunPower * 1.05; this.sunAt = e.sun;
      Object.assign(this.sun.shadow.camera, { left: -e.shadow, right: e.shadow, top: e.shadow, bottom: -e.shadow, near: 1, far: 60 }); this.sun.shadow.camera.updateProjectionMatrix();
      if (this.ball) this.scene.remove(this.ball); this.ball = ['hurdles', 'boxing', 'rickshaw', 'tug'].includes(sport) ? null : sport === 'badminton' ? makeShuttle() : makeBall(sport); if (this.ball) this.scene.add(this.ball);
      this.furniture();
    }
    for (const a of this.actors.values()) { this.scene.remove(a.root); a.human.dispose(); }
    this.kit?.dispose(); this.kit = ['penalty', 'cricket', 'bowling', 'rickshaw', 'tug'].includes(sport) ? new Kit(this, sport, match) : null;
    this.actors.clear(); this.path = []; this.match = match; this.solo = !match.c; this.coaching = null; this.viewers = null;
    [...match.players, ...(match.extras ?? [])].forEach((p, n) => {
      const color = p.wall ? '#5b2a86' : p.extra ? '#e9e5d8' : colorOf(p, this.solo && !match.sides);
      const a = new Actor(p, { color, trim: p.extra ? '#3b6b52' : '#ffffff', sport, look: p.look ?? n * 3 + 1, number: p.extra ? n + 11 : [7, 18, 45, 10][n % 4], detail: p.extra ? 0.62 : 1, label: label && !p.extra ? nameTag(p.name, color) : null });
      if (label && !p.extra) a.onStep = v => this.onStep?.(v);
      this.actors.set(p.id, a); this.scene.add(a.root);
    });
    for (const c of this.cams) c.pos = null;
    this.bits.visible = false; this.excite = 0;
  }
  furniture() { // stumps and hurdles, which can be knocked over
    this.stumps = null; this.hurdles = null; const g = this.arena.group, mat = c => new THREE.MeshLambertMaterial({ color: c });
    if (this.sport === 'cricket') { this.stumps = new THREE.Group(); for (const z of [PITCH.crease, -10]) for (const x of [-0.11, 0, 0.11]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.72, 10), mat('#f0b429')); s.position.set(x, 0.36, z); s.castShadow = true; this.stumps.add(s); } g.add(this.stumps); }
    if (this.sport === 'hurdles') { this.hurdles = {}; for (let l = 0; l < 4; l++) TRACK.hurdles.forEach((d, k) => { const h = new THREE.Group(); h.position.z = -d; const bar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.09, 0.03), mat('#ffffff')); bar.position.y = TRACK.hurdle - 0.05; const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.092, 0.032), mat('#e0402c')); stripe.position.y = TRACK.hurdle - 0.05; h.add(bar, stripe); for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, TRACK.hurdle - 0.05, 0.035), mat('#2b3338')); leg.position.set(s * 0.5, (TRACK.hurdle - 0.05) / 2, 0); const foot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.5), mat('#2b3338')); foot.position.set(s * 0.5, 0.02, 0.2); h.add(leg, foot); } mergeStatic(h, { shadows: true }); g.add(h); this.hurdles[l + '-' + k] = h; }); }
  }
  pose(id, s, n) { const a = this.actors.get(id); if (a) a.live = { s, n, at: this.now }; }
  event(e) {
    const a = e.id && this.actors.get(e.id), m = this.match;
    if (e.type === 'swing' && a && m.c) a.swing(e.kind, m.plan?.id === e.id ? m.plan.across : 0.3);
    if (e.type === 'hit') {
      if (a && m.c) a.hit(e.shot, (e.x - a.p.x) * a.p.side, { x: e.x, y: e.y, z: e.z });
      this.hot = e.big; this.puffAt = this.now; this.puff.position.set(e.x, e.y, e.z); if (e.big) this.shake = 0.5; this.path = [];
    }
    if (e.type === 'punch') { this.puffAt = this.now; this.puff.position.set(e.x, e.y, e.z); this.shake = e.big ? 0.7 : e.blocked ? 0.1 : 0.3; if (e.big) this.excite = Math.max(this.excite, 0.5); }
    if (e.type === 'round' || e.type === 'tug' || (e.type === 'pins' && ['strike', 'spare'].includes(e.key))) this.excite = 1;
    if (e.type === 'crash' && e.what) this.shake = 0.6;
    if (e.type === 'pins' && e.key === 'strike') this.party();
    if (e.type === 'point') this.excite = Math.min(1, 0.5 + e.rally * 0.04);
    if (['ball', 'kick'].includes(e.type)) this.excite = e.runs >= 4 || e.out || e.key === 'goal' || e.key === 'save' ? 1 : 0.3;
    if (e.type === 'finish' && e.place === 1) this.excite = 1;
    if (e.type === 'over') { this.excite = 1; this.party(); }
    if (e.type === 'ball' && e.key === 'six') this.party();
  }
  party() { const f = this.focus ?? V(); this.bits.visible = true; for (const b of this.confetti) { b.p.set(f.x + (Math.random() - 0.5) * 9, 3.5 + Math.random() * 4, f.z + (Math.random() - 0.5) * 9); b.v.set((Math.random() - 0.5) * 1.4, -0.8 - Math.random(), (Math.random() - 0.5) * 1.4); } }

  /**
   * Keeps the frame rate up by trading sharpness: measures real frame times and lowers the resolution
   * in steps when frames are late. If fewer pixels do not help, something else is slow, so it stops.
   */
  adapt(dt) {
    if (!dt || dt > 0.09 || document.hidden || this.fixed) { this.late = this.frames = 0; return; }
    this.frames = (this.frames ?? 0) + 1; this.late = (this.late ?? 0) + (dt > 0.0195 ? 1 : 0); this.sum = (this.sum ?? 0) + dt;
    if (this.frames < 50) return;
    const share = this.late / this.frames, mean = this.sum / this.frames, now = this.renderer.getPixelRatio(); this.frames = this.late = this.sum = 0;
    if (share > 0.25) { this.good = 0; if (this.tried && mean > this.tried * 0.95 && ++this.useless > 1) { this.fixed = true; return; } this.tried = mean; if (now > 0.55) this.setSharp(Math.max(0.55, now * 0.82)); else if (this.renderer.shadowMap.enabled) { this.sun.castShadow = false; } }
    else { this.tried = 0; this.useless = 0; }
  }
  /** Tutorial: this player's figure repeats a movement while the camera watches. */
  coach(id, move) { for (const a of this.actors.values()) a.coach = null; if (!move) { this.coaching = null; return; } const a = this.actors.get(id) ?? this.actors.values().next().value; a.coach = { ...move, at: this.now }; this.coaching = a.p; }
  setSharp(r) { this.renderer.setPixelRatio(r); this.w = 0; }
  /** Two views cost more than one, so split screen starts a little less sharp. Anything already lowered stays lowered. */
  fresh() { const top = this.sharp * (this.split ? 0.85 : 1); this.setSharp(this.split ? Math.min(top, this.renderer.getPixelRatio()) : this.wasSplit ? top : this.renderer.getPixelRatio()); this.wasSplit = this.split; }

  /** Where camera i wants to be: [position, look-at, fov]. */
  shot(i) {
    const m = this.match, s = i ? -1 : 1, t = this.now;
    if (this.coaching) { const p = this.coaching, k = p.vehicle ? 1.9 : 1, a = this.actors.get(p.id).face + 0.55 + Math.sin(t * 0.35) * 0.35, sin = Math.sin(a), cos = Math.cos(a); // in front of the player who shows the move, kept to the right of the card
      const at = V(p.x - sin * 4.3 * k, 1.75 * Math.sqrt(k), p.z - cos * 4.3 * k), side = V(-cos, 0, sin).multiplyScalar(-1.05 * k); return [at.add(side), V(p.x, 1.2, p.z).add(side), 40]; }
    if (this.demo) { const r = { table: 5, badminton: 9, volleyball: 13, tennis: 17, hurdles: 9, cricket: 17, penalty: 12, boxing: 5.6, bowling: 6, rickshaw: 9, tug: 7.5 }[this.sport], z = this.sport === 'bowling' ? -3 : this.sport === 'rickshaw' ? this.lead() - 2 : this.sport === 'hurdles' ? this.lead() - 2 : this.sport === 'penalty' ? -4 : 0; return [V(Math.sin(t * 0.07) * r, r * 0.33 + 1, z + Math.cos(t * 0.07) * r), V(0, 1, z), 44]; }
    const v = VIEW[this.sport], b = m.ball;
    if (v) {
      const own = m.teams[i], pair = own.length > 1, x = own.reduce((a, p) => a + p.x, 0) / own.length, far = Math.max(...own.map(p => Math.abs(p.z)));
      if (m.state === 'over' && m.winner === i) return [V(x + 1.4 * s, 1.9, s * (far - 4.4)), V(x, 1.25, s * far), 42];
      const back = Math.max(far, v.near) + v.back + (pair ? 1.1 : 0) * (this.sport === 'table' ? 0.6 : 1);
      return [V(x * 0.62, v.high + (pair ? 0.35 : 0), s * back), V(x * 0.38 + b.x * 0.12, v.look[0] + Math.max(0, b.y - 3) * 0.22, s * v.look[1]), v.fov];
    }
    if (m.state === 'over' && m.sides) return [V(m.winners[0].x, 1.9, 5.4), V(m.winners[0].x, 1.1, 0), 42];
    if (m.state === 'over') { const p = m.winners?.[0] ?? m.players[0]; return [V(p.x + p.side * 1.2, 1.7, p.z - p.side * 4), V(p.x, 1.15, p.z), 42]; }
    if (this.sport === 'hurdles') { const people = m.players.filter(p => !p.bot), back = Math.max(...(people.length ? people : m.players).map(p => p.z)), gap = clamp(back - Math.min(...m.players.map(p => p.z)), 0, 20), z = back; /* never lose sight of a person */ return m.state === 'ready' ? [V(3.4, 1.5, -4.4), V(0, 0.75, 0), 46] : [V(2.7, 2.5 + gap * 0.17, z + 5), V(-0.2, 0.95, z - 3.2 - gap * 0.35), 50]; }
    if (this.sport === 'boxing') {
      const [a, c] = m.pair, one = a.bot === c.bot ? null : a.bot ? c : a, out = m.state === 'down' ? 0.75 : 1;
      if (one) return [V(1.55 * one.side * out, 1.95, one.z + one.side * 2.5 * out), V(-0.1 * one.side, 1.3, one.z - one.side * 0.8), 44];
      return [V(3.7 * out, 2.25, 0.6), V(0, 1.2, 0), 42];
    }
    if (this.sport === 'bowling') return m.state === 'result' || (m.state === 'flight' && b.z < -LANE.length + 4.5) ? [V(0.75, 1.35, -LANE.length + 3.1), V(0, 0.15, -LANE.length - 0.4), 42] : m.state === 'flight' ? [V(0.4, 1.25, b.z + 3), V(0, 0.2, b.z - 4), 44] : [V(0.75, 1.95, 5.3), V(0.02, 0.45, -4.5), 38];
    if (this.sport === 'rickshaw') {
      if (m.state === 'ready' && m.stateT < 1.7) return [V(m.stateT * 0.6 - 0.5, 2.5, -8.6), V(0, 1.1, 0), 50]; // a look at the drivers from in front
      const p = this.viewers?.[i]; if (p) return [V(p.x * 0.8, 3.15, p.z + 6), V(p.x * 0.85, 1.05, p.z - 7), 55 + (p.boost > 0 ? 10 : 0)];
      const people = m.players.filter(p => !p.bot), z = Math.max(...(people.length ? people : m.players).map(p => p.z)), gap = clamp(z - Math.min(...m.players.map(p => p.z)), 0, 26); return [V(0, 4 + gap * 0.1, z + 7.5), V(0, 0.6, z - 8), 54];
    }
    if (this.sport === 'tug') { const wide = Math.max(...m.teams.map(t => t.length)); return [V(m.rope * 0.4 + 0.5, 1.85, wide > 1 ? 7.4 : 5.9), V(m.rope * 0.4, 0.95, 0), 42]; }
    if (this.sport === 'cricket') {
      if (m.state === 'play' || (m.state === 'after' && m.result)) { const d = Math.hypot(b.x, b.z - 9) || 1, k = clamp(d / 14, 0, 1); return [V(1.4 + b.x * 0.35 * k, 2.3 + 3.4 * k, 12.9 + (b.z - 9) * 0.42 * k), V(b.x, Math.max(0.8, b.y * 0.8), b.z), 46]; }
      return [V(1.05, 1.95, 12.6), V(-0.05, 0.85, 0), 38];
    }
    return m.state === 'result' && m.outcome === 'save' ? [V(m.keeper.x * 0.5 + 1, 1.6, -4.6), V(m.keeper.x, 0.9, m.keeper.z), 44] : (() => { const f = m.spot, d = m.dir, one = !m.keeper.bot && m.shooter.bot; if (one) return [V(-f.x * 0.12, 2.1, -15.4), V(f.x * 0.7, 0.9, f.z), 46]; /* a person in goal looks out from behind the net */ return [V(f.x - d.fx * 6 + d.rx * 1.25, 1.95, f.z - d.fz * 6 + d.rz * 1.25), V(f.x + d.fx * 9 + d.rx * 0.2, 1.05, f.z + d.fz * 9), 38]; })();
  }
  lead() { const d = this.match.players.map(p => p.z); return Math.min(...d) * 0.55 + d.reduce((a, b) => a + b, 0) / d.length * 0.45; }

  frame(dt) {
    this.now += dt;
    const m = this.match, now = this.now, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h || !m) return;
    if (this.w !== w || this.h !== h) { this.renderer.setSize(w, h, false); this.w = w; this.h = h; }
    this.excite *= 1 - ease(m.state === 'over' ? 0 : 0.7, dt); this.shake *= 1 - ease(7, dt);
    this.arena.crowd(now, this.excite);
    this.adapt(dt);

    for (const a of this.actors.values()) {
      if (this.solo && !a.p.extra) a.setProp(a.p.prop, makeProp);
      if (this.solo && !a.p.extra) a.human.wear(a.p.wear ?? []);
      a.root.visible = !a.p.hidden;
      a.update(m, now, dt);
    }
    this.kit?.update(m, now);
    // Rings: the outer one closes on the inner at the ideal moment to swing.
    this.rings.forEach(([inner, outer], i) => {
      const p = m.players[i], cue = m.cue, plan = m.c ? m.plan : cue && (cue.id === 'all' || cue.id === p?.id) ? cue : null, mine = p && plan && !this.demo && (m.c ? plan.id === p.id && m.state === 'rally' : !p.bot); inner.visible = !!p && !this.demo && (!!m.c || !!mine); outer.visible = !!mine; if (!p) return;
      const left = mine ? (m.c ? m.secondsTo(plan.at) : plan.at - m.t) : 9, hot = Math.abs(left) < 0.16, col = hot ? '#ffffff' : colorOf(p, this.solo);
      for (const o of [inner, outer]) { o.position.set(p.x, 0.02, p.z); o.material.color.set(col); } inner.material.opacity = mine ? 0.95 : 0.3; outer.scale.setScalar(0.55 + clamp(left * 1.25, 0, 1.6));
    });
    const ahead = m.state === 'rally' ? m.acc : 0; // physics runs in fixed steps; draw the ball where it is between them
    const b = m.ball, live = !!b && !!this.ball && m.state !== 'over' && !this.coaching;
    for (const o of [this.ball, this.blob]) if (o) o.visible = live;
    this.mark.visible = live && !!m.c && m.state === 'rally' && !!m.landing && !m.touches && !this.demo;
    if (live) {
      if ((this.sport === 'cricket' && ['wait', 'runup'].includes(m.state) || this.sport === 'bowling' && ['aim', 'throw'].includes(m.state))) { const a = this.actors.get(m.bowler.id), h = a.pos.h; this.ball.position.set(h[0], h[1] - 0.05, -h[2] - 0.05); a.root.updateMatrixWorld(); a.root.localToWorld(this.ball.position); }
      else this.ball.position.set(b.x + b.vx * ahead, Math.max(b.y + b.vy * ahead, 0.02), b.z + b.vz * ahead); const v = V(b.vx, b.vy, b.vz), sp = v.length();
      if (this.sport === 'badminton') { if (sp > 0.3) this.ball.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.divideScalar(-sp)), ease(30, dt)); }
      else if (sp > 0.2) this.ball.rotateOnWorldAxis(V(v.z, 0, -v.x).normalize(), Math.min(0.6, sp * dt * 2));
      const onTable = this.sport === 'table' && Math.abs(b.x) < 0.76 && Math.abs(b.z) < 1.37 && b.y > 0.74, k = this.sport === 'table' ? 0.45 : 1;
      this.blob.position.set(b.x, onTable ? 0.768 : 0.016, b.z); this.blob.material.opacity = clamp(0.6 - b.y * 0.06, 0.18, 0.6); this.blob.scale.setScalar(k * (1 + b.y * 0.1));
      if (this.mark.visible) { this.mark.position.set(m.landing.x, m.landing.y + 0.018, m.landing.z); this.mark.scale.setScalar(k); this.mark.material.color.set(m.landing.out ? '#ff4b3a' : '#f6d743'); }
      this.path.unshift(this.ball.position.clone()); if (this.path.length > 18) this.path.length = 18;
      if (['serve', 'wait', 'aim'].includes(m.state)) this.path.length = 0;
    }
    const size = { table: 0.45, badminton: 0.8, cricket: 1.4, penalty: 1.5, volleyball: 1.5 }[this.sport] ?? 1;
    this.trail.forEach((t, i) => { const at = this.path[i]; t.visible = !!at && live && ['rally', 'flight', 'play'].includes(m.state); if (!t.visible) return; t.position.copy(at); const f = 1 - i / 18; t.scale.setScalar(f * size * (this.hot ? 1.5 : 0.9)); t.material.opacity = f * (this.hot ? 0.65 : 0.22); t.material.color.set(this.hot ? '#ffc93f' : '#ffffff'); });
    const pk = (now - this.puffAt) / 0.2; this.puff.visible = pk < 1 && !this.demo; if (this.puff.visible) { this.puff.scale.setScalar((0.1 + pk * 0.4) * size); this.puff.material.opacity = 1 - pk; }
    if (this.stumps) this.stumps.children.forEach((s, i) => { const f = m.bails && i < 3 ? clamp((m.t - m.bails) * 4, 0, 1) : 0; s.rotation.set(f * 1.1, 0, (i - 1) * f * 0.6); s.position.y = 0.36 + f * 0.05; });
    if (this.hurdles) for (let l = 0; l < 4; l++) TRACK.hurdles.forEach((_, k) => { const h = this.hurdles[l + '-' + k], p = m.players[l], down = p?.down?.includes(k); h.visible = !!p; if (!p) return; h.position.x = (l - (m.players.length - 1) / 2) * TRACK.lane; h.rotation.x += ((down ? -1.45 : 0) - h.rotation.x) * ease(9, dt); });
    if (this.bits.visible) { const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1); this.confetti.forEach((c, i) => { if (c.p.y > 0.02) c.p.addScaledVector(c.v, dt); else c.p.y = 0.02; q.setFromEuler(e.set(now * 3 + c.s, c.s, now * 2 + c.s)); this.bits.setMatrixAt(i, mt.compose(c.p, q, one)); }); this.bits.instanceMatrix.needsUpdate = true; }

    const r = this.renderer, split = this.split && !this.demo, shotName = `${this.sport} ${!!this.coaching} ${this.sport === 'rickshaw' && m.state === 'ready' && m.stateT < 1.7}`; r.setScissorTest(!!split);
    const f = this.focus = this.sport === 'hurdles' || this.sport === 'rickshaw' ? V(0, 0, this.lead()) : this.sport === 'bowling' ? V(0, 0, ['aim', 'throw'].includes(m.state) ? 0 : Math.max(b.z, -LANE.length + 1)) : this.sport === 'boxing' || this.sport === 'tug' ? V() : this.sport === 'cricket' ? V(b.x * 0.8, 0, m.state === 'play' ? b.z : 4) : this.sport === 'penalty' ? V(m.spot.x * 0.5, 0, (m.spot.z + -11) / 2) : V();
    if (m.state === 'over' && this.solo) f.copy(this.actors.get((m.winners?.[0] ?? m.players[0]).id).root.position).setY(0);
    this.sun.position.set(f.x + this.sunAt[0], this.sunAt[1], f.z + this.sunAt[2]); this.sun.target.position.copy(f);
    r.shadowMap.autoUpdate = false;
    for (let n = 0; n < (split ? 2 : 1); n++) {
      r.shadowMap.needsUpdate = n === 0; // both halves share one set of shadows
      const i = split ? n : this.home, c = this.cams[n], [pos, look, fov] = this.shot(i), vw = split ? w / 2 : w, jump = !c.pos || (c.state !== m.state && this.solo && ['ready', 'wait', 'aim'].includes(m.state) && this.sport !== 'boxing') || (c.shot !== shotName) || c.pos.distanceTo(pos) > 30;
      c.state = m.state; c.shot = shotName;
      if (jump) { c.pos = pos.clone(); c.look.copy(look); c.fov = fov; } else { const k = ease(this.sport === 'rickshaw' ? 11 : this.solo ? 5 : 3.2, dt); c.pos.lerp(pos, k); c.look.lerp(look, k); c.fov += (fov - c.fov) * k; }
      c.cam.aspect = vw / h; c.cam.fov = Math.max(c.fov, 2 * Math.atan(Math.tan(24 * Math.PI / 180) / c.cam.aspect) * 180 / Math.PI); // always fit the playing width
      c.cam.position.copy(c.pos).add(V((Math.random() - 0.5) * 0.09 * this.shake, (Math.random() - 0.5) * 0.09 * this.shake, 0)); c.cam.lookAt(c.look); c.cam.updateProjectionMatrix();
      r.setViewport(n * vw, 0, vw, h); r.setScissor(n * vw, 0, vw, h); r.render(this.scene, c.cam);
    }
  }
}
