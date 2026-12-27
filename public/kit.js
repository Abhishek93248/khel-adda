// Moving equipment for each game: pins, rickshaws, cows, the rope, and the aiming aids drawn on the field.
import * as THREE from 'three';
import { V, canvasTexture, clamp, mergeStatic } from '/mesh.js';
import { LANE, RACK } from '/arcade.js';
import { GOAL } from '/solo.js';

const lam = c => new THREE.MeshLambertMaterial({ color: c });
const builder = () => { const g = new THREE.Group(); const add = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, color.isMaterial ? color : lam(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }; return { g, add, done: () => mergeStatic(g, { shadows: true }) }; };
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Ball = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b), Tube = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);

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
const THING = {
  cow() { const { add, done } = builder(), w = '#f1ebdf', b = '#6b4630'; const body = add(Ball(0.5, 14, 10), w, 0, 0.98, 0); body.scale.set(0.72, 0.78, 1.35); const patch = add(Ball(0.36, 10, 8), b, 0.13, 1.12, 0.18); patch.scale.set(0.85, 0.7, 1.1); add(Ball(0.2, 10, 8), w, 0, 1.36, -0.32);
    const head = add(Ball(0.2, 12, 8), w, 0, 1.36, -0.86); head.scale.set(0.85, 0.9, 1.3); add(Ball(0.13, 10, 8), '#d9a79a', 0, 1.28, -1.08); add(Tube(0.12, 0.17, 0.45, 10), w, 0, 1.22, -0.66, -0.9);
    for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.045, 0.26, 8), '#d8c79c', s * 0.13, 1.62, -0.82, 0, 0, -s * 0.5); add(Ball(0.09, 8, 6), b, s * 0.24, 1.42, -0.8).scale.set(1.3, 0.5, 0.7); add(Ball(0.032, 8, 6), '#0c0c0c', s * 0.135, 1.43, -0.99); for (const z of [-0.42, 0.42]) { add(Tube(0.075, 0.06, 0.72, 8), w, s * 0.2, 0.36, z); add(Tube(0.07, 0.075, 0.1, 8), '#2b2320', s * 0.2, 0.05, z); } }
    add(new THREE.TorusGeometry(0.17, 0.028, 6, 16), '#f28a1c', 0, 1.24, -0.6, 0.6); add(Tube(0.018, 0.018, 0.6, 6), b, 0, 0.92, 0.72, 0.15); return done(); },
  cone() { const { add, done } = builder(); add(new THREE.ConeGeometry(0.24, 0.78, 14), '#f0642c', 0, 0.42, 0); add(Tube(0.125, 0.165, 0.13, 14), '#ffffff', 0, 0.46, 0); add(Box(0.55, 0.05, 0.55), '#33383b', 0, 0.03, 0); return done(); },
  pothole() { const { add, done } = builder(); const a = add(new THREE.CircleGeometry(0.75, 18), new THREE.MeshBasicMaterial({ color: '#17191a' }), 0, 0.022, 0, -Math.PI / 2); a.scale.y = 0.8; const b = add(new THREE.RingGeometry(0.68, 0.9, 18), new THREE.MeshBasicMaterial({ color: '#5c5a55' }), 0, 0.02, 0, -Math.PI / 2); b.scale.y = 0.8; return done(); },
  cart() { const { add, done } = builder(); add(Box(1.15, 0.1, 1.7), '#8a5a34', 0, 0.75, 0); for (const s of [-1, 1]) { add(Box(0.05, 0.2, 1.7), '#a06a3e', s * 0.56, 0.88, 0); for (const z of [-0.5, 0.5]) { add(new THREE.TorusGeometry(0.33, 0.035, 6, 18), '#202427', s * 0.62, 0.36, z, 0, Math.PI / 2); add(Box(0.03, 0.62, 0.03), '#9aa3a5', s * 0.62, 0.36, z); } } const c = ['#f08a24', '#e2c73d', '#cf3a2c', '#58a044']; for (let i = 0; i < 20; i++) add(Ball(0.14, 8, 6), c[Math.floor(i / 5)], (i % 5 - 2) * 0.22, 0.92 + (i % 2) * 0.06, -0.6 + Math.floor(i / 5) * 0.4); return done(); },
  chai() { const { add, done } = builder(); add(Tube(0.27, 0.18, 0.5, 16), '#b5602f', 0, 0.95, 0); add(Tube(0.24, 0.24, 0.03, 16), '#d9a05c', 0, 1.2, 0); add(new THREE.TorusGeometry(0.44, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: '#f6d743' }), 0, 0.98, 0); return done(); },
};
function makePin() {
  const pts = [[0, 0], [0.026, 0], [0.034, 0.03], [0.057, 0.11], [0.06, 0.15], [0.05, 0.2], [0.03, 0.25], [0.024, 0.28], [0.03, 0.32], [0.031, 0.345], [0.02, 0.375], [0, 0.382]].map(p => new THREE.Vector2(...p));
  const { add, done } = builder(); add(new THREE.LatheGeometry(pts, 14), '#fbfaf4'); for (const y of [0.262, 0.292]) add(Tube(0.0275, 0.0285, 0.012, 14), '#d2281f', 0, y, 0); return done();
}

