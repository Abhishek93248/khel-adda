// Moving equipment for each game: pins, autos, cows, golf holes, fruit, ropes, and the aiming aids drawn on the field.
import * as THREE from 'three';
import { V, canvasTexture, clamp, mergeStatic, lam, builder, Box, Ball, Tube } from '/mesh.js';
import { LANE, GATE } from '/bowling.js';
import { GOAL, HOOP } from '/solo.js';
import { place, HALF } from '/race.js';
import { CELL, BALL, CUP } from '/golf.js';
import { FRUIT, ROPE } from '/mela.js';
import { Human, LOOKS, loaded, person } from '/human.js';
import { crowns } from '/foliage.js';
import { orb } from '/aura.js';

export function makeAuto(color, name) { // the driver sits at the origin, facing -z
  const { g, add, done } = builder(), dark = '#1c2226', top = '#f2c230';
  add(Box(1.3, 0.12, 2.1), dark, 0, 0.34, 0.25); add(Box(1.3, 0.62, 0.08), color, 0, 0.7, 1.24); add(Box(0.07, 0.5, 1.15), color, 0.64, 0.62, 0.7); add(Box(0.07, 0.5, 1.15), color, -0.64, 0.62, 0.7);
  add(Box(1.12, 0.14, 0.45), '#5a2d20', 0, 0.62, 0.92); add(Box(0.55, 0.12, 0.42), '#5a2d20', 0, 0.55, 0.02);
  const hood = add(Tube(0.68, 0.68, 1.95, 20), top, 0, 1.62, 0.32, Math.PI / 2); hood.scale.set(1, 1, 0.36); // canopy
  add(Box(1.3, 0.05, 1.9), top, 0, 1.6, 0.32); for (const x of [-0.62, 0.62]) { add(Box(0.05, 1.1, 0.05), dark, x, 1.1, 1.2); add(Box(0.05, 1.05, 0.05), dark, x, 1.1, -0.58, 0.14); }
  const nose = add(Ball(0.5, 16, 10), color, 0, 0.62, -0.72); nose.scale.set(1.12, 0.86, 0.66); add(Box(1.02, 0.05, 0.05), dark, 0, 1.0, -0.66); add(Ball(0.09), '#fff7cf', 0, 0.8, -1.03); add(Box(0.3, 0.1, 0.34), dark, 0, 0.34, -0.98);
  for (const [x, z] of [[0, -0.95], [-0.58, 0.85], [0.58, 0.85]]) { add(Tube(0.24, 0.24, 0.14, 18), '#15181a', x, 0.24, z, 0, 0, Math.PI / 2); add(Tube(0.11, 0.11, 0.16, 12), '#c9d0d2', x, 0.24, z, 0, 0, Math.PI / 2); }
  for (const x of [-0.5, 0.5]) add(Box(0.14, 0.09, 0.03), '#e0322a', x, 0.52, 1.29);
  const plate = add(new THREE.PlaneGeometry(1.0, 0.34), new THREE.MeshLambertMaterial({ map: canvasTexture(256, 88, (c, W, H) => { c.fillStyle = '#17251f'; c.fillRect(0, 0, W, H); c.fillStyle = '#f6d743'; c.textAlign = 'center'; c.font = '800 40px Bahnschrift, "Arial Narrow", sans-serif'; c.fillText(name.toUpperCase().slice(0, 12), W / 2, 40, 240); c.font = '700 26px Bahnschrift, sans-serif'; c.fillText('HORN OK PLEASE', W / 2, 74, 240); }) }), 0, 0.78, 1.285); plate.userData.sign = true;
  return done(g);
}
/** A real person frozen in one pose: cheap to copy, for passengers and helpers. */
export function statue(n, color, pose) {
  const g = new THREE.Group(), look = LOOKS[n], fill = to => { const h = new Human({ look, color, number: '', name: '' }); h.pose(pose); h.root.updateMatrixWorld(true); h.mesh.skeleton.update(); const geo = h.mesh.geometry.clone(), p = geo.attributes.position, v = V(), q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) h.mesh.getVertexPosition(i, v).toArray(q, i * 3); geo.setAttribute('position', new THREE.BufferAttribute(q, 3)); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, h.mesh.material); m.castShadow = true; to.add(m); };
