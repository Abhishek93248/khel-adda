// Trees and palms made of many leaf cards: one draw for all trees, one for all palms.
import * as THREE from 'three';
import { V, canvasTexture } from '/mesh.js';

const leaf = (c, x, y, l, w, a, color) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -w, l, 0); c.quadraticCurveTo(l * 0.45, w, 0, 0); c.fill(); c.strokeStyle = '#0002'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(l, 0); c.stroke(); c.restore(); };
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const cards = list => { const p = [], n = [], u = [], c = [], ix = []; for (const q of list) { const b = p.length / 3; q.p.forEach((v, i) => { p.push(...v.toArray()); n.push(...(q.n[i] ?? q.n[0]).toArray()); u.push(...q.u[i]); c.push(q.k, q.k, q.k); }); for (let i = 0; i + 3 < q.p.length; i += 2) ix.push(b + i, b + i + 1, b + i + 2, b + i + 1, b + i + 3, b + i + 2); } const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); return g; };
function crown() {
  const list = [], blobs = [[0, 3.5, 0, 1.35], [0.95, 3.0, 0.3, 1.0], [-0.9, 3.1, 0.35, 1.05], [0.2, 3.0, -0.95, 1.0], [-0.25, 2.8, 0.95, 0.95], [0.1, 4.4, 0.05, 0.95]];
  for (const [x, y, z, r] of blobs) for (let i = 0; i < 12; i++) { const a = rnd() * 6.283, b = Math.acos(1 - 1.75 * rnd()), out = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)), at = out.clone().multiplyScalar(r * (0.72 + rnd() * 0.3)).add(V(x, y, z)), t = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(out).normalize(), w = out.clone().lerp(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5), 0.5).cross(t).normalize(), s = 0.58 + rnd() * 0.28, nor = at.clone().sub(V(0, 2.6, 0)).normalize().add(V(0, 0.35, 0)).normalize();
    list.push({ p: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([p, q]) => at.clone().addScaledVector(t, p * s).addScaledVector(w, q * s)), n: [nor], u: [[0, 0], [1, 0], [0, 1], [1, 1]], k: 0.66 + 0.5 * Math.min(1, Math.max(0, (at.y - 1.9) / 2.2)) * (0.75 + rnd() * 0.35) }); }
  return cards(list);
}
function fronds() {
  const list = []; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + rnd() * 0.3, up = 0.25 + (i % 3) * 0.32, p = [], u = [], n = [], side = V(-Math.sin(a), 0, Math.cos(a)); for (let k = 0; k <= 6; k++) { const t = k / 6, at = V(Math.cos(a) * t * 2.7, up * Math.sin(t * 2.2) * 1.5 - t * t * (1.5 - up * 0.5), Math.sin(a) * t * 2.7), w = 0.5 * Math.sin(0.5 + t * 2.4); for (const s of [-1, 1]) { p.push(at.clone().addScaledVector(side, s * w).add(V(0, -Math.abs(w) * 0.35, 0))); u.push([t, s > 0 ? 1 : 0]); n.push(V(side.x * s * 0.4, 1, side.z * s * 0.4).normalize()); } } list.push({ p, u, n, k: 0.7 + (i % 3) * 0.15 }); }
  return cards(list);
}
let leafMap, frondMap;
const cut = map => new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 });
function plant(geo, map, list) { // list: [x, y, z, scale, colour]
  const m = new THREE.InstancedMesh(geo, cut(map), list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, y, z, s, color], i) => { o.position.set(x, y, z); o.rotation.y = i * 2.4; o.scale.set(s, s * (0.9 + (i * 7 % 5) * 0.05), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(color)); }); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 0.2; /* last: whatever stands in front of the leaves then saves drawing them */ return m;
}
export const crowns = list => plant(crown(), leafMap ??= canvasTexture(512, 512, c => { // twigs first, then small leaves from the shaded inside to the sunlit tips
  c.strokeStyle = '#4b3d2a'; for (let i = 0; i < 16; i++) { const a = rnd() * 6.283; c.lineWidth = 2 + rnd() * 2; c.beginPath(); c.moveTo(256, 256); c.lineTo(256 + Math.cos(a) * 170, 256 + Math.sin(a) * 170); c.stroke(); }
  for (let i = 0; i < 620; i++) { const u = i / 620, a = rnd() * 6.283, r = Math.sqrt(rnd()) * (205 - u * 18), l = 20 + rnd() * 20; leaf(c, 256 + Math.cos(a) * r, 256 + Math.sin(a) * r, l, l * 0.24, a + (rnd() - 0.5) * 2.4, `hsl(${74 + rnd() * 26} ${26 + rnd() * 18}% ${15 + u * 20 + rnd() * 13}%)`); }
}), list);
export const palmTops = list => plant(fronds(), frondMap ??= canvasTexture(512, 128, c => { for (let i = 0; i < 74; i++) { const x = 8 + i / 74 * 480, l = 70 * Math.sin(0.35 + i / 74 * 2.5); for (const s of [-1, 1]) leaf(c, x, 64, l, 4.5, s * (1.05 - i / 74 * 0.5), `hsl(${84 + rnd() * 22} ${40 + rnd() * 14}% ${28 + rnd() * 20}%)`); } c.fillStyle = '#a49a55'; c.fillRect(0, 62, 500, 4); }), list);
