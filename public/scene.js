import * as THREE from 'three';
import { COURT } from '/sim.js';

export const TEAM_COLORS = ['#ff5d47', '#3f9bff'];
const PLAYER_COLORS = [['#ff5d47', '#ffa13d'], ['#3f9bff', '#8b7bff']];
export const colorOf = p => PLAYER_COLORS[p.team][p.index];
const SKIN = ['#8d5a3b', '#e0ac85', '#c68a5e', '#f0c7a4'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const mat = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Place a unit-height cylinder between two points. */
function limb(mesh, a, b) {
  const d = b.clone().sub(a), l = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.y = l;
  mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(l || 1));
}
/** Elbow or knee position for a two-part limb of total length `len`. */
function joint(a, b, len, bend) {
  const d = b.clone().sub(a), l = Math.min(d.length(), len * 0.999);
  const out = Math.sqrt(Math.max(0, len * len / 4 - l * l / 4));
  const dir = bend.clone().addScaledVector(d.normalize(), -bend.dot(d)).normalize();
  return a.clone().add(b).multiplyScalar(0.5).addScaledVector(dir, out);
}

function makeRacket(color) {
  const g = new THREE.Group();
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  const frame = mat(color, 0.35);
  add(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 8), mat('#20262b'), 0.02);
  add(new THREE.CylinderGeometry(0.009, 0.009, 0.32, 6), mat('#d5dde0', 0.3), 0.26);
  const head = add(new THREE.TorusGeometry(0.125, 0.011, 6, 28), frame, 0.56); head.scale.y = 1.18;
  const strings = canvasTexture(128, 128, (c, w) => {
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2;
    for (let i = 4; i < w; i += 9) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.122, 24), new THREE.MeshBasicMaterial({ map: strings, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.8 }));
  face.position.y = 0.56; face.scale.y = 1.18; g.add(face);
  g.scale.setScalar(1.25); // a little oversized so it reads across a room
  return g;
}