const all = [g], copy = g.clone.bind(g); g.clone = () => { const o = copy(); all.push(o); return o; }; // copies made before the person has arrived get their body later
  if (loaded(look)) fill(g); else person(look).then(() => all.forEach(fill), () => {}); return g;
}
const THING = {
  cow() { const { add, done } = builder(), w = '#f1ebdf', b = '#6b4630'; const body = add(Ball(0.5, 14, 10), w, 0, 0.98, 0); body.scale.set(0.72, 0.78, 1.35); const patch = add(Ball(0.36, 10, 8), b, 0.13, 1.12, 0.18); patch.scale.set(0.85, 0.7, 1.1); add(Ball(0.2, 10, 8), w, 0, 1.36, -0.32);
    const head = add(Ball(0.2, 12, 8), w, 0, 1.36, -0.86); head.scale.set(0.85, 0.9, 1.3); add(Ball(0.13, 10, 8), '#d9a79a', 0, 1.28, -1.08); add(Tube(0.12, 0.17, 0.45, 10), w, 0, 1.22, -0.66, -0.9);
    for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.045, 0.26, 8), '#d8c79c', s * 0.13, 1.62, -0.82, 0, 0, -s * 0.5); add(Ball(0.09, 8, 6), b, s * 0.24, 1.42, -0.8).scale.set(1.3, 0.5, 0.7); add(Ball(0.032, 8, 6), '#0c0c0c', s * 0.135, 1.43, -0.99); for (const z of [-0.42, 0.42]) { add(Tube(0.075, 0.06, 0.72, 8), w, s * 0.2, 0.36, z); add(Tube(0.07, 0.075, 0.1, 8), '#2b2320', s * 0.2, 0.05, z); } }
    add(new THREE.TorusGeometry(0.17, 0.028, 6, 16), '#f28a1c', 0, 1.24, -0.6, 0.6); add(Tube(0.018, 0.018, 0.6, 6), b, 0, 0.92, 0.72, 0.15); return done(); },
  cone() { const { add, done } = builder(); add(new THREE.ConeGeometry(0.24, 0.78, 14), '#f0642c', 0, 0.42, 0); add(Tube(0.125, 0.165, 0.13, 14), '#ffffff', 0, 0.46, 0); add(Box(0.55, 0.05, 0.55), '#33383b', 0, 0.03, 0); return done(); },
  pothole() { const { add, done } = builder(); const a = add(new THREE.CircleGeometry(0.75, 18), new THREE.MeshBasicMaterial({ color: '#17191a' }), 0, 0.022, 0, -Math.PI / 2); a.scale.y = 0.8; const b = add(new THREE.RingGeometry(0.68, 0.9, 18), new THREE.MeshBasicMaterial({ color: '#5c5a55' }), 0, 0.02, 0, -Math.PI / 2); b.scale.y = 0.8; return done(); },
  cart() { const { add, done } = builder(); add(Box(1.15, 0.1, 1.7), '#8a5a34', 0, 0.75, 0); for (const s of [-1, 1]) { add(Box(0.05, 0.2, 1.7), '#a06a3e', s * 0.56, 0.88, 0); for (const z of [-0.5, 0.5]) { add(new THREE.TorusGeometry(0.33, 0.035, 6, 18), '#202427', s * 0.62, 0.36, z, 0, Math.PI / 2); add(Box(0.03, 0.62, 0.03), '#9aa3a5', s * 0.62, 0.36, z); } } const c = ['#f08a24', '#e2c73d', '#cf3a2c', '#58a044']; for (let i = 0; i < 20; i++) add(Ball(0.14, 8, 6), c[Math.floor(i / 5)], (i % 5 - 2) * 0.22, 0.92 + (i % 2) * 0.06, -0.6 + Math.floor(i / 5) * 0.4); return done(); },
  bus() { const { add, done } = builder(), c = '#c8372c', w = '#f4efe2'; add(Box(2.3, 2.1, 6.4), c, 0, 1.6, 0); add(Box(2.34, 0.7, 5.6), '#22323c', 0, 2.05, 0.2); add(Box(2.36, 0.22, 6.42), '#f6d743', 0, 1.35, 0); add(Box(2.2, 0.14, 6.2), w, 0, 2.72, 0); add(Box(1.9, 0.8, 0.06), '#22323c', 0, 2.05, 3.2); for (let i = 0; i < 4; i++) add(Box(0.55, 0.4 + i % 2 * 0.2, 0.8), ['#7a5230', '#2b77c9', '#3f8f3d', '#d9472f'][i], (i % 2 - 0.5) * 1.1, 3, -1.6 + i * 1); for (const s of [-1, 1]) { for (const z of [-2, 2]) add(Tube(0.45, 0.45, 0.3, 18), '#15181a', s * 1.05, 0.45, z, 0, 0, Math.PI / 2); add(Box(0.3, 0.2, 0.05), '#ff4b3a', s * 0.85, 1, 3.22); }
    const o = add(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshLambertMaterial({ map: canvasTexture(256, 64, (k, W, H) => { k.fillStyle = '#f6d743'; k.fillRect(0, 0, W, H); k.fillStyle = '#15251f'; k.textAlign = 'center'; k.font = '800 34px Bahnschrift, "Arial Narrow", sans-serif'; k.fillText('BURI NAZAR WALE', W / 2, 44, 240); }) }), 0, 1.35, 3.24); o.userData.sign = true; return done(); },
  rider() { const { g, add, done } = builder(); const wave = { pelvis: [0, 0.95, 0], lean: 0, side: 0, twist: 0, hands: { R: [0.42, 1.95, 0.1], L: [-0.26, 0.9, 0.1] }, feet: { R: [0.13, 0, 0], L: [-0.13, 0, 0] }, look: [0, 0.1, 1], grip: { R: 0.05, L: 0.4 } }; const o = statue(5, '#e0357f', wave); add(Box(0.34, 0.3, 0.2), '#2b77c9|cloth', -0.42, 0.2, 0); add(new THREE.TorusGeometry(0.75, 0.06, 6, 28), new THREE.MeshBasicMaterial({ color: '#46e08a' }), 0, 0.06, 0, Math.PI / 2); done(); g.add(o); return g; },
  coin() { const { add, done } = builder(); add(Tube(0.24, 0.24, 0.06, 20), '#f7c92e', 0, 0, 0, Math.PI / 2); add(Tube(0.17, 0.17, 0.075, 18), new THREE.MeshBasicMaterial({ color: '#ffe680' }), 0, 0, 0, Math.PI / 2); return done(); },
  scare() { const { add, done } = builder(); add(Tube(0.05, 0.05, 2, 8), '#8a6a48', 0, 1, 0); add(Tube(0.045, 0.045, 1.7, 8), '#8a6a48', 0, 1.42, 0, 0, 0, Math.PI / 2); add(Box(0.78, 0.85, 0.24), '#d9472f', 0, 1.18, 0); for (const s of [-1, 1]) { add(Box(0.5, 0.2, 0.2), '#d9472f', s * 0.56, 1.42, 0); add(Box(0.22, 0.09, 0.16), '#e6cf7a', s * 0.88, 1.42, 0); add(Box(0.13, 0.13, 0.02), '#f6d743', s * 0.17, 1.1, 0.13); } add(Box(0.8, 0.2, 0.26), '#e6cf7a', 0, 0.7, 0); return done(); },
  prize() { const { add, done } = builder(); add(Box(0.42, 0.36, 0.36), '#e0357f', 0, -0.05, 0); add(Box(0.45, 0.1, 0.39), '#f6d743', 0, -0.05, 0); add(Box(0.1, 0.39, 0.39), '#f6d743', 0, -0.05, 0); for (const [x, c] of [[-0.22, '#f6d743'], [0.22, '#46c7ff'], [0, '#ff5fa2']]) { add(Ball(0.19, 12, 9), c, x, 0.62 + (x ? 0 : 0.16), 0).scale.y = 1.15; add(Tube(0.006, 0.006, 0.45, 4), '#ffffff', x / 2, 0.32, 0, 0, 0, -x); } return done(); },
  gate() { const { add, done } = builder(); for (let i = 0; i < 8; i++) add(Box(1, 0.16, 0.1), i % 2 ? '#ffffff' : '#e0322a', i + 0.5, 0, 0); return done(); },
  post() { const { add, done } = builder(); add(Box(0.3, 1.1, 0.3), '#f4efe2', 0, 0.55, 0); add(Box(0.36, 0.16, 0.36), '#22272a', 0, 1.15, 0); return done(); },
  chai() { const { add, done } = builder(); add(Tube(0.27, 0.18, 0.5, 16), '#b5602f', 0, 0.95, 0); add(Tube(0.24, 0.24, 0.03, 16), '#d9a05c', 0, 1.2, 0); add(new THREE.TorusGeometry(0.44, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: '#f6d743' }), 0, 0.98, 0); return done(); },
  box() { const { add, done } = builder(); add(Box(0.8, 0.8, 0.8), '#e0357f', 0, 1, 0); add(Box(0.84, 0.84, 0.18), '#f6d743', 0, 1, 0); add(Box(0.18, 0.84, 0.84), '#f6d743', 0, 1, 0); for (const s of [-1, 1]) add(Ball(0.16, 8, 6), '#f6d743', s * 0.16, 1.48, 0).scale.set(1.2, 0.6, 0.5); return done(); },
  pad() { const { add, done } = builder(), y = new THREE.MeshBasicMaterial({ color: '#ffd93b' }); add(new THREE.PlaneGeometry(2.6, 3), new THREE.MeshBasicMaterial({ color: '#e0357f' }), 0, 0.02, 0, -Math.PI / 2); for (const z of [-0.8, 0.1, 1]) for (const s of [-1, 1]) add(new THREE.PlaneGeometry(1.2, 0.34), y, s * 0.42, 0.03, z, -Math.PI / 2, 0, s * -0.65); return done(); },
  breaker() { const { add, done } = builder(); for (let i = 0; i < 10; i++) { const b = add(Tube(0.42, 0.42, HALF / 5, 14), i % 2 ? '#f6d743' : '#22272a', (i - 4.5) * HALF / 5, -0.18, 0, 0, 0, Math.PI / 2); b.scale.x = 0.85; } return done(); },
  chappal() { const { add, done } = builder(); const sole = add(Tube(0.16, 0.16, 0.05, 16), '#2c6fd0', 0, 0, 0); sole.scale.set(0.85, 1, 2); for (const s of [-1, 1]) add(Box(0.03, 0.03, 0.26), '#f4f4ef', s * 0.055, 0.07, -0.05, 0.35, s * 0.4); return done(); },
  kela() { const { add, done } = builder(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; add(Ball(0.16, 8, 6), '#f7d93f', Math.cos(a) * 0.17, 0.04, Math.sin(a) * 0.17, 0, -a).scale.set(1.25, 0.22, 0.45); } add(Tube(0.03, 0.05, 0.14, 8), '#e6c02c', 0, 0.1, 0); return done(); },
};
const COLORS = ['#ee4a35', '#2c86f0', '#f0a51e', '#2fa36b'];
const PIN = [[0, 0], [0.024, 0], [0.03, 0.02], [0.045, 0.07], [0.0565, 0.105], [0.0595, 0.125], [0.057, 0.155], [0.046, 0.2], [0.032, 0.235], [0.0235, 0.262], [0.0228, 0.285], [0.027, 0.31], [0.0318, 0.336], [0.031, 0.356], [0.022, 0.374], [0.008, 0.381], [0, 0.381]].map(p => new THREE.Vector2(...p));
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P1 = V(), S1 = V(), BACK = V(0, 0, -1), WHITE = new THREE.Color('#ffffff'), RED = new THREE.Color('#ff5a45'), YELLOW = new THREE.Color('#f6d743'), GOLD = new THREE.Color('#ffb300');
const basic2 = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
/** Flying bits: pot shards, feathers, sparkles. One draw call however many there are. */
function shards(parent, color = '#b9592c') {
  const n = 90, mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), list = Array.from({ length: n }, () => ({ p: V(), v: V(), life: 0, s: Math.random() * 6 })), c = new THREE.Color(), E = new THREE.Euler(); let next = 0; mesh.frustumCulled = false; mesh.visible = false; for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(color)); parent.add(mesh);
  return { burst(x, y, z, tint, force) { c.set(tint); for (let i = 0; i < 18; i++) { const k = next++ % n, b = list[k]; b.p.set(x, y, z); b.v.set((Math.random() - 0.5) * 5, Math.random() * 3.4, (Math.random() - 0.3) * 4).multiplyScalar(force); b.life = 1 + Math.random() * 0.5; mesh.setColorAt(k, c); } mesh.instanceColor.needsUpdate = true; mesh.visible = true; },
    update(dt) { if (!mesh.visible) return; let any = false; list.forEach((b, i) => { b.life -= dt; const on = b.life > 0; any ||= on; if (on) { b.v.y -= 6 * dt; b.v.multiplyScalar(1 - dt * 1.4); b.p.addScaledVector(b.v, dt); } Q.setFromEuler(E.set(b.life * 8 + b.s, b.s, b.life * 5)); mesh.setMatrixAt(i, M.compose(b.p, Q, S1.setScalar(on ? Math.min(1.4, b.life * 2) : 0))); }); mesh.instanceMatrix.needsUpdate = true; mesh.visible = any; } };
}

