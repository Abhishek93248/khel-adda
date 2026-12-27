// A procedural human: smooth lofted limbs and torso, sculpted head, hair, kit and shoes.
// Local space: +x is the player's right, +y up, -z forward. Everything is posed with IK.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export const LOOKS = [
  { skin: '#a9714b', hair: '#17110e', style: 'quiff', stubble: 0.35 },
  { skin: '#c98d62', hair: '#1a110d', style: 'ponytail', female: true },
  { skin: '#8a5636', hair: '#100c0b', style: 'short', moustache: true, stubble: 0.2 },
  { skin: '#b77f55', hair: '#2a1a12', style: 'turban', cloth: '#e8872e', beard: true },
  { skin: '#d9a47a', hair: '#22150e', style: 'bun', female: true },
  { skin: '#7a4a2e', hair: '#0e0b0a', style: 'short', stubble: 0.5 },
  { skin: '#c18a60', hair: '#8d8782', style: 'bald', moustache: true },
  { skin: '#a56e48', hair: '#19110d', style: 'curly', beard: true },
];

/** A tube whose rings are re-placed every frame, so elbows, knees and waists bend smoothly. */
class Loft {
  constructor(rings, segs, material) {
    this.rings = rings; this.segs = segs;
    const n = rings * (segs + 1), idx = [], uv = new Float32Array(n * 2);
    for (let i = 0; i < rings; i++) for (let s = 0; s <= segs; s++) {
      const k = i * (segs + 1) + s; uv[k * 2] = s / segs; uv[k * 2 + 1] = i / (rings - 1);
      if (i < rings - 1 && s < segs) idx.push(k, k + 1, k + segs + 1, k + 1, k + segs + 2, k + segs + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.cos = Array.from({ length: segs + 1 }, (_, s) => Math.cos(s / segs * Math.PI * 2));
    this.sin = Array.from({ length: segs + 1 }, (_, s) => Math.sin(s / segs * Math.PI * 2));
  }
  ring(i, c, x, y, rx, ry, slope = 0, t = null) {
    const p = this.mesh.geometry.attributes.position.array, n = this.mesh.geometry.attributes.normal.array;
    for (let s = 0, k = i * (this.segs + 1) * 3; s <= this.segs; s++, k += 3) {
      const a = this.cos[s], b = this.sin[s];
      p[k] = c.x + x.x * a * rx + y.x * b * ry; p[k + 1] = c.y + x.y * a * rx + y.y * b * ry; p[k + 2] = c.z + x.z * a * rx + y.z * b * ry;
      const na = a / rx, nb = b / ry, l = 1 / Math.hypot(na, nb);
      n[k] = (x.x * na + y.x * nb) * l; n[k + 1] = (x.y * na + y.y * nb) * l; n[k + 2] = (x.z * na + y.z * nb) * l;
      if (t) { n[k] -= t.x * slope; n[k + 1] -= t.y * slope; n[k + 2] -= t.z * slope; }
    }
  }
  done() { this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true; }
}

const T = V(), X = V(), Y = V(), C = V(), C2 = V(), A = V(), B = V();
/** Point on a two-bone limb at t, with a rounded joint. */
function limbPoint(out, a, j, b, t) {
  const w = 0.12;
  if (Math.abs(t - 0.5) < w) {
    A.lerpVectors(a, j, (0.5 - w) * 2); B.lerpVectors(j, b, w * 2);
    const k = (t - 0.5 + w) / (2 * w), m = 1 - k;
    return out.set(0, 0, 0).addScaledVector(A, m * m).addScaledVector(j, 2 * m * k).addScaledVector(B, k * k);
  }
  return t < 0.5 ? out.lerpVectors(a, j, t * 2) : out.lerpVectors(j, b, t * 2 - 1);
}
const profile = (list, t) => { // [[t, r], ...]
  let i = 1; while (i < list.length - 1 && t > list[i][0]) i++;
  const [t0, r0] = list[i - 1], [t1, r1] = list[i];
  return mix(r0, r1, smooth(t0, t1, t));
};
function setLimb(loft, a, j, b, side, t0, t1, radii, grow = 0, cap = false) {
  for (let i = 0; i < loft.rings; i++) {
    const t = mix(t0, t1, i / (loft.rings - 1));
    limbPoint(C, a, j, b, t); limbPoint(C2, a, j, b, Math.min(1, t + 0.02)); limbPoint(T, a, j, b, Math.max(0, t - 0.02));
    T.subVectors(C2, T).normalize();
    X.copy(side).addScaledVector(T, -side.dot(T)).normalize(); Y.crossVectors(T, X);
    let r = profile(radii, t) + grow;
    if (cap && i < 4) r *= [0.35, 0.78, 0.95, 1][i]; // rounded shoulder
    loft.ring(i, C, X, Y, r, r, 0, null);
  }
  loft.done();
}
/** Middle joint of a two-bone limb reaching from a to b, bending towards `hint`. */
function solveJoint(a, b, l1, l2, hint) {
  const d = b.clone().sub(a), max = (l1 + l2) * 0.998;
  let l = d.length();
  if (l > max) { b.copy(a).addScaledVector(d, max / l); d.copy(b).sub(a); l = max; }
  l = Math.max(l, 0.05); d.divideScalar(l);
  const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const out = hint.clone().addScaledVector(d, -hint.dot(d)); if (out.lengthSq() < 1e-5) out.set(0, 0, 1);
  return a.clone().addScaledVector(d, x).addScaledVector(out.normalize(), h);
}

/* ---------- head ---------- */
const HEAD = { x: 0.079, y: 0.118, z: 0.097 };
function sculpt(x, y, z, look) { // unit sphere in, head surface out; face looks along -z
  const f = smooth(0.05, 0.75, -z); // how much this point belongs to the face
  let sx = 1, d = 0, dy = 0;
  sx *= 1 - (look.female ? 0.36 : 0.27) * smooth(0.05, -0.95, y);   // jaw narrows
  sx *= 1 + 0.05 * bump(0, y, 0, 0.3, 1, 0.5);
  d += 0.02 * f * bump(x, y, 0, -0.78, 0.35, 0.2);                   // chin
  d -= 0.012 * f * (bump(x, y, 0.36, 0.06, 0.2, 0.13) + bump(x, y, -0.36, 0.06, 0.2, 0.13)); // eye sockets
  d += (look.female ? 0.003 : 0.008) * f * bump(x, y, 0, 0.24, 0.6, 0.09);                     // brow
  d += 0.019 * f * bump(x, y, 0, -0.17, 0.12, 0.13) + 0.011 * f * bump(x, y, 0, 0.0, 0.08, 0.2); // nose
  d += 0.005 * f * (bump(x, y, 0.15, -0.21, 0.08, 0.06) + bump(x, y, -0.15, -0.21, 0.08, 0.06));
  d += 0.006 * f * bump(x, y, 0, -0.44, 0.24, 0.06) + 0.005 * f * bump(x, y, 0, -0.53, 0.2, 0.05); // lips
  d -= 0.003 * f * bump(x, y, 0, -0.485, 0.24, 0.018);
  d += 0.005 * f * (bump(x, y, 0.5, -0.17, 0.22, 0.18) + bump(x, y, -0.5, -0.17, 0.22, 0.18)); // cheeks
  if (y < -0.4) dy = 0.012 * smooth(-0.4, -1, y) * (z > 0 ? 1.8 : 0.2); // skull base is higher than the chin
  return [x * HEAD.x * sx, y * HEAD.y + dy, z * HEAD.z * (z > 0 ? 1.06 : 0.94) - d];
}
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }

function makeHead(look) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 64, 56), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...sculpt(p.getX(i), p.getY(i), p.getZ(i), look));
  geo.computeVertexNormals();
  // Paint the face around u = 0.75, which is -z on a three.js sphere.
  const map = canvasTexture(1024, 512, (c, W, H) => {
    c.fillStyle = look.skin; c.fillRect(0, 0, W, H);
    const at = (x, y) => [W * (0.75 + x * 0.165), H * (0.5 - Math.asin(clamp(y, -1, 1)) / Math.PI)];
    const blob = (x, y, rx, ry, color, a) => { const [cx, cy] = at(x, y); c.save(); c.translate(cx, cy); c.scale(rx, ry); const r = c.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, color); r.addColorStop(1, color + '00'); c.globalAlpha = a; c.fillStyle = r; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
    for (const s of [-1, 1]) { blob(s * 0.52, -0.2, 60, 42, '#b5503a', 0.28); blob(s * 0.36, 0.05, 42, 26, shade(look.skin, 0.45), 0.55); }
    blob(0, -0.15, 24, 26, '#b5503a', 0.18); blob(0.09, -0.27, 8, 6, '#2a1009', 0.7); blob(-0.09, -0.27, 8, 6, '#2a1009', 0.7);
    if (look.stubble) for (const x of [-0.6, -0.35, 0, 0.35, 0.6]) blob(x, -0.68, 62, 46, look.hair, look.stubble);
    if (look.stubble) blob(0, -0.35, 44, 13, look.hair, look.stubble);
    // lips
    const lip = look.female ? '#a8433f' : shade(look.skin, 0.62); c.fillStyle = lip;
    const [lx, ly] = at(0, -0.485); c.beginPath(); c.moveTo(lx - 34, ly); c.quadraticCurveTo(lx - 14, ly - 13, lx, ly - 8); c.quadraticCurveTo(lx + 14, ly - 13, lx + 34, ly); c.quadraticCurveTo(lx, ly + 19, lx - 34, ly); c.fill();
    c.strokeStyle = '#3a120d'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(lx - 33, ly); c.quadraticCurveTo(lx, ly + 5, lx + 33, ly); c.stroke();
    // brows
    c.strokeStyle = look.style === 'bald' ? '#6d6660' : look.hair; c.lineCap = 'round';
    for (const s of [-1, 1]) { const [bx, by] = at(s * 0.36, 0.25); c.lineWidth = look.female ? 5 : 9; c.beginPath(); c.moveTo(bx - s * 30, by + 4); c.quadraticCurveTo(bx + s * 4, by - 10, bx + s * 32, by + 5); c.stroke(); }
  });
  const skin = new THREE.MeshStandardMaterial({ map, roughness: 0.58 });
  const add = (geom, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(geo, skin);
  const plain = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.6 });
  const eye = new THREE.MeshStandardMaterial({ roughness: 0.15, map: canvasTexture(256, 128, (c, W, H) => {
    c.fillStyle = '#f3efe8'; c.fillRect(0, 0, W, H); const x = W * 0.75, y = H / 2;
    c.fillStyle = '#3b2114'; c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill(); c.fillStyle = '#080504'; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 7, y - 8, 4, 0, 7); c.fill(); }) });
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.0145, 20, 16), eye, s * 0.029, 0.008, -0.0735);
    const lid = add(new THREE.SphereGeometry(0.0157, 20, 10, 0, Math.PI * 2, 0, 1.22), new THREE.MeshStandardMaterial({ color: shade(look.skin, look.female ? 0.6 : 0.82), roughness: 0.6 }), s * 0.029, 0.008, -0.0735); lid.rotation.x = -0.32;
    const ear = add(new THREE.SphereGeometry(0.02, 14, 12), plain, s * 0.0785, -0.004, 0.008); ear.scale.set(0.42, 1.25, 0.8); ear.rotation.y = s * 0.35;
  }
  // hair: a shell that dips inside the skull below the hairline
  const hairMat = new THREE.MeshStandardMaterial({ color: look.style === 'turban' ? look.cloth : look.hair, roughness: 0.78 });
  const shell = (line, thick, tex = 0) => {
    const h = new THREE.SphereGeometry(1, 56, 40), q = h.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), [a, b, c] = sculpt(x, y, z, look), k = line(x, y, z);
      const n = tex ? (Math.sin(x * 31 + z * 17) * Math.sin(y * 29 + x * 13) + Math.sin(z * 37 + y * 11)) * tex : 0;
      const m = k > 0 ? 1 + Math.min(1, k * 5) * (thick(x, y, z) + n) : 0.93;
      q.setXYZ(i, a * m, b * m, c * m);
    }
    h.computeVertexNormals(); return add(h, hairMat);
  };
  const cut = (x, y, z) => y - (z < -0.35 ? 0.52 + Math.abs(x) * -0.12 : z < 0.25 ? mix(-0.05, 0.42, smooth(0.25, -0.35, z)) : -0.42);
  if (look.style === 'short') shell(cut, () => 0.055, 0.004);
  if (look.style === 'quiff') shell(cut, (x, y, z) => 0.06 + 0.2 * smooth(0.2, -0.6, z) * smooth(0.45, 0.95, y), 0.012);
  if (look.style === 'curly') shell(cut, () => 0.16, 0.035);
  if (look.style === 'ponytail' || look.style === 'bun') {
    shell(cut, () => 0.065, 0.004);
    if (look.style === 'bun') add(new THREE.SphereGeometry(0.042, 18, 14), hairMat, 0, 0.075, 0.1);
    else { g.tail = new THREE.Group(); g.tail.position.set(0, 0.05, 0.1); const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.19, 6, 12), hairMat); t.position.set(0, -0.11, 0.025); t.castShadow = true; g.tail.add(t); g.add(g.tail); add(new THREE.TorusGeometry(0.02, 0.008, 8, 16), new THREE.MeshStandardMaterial({ color: '#f04a7a' }), 0, 0.055, 0.1); }
  }
  if (look.style === 'bald') shell((x, y, z) => z > -0.1 ? 0.2 - Math.abs(y - 0.02) : -1, () => 0.035, 0.004);
  if (look.style === 'turban') {
    shell((x, y, z) => y - (z < 0 ? 0.36 - Math.abs(x) * 0.25 : 0.05), (x, y) => 0.24 + 0.05 * Math.sin(y * 34 + Math.abs(x) * 12));
    const b = add(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffe08a', roughness: 0.25, metalness: 0.7 }), 0, 0.085, -0.112);
    b.scale.set(1, 1.5, 0.5);
  } else if (look.style !== 'bald') {
    const band = add(new THREE.TorusGeometry(0.0905, 0.0065, 8, 44), new THREE.MeshStandardMaterial({ color: '#f4f4ee', roughness: 0.9 }), 0, 0.052, -0.001);
    band.rotation.x = Math.PI / 2 - 0.12; band.scale.set(0.9, 1.08, 1.7);
  }
  const face = new THREE.MeshStandardMaterial({ color: look.style === 'bald' ? '#77706a' : look.hair, roughness: 0.9 });
  if (look.moustache) for (const s of [-1, 1]) { const m = add(new THREE.CapsuleGeometry(0.0068, 0.021, 4, 10), face, s * 0.0145, -0.043, -0.0945); m.rotation.z = s * 1.28; m.rotation.y = s * -0.4; }
  if (look.beard) {
    const h = new THREE.SphereGeometry(1, 48, 40), q = h.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), [a, b, c] = sculpt(x, y, z, look);
      const in_ = z < 0.12 && y < -0.3 + Math.abs(x) * 0.42 && !(Math.abs(x) < 0.26 && y > -0.6 && y < -0.38 && z < 0), m = in_ ? 1.05 + 0.012 * Math.sin(x * 40) * Math.sin(y * 37) : 0.9; q.setXYZ(i, a * m, b * m - (in_ && y < -0.7 ? 0.006 : 0), c * m); }
    h.computeVertexNormals(); add(h, face);
  }
  return g;
}

