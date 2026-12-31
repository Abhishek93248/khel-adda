// How power-ups look: the glass capsules that hold them, and what they do to the person who has one.
import * as THREE from 'three';
import { V, canvasTexture } from '/mesh.js';
import { POWERS, has } from '/power.js';
import { SKY } from '/kite.js';

const icons = {};
const icon = kind => icons[kind] ??= canvasTexture(128, 128, c => { c.fillStyle = POWERS[kind].color; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.stroke(); c.translate(22, 22); c.scale(3.5, 3.5); c.fillStyle = '#10201c'; c.fill(new Path2D(POWERS[kind].icon)); });
const glass = (color, opacity) => new THREE.MeshPhongMaterial({ color, transparent: true, opacity, shininess: 110, specular: '#ffffff', depthWrite: false });
/** A floating capsule with the power's picture inside. */
export function orb(kind) {
  const g = new THREE.Group(), c = POWERS[kind].color, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon(kind) })), shell = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 16), glass(c, 0.32)), ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.035, 8, 36), new THREE.MeshBasicMaterial({ color: c }));
  s.scale.setScalar(0.56); ring.rotation.x = Math.PI / 2; g.add(s, shell, ring); return g;
}
/** Shield bubbles, ice, stars round a dizzy head… One set for each player. */
export class Auras {
  constructor(scene) { this.scene = scene; this.sets = new Map(); }
  make() {
    const g = new THREE.Group(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.visible = false; g.add(o); return o; }, b = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const o = { g, shield: add(new THREE.SphereGeometry(1, 26, 18), glass(POWERS.shield.color, 0.24)), ice: add(new THREE.IcosahedronGeometry(1, 1), glass('#c9f2ff', 0.5)), fire: add(new THREE.TorusGeometry(0.62, 0.05, 8, 32), b(POWERS.super.color, 0.95)), fire2: add(new THREE.TorusGeometry(0.62, 0.05, 8, 32), b('#ffd23a', 0.9)), fast: add(new THREE.RingGeometry(0.5, 0.72, 32), b(POWERS.speed.color, 0.7)) };
    o.ice.material.flatShading = true; o.fast.rotation.x = -Math.PI / 2; o.stars = new THREE.Group(); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), b(POWERS.confuse.color, 1)); s.position.set(Math.cos(i * Math.PI / 2) * 0.32, 0, Math.sin(i * Math.PI / 2) * 0.32); o.stars.add(s); } g.add(o.stars);
    o.tag = {}; for (const k of ['life', 'double', 'magnet', 'slow', 'reach', 'curve']) { const s = o.tag[k] = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon(k), depthTest: false })); s.scale.setScalar(0.24); s.visible = false; g.add(s); } this.scene.add(g); return o;
  }
  update(m, actors, now, demo) {
    const q = demo ? null : m.orb; if (this.what !== q?.what) { if (this.orb) this.scene.remove(this.orb); this.orb = q ? orb(q.what) : null; this.what = q?.what; if (this.orb) this.scene.add(this.orb); }
    if (q) { const born = Math.min(1, (m.t - q.t) * 2.5), k = (q.k ?? 1) * (born < 1 ? born * (2 - born) * 1.15 : 1 + Math.sin(now * 4) * 0.03); this.orb.position.set(q.x, q.y + Math.sin(now * 2.4) * 0.08 * (q.k ?? 1), q.z); this.orb.scale.setScalar(Math.max(0.01, k)); this.orb.children[2].rotation.set(Math.PI / 2 + Math.sin(now * 2) * 0.5, now * 1.4, 0); }
    for (const [id, a] of actors) {
      const p = a.p, any = !demo && p.fx && Object.values(p.fx).some(t => t > m.t) && !p.out && a.root.visible, seen = !(any && has(m, p, 'ghost')); if (a.seen !== seen) { a.seen = seen; a.human.fade(seen ? 1 : 0.22); }
      let o = this.sets.get(id); if (!any && !o) continue; if (!o) this.sets.set(id, o = this.make()); o.g.visible = any; if (!any) continue;
      const on = k => has(m, p, k), sky = !!p.kite, k = p.vehicle ? 1.9 : sky ? 1.35 : 1, w = a.root.position; if (sky) o.g.position.set(p.kite.x, p.kite.y - 0.95 * k, SKY.z); else o.g.position.set(w.x, Math.max(w.y, p.y), w.z); if (sky && p.back !== null) { o.g.visible = false; continue; } o.g.scale.setScalar(k);
      const mid = p.vehicle ? 0.45 : 0.95, left = p.fx.shield - m.t; o.shield.visible = on('shield') && (left > 2 || Math.sin(now * 18) > -0.3); o.shield.position.y = mid; o.shield.scale.set(0.74, 1.08, 0.74).multiplyScalar((p.vehicle || sky ? 1.2 : 1) + Math.sin(now * 4) * 0.02);
      o.ice.visible = on('freeze'); o.ice.position.y = mid; o.ice.scale.set(0.62, 1.02, 0.62); o.stars.visible = on('confuse'); o.stars.position.y = p.vehicle ? 1.1 : 1.92; o.stars.rotation.y = now * 6;
      const hot = on('super'); o.fire.visible = o.fire2.visible = hot; if (hot) { o.fire.position.y = 0.2 + (now * 1.3 % 1) * 1.5; o.fire2.position.y = 0.2 + ((now * 1.3 + 0.5) % 1) * 1.5; for (const f of [o.fire, o.fire2]) { f.rotation.x = Math.PI / 2; f.scale.setScalar(1 - (f.position.y - 0.2) * 0.25); } }
      o.fast.visible = on('speed') && !sky; o.fast.position.y = 0.04; o.fast.scale.setScalar(0.8 + (now * 2 % 1) * 0.7); o.fast.material.opacity = 0.75 * (1 - now * 2 % 1);
      let n = 0; for (const [q, s] of Object.entries(o.tag)) { s.visible = on(q); if (s.visible) s.position.set((n++ - 0.5) * 0.28 + 0.14, p.vehicle ? 1.5 : 2.42, 0); }
    }
  }
  clear() { if (this.orb) { this.scene.remove(this.orb); this.orb = null; this.what = undefined; } for (const o of this.sets.values()) { this.scene.remove(o.g); o.g.traverse(q => { q.geometry?.dispose(); q.material?.dispose(); }); } this.sets.clear(); }
}