function nameTag(text, color) {
  const map = canvasTexture(256, 64, c => {
    c.font = '700 34px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = Math.min(248, c.measureText(text).width + 32);
    c.fillStyle = color; c.beginPath(); c.roundRect(128 - w / 2, 8, w, 48, 10); c.fill();
    c.fillStyle = '#0b1f1b'; c.fillText(text, 128, 34, 236);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
  s.scale.set(1.5, 0.375, 1); s.position.y = 2.2; s.renderOrder = 5;
  return s;
}

class Figure {
  constructor(p, n) {
    this.p = p; this.root = new THREE.Group();
    const color = colorOf(p), shirt = mat(color), skin = mat(SKIN[n % 4]), dark = mat('#1c2830'), white = mat('#f4f5f0');
    const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; this.root.add(o); return o; };
    const cyl = (a, b) => new THREE.CylinderGeometry(a, b, 1, 10);
    this.body = new THREE.Group(); this.root.add(this.body);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.3, 6, 14), shirt); torso.position.y = 1.2; torso.scale.z = 0.72;
    const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.08, 6, 14), dark); hips.position.y = 0.93; hips.scale.z = 0.8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), skin); head.position.y = 1.66; head.scale.y = 1.12;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 12, 0, Math.PI * 2, 0, 1.45), mat(['#1b1412', '#3b2417', '#120f12', '#7a4a22'][n % 4])); hair.position.set(0, 1.69, 0.02); hair.rotation.x = 0.25;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.139, 0.014, 6, 24), white); band.position.y = 1.7; band.rotation.x = Math.PI / 2 + 0.12;
    for (const m of [torso, hips, head, hair, band]) { m.castShadow = true; this.body.add(m); }
    this.upperR = mesh(cyl(0.055, 0.045), shirt); this.lowerR = mesh(cyl(0.043, 0.035), skin);
    this.upperL = mesh(cyl(0.055, 0.045), shirt); this.lowerL = mesh(cyl(0.043, 0.035), skin);
    this.legs = [0, 1].map(() => ({ up: mesh(cyl(0.068, 0.085), dark), low: mesh(cyl(0.042, 0.055), skin), foot: mesh(new THREE.BoxGeometry(0.11, 0.08, 0.27), white) }));
    this.racket = makeRacket(color); this.root.add(this.racket);
    this.root.add(nameTag(p.name, color));

    // Timing ring: closes onto the inner circle at the ideal moment to swing.
    const ring = (r, w, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 56), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; this.root.add(m); return m; };
    this.inner = ring(0.62, 0.05, 0.9); this.outer = ring(1, 0.07, 1); this.outer.visible = false;

    this.shaft = V(0.2, 0.8, 0.5).normalize(); this.normal = V(0, -0.5, 0.8);
    this.live = null; this.liveAt = -9; this.swingAt = -9; this.kind = 'over'; this.phase = 0; this.lean = 0;
  }
  setPose(s, n, now) { this.live = { s: V(...s), n: V(...n) }; this.liveAt = now; }
  swing(kind, now) { this.swingAt = now; this.kind = kind; }

  update(dt, now, match) {
    const p = this.p, side = p.side;
    this.root.position.set(p.x, 0, p.z);
    // Player space (right, up, forward) to world; forward is towards the net.
    const W = (r, u, f) => V(r * side, u, -f * side);
    const speed = Math.hypot(p.vx, p.vz);
    this.phase += dt * speed * 3.4;
    this.body.rotation.y = side > 0 ? 0 : Math.PI;
    this.lean += (Math.min(1, speed / 5) - this.lean) * ease(10, dt);
    const bob = Math.abs(Math.sin(this.phase)) * 0.05 * this.lean;
    const cheer = match.state === 'over' && match.winner === p.team ? Math.abs(Math.sin(now * 7 + p.index)) * 0.28 : 0;
    const lift = bob - 0.05 + cheer;
    this.body.position.y = lift;

    // Racket: mirrors the phone; swings are animated so they always read on screen.
    let want = W(0.25, 0.75, 0.6), face = W(0, -0.55, 0.8), rate = 9;
    if (match.state === 'serve' && match.server === p) want = W(0.1, -0.35, 0.9);
    if (cheer) want = W(0.2, 1, 0.1);
    if (this.live && now - this.liveAt < 0.5) { want = W(this.live.s.x, this.live.s.y, this.live.s.z); face = W(this.live.n.x, this.live.n.y, this.live.n.z); rate = 28; }
    const k = (now - this.swingAt) / 0.3;
    if (k < 1) {
      const a = this.kind === 'over' ? 2.1 - k * 2.9 : -2 + k * 2.9; // pitch, straight up is 1.57
      want = W(0.18, Math.sin(a), Math.cos(a)); face = W(0, -Math.cos(a), Math.sin(a)); rate = 45;
    }
    this.shaft.lerp(want.normalize(), ease(rate, dt)); if (this.shaft.lengthSq() < 0.01) this.shaft.copy(want); this.shaft.normalize();
    this.normal.lerp(face, ease(rate, dt));

    const shoulderR = W(0.21, 1.4, 0).setY(1.4 + lift), shoulderL = W(-0.21, 1.4, 0).setY(1.4 + lift);
    const f = -this.shaft.z * side;
    const hand = shoulderR.clone().addScaledVector(this.shaft, 0.27).add(W(0.12, f < 0 ? 0 : -0.06, 0.24));
    const elbow = joint(shoulderR, hand, 0.56, W(0.7, -0.8, -0.2));
    limb(this.upperR, shoulderR, elbow); limb(this.lowerR, elbow, hand);
    const y = this.shaft, x = V().crossVectors(y, this.normal); if (x.lengthSq() < 1e-3) x.set(1, 0, 0); x.normalize();
    this.racket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
    this.racket.position.copy(hand);
    const handL = shoulderL.clone().add(cheer ? W(-0.1, 0.5, 0.1) : W(-0.22, k < 1 && this.kind === 'over' ? 0.25 : -0.22, 0.3));
    const elbowL = joint(shoulderL, handL, 0.56, W(-0.7, -0.8, -0.2));
    limb(this.upperL, shoulderL, elbowL); limb(this.lowerL, elbowL, handL);

    // Legs step along the direction of travel.
    const dir = speed > 0.1 ? V(p.vx / speed, 0, p.vz / speed) : V();
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1, ph = this.phase + i * Math.PI;
      const hip = W(0.1 * s, 0, 0).setY(0.9 + lift);
      const foot = W(0.2 * s, 0, i ? 0.13 : -0.1).addScaledVector(dir, Math.sin(ph) * 0.36 * this.lean);
      foot.y = 0.07 + Math.max(0, Math.cos(ph)) * 0.17 * this.lean + cheer;
      const knee = joint(hip, foot, 0.9, W(0.15 * s, 0, 1));
      limb(leg.up, hip, knee); limb(leg.low, knee, foot);
      leg.foot.position.copy(foot).add(W(0, -0.03, 0.05));
    });

    const plan = match.plan, mine = plan?.id === p.id && match.state === 'rally';
    this.outer.visible = mine;
    this.inner.material.opacity = mine ? 0.95 : 0.35;
    if (mine) {
      const left = plan.at - match.t, r = 0.62 + Math.max(0, Math.min(1.9, left * 1.7));
      this.outer.scale.setScalar(r);
      const now = Math.abs(left) < 0.13;
      this.outer.material.color.set(now ? '#ffffff' : colorOf(p)); this.inner.material.color.set(now ? '#ffffff' : colorOf(p));
    } else this.inner.material.color.set(colorOf(p));
  }
}