/* ---------- things in hand ---------- */
export function makeProp(kind, color) {
  if (!kind) return null;
  const g = new THREE.Group(); g.reach = 0;
  const add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  const std = (c, r = 0.45, metalness = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness });
  if (kind === 'badminton' || kind === 'tennis') {
    const t = kind === 'tennis', w = t ? 0.125 : 0.105, h = t ? 1.28 : 1.24, r = t ? 0.0115 : 0.006, mid = t ? 0.45 : 0.53;
    add(new THREE.CylinderGeometry(t ? 0.017 : 0.0135, t ? 0.02 : 0.0155, 0.2, 14), std('#22262b', 0.9), 0);
    if (t) for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), std(color, 0.3), 0.19); a.position.x = s * 0.032; a.rotation.z = -s * 0.32; }
    else add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.3, 8), std('#dfe6ea', 0.25, 0.4), 0.25);
    add(new THREE.TorusGeometry(w, r, 10, 44), std(color, 0.25, 0.15), mid).scale.y = h;
    const strings = canvasTexture(256, 256, (c, W) => { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2; for (let i = 3; i < W; i += t ? 16 : 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, W); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); } });
    const f = add(new THREE.CircleGeometry(w, 32), new THREE.MeshBasicMaterial({ map: strings, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.75 }), mid); f.scale.y = h; f.castShadow = false;
    g.reach = mid;
  } else if (kind === 'paddle') {
    add(new THREE.CylinderGeometry(0.013, 0.015, 0.1, 12), std('#c99a5c', 0.6), 0.01);
    for (const [s, c] of [[1, '#c4231f'], [-1, '#17181a']]) { const d = add(new THREE.CylinderGeometry(0.078, 0.078, 0.006, 32), std(c, 0.65), 0.13); d.rotation.x = Math.PI / 2; d.position.z = s * 0.0035; }
    g.reach = 0.13;
  } else if (kind === 'bat') {
    add(new THREE.CylinderGeometry(0.016, 0.017, 0.3, 12), std(color, 0.9), 0.0);
    const s = new THREE.Shape(); s.moveTo(-0.02, 0); s.lineTo(0.02, 0); s.quadraticCurveTo(0.054, 0.02, 0.054, 0.07); s.lineTo(0.054, 0.5); s.quadraticCurveTo(0, 0.56, -0.054, 0.5); s.lineTo(-0.054, 0.07); s.quadraticCurveTo(-0.054, 0.02, -0.02, 0);
    const b = add(new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.009, bevelSegments: 3 }), std('#e3c08a', 0.55), 0.15); b.position.z = -0.013;
    const lab = add(new THREE.PlaneGeometry(0.085, 0.24), new THREE.MeshStandardMaterial({ map: canvasTexture(96, 256, (c, W, H) => { c.fillStyle = color; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '800 62px Bahnschrift, sans-serif'; c.save(); c.translate(W / 2, H / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GULLY', 0, 4, 230); c.restore(); }), side: THREE.DoubleSide }), 0.42); lab.position.z = 0.024;
    g.reach = 0.5;
  } else if (kind === 'gloves') g.reach = 0.05;
  return g;
}

const ARM = [[0, 0.056], [0.14, 0.056], [0.3, 0.049], [0.5, 0.039], [0.64, 0.043], [0.9, 0.029], [1, 0.026]];
const LEG = [[0, 0.092], [0.2, 0.083], [0.42, 0.059], [0.5, 0.054], [0.66, 0.059], [0.86, 0.039], [1, 0.036]];
//             height   half-width  half-depth
const BODY = [[-0.09, 0.163, 0.118], [0, 0.166, 0.12], [0.12, 0.149, 0.109], [0.22, 0.156, 0.113], [0.34, 0.181, 0.124], [0.43, 0.189, 0.114], [0.49, 0.162, 0.094], [0.53, 0.1, 0.075], [0.56, 0.06, 0.058]];
export const SIZE = { hip: 0.94, thigh: 0.45, shin: 0.44, upper: 0.285, fore: 0.265 };

export class Human {
  constructor({ look, color, trim = '#ffffff', number = 7, name = '', prop = null, shorts = '#1d2733', sleeveless = false }) {
    this.look = look; this.root = new THREE.Group(); this.female = !!look.female;
    const std = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const skin = std(look.skin, 0.58), cloth = std(color, 0.85), dark = std(shorts, 0.85), sock = std('#f3f3ee', 0.95);
    const jersey = new THREE.MeshStandardMaterial({ roughness: 0.82, map: canvasTexture(1024, 512, (c, W, H) => {
      c.fillStyle = color; c.fillRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0000'); g.addColorStop(1, '#0003'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = trim; for (const u of [0, 0.5, 1]) c.fillRect(u * W - 9, H * 0.18, 18, H); // side seams
      c.globalAlpha = 0.16; for (let i = 0; i < 9; i++) c.fillRect(0, H * (0.42 + i * 0.05), W, 5); c.globalAlpha = 1;
      c.fillStyle = trim; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 200px Bahnschrift, "Arial Narrow", sans-serif'; c.fillText(number, W * 0.75, H * 0.6);
      c.font = '700 44px Bahnschrift, sans-serif'; c.fillText(name.toUpperCase().slice(0, 12), W * 0.75, H * 0.33, 210);
      c.font = '800 70px Bahnschrift, sans-serif'; c.fillText(number, W * 0.25, H * 0.52);
    }) });
    const loft = (r, s, m) => { const l = new Loft(r, s, m); this.root.add(l.mesh); return l; };
    this.torso = loft(22, 32, jersey); this.hips = loft(8, 28, dark); this.neck = loft(6, 18, skin);
    this.arms = [1, -1].map(s => ({ s, skin: loft(20, 16, skin), sleeve: loft(12, 20, sleeveless ? jersey : cloth), hand: this.makeHand(skin, s) }));
    this.legs = [1, -1].map(s => ({ s, skin: loft(24, 18, skin), shorts: loft(9, 20, dark), sock: loft(7, 16, sock), shoe: this.makeShoe(color) }));
    this.sleeve = sleeveless ? 0.09 : 0.3;
    this.head = makeHead(look); this.head.scale.setScalar(1.14); this.root.add(this.head);
    this.prop = makeProp(prop, color); if (this.prop) this.root.add(this.prop);
    this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.e = new THREE.Euler();
  }
  makeHand(skin, s) {
    const g = new THREE.Group(), add = (r, l, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), skin); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
    const palm = add(0.024, 0.036, 0, 0.035, 0); palm.scale.set(1.35, 1, 0.72);
    g.fingers = [0, 1, 2, 3].map(i => { const f = new THREE.Group(); f.position.set((i - 1.5) * 0.0165, 0.072, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.028, 4, 8), skin); a.position.y = 0.018; const k = new THREE.Group(); k.position.y = 0.038; const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.024, 4, 8), skin); b.position.y = 0.014; k.add(b); f.add(a, k); g.add(f); return [f, k]; });
    add(0.0098, 0.032, -s * 0.034, 0.045, -0.012, -0.35, s * 0.6);
    this.root.add(g); return g;
  }
  makeShoe(color) {
    const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 28, 20), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const toe = smooth(0.2, -1, z); y = y > 0 ? y * mix(0.085, 0.042, toe) : Math.max(y * 0.05, -0.028); p.setXYZ(i, x * mix(0.041, 0.05, toe), y, z * 0.142 - 0.05); }
    geo.computeVertexNormals();
    const up = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f5f6f4', roughness: 0.6 })); up.castShadow = true;
    const sole = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.7 })); sole.scale.set(1.06, 0.35, 1.04); sole.position.y = -0.022;
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.075), new THREE.MeshStandardMaterial({ color, roughness: 0.7 })); tongue.position.set(0, 0.052, -0.065); tongue.rotation.x = -0.42;
    g.add(up, sole, tongue); this.root.add(g); return g;
  }

  /**
   * Pose: pelvis [r,u,f], lean, side, twist (radians), hands {R,L}, feet {R,L} as [r,u,f], footPitch {R,L},
   * shaft and face [r,u,f] for whatever is held, look [r,u,f], grip 0-1. Player space: right, up, forward.
   */
  pose(o) {
    const L = a => V(a[0], a[1], -a[2]);
    const P = L(o.pelvis), qp = this.q.setFromEuler(this.e.set(-o.lean * 0.35, -o.twist * 0.3, -o.side * 0.5, 'YXZ')).clone();
    const qc = this.q2.setFromEuler(this.e.set(-o.lean, -o.twist, -o.side, 'YXZ')).clone();
    const wide = this.female ? 0.9 : 1, at = (y, q) => V(0, y, 0).applyQuaternion(q);
    // spine curve: pelvis frame at the bottom blending to the chest frame
    const spine = (y, c, x, f) => {
      const k = smooth(0, 0.34, y), q = qp.clone().slerp(qc, k);
      c.copy(P).add(at(Math.min(y, 0.17), qp)); if (y > 0.17) c.add(at(y - 0.17, qc));
      x.set(1, 0, 0).applyQuaternion(q); f.set(0, 0, -1).applyQuaternion(q);
    };
    const c = V(), x = V(), f = V();
    const row = (y, g) => { const w = profile(BODY.map(b => [b[0], b[1]]), y) * wide + g, d = profile(BODY.map(b => [b[0], b[2]]), y) * (this.female ? 0.95 : 1) + g; return [w, d]; };
    for (let i = 0; i < this.torso.rings; i++) { const y = mix(-0.05, 0.53, i / (this.torso.rings - 1)); spine(y, c, x, f); const [w, d] = row(y, y < 0.15 ? 0.013 + 0.03 * smooth(0.13, -0.05, y) : y > 0.5 ? 0.004 : 0.012); this.torso.ring(i, c, x, f, w, d); }
    this.torso.done();
    for (let i = 0; i < this.hips.rings; i++) { const y = mix(-0.115, 0.06, i / (this.hips.rings - 1)); spine(y, c, x, f); const [w, d] = row(y, 0.012); const k = i === 0 ? 0.75 : 1; this.hips.ring(i, c, x, f, w * k, d * k); }
    this.hips.done();
    const headQ = new THREE.Quaternion(), look = L(o.look).normalize();
    headQ.setFromEuler(this.e.set(clamp(Math.asin(clamp(look.y, -1, 1)), -0.7, 0.75), clamp(Math.atan2(-look.x, -look.z), -1.2, 1.2), -o.side * 0.3, 'YXZ'));
    const neckBase = V(), top = V(); spine(0.5, neckBase, x, f); spine(0.585, top, x, f);
    const head = top.clone().add(V(0, 0.1, -0.012).applyQuaternion(headQ));
    for (let i = 0; i < this.neck.rings; i++) { const k = i / (this.neck.rings - 1); c.lerpVectors(neckBase, head, k * 0.72); const r = mix(0.066, 0.052, smooth(0, 0.6, k)) * (this.female ? 0.86 : 1); this.neck.ring(i, c, x, f, r, r); }
    this.neck.done();
    this.head.position.copy(head); this.head.quaternion.copy(headQ);
    if (this.head.tail) this.head.tail.rotation.x = clamp(0.25 + (o.speed ?? 0) * 0.14 + look.y * 0.8, -0.2, 1.4);

    const palms = {};
    for (const a of this.arms) {
      const key = a.s > 0 ? 'R' : 'L', sh = P.clone().add(at(0.17, qp)).add(V(a.s * 0.172 * wide, 0.265, 0).applyQuaternion(qc));
      const h = L(o.hands[key]); // reaching far drags the shoulder along
      const far = h.distanceTo(sh) - 0.5; if (far > 0) sh.addScaledVector(h.clone().sub(sh).normalize(), Math.min(0.09, far));
      const hint = V(a.s * 0.75, -0.75, 0.35).applyQuaternion(qc); if (h.y > sh.y + 0.1) hint.set(a.s, -0.15, 0.25).applyQuaternion(qc);
      const el = solveJoint(sh, h, SIZE.upper, SIZE.fore, o.elbow?.[key] ? L(o.elbow[key]) : hint);
      const side = V(0, 0, 1).applyQuaternion(qc), thin = this.female ? -0.006 : 0;
      setLimb(a.skin, sh, el, h, side, 0.02, 1, ARM, thin);
      setLimb(a.sleeve, sh.clone().lerp(neckBase, 0.34).add(V(0, 0.012, 0)), el, h, side, 0, this.sleeve, ARM, 0.013 + thin, true);
      const dir = h.clone().sub(el).normalize(); a.hand.position.copy(h).addScaledVector(dir, -0.01); palms[key] = h;
      const back = V(a.s, 0.2, 0).applyQuaternion(qc); const z = back.addScaledVector(dir, -back.dot(dir)).normalize(), xx = V().crossVectors(dir, z);
      a.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, dir, z));
      const curl = o.grip?.[key] ?? 0.45; for (const [p, k] of a.hand.fingers) { p.rotation.x = -curl * 1.6; k.rotation.x = -curl * 1.7; }
    }
    for (const l of this.legs) {
      const key = l.s > 0 ? 'R' : 'L', hip = P.clone().add(V(l.s * 0.088, -0.03, 0).applyQuaternion(qp)), foot = L(o.feet[key]); foot.y += 0.075;
      const toe = o.toes?.[key] ?? l.s * 0.16, hint = V(Math.sin(toe) * 1.2 + l.s * 0.08, 0.05, -1);
      const kn = solveJoint(hip, foot, SIZE.thigh, SIZE.shin, hint), side = V(1, 0, 0), thin = this.female ? -0.004 : 0;
      setLimb(l.skin, hip, kn, foot, side, 0.06, 1, LEG, thin);
      setLimb(l.shorts, hip, kn, foot, side, 0, 0.36, [[0, 0.088], [0.36, 0.086]], 0.01);
      setLimb(l.sock, hip, kn, foot, side, 0.85, 1.0, LEG, 0.006);
      l.shoe.position.copy(foot).y -= 0.045; l.shoe.quaternion.setFromEuler(this.e.set(-(o.footPitch?.[key] ?? 0), -toe, 0, 'YXZ'));
    }
    if (this.prop) {
      const y = L(o.shaft).normalize(), xx = V().crossVectors(y, L(o.face)); if (xx.lengthSq() < 1e-4) xx.set(1, 0, 0); xx.normalize();
      this.prop.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, y, V().crossVectors(xx, y)));
      const d = this.arms[0].hand; this.prop.position.copy(palms.R).add(V(0, 0.05, 0).applyQuaternion(d.quaternion));
    }
  }
}
export const STAND = () => ({ pelvis: [0, 0.9, 0], lean: 0.12, side: 0, twist: 0, hands: { R: [0.24, 1.08, 0.36], L: [-0.24, 1.1, 0.34] }, feet: { R: [0.19, 0, 0.02], L: [-0.19, 0, 0.02] }, shaft: [-0.1, 0.8, 0.6], face: [0, -0.5, 0.8], look: [0, 0, 1], grip: { R: 0.95, L: 0.4 } });
