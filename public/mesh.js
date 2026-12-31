// Geometry helpers: everything ends up in as few draw calls as possible.
import * as THREE from 'three';
import { KIND, surfaceMaterial } from '/surface.js';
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
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), lay = new Float32Array(n), idx = new Uint32Array(k), v = V(), M = new THREE.Matrix4(), N = new THREE.Matrix3(); let at = 0, i = 0;
    for (const o of list) {
      const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, c = o.material.color; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M);
      const flip = M.determinant() < 0;
      for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j).applyMatrix4(M).toArray(pos, (at + j) * 3); v.fromBufferAttribute(q, j).applyMatrix3(N).normalize().toArray(nor, (at + j) * 3); c.toArray(col, (at + j) * 3); }
      lay.fill(KIND[o.material.userData.kind] ?? 0, at, at + p.count); const count = g.index?.count ?? p.count; for (let j = 0; j < count; j++) { const w = flip ? j - j % 3 + 2 - j % 3 : j; idx[i++] = at + (g.index ? g.index.getX(w) : w); }
      at += p.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (key === 'lit') g.setAttribute('layer', new THREE.BufferAttribute(lay, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, paint[key] ??= key === 'basic' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : surfaceMaterial({}, !shadows));
    mesh.castShadow = shadows; mesh.receiveShadow = !shadows && key === 'lit'; mesh.matrixAutoUpdate = false; root.add(mesh);
  }
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
  return root;
}

/** A colour, or 'colour|surface' for something with a grain to it (see KIND in surface.js). */
export const lam = c => { const [color, kind] = c.split('|'), m = new THREE.MeshLambertMaterial({ color }); if (kind) m.userData.kind = kind; return m; };
export const builder = () => { const g = new THREE.Group(); const add = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, color.isMaterial ? color : lam(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }; return { g, add, done: () => mergeStatic(g, { shadows: true }) }; };
export const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Ball = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b), Tube = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