function buildArena(scene) {
  const flat = (w, d, m, y, x = 0, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; };
  const wood = canvasTexture(512, 512, (c, w) => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) {
      c.fillStyle = `hsl(${29 + Math.random() * 4} 42% ${38 + Math.random() * 7}%)`;
      c.fillRect(i * w / 16, (j - (i % 3) / 3) * w / 2, w / 16 - 1, w / 2 - 1);
    }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(8, 8);
  flat(60, 60, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }), -0.02);
  flat(9.4, 17, mat('#0f6b57', 0.9), 0);
  const line = new THREE.MeshBasicMaterial({ color: '#f3f6ee' }), L = COURT.halfL, X = COURT.halfW, w = 0.05;
  for (const x of [-X, -COURT.singleW, COURT.singleW, X]) flat(w, L * 2, line, 0.006, x);
  for (const s of [-1, 1]) {
    for (const z of [L, COURT.longD, COURT.short]) flat(X * 2, w, line, 0.006, 0, z * s);
    flat(w, L - COURT.short, line, 0.006, 0, s * (L + COURT.short) / 2);
  }
  // net
  const net = canvasTexture(1024, 128, (c, W, H) => {
    c.strokeStyle = 'rgba(20,24,24,.9)'; c.lineWidth = 2;
    for (let x = 0; x <= W; x += 13) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y <= H; y += 13) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = '#fbfbf6'; c.fillRect(0, 0, W, 14);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, 0.76), new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  mesh.position.y = COURT.net - 0.38; scene.add(mesh);
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, COURT.net, 12), mat('#e8ecea', 0.4)); post.position.set(s * (X + 0.03), COURT.net / 2, 0); post.castShadow = true; scene.add(post); }

  // stands and crowd on all four sides
  const stand = mat('#17332f', 0.95), seats = [];
  for (let side = 0; side < 4; side++) {
    const g = new THREE.Group(); g.rotation.y = side * Math.PI / 2;
    const near = side % 2 ? 8.4 : 14.5, len = side % 2 ? 30 : 18;
    for (let r = 0; r < 7; r++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(len, 0.55, 1), stand);
      box.position.set(0, 0.7 + r * 0.55, near + r); box.receiveShadow = true; g.add(box);
      for (let i = -len / 2 + 0.5; i < len / 2; i += 0.62) if (Math.random() < 0.82) seats.push(V(i + Math.random() * 0.15, 1.3 + r * 0.55, near + r).applyAxisAngle(UP, g.rotation.y));
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.12), mat(side % 2 ? '#f6d743' : '#0d3b34', 0.6));
    board.position.set(0, 0.45, near - 0.6); g.add(board);
    scene.add(g);
  }
  const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.19, 0.34, 3, 8), new THREE.MeshStandardMaterial({ roughness: 1 }), seats.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ roughness: 1 }), seats.length);
  const c = new THREE.Color(), shirts = ['#d8573f', '#3b78b8', '#e2c044', '#dfe5df', '#4d8f73', '#815a96', '#2f3f49'];
  seats.forEach((s, i) => { crowd.setColorAt(i, c.set(shirts[i * 7 % 7 ^ i % 5] ?? '#dfe5df').multiplyScalar(0.75)); heads.setColorAt(i, c.set(SKIN[i % 4]).multiplyScalar(0.8)); });
  crowd.frustumCulled = heads.frustumCulled = false;
  scene.add(crowd, heads);
  const m = new THREE.Matrix4();
  return (now, excite) => seats.forEach((s, i) => {
    const y = s.y + Math.abs(Math.sin(now * (5 + i % 3) + i)) * 0.3 * excite * (i % 4 ? 1 : 0.3);
    m.makeTranslation(s.x, y, s.z); crowd.setMatrixAt(i, m);
    m.makeTranslation(s.x, y + 0.45, s.z); heads.setMatrixAt(i, m);
    if (i === seats.length - 1) crowd.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  });
}

