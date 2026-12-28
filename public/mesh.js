// Geometry helpers: everything ends up in as few draw calls as possible.
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h); // kept in main memory, which uploads far faster
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Bakes every plain-coloured solid mesh under `root` into one mesh per kind of lighting. `cell` also splits a big place into blocks, so what is off camera is skipped. */
export function mergeStatic(root, { shadows = false, cell = 0 } = {}) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), sets = new Map(), gone = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isPoints || o.userData.keep) return;
    const m = o.material; if (Array.isArray(m) || m.map || m.transparent || m.isShaderMaterial) { o.matrixAutoUpdate = false; o.updateMatrix(); o.castShadow = shadows; return; }
    const e = o.matrixWorld.elements, key = (m.isMeshBasicMaterial ? 'basic' : 'lit') + (cell ? ` ${Math.round(e[12] / cell)} ${Math.round(e[14] / cell)}` : ''); if (!sets.has(key)) sets.set(key, []); sets.get(key).push(o); gone.push(o);
  });
  const paint = {};
  for (const [id, list] of sets) {
    const key = id.split(' ')[0];
    let n = 0, k = 0; for (const o of list) { n += o.geometry.attributes.position.count; k += o.geometry.index?.count ?? o.geometry.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = new Uint32Array(k), v = V(), M = new THREE.Matrix4(), N = new THREE.Matrix3(); let at = 0, i = 0;
    for (const o of list) {
      const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, c = o.material.color; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M);
      const flip = M.determinant() < 0;
      for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j).applyMatrix4(M).toArray(pos, (at + j) * 3); v.fromBufferAttribute(q, j).applyMatrix3(N).normalize().toArray(nor, (at + j) * 3); c.toArray(col, (at + j) * 3); }
      const count = g.index?.count ?? p.count; for (let j = 0; j < count; j++) { const w = flip ? j - j % 3 + 2 - j % 3 : j; idx[i++] = at + (g.index ? g.index.getX(w) : w); }
      at += p.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, paint[key] ??= key === 'basic' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.castShadow = shadows; mesh.receiveShadow = !shadows && key === 'lit'; mesh.matrixAutoUpdate = false; root.add(mesh);
  }
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
  return root;
}

/** Collects pieces of a skinned body. Every piece is a grid of points with colour, texture position and bone weights. */
export class Skin {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.si = []; this.sw = []; this.idx = []; }
  /** fn(i, j) => { p: [x,y,z], uv: [u,v], c: [r,g,b], w: [[bone, weight], ...] } */
  grid(rows, cols, fn, M = null) {
    const base = this.pos.length / 3, pts = [], v = V();
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const o = fn(i, j); v.fromArray(o.p); if (M) v.applyMatrix4(M); pts.push(v.clone());
      this.pos.push(v.x, v.y, v.z); this.uv.push(...(o.uv ?? [0.75, 0.25])); this.col.push(...o.c);
      let w = o.w.filter(x => x[1] > 0.001).slice(0, 4); const s = w.reduce((a, x) => a + x[1], 0); while (w.length < 4) w.push([0, 0]);
      this.si.push(...w.map(x => x[0])); this.sw.push(...w.map(x => x[1] / s));
    }
    const nor = pts.map(() => V()), a = V(), b = V(), start = this.idx.length;
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const k = i * cols + j; for (const t of [[k, k + 1, k + cols], [k + 1, k + cols + 1, k + cols]]) {
      const [A, B, C] = t.map(q => pts[q]); a.subVectors(B, A).cross(b.subVectors(C, A)); if (a.lengthSq() < 1e-16) continue; for (const q of t) nor[q].add(a); this.idx.push(...t.map(q => q + base)); } }
    // Share normals where points coincide, so seams do not show.
    const seen = new Map(); pts.forEach((p, k) => { const id = `${Math.round(p.x * 2e4)},${Math.round(p.y * 2e4)},${Math.round(p.z * 2e4)}`; const n = seen.get(id); if (n) n.add(nor[k]); else seen.set(id, nor[k].clone()); });
    let out = 0; const mid = V(); pts.forEach(p => mid.add(p)); mid.divideScalar(pts.length);
    const all = pts.map((p, k) => { const n = seen.get(`${Math.round(p.x * 2e4)},${Math.round(p.y * 2e4)},${Math.round(p.z * 2e4)}`).clone().normalize(); out += n.dot(a.subVectors(p, mid)); return n; });
    if (out < 0) { for (const n of all) n.negate(); for (let k = start; k < this.idx.length; k += 3) { const t = this.idx[k]; this.idx[k] = this.idx[k + 1]; this.idx[k + 1] = t; } }
    for (const n of all) this.nor.push(n.x, n.y, n.z);
  }
  ball(rows, cols, r, c, w, M) { this.grid(rows, cols, (i, j) => { const a = i / (rows - 1) * Math.PI, b = j / (cols - 1) * Math.PI * 2; return { p: [Math.sin(a) * Math.cos(b) * r[0], Math.cos(a) * r[1], Math.sin(a) * Math.sin(b) * r[2]], c, w }; }, M); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s, T = Float32Array) => g.setAttribute(n, new THREE.BufferAttribute(new T(a), s));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('color', this.col, 3); f('skinIndex', this.si, 4, Uint8Array); f('skinWeight', this.sw, 4); g.setIndex(this.idx); return g;
  }
}