/** Everything that belongs to one match and moves: call update once per frame. */
export class Kit {
  constructor(stage, sport, match) {
    this.sport = sport; this.group = new THREE.Group(); stage.scene.add(this.group); this.stage = stage; this.pool = {}; this.colors = match.players.map(p => new THREE.Color(COLORS[p.index % 4]));
    const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    if (['penalty', 'bowling', 'golf'].includes(sport)) { this.dots = new THREE.InstancedMesh(Ball(0.055, 8, 6), basic('#ffffff', 0.9), 60); this.dots.frustumCulled = false; this.group.add(this.dots); for (let i = 0; i < 60; i++) this.dots.setColorAt(i, WHITE); } // aiming aids
    if (sport === 'penalty') { this.target = new THREE.Group(); const ring = (a, b, c, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 36), basic(c, o)); this.target.add(m); return m; }; ring(0.3, 0.37, '#f6d743', 1); ring(0, 0.07, '#f6d743', 1); ring(0.07, 0.3, '#f6d743', 0.25); this.group.add(this.target); }
    if (sport === 'rickshaw') this.auras = match.players.map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 32), basic('#8df04a', 0.9)); m.rotation.x = Math.PI / 2; this.group.add(m); return m; }); // shows who is protected
    this[sport]?.(match);
  }
  /** The floating capsules that hold power-ups. put sets the place of one. */
  orbs(list, put) { const kinds = new Set([...(this.orbKinds ?? []), ...list.map(o => o.what)]); this.orbKinds = kinds; for (const k of kinds) this.show('orb-' + k, list.filter(o => o.what === k), (o, t) => { put(o, t); o.children[2].rotation.set(Math.PI / 2 + Math.sin(this.stage.now * 2) * 0.5, this.stage.now * 1.4, 0); }, () => orb(k)); }
  /** As many copies of a model as the game needs right now; the rest are hidden. */
  show(kind, list, put, make = THING[kind]) {
    const p = this.pool[kind] ??= { model: make(), copies: [] }; while (p.copies.length < list.length) { const o = p.model.clone(); this.group.add(o); p.copies.push(o); }
    p.copies.forEach((o, i) => { o.visible = i < list.length; if (o.visible) put(o, list[i], i); });
  }
  bowling() { // ten pins and their mirror image in the polished lane
    const white = new THREE.LatheGeometry(PIN, 20), n = white.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = white.attributes.position.getY(i), red = (y > 0.25 && y < 0.268) || (y > 0.28 && y < 0.3); col.set(red ? [0.72, 0.05, 0.04] : y < 0.012 ? [0.35, 0.33, 0.3] : [0.96, 0.94, 0.88], i * 3); }
    white.setAttribute('color', new THREE.BufferAttribute(col, 3)); white.translate(0, -0.147, 0); const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#666a70', side: THREE.DoubleSide });
    this.pins = new THREE.InstancedMesh(white, m, 10); this.pins.castShadow = true; this.mirror = new THREE.InstancedMesh(white, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 11); for (const p of [this.pins, this.mirror]) { p.frustumCulled = false; this.group.add(p); }
    this.sweeper = new THREE.Group(); const b = new THREE.Mesh(Box(1.5, 0.3, 0.07), lam('#2b2140')), t = new THREE.Mesh(Box(1.5, 0.06, 0.09), lam('#f6d743')); b.position.y = 0.2; t.position.y = 0.32; this.sweeper.add(b, t); this.group.add(this.sweeper);
    this.flash = new THREE.Mesh(Ball(1, 18, 12), basic2('#ffb53c')); this.group.add(this.flash); for (let i = 0; i < 10; i++) this.pins.setColorAt(i, WHITE);
    this.oil = new THREE.Mesh(new THREE.PlaneGeometry(LANE.half * 2, LANE.length * 0.55), new THREE.MeshPhongMaterial({ color: '#8fc4ff', transparent: true, opacity: 0.3, shininess: 120, specular: '#ffffff', depthWrite: false })); this.oil.rotation.x = -Math.PI / 2; this.oil.position.set(0, 0.004, -LANE.length * 0.33); this.group.add(this.oil);
  }
  archery() {
    const face = canvasTexture(256, 256, c => { ['#f7f7f2', '#f7f7f2', '#26292c', '#26292c', '#3a9be0', '#3a9be0', '#e2372b', '#e2372b', '#f8d630', '#f8d630'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(128, 128, 128 * (1 - i / 10), 0, 7); c.fill(); c.strokeStyle = i === 2 || i === 3 ? '#fff' : '#0005'; c.lineWidth = 1; c.stroke(); }); c.strokeStyle = '#000a'; c.beginPath(); c.moveTo(124, 128); c.lineTo(132, 128); c.moveTo(128, 124); c.lineTo(128, 132); c.stroke(); });
    this.face = () => { const g = new THREE.Group(), d = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshLambertMaterial({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.35 })), back = new THREE.Mesh(Tube(1.1, 1.1, 0.16, 28), lam('#c9a05c')); back.rotation.x = Math.PI / 2; back.position.z = -0.09; g.add(back, d); return g; };
    this.arrow = () => { const { add, done } = builder(); add(Tube(0.012, 0.012, 0.8, 6), '#e9d9b0', 0, 0, 0.4, Math.PI / 2); for (const a of [0, 2.1, 4.2]) add(Box(0.004, 0.09, 0.16), a ? '#e2372b' : '#f6d743', Math.sin(a) * 0.045, Math.cos(a) * 0.045, 0.7, 0, 0, -a); return done(); };
    this.matka = () => { const { add, done } = builder(); add(Ball(0.3, 16, 12), '#b9592c', 0, 0, 0).scale.y = 0.88; add(Tube(0.17, 0.13, 0.12, 14), '#9c4722', 0, 0.28, 0); add(new THREE.TorusGeometry(0.285, 0.018, 6, 24), '#f7f0df', 0, 0.02, 0, Math.PI / 2); add(Tube(0.008, 0.008, 1.6, 4), '#caa873', 0, 1.1, 0); return done(); };
    this.balloon = c => () => { const { add, done } = builder(); add(Ball(0.25, 16, 12), c, 0, 0, 0).scale.y = 1.18; add(new THREE.ConeGeometry(0.04, 0.07, 8), c, 0, -0.31, 0); add(Tube(0.005, 0.005, 0.7, 4), '#ffffff', 0, -0.68, 0); return done(); };
    this.head = () => { const { add, done } = builder(); add(Ball(0.3, 16, 12), '#b9592c', 0, 0, 0).scale.y = 0.95; for (const s of [-1, 1]) { add(Ball(0.06, 8, 6), '#ffffff', s * 0.11, 0.06, 0.26); add(Ball(0.03, 8, 6), '#111111', s * 0.11, 0.06, 0.31); } add(Box(0.22, 0.035, 0.03), '#ffffff', 0, -0.1, 0.28); add(Tube(0.16, 0.12, 0.1, 14), '#9c4722', 0, 0.29, 0); return done(); };
    this.wheel = () => { const { add, done } = builder(); add(new THREE.TorusGeometry(0.95, 0.03, 6, 36), '#8a5a34', 0, 0, -0.1); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(Box(0.035, 0.95, 0.035), '#c9a05c', Math.sin(a) * 0.475, Math.cos(a) * 0.475, -0.1, 0, 0, -a); } add(Tube(0.12, 0.12, 0.2, 14), '#d9472f', 0, 0, -0.05, Math.PI / 2); return done(); }; this.stand = () => { const { add, done } = builder(); for (const s of [-1, 1]) add(Box(0.07, 1.9, 0.07), '#8a5a34', s * 0.3, 0.9, -0.2, 0, 0, s * 0.3); return done(); };
    this.bits = shards(this.group);
  }
  penalty() { this.hoop = () => { const { add, done } = builder(); add(new THREE.TorusGeometry(HOOP, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffd83a' }), 0, 0, 0); return done(); }; }
  golf(m) { this.hole = null; this.balls = new THREE.InstancedMesh(Ball(BALL, 18, 12), new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 80, emissive: '#444444' }), 4); this.balls.castShadow = true; this.balls.frustumCulled = false; m.players.forEach((p, i) => this.balls.setColorAt(i, this.colors[i].clone().lerp(WHITE, 0.25))); this.group.add(this.balls); }
  event(e, m) {
    if (this.sport === 'archery' && e.type === 'arrow' && ['matka', 'balloon'].includes(e.kind)) this.bits.burst(e.x, e.y, e.z, e.kind === 'matka' ? '#b9592c' : '#ff5fa2', 1);
    this['on' + this.sport]?.(e, m);
  }
  update(m, now, dt) {
    const s = this.sport, demo = this.stage.demo;
    if (this.auras) m.players.forEach((p, i) => { const o = this.auras[i], a = this.stage.actors.get(p.id)?.root.position; o.visible = !demo && !!a && p.shield > 0; if (!o.visible) return; o.position.set(a.x, 0.5, a.z); o.scale.setScalar(1.45 + Math.sin(now * 6) * 0.06); });
    if (this.dots) {
      let show = 0; const put = (x, y, z, k = 1, color = null) => { if (show >= 60) return; this.dots.setColorAt(show, color ?? WHITE); this.dots.setMatrixAt(show++, M.makeScale(k, k, k).setPosition(x, y, z)); };
      if (s === 'penalty') { let at = null; if (!demo && m.state === 'aim' && !m.shooter.bot) { const to = m.target, power = m.charge === null ? 0.55 : Math.max(0.12, m.power), bad = m.blocked(to, power), c = bad ? RED : null; for (let i = 1; i < 18; i++) { const q = m.path(to, power, i / 18); put(q.x, q.y, q.z, 1.1 + i * 0.06, c); } at = to; this.target.scale.setScalar(1.2 + (m.charge === null ? 0.12 * Math.sin(now * 5) : 0)); } this.target.visible = !!at; if (at) this.target.position.set(at.x, at.y, GOAL.z + 0.06); }
      if (!demo && s === 'bowling' && m.state === 'aim' && !m.bowler.bot) m.preview().forEach(([x, z], i) => put(x, 0.02, z, 0.55 + i * 0.035, YELLOW));
      if (!demo && s === 'golf' && m.state === 'play') for (const p of m.players) if (!p.bot && m.can(p)) { const a = m.angle(p); for (let i = 1; i < 14; i++) put(p.ball.x + Math.sin(a) * i * 0.36, 0.07, p.ball.z - Math.cos(a) * i * 0.36, 1.35 - i * 0.07, this.colors[p.index]); }
      this.dots.count = show; this.dots.visible = show > 0; this.dots.instanceMatrix.needsUpdate = true; if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
    }
    this.dt = dt; this['draw' + s]?.(m, now); this.bits?.update(dt);
  }
  drawpenalty(m, now) { this.show('hoop', m.state === 'over' ? [] : m.hoops ?? [], (o, h) => { o.position.set(h.x, h.y, GOAL.z + 0.02); o.scale.setScalar(1 + Math.sin(now * 4) * 0.04); }, this.hoop); }
  drawbowling(m, now) {
    if (this.golden !== m.gold) { this.golden = m.gold; for (let i = 0; i < 10; i++) this.pins.setColorAt(i, i === m.gold ? GOLD : WHITE); this.pins.instanceColor.needsUpdate = true; } this.oil.visible = !!m.twist?.oil;
    this.show('mini', m.twist?.gate && m.state !== 'over' ? [m] : [], o => { const v = Math.cos(m.t * 1.15); o.position.set(m.gateX, 0, GATE.z); o.rotation.set(0, v > 0 ? -Math.PI / 2 : Math.PI / 2, m.t - m.gateHit < 0.8 ? Math.sin((m.t - m.gateHit) * 30) * 0.2 : 0); o.scale.setScalar(0.3); }, () => makeAuto('#2f9e58', 'Chotu'));
    m.pins.list.forEach((q, i) => { const k = q.gone || q.p[1] < -0.6 ? 0 : 1; Q.fromArray(q.q); P1.fromArray(q.p); this.pins.setMatrixAt(i, M.compose(P1, Q, S1.setScalar(k))); this.mirror.setMatrixAt(i, M2.makeScale(1, -1, 1).multiply(M)); });
    this.pins.instanceMatrix.needsUpdate = this.mirror.instanceMatrix.needsUpdate = true; this.mirror.count = 10; this.sweeper.visible = m.state === 'sweep' && m.bar !== null && m.bar !== undefined; if (this.sweeper.visible) this.sweeper.position.z = Math.max(m.bar, -LANE.length - 1.9);
    const b = m.boom ? (m.t - m.boom.t) / 0.45 : 9; this.flash.visible = b < 1; if (b < 1) { this.flash.position.set(m.boom.x, 0.2, m.boom.z); this.flash.scale.setScalar(0.2 + b * 1.5); this.flash.material.opacity = 0.9 * (1 - b); }
  }
  drawrickshaw(m, now) {
    this.show('blob', this.stage.sun.castShadow ? [] : m.players, (o, p) => { const w = place(p.s, p.d); o.position.set(w.x + 0.15, 0.03, w.z + 0.1); o.rotation.y = -w.face; }, () => { const b = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.38, depthWrite: false })); b.scale.set(1.05, 1, 1.6); const g = new THREE.Group(); g.add(b); return g; });
    this.by ??= {}; for (const k in this.by) this.by[k].length = 0; for (const t of m.things) (this.by[t.kind] ??= []).push(t);
    this.show('drop', this.stage.demo ? [] : m.players.filter(p => p.fare), (o, p) => { const w = place(p.fare.to, p.fare.d); o.position.set(w.x, 0, w.z); o.rotation.y = -w.face; o.children[0].scale.setScalar(1 + Math.sin(now * 5) * 0.05); }, () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 8, 36), new THREE.MeshBasicMaterial({ color: '#46e08a' })), b = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 5, 28, 1, true), basic2('#46e08a')); a.rotation.x = Math.PI / 2; a.position.y = 0.1; b.position.y = 2.5; b.material.opacity = 0.2; g.add(a, b); return g; });
    this.show('guest', m.players.filter(p => p.fare), (o, p) => { const a = this.stage.actors.get(p.id); if (a) { o.position.copy(a.root.position); o.quaternion.copy(a.root.quaternion); o.translateZ(0.9); o.translateY(0.12); } }, () => statue(5, '#e0357f', { pelvis: [0, 0.68, 0], lean: 0.05, side: 0, twist: 0, hands: { R: [0.3, 0.85, 0.3], L: [-0.3, 0.85, 0.3] }, feet: { R: [0.14, 0.26, 0.42], L: [-0.14, 0.26, 0.42] }, look: [0, 0, 1], grip: { R: 0.6, L: 0.6 } }));
    for (const [kind, list] of Object.entries(this.by)) this.show(kind, list, (o, t, i) => {
      const w = place(t.s, t.d), since = m.t - t.off; o.position.set(w.x, 0, w.z); o.rotation.set(0, -w.face, 0);
      if (kind === 'cow') { const run = Math.abs(t.vd) > 1; o.rotation.y = -w.face + (Math.abs(t.vd) > 0.05 ? -Math.sign(t.vd) * 1.57 : t.turn); o.position.y = run ? Math.abs(Math.sin(now * 11)) * 0.16 : 0; }
      if (kind === 'rider') { o.visible = since > 7; o.position.y = Math.abs(Math.sin(now * 5 + i)) * 0.09; o.rotation.y += t.d > 0 ? Math.PI / 2 : -Math.PI / 2; } if (kind === 'peel') { o.rotation.y = t.turn; o.scale.setScalar(2.2); }
      if (kind === 'chai' || kind === 'box') { o.visible = since > 7; o.rotation.y = now * 2; o.position.y = Math.sin(now * 3 + i) * 0.08; }
      if (kind === 'cone' && since < 4) { o.position.y = Math.max(0, 4 * since - 5 * since * since); o.rotation.set(since * 7, 0, since * 4); o.visible = since < 0.8; }
      if (kind === 'cart' && since < 1) o.rotation.z = Math.sin(Math.min(1, since * 3) * Math.PI) * 0.2;
    }, kind === 'peel' ? THING.kela : THING[kind]);
    this.show('chappal', m.shots.filter(a => a.at), (o, a) => { o.position.set(a.at.x, 0.95, a.at.z); o.rotation.set(0, now * 16, 0.3); o.scale.setScalar(1.7); });
  }
  drawarchery(m, now) {
    const all = m.players.flatMap(p => p.targets), live = all.filter(g => !g.broken);
    this.show('face', live.filter(g => g.kind === 'board'), (o, g) => { o.position.set(g.x, g.y, g.z); o.scale.set(g.r, g.r, 1); }, this.face);
    this.show('scare', all.filter(g => g.kind === 'scare'), (o, g) => { o.position.set(g.x, 0, g.z); o.rotation.z = m.t - (g.ouch ?? -9) < 0.6 ? Math.sin((m.t - g.ouch) * 30) * 0.12 : 0; }); this.show('head', live.filter(g => g.head), (o, g) => o.position.set(g.x, g.y, g.z), this.head);
    const hubs = all.filter(g => g.wheel === 0 || (g.wheel !== undefined && g.value === 10)); this.show('wheel', hubs, (o, g) => { o.position.set(g.x0, g.y0, g.z); o.rotation.z = m.t * 1.05; }, this.wheel); this.show('stand', hubs, (o, g) => o.position.set(g.x0, 0, g.z), this.stand);
    this.show('prize', m.prize ? [m.prize] : [], (o, q) => { o.position.set(q.x, q.y, q.z); o.scale.setScalar(1.5); o.rotation.y = Math.sin(now * 2) * 0.4; });
    this.show('matka', live.filter(g => g.kind === 'matka' && !g.head), (o, g) => o.position.set(g.x, g.y, g.z), this.matka);
    for (const [v, c] of [[5, '#e2372b'], [10, '#f8d630'], [-5, '#1b1e22']]) this.show('balloon' + v, live.filter(g => g.kind === 'balloon' && g.value === v), (o, g) => o.position.set(g.x, g.y, g.z), this.balloon(c));
    this.show('arrow', [...m.flying, ...m.stuck.slice(-40)], (o, a) => { o.position.set(a.x, a.y, a.z); o.quaternion.setFromUnitVectors(BACK, P1.set(a.vx, a.vy, a.vz).normalize()); }, this.arrow);
  }
  build(m) { // one golf hole: turf, borders, water, sand and signs, baked into a few meshes
    if (this.course) { this.group.remove(this.course); this.course.traverse(o => o.geometry?.dispose()); } const { g, add } = builder(), at = (i, j) => m.spot(i, j), solid = (i, j) => { const c = m.grid[j]?.[i] ?? ' '; return c === ' ' || c === 'X'; };
    m.grid.forEach((r, j) => r.forEach((c, i) => {
      const { x, z } = at(i, j), tile = (color, y = 0) => { const t = add(Box(CELL, 0.3, CELL), color, x, y - 0.15, z); t.receiveShadow = true; };
      if (c === 'X') { add(Box(CELL, 0.55, CELL), '#b5522f|brick', x, 0.12, z); add(Box(CELL * 0.86, 0.35, CELL * 0.86), '#3f8f3d|grass', x, 0.5, z); return; } if (c === ' ') return;
      if (c === 'w') { tile('#1f7fae', -0.12); } else if (c === 's') tile('#e8cf96|sand', -0.015); else if (c === 'i') tile((i + j) % 2 ? '#cfe9f2' : '#e4f5fa'); else if ('1234'.includes(c)) { tile(+c % 2 ? '#3a8a3a|grass' : '#439642|grass'); for (const k of [-0.3, 0.3]) for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.1), new THREE.MeshBasicMaterial({ color: '#b9f08a' })), h = new THREE.Group(); q.rotation.set(-Math.PI / 2, 0, -s * 0.7); q.position.set(s * 0.18, 0.012, k); h.position.set(x, 0, z); h.rotation.y = [0, 0, -Math.PI / 2, Math.PI, Math.PI / 2][+c]; h.add(q); g.add(h); } } else tile((i + j) % 2 ? '#4c9c44|grass' : '#5cae50|grass');
      if ('^v<>'.includes(c)) for (const k of [-0.42, 0, 0.42]) for (const s of [-1, 1]) { const a = { '^': 0, '>': -Math.PI / 2, v: Math.PI, '<': Math.PI / 2 }[c], q = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.17), new THREE.MeshBasicMaterial({ color: '#ffe04a' })), h = new THREE.Group(); q.rotation.set(-Math.PI / 2, 0, -s * 0.7); q.position.set(s * 0.22, 0.012, k); h.position.set(x, 0, z); h.rotation.y = a; h.add(q); g.add(h); }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ((m.grid[j + b]?.[i + a] ?? ' ') === ' ') add(Box(a ? 0.14 : CELL + 0.28, 0.42, b ? 0.14 : CELL + 0.28), (i + j) % 2 ? '#e9dfc8|wood' : '#b8452e|wood', x + a * (CELL / 2 + 0.07), 0.05, z + b * (CELL / 2 + 0.07));
    }));
    const trees = [], W = m.cols * CELL / 2 + 1.5, H = m.rows * CELL / 2; for (const s of [-1, 1]) for (let k = 0, z = -H + 0.6; z < H; k++, z += 2.7) { // trees, stalls and matkas along the sides
      const x = s * (W + (k % 2) * 0.9), kind = (k + (s > 0 ? 1 : 0) + m.at) % 3; if (kind === 0) { add(Tube(0.08, 0.13, 1.3, 8), '#6d5138|wood', x, 0.65, z); trees.push([x, 0, z, 0.55, ['#b4bf94', '#9fb486', '#bdb68c'][k % 3]]); }
      else if (kind === 1) { const c = ['#d9472f', '#2b77c9', '#e0357f', '#f2a81d'][(k + m.at) % 4]; add(Box(1.3, 0.75, 0.9), '#a86b3c|wood', x, 0.37, z); for (const e of [-0.6, 0.6]) add(Box(0.07, 1.7, 0.07), '#f4efe2', x + e, 0.85, z + 0.4); for (let q = 0; q < 4; q++) add(Box(0.4, 0.09, 1.3), (q % 2 ? '#fff6e6' : c) + '|cloth', x - 0.6 + q * 0.4, 1.72, z, 0.12); for (const e of [-0.35, 0, 0.35]) add(Ball(0.13, 8, 6), '#f6a623', x + e, 0.85, z); }
      else for (const [e, f, r] of [[0, 0, 0.42], [0.7, 0.35, 0.32], [-0.55, 0.45, 0.28]]) { add(Ball(r, 12, 9), '#b9592c', x + e, r * 0.9, z + f); add(new THREE.TorusGeometry(r * 0.5, r * 0.14, 6, 14), '#f4efe2', x + e, r * 1.75, z + f, Math.PI / 2); }
    }
    const cup = m.cup; add(new THREE.CircleGeometry(CUP, 24), new THREE.MeshBasicMaterial({ color: '#10130f' }), cup.x, 0.006, cup.z, -Math.PI / 2); add(new THREE.RingGeometry(CUP, CUP + 0.05, 28), new THREE.MeshBasicMaterial({ color: '#ffffff' }), cup.x, 0.008, cup.z, -Math.PI / 2);
    const tee = m.tee; add(Box(2.3, 0.02, 0.5), '#2f7d36', tee.x, 0.005, tee.z);
    for (const k of ['A', 'B']) if (m.pipe[k]) { const { x, z } = m.pipe[k]; add(Ball(0.62, 18, 12), k === 'A' ? '#b9592c' : '#c9692f', x, 0.42, z - (k === 'A' ? 0.35 : 0.5)).scale.set(1.1, 0.95, 0.9); add(new THREE.TorusGeometry(0.36, 0.09, 8, 22), '#8d4320', x, 0.36, z + (k === 'A' ? 0.15 : 0.02)); add(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: '#160d08' }), x, 0.36, z + (k === 'A' ? 0.16 : 0.04)); }
    for (const b of m.bumps) { add(Tube(0.34, 0.42, 0.42, 18), '#e0357f', b.x, 0.2, b.z); add(Tube(0.4, 0.4, 0.1, 18), '#ffffff', b.x, 0.28, b.z); add(Ball(0.3, 14, 8), '#f6d743', b.x, 0.42, b.z).scale.y = 0.45; }
    mergeStatic(g); if (trees.length) g.add(crowns(trees)); for (const o of g.children) o.receiveShadow = true; this.course = g; this.group.add(g); this.hole = m.hole; this.wins = m.at;
    this.flag ??= (() => { const f = builder(); f.add(Tube(0.025, 0.025, 2.1, 8), '#f4f4ef', 0, 1.05, 0); const s = new THREE.Shape([[0, 0], [0.8, -0.24], [0, -0.48]].map(p => new THREE.Vector2(...p))); f.add(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ff5b1f', side: THREE.DoubleSide }), 0.02, 2.08, 0); const o = f.done(); this.group.add(o); return o; })();
  }
  drawgolf(m, now) {
    if (this.hole !== m.hole || this.wins !== m.at) this.build(m); const near = m.players.some(p => !p.done && m.togo(p) < 1.6); this.flag.position.set(m.cup.x, (this.up = (this.up ?? 0) + ((near ? 1.1 : 0) - (this.up ?? 0)) * 0.1), m.cup.z);
    m.players.forEach((p, i) => { const b = p.ball, k = b.in ? 0 : p.power === 'rocket' || b.magnet ? 1.25 + Math.sin(now * 14) * 0.15 : 1; this.balls.setMatrixAt(i, M.makeScale(k, k, k).setPosition(b.x, b.y + (b.ghost ? 0.2 + Math.sin(now * 6) * 0.06 : 0), b.z)); }); this.balls.count = m.players.length; this.balls.instanceMatrix.needsUpdate = true;
    this.show('cow', m.movers.filter(v => v.kind === 'cow'), (o, v) => { o.position.set(v.x, 0, v.z); o.scale.setScalar(0.75); o.rotation.y = v.along === 'z' ? (v.v > 0 ? Math.PI : 0) : v.v > 0 ? -Math.PI / 2 : Math.PI / 2; });
    this.show('auto', m.movers.filter(v => v.kind === 'auto'), (o, v) => { o.position.set(v.x, 0, v.z); o.scale.setScalar(0.75); o.rotation.y = v.v > 0 ? -Math.PI / 2 : Math.PI / 2; }, () => makeAuto('#2f9e58', 'Chotu'));
    this.show('fan', m.movers.filter(v => v.kind === 'fan'), (o, v) => { o.position.set(v.x, 0, v.z); o.rotation.y = -v.a; const k = v.reach / 2; o.scale.set(k, 1, k); }, () => { const { add, done } = builder(); add(Tube(0.24, 0.28, 0.4, 16), '#8a5a2e', 0, 0.2, 0); add(Ball(0.22, 12, 8), '#f6d743', 0, 0.42, 0); for (let i = 0; i < 3; i++) add(Box(1.9, 0.24, 0.1), i ? '#c98a4a' : '#e0a25c', Math.cos(i * 2.094) * 1.05, 0.17, Math.sin(i * 2.094) * 1.05, 0, -i * 2.094); return done(); });
    this.show('coin', (m.coins ?? []).filter(q => !q.got), (o, q, i) => { o.position.set(q.x, 0.36 + Math.sin(now * 3 + i) * 0.05, q.z); o.rotation.y = now * 3 + i; });
    const gates = m.movers.filter(v => v.kind === 'gate'); this.show('gate', gates, (o, v) => { o.position.set(v.x - v.reach, 0.28, v.z); o.rotation.z = v.a * 1.25; o.scale.x = v.reach / 4; }); this.show('post', gates, (o, v) => o.position.set(v.x - v.reach - 0.12, 0, v.z));
    this.show('gift', m.gifts.filter(g => m.t - g.off > 9), (o, g, i) => { o.position.set(g.x, 0.02 + Math.sin(now * 3 + i) * 0.06, g.z); o.rotation.y = now * 1.6; o.scale.setScalar(0.62); }, THING.box);
  }
  dispose() { this.shouts?.dispose(); this.stage.scene.remove(this.group); for (const p of Object.values(this.pool)) p.model.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); this.group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
}
Object.assign(Kit.prototype, FRUIT, ROPE);