function makeShuttle() {
  const g = new THREE.Group();
  const cork = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff6df', emissive: '#665f4d' }));
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.027, 0.13, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#9a9a94', side: THREE.DoubleSide, flatShading: true }));
  skirt.position.y = 0.08; cork.castShadow = skirt.castShadow = true;
  g.add(cork, skirt); g.scale.setScalar(1.9); // oversized for visibility
  return g;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0a201d');
    this.scene.fog = new THREE.Fog('#0a201d', 20, 44);
    this.scene.add(new THREE.HemisphereLight('#dff3ff', '#4b3a2a', 1.5));
    const sun = new THREE.DirectionalLight('#fff3da', 2.6);
    sun.position.set(4, 15, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 10, bottom: -10, near: 2, far: 30 });
    this.scene.add(sun);
    this.crowd = buildArena(this.scene);
    this.shuttle = makeShuttle(); this.scene.add(this.shuttle);
    this.trail = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); this.scene.add(m); return m; });
    this.path = [];
    const disc = (r0, r1, color) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.scene.add(m); return m; };
    this.blob = disc(0, 0.12, '#04201a'); this.blob.position.y = 0.012;
    this.mark = disc(0.16, 0.24, '#fff'); this.mark.position.y = 0.014;
    this.puff = disc(0.8, 1, '#fff'); this.puffAt = -9;
    this.cams = [0, 1].map(() => new THREE.PerspectiveCamera(40, 1, 0.1, 80));
    this.look = V(0, 1, 0);
    this.figures = new Map(); this.now = 0; this.excite = 0; this.smash = false; this.split = false; this.match = null;
  }
  setMatch(match) {
    for (const f of this.figures.values()) this.scene.remove(f.root);
    this.figures.clear(); this.path = []; this.match = match;
    match?.players.forEach((p, n) => { const f = new Figure(p, n); this.figures.set(p.id, f); this.scene.add(f.root); });
  }
  pose(id, s, n) { this.figures.get(id)?.setPose(s, n, this.now); }
  event(e) {
    if (e.type === 'swing') this.figures.get(e.id)?.swing(e.kind, this.now);
    if (e.type === 'hit') { this.smash = e.shot === 'smash'; this.puffAt = this.now; this.puff.position.set(e.x, e.y, e.z); this.figures.get(e.id)?.swing(e.shot === 'lift' || e.shot === 'net' || e.shot.includes('serve') ? 'under' : 'over', this.now - 0.08); }
    if (e.type === 'point') this.excite = Math.min(1, 0.45 + e.rally * 0.05);
  }
  /** On slow graphics hardware, try a lower resolution; undo it if that was not the bottleneck. */
  adapt(dt) {
    if (!dt || document.hidden || this.adaptDone) return;
    this.slow = (this.slow ?? 0.016) + (Math.min(dt, 0.06) - (this.slow ?? 0.016)) * 0.03;
    if (this.now - (this.adaptedAt ?? 0) < 3) return;
    const set = r => { this.renderer.setPixelRatio(r); this.adaptedAt = this.now; this.w = 0; };
    const now = this.renderer.getPixelRatio();
    if (this.before && this.slow > this.before.slow * 0.92) { set(this.before.ratio); this.adaptDone = true; return; }
    if (this.slow > 0.022 && now > 0.7) { this.before = { slow: this.slow, ratio: now }; set(now * 0.75); } else this.before = null;
  }
  frame(dt) {
    this.now += dt;
    const m = this.match, now = this.now, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.w !== w || this.h !== h) { this.renderer.setSize(w, h, false); this.w = w; this.h = h; }
    this.excite *= 1 - ease(0.7, dt);
    const excite = m?.state === 'over' ? 0.8 : this.excite;
    if (excite > 0.02 || !this.seated) { this.crowd(now, excite > 0.02 ? excite : 0); this.seated = excite <= 0.02; }
    this.adapt(dt);

    for (const o of [this.shuttle, this.blob]) o.visible = !!m;
    this.mark.visible = !!m && m.state === 'rally' && !!m.landing;
    if (m) {
      for (const f of this.figures.values()) f.update(dt, now, m);
      const b = m.shuttle;
      this.shuttle.position.set(b.x, b.y, b.z);
      const v = V(b.vx, b.vy, b.vz), sp = v.length();
      if (sp > 0.3) this.shuttle.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(UP, v.divideScalar(-sp)), ease(30, dt));
      this.blob.position.x = b.x; this.blob.position.z = b.z; this.blob.material.opacity = Math.max(0.2, 0.7 - b.y * 0.08); this.blob.scale.setScalar(1 + b.y * 0.12);
      if (this.mark.visible) { this.mark.position.x = m.landing.x; this.mark.position.z = m.landing.z; this.mark.material.color.set(m.landing.out ? '#ff4b3a' : '#f6d743'); }
      this.path.unshift(this.shuttle.position.clone()); this.path.length = Math.min(this.path.length, 16);
      if (m.state === 'serve') this.path.length = 0;
    }
    this.trail.forEach((t, i) => {
      const at = this.path[i]; t.visible = !!at && !!m && m.state === 'rally'; if (!t.visible) return;
      t.position.copy(at); const f = 1 - i / 16; t.scale.setScalar(f * (this.smash ? 1.7 : 1)); t.material.opacity = f * (this.smash ? 0.75 : 0.3); t.material.color.set(this.smash ? '#ffcf3f' : '#ffffff');
    });
    const pk = (now - this.puffAt) / 0.22; this.puff.visible = !!m && pk < 1;
    if (this.puff.visible) { this.puff.scale.setScalar(0.15 + pk * 0.55); this.puff.material.opacity = 1 - pk; }

    const r = this.renderer, split = this.split && m;
    const follow = m ? V(m.shuttle.x * 0.12, 1.1 + Math.max(0, m.shuttle.y - 2.5) * 0.45, 0) : V(0, 1.4, 0);
    this.look.lerp(follow, ease(3, dt));
    r.setScissorTest(!!split);
    for (let i = 0; i < (split ? 2 : 1); i++) {
      const cam = this.cams[i], vw = split ? w / 2 : w, s = i ? -1 : 1;
      cam.aspect = vw / h;
      const need = 43 * Math.PI / 180; // always fit the court's width
      cam.fov = Math.max(split ? 36 : 34, 2 * Math.atan(Math.tan(need / 2) / cam.aspect) * 180 / Math.PI);
      if (!m) cam.position.set(Math.sin(now * 0.08) * 12, 6, Math.cos(now * 0.08) * 12.5);
      else if (split) cam.position.set(this.look.x * 2, 5.4, s * 13.1);
      else cam.position.set(this.look.x * 2, 7.4, 16.8);
      cam.lookAt(this.look.x, this.look.y, m ? s * 1.2 : 0);
      cam.updateProjectionMatrix();
      r.setViewport(i * vw, 0, vw, h); r.setScissor(i * vw, 0, vw, h);
      r.render(this.scene, cam);
    }
  }
}