/** Everything that belongs to one match and moves: call update once per frame. */
export class Kit {
  constructor(stage, sport, match) {
    this.sport = sport; this.group = new THREE.Group(); stage.scene.add(this.group); this.stage = stage;
    const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    if (sport === 'penalty' || sport === 'bowling' || sport === 'cricket') { // aiming aids
      this.dots = new THREE.InstancedMesh(Ball(0.055, 8, 6), basic('#ffffff', 0.9), 20); this.dots.frustumCulled = false; this.group.add(this.dots);
      this.target = new THREE.Group(); const ring = (a, b, c, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 36), basic(c, o)); this.target.add(m); return m; }; ring(0.3, 0.37, '#f6d743', 1); ring(0, 0.07, '#f6d743', 1); ring(0.07, 0.3, '#f6d743', 0.25); this.group.add(this.target);
    }
    if (sport === 'bowling') this.pins = RACK.map(() => { const p = makePin(); this.group.add(p); return p; });
    if (sport === 'rickshaw') this.things = [];
    if (sport === 'tug') { const { add, done } = builder(); const c = canvasTexture(64, 16, (x, W, H) => { x.fillStyle = '#c79a5b'; x.fillRect(0, 0, W, H); x.strokeStyle = '#8a6231'; x.lineWidth = 4; for (let i = -1; i < 5; i++) { x.beginPath(); x.moveTo(i * 16, H); x.lineTo(i * 16 + 12, 0); x.stroke(); } }); c.wrapS = THREE.RepeatWrapping; c.repeat.set(1, 60); c.rotation = Math.PI / 2; c.repeat.set(60, 2); c.wrapT = THREE.RepeatWrapping; add(Tube(0.028, 0.028, 9.4, 8), new THREE.MeshLambertMaterial({ map: c }), 0, 0, 0, 0, 0, Math.PI / 2); add(new THREE.ConeGeometry(0.13, 0.42, 3), '#e0352b', 0, -0.24, 0, Math.PI, 0, 0); add(Tube(0.045, 0.045, 0.1, 10), '#e0352b', 0, 0, 0, 0, 0, Math.PI / 2); this.rope = done(); this.group.add(this.rope); }
  }
  update(m, now) {
    const s = this.sport, demo = this.stage.demo;
    if (this.dots) { let show = 0, at = null; const M = new THREE.Matrix4(), put = (x, y, z, k = 1) => this.dots.setMatrixAt(show++, M.makeScale(k, k, k).setPosition(x, y, z));
      if (!demo && s === 'penalty' && m.state === 'aim' && !m.shooter.bot) { const to = m.target, power = m.charge === null ? 0.55 : Math.max(0.12, m.power); for (let i = 1; i < 18; i++) { const q = m.path(to, power, i / 18); put(q.x, q.y, q.z, 1.1 + i * 0.06); } at = [to.x, to.y, GOAL.z + 0.06, 0, 1.2 + (m.charge === null ? 0.12 * Math.sin(now * 5) : 0)]; const bad = m.blocked(to, power); this.dots.material.color.set(bad ? '#ff5a45' : '#ffffff'); }
      if (!demo && s === 'bowling' && m.state === 'aim' && !m.bowler.bot) { for (let i = 0; i < 16; i++) { const f = i / 16; put(m.line * (0.35 + 0.65 * f), 0.02, -0.4 - f * 8, 0.8 + f * 0.5); } at = [m.line, 0.03, -LANE.length + 0.6, -Math.PI / 2, 0.5]; }
      if (!demo && s === 'cricket' && m.spot && !m.bowler.bot && ['wait', 'runup'].includes(m.state)) at = [m.spot.x, 0.03, m.spot.z, -Math.PI / 2, 1 + 0.08 * Math.sin(now * 6)];
      if (!demo && s === 'cricket' && m.state === 'flight' && !m.delivery.bounced && !m.batter.bot) at = [m.delivery.spot.x, 0.03, m.delivery.spot.z, -Math.PI / 2, 0.7];
      this.dots.count = show; this.dots.visible = show > 0; this.dots.instanceMatrix.needsUpdate = true; this.target.visible = !!at; if (at) { this.target.position.set(at[0], at[1], at[2]); this.target.rotation.x = at[3]; this.target.scale.setScalar(at[4]); } }
    if (this.pins) m.pins.forEach((q, i) => { const o = this.pins[i], a = q.fall * 1.5; o.visible = !q.gone; o.position.set(q.x, 0.01 + Math.sin(q.fall * Math.PI) * 0.1 + q.fall * 0.05, q.z); o.quaternion.setFromAxisAngle(V(Math.cos(q.dir), 0, -Math.sin(q.dir)), a); });
    if (this.rope) { this.rope.position.set(m.rope, 0.95 + Math.sin(now * 23) * 0.006, 0); this.rope.visible = m.state !== 'won' && m.state !== 'over'; }
    if (this.things) {
      if (this.list !== m.things) { for (const o of this.things) this.group.remove(o); this.list = m.things; this.models ??= Object.fromEntries(Object.entries(THING).map(([k, f]) => [k, f()])); this.things = m.things.map(t => { const o = this.models[t.kind].clone(); this.group.add(o); return o; }); }
      const eye = this.stage.focus?.z ?? 0; m.things.forEach((t, i) => { const o = this.things[i]; o.visible = t.z < eye + 14 && t.z > eye - 95 && !(t.hit && t.kind === 'chai'); if (!o.visible) return; const since = t.hit ? m.t - t.at : 0; o.position.set(t.x, 0, t.z); if (t.kind === 'cow') { o.rotation.y = Math.abs(t.vx) > 1 ? -Math.sign(t.vx) * 1.57 : t.turn; o.position.y = Math.abs(t.vx) > 1 ? Math.abs(Math.sin(now * 11)) * 0.16 : 0; } if (t.kind === 'chai') { o.rotation.y = now * 2; o.position.y = Math.sin(now * 3 + i) * 0.08; } if (t.kind === 'cone' && t.hit) { o.position.y = Math.max(0, 4 * since - 5 * since * since); o.rotation.set(since * 7, 0, since * 4); o.visible = since < 0.8; } if (t.kind === 'cart' && t.hit) o.rotation.z = Math.sin(Math.min(1, since * 3) * Math.PI) * 0.2; });
    }
  }
  dispose() { this.stage.scene.remove(this.group); this.group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); }
}
