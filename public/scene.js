import * as THREE from 'three';
import { Actor } from '/animate.js';
import { buildArena } from '/arenas.js';
import { makeProp } from '/human.js';
import { V, canvasTexture, mergeStatic } from '/mesh.js';
import { LANE } from '/bowling.js';
import { place } from '/race.js';
import { BOW } from '/archery.js';
import { CELL } from '/golf.js';
import { SKY } from '/kite.js';
import { Kit } from '/kit.js';
import { Puffs, skyTexture } from '/polish.js';
import { surfaces, setFine } from '/surface.js';
import { Auras } from '/aura.js';
import { POWERS } from '/power.js';
import { EMOTES } from '/style.js';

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
  table: [0.02, 1.7, '#ffffff'], tennis: [0.034, 1.7, '#d8f03c'], volleyball: [0.105, 1.15, null], penalty: [0.11, 1.1, null], bowling: [LANE.ball, 1, null],
};
const BOWLS = ['#4a63ff', '#c8372c', '#ff9a2e', '#3a3a3e'];
/** Where each of n views goes on the screen: left, bottom, width, height as shares. */
export const CELLS = [[[0, 0, 1, 1]], [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]], [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5]]];
export const cells = n => CELLS[n > 2 ? 2 : Math.max(0, n - 1)];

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
    else if (sport === 'bowling') { c.fillStyle = '#b9b9b9'; c.fillRect(0, 0, W, H); c.lineWidth = 9; for (let i = 0; i < 26; i++) { c.strokeStyle = i % 2 ? '#ffffff' : '#6d6d6d'; const y = i / 26 * H; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 32) c.lineTo(x, y + Math.sin(x * Math.PI * 4 / W + i) * 22); c.stroke(); } c.fillStyle = '#050505'; for (const [x, y] of [[250, 100], [274, 100], [262, 130]]) { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); } }
    else { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#15181a'; for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { const cx = (x + (y % 2) / 2 + 0.25) * W / 6, cy = (y + 0.5) * H / 3; c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(cx + Math.cos(k * 1.257 - 1.57) * 21, cy + Math.sin(k * 1.257 - 1.57) * 19); c.fill(); } }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshLambertMaterial({ color: color ?? '#fff', map , emissive: color ?? '#000', emissiveIntensity: 0.25 })); m.castShadow = true; g.add(m);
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
    this.quality = 'auto'; this.px = { value: 500 }; this.puffs = new Puffs(this.px); this.fx.add(this.puffs.mesh);
    this.cams = [0, 1, 2, 3].map(() => ({ cam: new THREE.PerspectiveCamera(45, 1, 0.1, 400), pos: null, look: V() }));
    this.auras = new Auras(this.scene); this.path = []; this.actors = new Map(); this.now = 0; this.excite = 0; this.shake = 0; this.split = false; this.viewers = null; this.home = 0; this.match = null;
    surfaces.then(() => { if (this.arena?.env.top) this.sky(); }); // the clouds have arrived
  }
  sky() { const e = this.arena.env; this.scene.background?.dispose?.(); this.scene.background = e.top ? skyTexture(e) : new THREE.Color(e.sky); }
  setGame(match, sport, { label = true } = {}) {
    if (this.sport !== sport || this.stale) {
      this.arena?.dispose(); this.arena = buildArena(this.scene, sport, this.px, this.crowdAt = this.seats ?? 1); this.stale = false; this.sport = sport;
      const e = this.arena.env; this.sky(); this.scene.fog = new THREE.Fog(e.sky, ...e.fog);
      this.hemi.intensity = e.ambient * 1.35; this.sun.intensity = e.sunPower * 1.05; this.sunAt = e.sun;
      Object.assign(this.sun.shadow.camera, { left: -e.shadow, right: e.shadow, top: e.shadow, bottom: -e.shadow, near: 1, far: 60 }); this.sun.shadow.camera.updateProjectionMatrix();
      if (this.ball) this.scene.remove(this.ball); this.ball = ['archery', 'brawl', 'rickshaw', 'golf', 'kites'].includes(sport) ? null : sport === 'badminton' ? makeShuttle() : makeBall(sport); if (this.ball) this.scene.add(this.ball);
    }
    for (const a of this.actors.values()) { this.scene.remove(a.root); a.human.dispose(); }
    this.kit?.dispose(); this.kit = ['penalty', 'archery', 'bowling', 'rickshaw', 'golf', 'brawl', 'kites'].includes(sport) ? new Kit(this, sport, match) : null;
    this.auras.clear(); this.actors.clear(); this.path = []; this.match = match; this.solo = !match.c; this.coaching = null; this.viewers = null; this.shade();
    [...match.players, ...(match.extras ?? [])].forEach((p, n) => {
      const color = p.wall ? '#5b2a86' : p.extra ? '#e9e5d8' : colorOf(p, this.solo && !match.sides);
      const a = new Actor(p, { color, trim: p.extra ? '#3b6b52' : '#ffffff', sport, look: p.look ?? n * 3 + 1, number: p.extra ? n + 11 : [7, 18, 45, 10][n % 4], detail: p.extra ? 0.62 : 1, label: label && !p.extra ? nameTag(p.name, color) : null });
      if (sport === 'golf' && !p.extra) a.root.scale.setScalar(1.35); // seen from high up
      if (label && !p.extra) a.onStep = v => this.onStep?.(v);
      this.actors.set(p.id, a); this.scene.add(a.root);
    });
    for (const c of this.cams) c.pos = null;
    this.bits.visible = false; this.excite = 0;
  }
  /** Somebody pressed an emote on the phone: a pose, and a bubble over the head. */
  emote(id, kind) {
    const a = this.actors.get(id), e = EMOTES[kind]; if (!a || !e) return; a.emote = { kind, at: this.now }; if (a.bubble) { a.root.remove(a.bubble); a.bubble.material.map.dispose(); a.bubble.material.dispose(); }
    a.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, map: canvasTexture(256, 160, c => { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(6, 6, 244, 122, 40); c.fill(); c.beginPath(); c.moveTo(104, 124); c.lineTo(128, 156); c.lineTo(152, 124); c.fill(); c.textAlign = 'center'; c.fillStyle = '#111'; c.font = '64px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; c.fillText(e.face, 128, 76); c.font = '700 32px Bahnschrift, "Arial Narrow", sans-serif'; c.fillText(e.name, 128, 114); }) })); a.bubble.renderOrder = 9; a.root.add(a.bubble);
  }
  pose(id, s, n) { const a = this.actors.get(id); if (a) a.live = { s, n, at: this.now }; }
  event(e) {
    const a = e.id && this.actors.get(e.id), m = this.match;
    if (e.type === 'swing' && a && m.c) a.swing(e.kind, m.plan?.id === e.id ? m.plan.across : 0.3);
    if (e.type === 'hit') {
      if (a && m.c) a.hit(e.shot, (e.x - a.p.x) * a.p.side, { x: e.x, y: e.y, z: e.z });
      this.hot = e.big; this.puffAt = this.now; this.puff.position.set(e.x, e.y, e.z); if (e.big) this.shake = 0.5; this.path = [];
    }
    this.kit?.event(e, m); this.smoke(e, a);
    if (e.type === 'whack' && e.x !== undefined) { this.puffAt = this.now; this.puff.position.set(e.x, e.y ?? 0.2, e.z); this.shake = e.big ? 0.8 : 0.3; if (e.big) this.excite = Math.max(this.excite, 0.6); }
    if (['round', 'fell', 'kati', 'holed'].includes(e.type) || (e.type === 'arrow' && e.n === 10) || (e.type === 'pins' && ['strike', 'spare'].includes(e.key))) this.excite = 1;
    if (e.type === 'crash' && !this.viewers) this.shake = 0.5;
    if (e.type === 'impact') this.shake = e.bomb ? 1.6 : 0.45;
    if ((e.type === 'pins' && e.key === 'strike') || (e.type === 'sunk' && e.key === 'ace')) this.party();
    if (e.type === 'point') this.excite = Math.min(1, 0.5 + e.rally * 0.04);
    if (e.type === 'kick') this.excite = e.key === 'goal' || e.key === 'save' ? 1 : 0.3;
    if (e.type === 'finish' && e.place === 1) this.excite = 1;
    if (e.type === 'over') { this.excite = 1; this.party(); }
  }
  /** Dust, sparks and splashes for what just happened. */
  smoke(e, a) {
    const f = this.puffs, sand = this.sport === 'volleyball', grass = ['penalty', 'golf', 'archery'].includes(this.sport), dust = sand ? '#ecd3a0' : grass ? '#b9c98a' : '#d8d2c4', p = a?.p;
    if (e.type === 'land' && e.x !== undefined) f.add(sand ? 14 : 5, e.x, 0.05, e.z, { color: dust, size: sand ? 0.3 : 0.14, speed: sand ? 1.5 : 0.8, up: sand ? 1.4 : 0.4, alpha: 0.55 });
    if (e.type === 'jump' && p) f.add(sand ? 10 : 4, p.x, 0.05, p.z, { color: dust, size: 0.24, speed: 1.1, up: 0.5, alpha: 0.45 });
    if (e.type === 'hit' && e.big) f.add(10, e.x, e.y, e.z, { color: '#ffd75a', size: 0.09, grow: 0.3, life: 0.35, speed: 3.4, up: 1, weight: 6, alpha: 1 });
    if (e.type === 'hit' && e.perfect) f.add(12, e.x, e.y, e.z, { color: '#9dffcf', size: 0.13, grow: 0.5, life: 0.4, speed: 2.6, up: 0.4, alpha: 1 });
    if (e.type === 'hit' && e.fierce) { f.add(26, e.x, e.y, e.z, { color: '#ff7a36', size: 0.26, grow: 1.4, life: 0.5, speed: 4.5, up: 0.6, alpha: 0.9 }); this.shake = 1.2; }
    if (e.type === 'dive' && p) f.add(12, e.x, 0.06, e.z, { color: dust, size: 0.3, grow: 1.6, speed: 1.6, up: 0.3, alpha: 0.5 });
    if (e.type === 'turbo' && p) f.add(12, p.x, 0.3, p.z, { color: '#6fd4ff', size: 0.35, grow: 1.6, speed: 2.2, up: 0.8, life: 0.5, alpha: 0.9 });
    if (e.type === 'blocked' && p) f.add(12, p.x, this.sport === 'bowling' ? 0.2 : 2.6, this.sport === 'bowling' ? -7.5 : 0, { color: '#ffe27a', size: 0.1, grow: 0.3, life: 0.4, speed: 2.4, up: 1, weight: 5, alpha: 1 });
    if (e.type === 'splash' && e.x !== undefined) f.add(22, e.x, 0.05, e.z, { color: '#bfe9ff', size: 0.16, grow: 0.7, life: 0.7, speed: 1.5, up: 3, weight: 9, alpha: 0.9 });
    if (e.type === 'boom') { f.add(26, e.x, 0.5, e.z, { color: '#ffb347', size: 0.7, grow: 2.2, life: 0.45, speed: 3, up: 1.6, alpha: 0.8 }); f.add(18, e.x, 0.6, e.z, { color: '#5a5550', size: 0.7, grow: 3, life: 1.1, speed: 1.4, up: 1.6, alpha: 0.5 }); this.shake = 1.1; }
    if (e.type === 'impact' && e.bomb) f.add(24, e.x, 0.3, e.z, { color: '#6a6058', size: 0.4, grow: 3, life: 1, speed: 1.5, up: 1.4, alpha: 0.5 });
    if (e.type === 'whack' && e.x !== undefined) f.add(e.big ? 12 : 6, e.x, e.y ?? 0.4, e.z, { color: '#fffaf0', size: 0.2, speed: 1.6, up: 0.8, life: 0.5, alpha: 0.6 });
    if (e.type === 'chakri' && p) f.add(22, p.x, 0.9, p.z, { color: '#ffe27a', size: 0.22, speed: 4, up: 0.2, life: 0.45, alpha: 0.7 });
    if (e.type === 'dash' && p && !p.vehicle) f.add(6, p.x, 0.08, p.z, { color: dust, size: 0.3, speed: 0.7, alpha: 0.5 });
    if (['crash', 'bash', 'drift', 'boost', 'paid'].includes(e.type) && this.sport === 'rickshaw') { const q = e.type === 'bash' ? this.actors.get(e.to)?.p : p; if (q) f.add(e.type === 'drift' ? 6 : 12, q.x, 0.25, q.z, { color: { boost: '#ff9a3c', drift: '#e9e4da', paid: '#ffe04a' }[e.type] ?? '#d9b98a', size: 0.42, grow: 2.2, speed: 1.7, up: 1, life: 0.6, alpha: 0.6, wide: 1 }); }
    if (['coin', 'gold'].includes(e.type)) f.add(14, e.x, 0.3, e.z, { color: '#ffe04a', size: 0.1, grow: 0.4, life: 0.6, speed: 1.3, up: 2.4, weight: 5, alpha: 1 });
    if (e.type === 'prize') f.add(24, e.x, e.y, e.z, { color: '#ffe04a', size: 0.3, speed: 2.4, up: 1, life: 0.9, weight: 2, alpha: 1 });
    if (e.type === 'arrow' && e.fire) f.add(20, e.x ?? 0, e.y ?? 1, (e.z ?? 0) + 0.2, { color: '#ff7a2a', size: 0.35, speed: 1.4, up: 1.6, life: 0.7, alpha: 0.8 });
    if (e.type === 'zap') f.add(18, e.x, e.y, SKY.z, { color: '#cfe6ff', size: 0.4, speed: 3, up: 0.4, life: 0.5, alpha: 0.9 });
    if (e.type === 'powered' && !this.demo) { const at = p?.kite ? [p.kite.x, p.kite.y, SKY.z] : [p?.x ?? e.x, (p?.y ?? 0) + 1, p?.z ?? e.z], c = POWERS[e.what].color; if (p?.vehicle) { const w = this.actors.get(e.id).root.position; at[0] = w.x; at[2] = w.z; } f.add(26, ...at, { color: c, size: 0.2, grow: 0.6, speed: 3.4, up: 1, life: 0.6, alpha: 1 }); for (const id of e.to ?? []) { const q = this.actors.get(id), r = q?.p.kite ? { x: q.p.kite.x, y: q.p.kite.y - 1, z: SKY.z } : q?.root.position; if (r) f.add(14, r.x, r.y + 1, r.z, { color: c, size: 0.26, speed: 1.8, up: 1, life: 0.6, alpha: 0.9 }); } }
    if ((e.type === 'spent' && e.what === 'shield') || e.type === 'guarded' || e.type === 'parry') { const q = p?.kite ? [p.kite.x, p.kite.y, SKY.z] : [e.x ?? this.actors.get(e.id)?.root.position.x ?? 0, e.y ?? 1, e.z ?? this.actors.get(e.id)?.root.position.z ?? 0]; f.add(e.type === 'guarded' ? 6 : 18, ...q, { color: e.type === 'parry' ? '#ffe27a' : e.type === 'guarded' ? '#fffaf0' : POWERS.shield.color, size: 0.2, speed: 3, up: 0.5, life: 0.4, alpha: 1 }); }
    if (e.type === 'slam') { f.add(34, e.x, 0.15, e.z, { color: '#fff1dc', size: 0.35, grow: 1.6, speed: 4.4, up: 0.3, life: 0.6, alpha: 0.6 }); this.shake = 1; }
    if (['special', 'saw', 'lift'].includes(e.type) && e.x !== undefined) f.add(e.type === 'saw' ? 8 : 22, e.x, e.y, e.z ?? SKY.z, { color: e.type === 'lift' ? '#d8f3ff' : '#ffe27a', size: e.type === 'saw' ? 0.12 : 0.3, speed: 3, up: 0.8, life: 0.45, alpha: 1 });
    if (['glass', 'scared', 'kati'].includes(e.type) && e.x !== undefined) f.add(14, e.x, e.y, SKY.z, { color: e.type === 'glass' ? '#9fe8ff' : '#ffe27a', size: 0.32, speed: 2.4, up: 0.6, life: 0.6, alpha: 0.9 });
  }
  /** Smoke that keeps coming: drifting tyres, nitro flames, running feet, a burning arrow, gusts. */
  trails(m, dt) {
    if ((this.nextPuff = (this.nextPuff ?? 0) - dt) > 0) return; this.nextPuff = 0.05; const f = this.puffs;
    if (this.sport === 'rickshaw') for (const p of m.players) { const w = place(p.s - 1.3, p.d); if (p.boost > 0) f.add(2, w.x, 0.45, w.z, { color: Math.random() < 0.5 ? '#ff8a2e' : '#ffd75a', size: 0.34, grow: 0.5, life: 0.28, speed: 0.6, up: 0.3, alpha: 0.95 }); else if ((p.drift ?? 0) > 0 || p.spin > 0) f.add(1, w.x, 0.15, w.z, { color: '#efeae0', size: 0.5, grow: 2.4, life: 0.6, speed: 0.6, alpha: 0.4, wide: 0.9 }); }
    if (this.sport === 'archery') for (const a of m.flying) if (a.fire) f.add(3, a.x, a.y, a.z + 0.3, { color: Math.random() < 0.6 ? '#ff7a2a' : '#ffd24a', size: 0.22, grow: 1.4, life: 0.45, speed: 0.4, up: 0.5, alpha: 0.9 });
    if (this.sport === 'brawl' && m.gust && Math.random() < 0.8) f.add(2, -Math.sign(m.gust) * 7, 0.4 + Math.random() * 2, (Math.random() - 0.5) * 9, { color: '#fff3df', size: 0.24, grow: 1.5, life: 1.1, speed: 0.2, up: 0, v: [m.gust * 24, 0, 0], alpha: 0.6 });
    if (!this.demo && ((m.fierce && m.state === 'rally') || (m.rocket && m.state === 'flight'))) f.add(3, m.ball.x, m.ball.y, m.ball.z, { color: Math.random() < 0.5 ? '#ff6a2a' : '#ffd23a', size: 0.22, grow: 0.9, life: 0.35, speed: 0.5, up: 0.4, alpha: 0.9 });
    if (this.sport === 'kites' && Math.abs(m.wind ?? 0) > 4.2) f.add(2, -Math.sign(m.wind) * 15, SKY.low + Math.random() * 12, SKY.z - Math.random() * 6, { color: '#ffffff', size: 0.3, grow: 1.2, life: 1.5, speed: 0.3, up: 0, v: [m.wind * 3.2, 0, 0], alpha: 0.45 });
    if (this.sport === 'brawl' && m.saand && m.t - m.saand.t > 1.5) f.add(2, m.saand.x, 0.1, m.saand.z, { color: '#d9b98a', size: 0.5, grow: 2, alpha: 0.5, wide: 0.6 });
    if (['volleyball', 'brawl'].includes(this.sport)) for (const p of m.players) if (!p.out && p.y <= 0.02 && Math.hypot(p.vx ?? 0, p.vz ?? 0) > 2.6 && Math.random() < 0.35) f.add(1, p.x, 0.05, p.z, { color: this.sport === 'brawl' ? '#d9b08a' : '#ecd3a0', size: 0.2, speed: 0.4, up: 0.4, alpha: 0.4 });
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
    if (this.quality !== 'auto') { this.late = this.frames = this.sum = 0; return; }
    const share = this.late / this.frames, mean = this.sum / this.frames, now = this.renderer.getPixelRatio(); this.frames = this.late = this.sum = 0;
    if (share > 0.25) { this.good = 0; if (this.tried && mean > this.tried * 0.95 && ++this.useless > 1) { this.fixed = true; return; } this.tried = mean; if (now > 0.55) this.setSharp(Math.max(0.55, now * 0.82)); else if (!this.rough) { this.rough = true; setFine(false); } else { this.plain = true; this.sun.castShadow = false; } }
    else { this.tried = 0; this.useless = 0; }
  }
  /** Tutorial: this player's figure repeats a movement while the camera watches. */
  coach(id, move) { for (const a of this.actors.values()) a.coach = null; if (!move) { this.coaching = null; return; } const a = this.actors.get(id) ?? this.actors.values().next().value; a.coach = { ...move, at: this.now }; this.coaching = a.p; }
  /** Three or four race views would each need their own shadow map; there the autos get a painted shadow instead. */
  shade() { const one = !(this.split || this.viewers?.length > 1); for (const o of this.arena?.group.children ?? []) if (o.userData.beam) o.visible = one; /* beams would be drawn again for every view */ this.sun.castShadow = !this.plain && !(this.sport === 'rickshaw' && this.viewers?.length > 2); }
  /** auto starts at full detail and gives way when frames come late. The other three stay as they are. */
  setQuality(q) {
    const [sharp, shadow, fine, seats, dust] = { auto: [1, 1024, true, 1, 1], high: [1.5, 2048, true, 1, 1], medium: [0.8, 1024, true, 1, 0.7], low: [0.6, 0, false, 0.5, 0.35] }[q] ?? [1, 1024, true, 1, 1];
    this.quality = q; this.sharp = Math.min(devicePixelRatio, sharp); this.plain = !shadow; this.rough = !fine; this.seats = seats; this.puffs.share = dust; this.fixed = false; this.tried = this.useless = 0; setFine(fine);
    const s = this.sun.shadow; if (shadow && s.mapSize.x !== shadow) { s.mapSize.set(shadow, shadow); s.map?.dispose(); s.map = null; }
    this.shade(); this.setSharp(this.sharp * (!this.split ? 1 : this.viewers?.length > 2 ? 0.75 : 0.85)); if (this.crowdAt !== undefined && this.crowdAt !== seats) this.stale = true;
  }
  setSharp(r) { this.renderer.setPixelRatio(r); this.w = 0; }
  /** Two views cost more than one, so split screen starts a little less sharp. Anything already lowered stays lowered. */
  fresh() { this.split ||= !!this.viewers && this.viewers.length > 1; this.shade(); const top = this.sharp * (!this.split ? 1 : this.viewers?.length > 2 ? 0.75 : 0.85); this.setSharp(this.split ? Math.min(top, this.renderer.getPixelRatio()) : this.wasSplit ? top : this.renderer.getPixelRatio()); this.wasSplit = this.split; }

  /** Where camera i wants to be: [position, look-at, fov]. */
  shot(i) {
    const m = this.match, s = i ? -1 : 1, t = this.now;
    if (this.coaching) { const p = this.coaching, k = p.vehicle ? 1.9 : 1, a = this.actors.get(p.id).face + 0.55 + Math.sin(t * 0.35) * 0.35, sin = Math.sin(a), cos = Math.cos(a); // in front of the player who shows the move, kept to the right of the card
      const at = V(p.x - sin * 4.3 * k, 1.75 * Math.sqrt(k), p.z - cos * 4.3 * k), side = V(-cos, 0, sin).multiplyScalar(-1.05 * k); return [at.add(side), V(p.x, 1.2, p.z).add(side), 40]; }
    if (this.demo && !['golf', 'kites', 'rickshaw'].includes(this.sport)) { const r = { table: 5, badminton: 9, volleyball: 13, tennis: 17, penalty: 12, archery: 8, bowling: 6, brawl: 9.5 }[this.sport], z = { bowling: -3, penalty: -4, archery: -2 }[this.sport] ?? 0; return [V(Math.sin(t * 0.07) * r, r * 0.33 + 1, z + Math.cos(t * 0.07) * r), V(0, 1, z), 44]; }
    const v = VIEW[this.sport], b = m.ball;
    if (v) {
      const own = m.teams[i], pair = own.length > 1, x = own.reduce((a, p) => a + p.x, 0) / own.length, far = Math.max(...own.map(p => Math.abs(p.z)));
      if (m.state === 'over' && m.winner === i) return [V(x + 1.4 * s, 1.9, s * (far - 4.4)), V(x, 1.25, s * far), 42];
      const back = Math.max(far, v.near) + v.back + (pair ? 1.1 : 0) * (this.sport === 'table' ? 0.6 : 1);
      return [V(x * 0.62, v.high + (pair ? 0.35 : 0), s * back), V(x * 0.38 + b.x * 0.12, v.look[0] + Math.max(0, b.y - 3) * 0.22, s * v.look[1]), v.fov];
    }
    if (m.state === 'over') { const p = m.winners?.[0] ?? m.players[0], f = p.vehicle ? p.face : 0, k = p.vehicle ? 1.5 : 1, sin = Math.sin(f), cos = Math.cos(f); return [V(p.x + (sin * 4 + cos * 1.2) * k, 1.7 * k, p.z + (-cos * 4 + sin * 1.2) * k), V(p.x, 1.15, p.z), 42]; }
    const own = this.viewers?.[i];
    if (this.sport === 'archery') {
      const d = m.now.d, p = own; if (!p) return m.state === 'result' ? [V(0, 3.2, -d + 9), V(0, 1.3, -d), 50] : [V(6.5, 3.4, 7.5), V(-1.5, 1.2, -9), 44];
      if (m.state === 'result') return [V(p.x + 0.9, 1.75, -d + 3.6), V(p.x, 1.45, -d), 44];
      const kept = p.drawn === null && this.now - (p.keptAt ?? -9) < d / BOW.speed + 0.5 && !(m.state === 'ready'), a = p.drawn !== null || !kept ? m.angles(p) : p.kept, to = V(p.x + Math.tan(a.yaw) * d, BOW.eye + Math.tan(a.pitch) * d, -d); if (p.drawn !== null) { p.kept = a; p.keptAt = this.now; }
      return p.drawn !== null || kept ? [V(p.x, BOW.eye, 0.12), to, this.scope(d), true] : [V(p.x + 0.62, 2.0, 2.3), to, 27, true];
    }
    if (this.sport === 'bowling') { const L = LANE.length; return ['result', 'sweep'].includes(m.state) || (m.state === 'flight' && b.z < -L + 4) ? [V(0.55, 1.0, -L + 2.3), V(0, 0.12, -L - 0.45), 40] : m.state === 'flight' ? [V(0.3, 1.05, b.z + 2.5), V(b.x * 0.5, 0.12, b.z - 4), 46] : [V(0.62, 1.85, 5), V(0.02, 0.4, -4.5), 37]; }
    if (this.sport === 'rickshaw') {
      const from = (s, d, y) => { const w = place(s, d); return V(w.x, y, w.z); };
      if (!this.demo && m.state === 'ready' && m.stateT < 1.7) return [from(9 - m.stateT * 1.2, -1.5 + m.stateT, 2.3), from(-3, 0, 1.1), 48]; // a look at the drivers from in front
      const people = m.players.filter(p => !p.bot), p = own ?? (people.length ? people : m.players).reduce((a, p) => p.s > a.s ? p : a), wide = this.demo ? 3 : 0; if (this.viewers && !own) return [from(p.s - 15, 0, 13), from(p.s + 7, 0, 0), 52, true]; // the spare corner of a three-way split: the leaders from above
      return [from(p.s - 6.3 - wide, p.d * 0.8, 3 + wide * 0.5 + p.y * 0.6), from(p.s + 7, p.d * 0.55, 0.9 + p.y * 0.5), 57 + (p.boost > 0 ? 13 : 0), true];
    }
    if (this.sport === 'golf') { // the whole width, and from the last ball still in play to the cup: the view closes in as the balls do
      const fov = 36, a = Math.tan(fov * Math.PI / 360), on = this.demo || m.state === 'ready' ? [] : m.players.filter(p => !p.done).map(p => p.ball.z), end = m.rows * CELL / 2, z0 = on.length ? Math.max(-end, Math.min(m.cup.z, ...on) - 4) : -end, z1 = on.length ? Math.min(end, Math.max(m.cup.z, ...on) + 1.8) : end;
      const D = Math.max(3.4, (z1 - z0) / 2 + 0.4), W = m.cols * CELL / 2 + 0.8, d = Math.max(W / (a * (this.w / this.h || 1.7)) + D * 0.35, D * 0.9 / a), sway = this.demo ? Math.sin(t * 0.1) * 2 : 0; return [V(sway, d * 0.74, (z0 + z1) / 2 + d * 0.67), V(0, 0, (z0 + z1) / 2 + 0.2), fov];
    }
    if (this.sport === 'brawl') { const on = m.players.filter(p => !p.out), x = on.reduce((a, p) => a + p.x, 0) / (on.length || 1), k = 0.62 + 0.38 * m.size / 5.6; const z = on.reduce((a, p) => a + p.z, 0) / (on.length || 1); return [V(x * 0.45, 4.3 * k + 0.5, z * 0.3 + 9.3 * k), V(x * 0.45, 0.55, z * 0.35), 40]; }
    if (this.sport === 'kites') return [V(SKY.eye.x, SKY.eye.y, SKY.eye.z), V(0, SKY.eye.y + 1.05, SKY.eye.z - 14), 38];
    return m.state === 'result' && m.outcome === 'save' ? [V(m.keeper.x * 0.5 + 1, 1.6, -4.6), V(m.keeper.x, 0.9, m.keeper.z), 44] : (() => { const f = m.spot, d = m.dir, mine = this.mine ?? [], one = mine.includes(m.keeper) && !mine.includes(m.shooter); if (one) return [V(-f.x * 0.12, 2.1, -15.4), V(f.x * 0.7, 0.9, f.z), 46]; /* a person in goal looks out from behind the net */ return [V(f.x - d.fx * 6 + d.rx * 1.25, 1.95, f.z - d.fz * 6 + d.rz * 1.25), V(f.x + d.fx * 9 + d.rx * 0.2, 1.05, f.z + d.fz * 9), 38]; })();
  }
  /** How far the archery sight zooms in: further targets get more. */
  scope(d) { return clamp(8.5 * 26 / d, 5, 9); }

  frame(dt) {
    this.now += dt;
    const m = this.match, now = this.now, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h || !m || this.asleep) return;
    if (this.w !== w || this.h !== h) { this.renderer.setSize(w, h, false); this.w = w; this.h = h; }
    this.excite *= 1 - ease(m.state === 'over' ? 0 : 0.7, dt); this.shake *= 1 - ease(7, dt);
    this.arena.crowd(now, this.excite); this.arena.tell(m.teams ? m.board().slice(0, 2).map((b, i) => ({ name: b.name, score: b.score, color: TEAM_COLORS[i] })) : []);
    const fan = this.arena.group.userData.fan; if (fan) { this.fanSpeed = (this.fanSpeed ?? 1.4) + ((m.twist?.wind ? 5 + Math.abs(m.gust) * 16 : 1.4) - (this.fanSpeed ?? 1.4)) * ease(1.5, dt); fan.rotation.y += this.fanSpeed * dt; }
    this.adapt(dt);

    for (const a of this.actors.values()) {
      if (this.solo && !a.p.extra) a.setProp(a.p.prop, makeProp);
      if (this.solo && !a.p.extra) a.human.wear(a.p.wear ?? []); if (!a.p.extra) a.human.gear(this.gearOf?.(a.p.id) || '');
      if (a.bubble && a.emote) { const t = now - a.emote.at; a.bubble.visible = t < 2.6; const k = Math.min(1, t * 6) * (t > 2.3 ? (2.6 - t) / 0.3 : 1); a.bubble.position.y = a.p.vehicle ? 2.6 : 2.55; a.bubble.scale.set(0.95 * k, 0.6 * k, 1); }
      a.root.visible = !a.p.hidden;
      a.update(m, now, dt);
    }
    this.auras.update(m, this.actors, now, this.demo || !!this.coaching); this.kit?.update(m, now, dt); if (!this.demo) this.trails(m, dt); this.puffs.update(dt);
    // Rings: the outer one closes on the inner at the ideal moment to swing.
    this.rings.forEach(([inner, outer], i) => {
      const p = m.players[i], cue = m.cue, plan = m.c ? m.plan : cue && (cue.id === 'all' || cue.id === p?.id) ? cue : null, mine = p && plan && !this.demo && (m.c ? plan.id === p.id && m.state === 'rally' : !p.bot); inner.visible = !!p && !p.out && !p.hang && !this.demo && (!!m.c || !!mine || !!m.facing); outer.visible = !!mine; if (!p) return;
      const left = mine ? (m.c ? m.secondsTo(plan.at) : plan.at - m.t) : 9, hot = Math.abs(left) < 0.16, col = hot ? '#ffffff' : colorOf(p, this.solo);
      for (const o of [inner, outer]) { o.position.set(p.x, 0.025, p.z); o.material.color.set(col); } inner.material.opacity = mine ? 0.95 : 0.3; outer.scale.setScalar(0.55 + clamp(left * 1.25, 0, 1.6));
    });
    const ahead = m.state === 'rally' ? m.acc : 0; // physics runs in fixed steps; draw the ball where it is between them
    const b = m.ball, live = !!b && !!this.ball && m.state !== 'over' && !this.coaching;
    for (const o of [this.ball, this.blob]) if (o) o.visible = live;
    this.mark.visible = live && !!m.c && m.state === 'rally' && !!m.landing && !m.touches && !this.demo;
    if (live) {
      if (this.sport === 'bowling' && ['aim', 'throw'].includes(m.state)) { const a = this.actors.get(m.bowler.id), h = a.pos.h; this.ball.children[0].material.color.set(BOWLS[m.bowler.kind]); this.ball.position.set(h[0], h[1] - 0.05, -h[2] - 0.05); a.root.updateMatrixWorld(); a.root.localToWorld(this.ball.position); }
      else this.ball.position.set(b.x + b.vx * ahead, Math.max(b.y + b.vy * ahead, 0.02), b.z + b.vz * ahead); const v = V(b.vx, b.vy, b.vz), sp = v.length();
      if (this.sport === 'badminton') { if (sp > 0.3) this.ball.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.divideScalar(-sp)), ease(30, dt)); }
      else if (sp > 0.2) this.ball.rotateOnWorldAxis(V(v.z, 0, -v.x).normalize(), Math.min(0.6, sp * dt * 2));
      const onTable = this.sport === 'table' && Math.abs(b.x) < 0.76 && Math.abs(b.z) < 1.37 && b.y > 0.74, k = this.sport === 'table' ? 0.45 : 1;
      this.blob.position.set(b.x, onTable ? 0.768 : 0.016, b.z); this.blob.material.opacity = clamp(0.6 - b.y * 0.06, 0.18, 0.6); this.blob.scale.setScalar(k * (1 + b.y * 0.1));
      if (this.mark.visible) { this.mark.position.set(m.landing.x, m.landing.y + 0.018, m.landing.z); this.mark.scale.setScalar(k); this.mark.material.color.set(m.landing.out ? '#ff4b3a' : '#f6d743'); }
      this.path.unshift(this.ball.position.clone()); if (this.path.length > 18) this.path.length = 18;
      if (['serve', 'wait', 'aim'].includes(m.state)) this.path.length = 0;
    }
    const size = { table: 0.45, badminton: 0.8, bowling: 0.7, penalty: 1.5, volleyball: 1.5 }[this.sport] ?? 1;
    this.trail.forEach((t, i) => { const at = this.path[i]; t.visible = !!at && live && ['rally', 'flight'].includes(m.state); if (!t.visible) return; t.position.copy(at); const f = 1 - i / 18; t.scale.setScalar(f * size * (this.hot ? 1.5 : 0.9)); t.material.opacity = f * (this.hot ? 0.65 : 0.22); t.material.color.set(this.hot ? '#ffc93f' : '#ffffff'); });
    const pk = (now - this.puffAt) / 0.2; this.puff.visible = pk < 1 && !this.demo; if (this.puff.visible) { this.puff.scale.setScalar((0.1 + pk * 0.4) * size); this.puff.material.opacity = 1 - pk; }
    if (this.bits.visible) { const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1); this.confetti.forEach((c, i) => { if (c.p.y > 0.02) c.p.addScaledVector(c.v, dt); else c.p.y = 0.02; q.setFromEuler(e.set(now * 3 + c.s, c.s, now * 2 + c.s)); this.bits.setMatrixAt(i, mt.compose(c.p, q, one)); }); this.bits.instanceMatrix.needsUpdate = true; }

    const r = this.renderer, list = this.demo || this.coaching || m.state === 'over' ? null : this.viewers, n = list ? list.length : this.split && !this.viewers && !this.demo ? 2 : 1, grid = cells(n), each = this.sport === 'rickshaw' && !!list; r.setScissorTest(n > 1);
    const shotName = `${this.sport} ${!!this.coaching} ${n} ${this.sport === 'rickshaw' && m.state === 'ready' && m.stateT < 1.7}`; r.shadowMap.autoUpdate = false;
    grid.forEach((cell, k) => {
      const i = n > 1 ? k : list ? 0 : this.home, c = this.cams[k], [pos, look, fov, tight] = this.shot(i), vx = cell[0] * w, vy = cell[1] * h, vw = cell[2] * w, vh = cell[3] * h, jump = !c.pos || (c.state !== m.state && this.solo && ['ready', 'wait', 'aim'].includes(m.state) && this.sport !== 'brawl') || c.shot !== shotName || c.pos.distanceTo(pos) > 30;
      c.state = m.state; c.shot = shotName;
      if (jump) { c.pos = pos.clone(); c.look.copy(look); c.fov = fov; } else { const q = ease(tight ? 13 : this.solo ? 5 : 3.2, dt); c.pos.lerp(pos, q); c.look.lerp(look, tight && this.sport === 'archery' ? ease(28, dt) : q); c.fov += (fov - c.fov) * q; }
      c.cam.aspect = vw / vh; c.cam.fov = this.sport === 'archery' && tight ? c.fov : Math.max(c.fov, 2 * Math.atan(Math.tan(24 * Math.PI / 180) / c.cam.aspect) * 180 / Math.PI); // always fit the playing width
      if (k === 0 || each) { // where shadows are drawn: around the action, or around each driver
        const f = this.focusOn(m, b, list?.[k]); if (!k || n < 3 || f.distanceTo(this.focus) > 5) { this.focus = f; this.sun.position.set(f.x + this.sunAt[0], this.sunAt[1], f.z + this.sunAt[2]); this.sun.target.position.copy(f); r.shadowMap.needsUpdate = true; } // drivers side by side share one shadow map
      }
      const me = this.sport === 'archery' && list?.[k], hide = me && c.pos.z < 1 ? this.actors.get(me.id).root : null; const tag = me && !hide ? this.actors.get(me.id).tag : null; if (hide) hide.visible = false; if (tag) tag.visible = false;
      c.cam.position.copy(c.pos).add(V((Math.random() - 0.5) * 0.09 * this.shake, (Math.random() - 0.5) * 0.09 * this.shake, 0)); c.cam.lookAt(c.look); c.cam.updateProjectionMatrix();
      this.px.value = vh * r.getPixelRatio() / 2; r.setViewport(vx, vy, vw, vh); r.setScissor(vx, vy, vw, vh); r.render(this.scene, c.cam); if (hide) hide.visible = true; if (tag) tag.visible = true;
    });
  }
  focusOn(m, b, viewer) {
    if (m.state === 'over' && this.solo) return this.actors.get((m.winners?.[0] ?? m.players[0]).id).root.position.clone().setY(0);
    if (this.sport === 'rickshaw') { const p = viewer ?? m.players.reduce((a, p) => p.s > a.s ? p : a), w = place(p.s + 4); return V(w.x, 0, w.z); }
    if (this.sport === 'bowling') return V(0, 0, ['aim', 'throw'].includes(m.state) ? 0 : Math.max(b.z, -LANE.length + 0.5));
    if (this.sport === 'penalty') return V(m.spot.x * 0.5, 0, (m.spot.z - 11) / 2);
    return V();
  }
}
