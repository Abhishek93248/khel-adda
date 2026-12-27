// A procedural human in a single skinned mesh: one draw call, bent by the graphics card.
// Local space: +x is the player's right, +y up, -z forward. Everything is posed with IK.
import * as THREE from 'three';
import { V, clamp, mix, smooth, canvasTexture, mergeStatic, Skin } from '/mesh.js';
export { V, canvasTexture };
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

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

const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
/* ---------- things in hand ---------- */
export function makeProp(kind, color) {
  if (!kind) return null;
  const g = new THREE.Group(); g.reach = 0;
  const add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  const std = (c, r = 0.45, metalness = 0) => new THREE.MeshLambertMaterial({ color: c });
  if (kind === 'badminton' || kind === 'tennis') {
    const t = kind === 'tennis', w = t ? 0.125 : 0.105, h = t ? 1.28 : 1.24, r = t ? 0.0115 : 0.006, mid = t ? 0.45 : 0.53;
    add(new THREE.CylinderGeometry(t ? 0.017 : 0.0135, t ? 0.02 : 0.0155, 0.2, 14), std('#22262b', 0.9), 0);
    if (t) for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), std(color, 0.3), 0.19); a.position.x = s * 0.032; a.rotation.z = -s * 0.32; }
    else add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.3, 6), std('#dfe6ea', 0.25, 0.4), 0.25);
    add(new THREE.TorusGeometry(w, r, 6, 28), std(color, 0.25, 0.15), mid).scale.y = h;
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
    const b = add(new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.009, bevelSegments: 1 }), std('#e3c08a', 0.55), 0.15); b.position.z = -0.013;
    const lab = add(new THREE.PlaneGeometry(0.085, 0.24), new THREE.MeshLambertMaterial({ map: canvasTexture(96, 256, (c, W, H) => { c.fillStyle = color; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '800 62px Bahnschrift, sans-serif'; c.save(); c.translate(W / 2, H / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GULLY', 0, 4, 230); c.restore(); }), side: THREE.DoubleSide }), 0.42); lab.position.z = 0.024;
    g.reach = 0.5;
  } else if (kind === 'gloves') g.reach = 0.05;
  return mergeStatic(g, { shadows: true });
}


/* ---------- skeleton ---------- */
export const SIZE = { hip: 0.94, thigh: 0.45, shin: 0.44, upper: 0.285, fore: 0.265 };
const PELVIS = 0.97, CHEST = 0.17, B = { pelvis: 0, chest: 1, head: 2, tail: 3, upper: [4, 5], fore: [6, 7], hand: [8, 9], finger: [10, 11], tip: [12, 13], thigh: [14, 15], shin: [16, 17], foot: [18, 19] }, BONES = 20;
const SHOULDER = [0.172, CHEST + 0.265], HIP = [0.09, -0.03], HEAD_Y = 0.688, HEAD_SCALE = 1.14;
const basis = (y, z) => { const Y = y.clone().normalize(), Z = z.clone().addScaledVector(Y, -z.dot(Y)).normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(Y, Z), Y, Z); };
/** Where each bone sits while the body is modelled: arms straight out, legs straight down. */
function bindPose(wide) {
  const m = Array.from({ length: BONES }, () => new THREE.Matrix4()), put = (i, x, y, z, r) => { if (r) m[i].copy(r); m[i].setPosition(x, y, z); };
  put(B.pelvis, 0, PELVIS, 0); put(B.chest, 0, PELVIS + CHEST, 0); put(B.head, 0, PELVIS + HEAD_Y, -0.012); put(B.tail, 0, PELVIS + HEAD_Y + 0.057, 0.105);
  [1, -1].forEach((s, k) => {
    const arm = basis(V(s, 0, 0), V(0, 0, 1)), hand = basis(V(s, 0, 0), V(0, 1, 0)), leg = basis(V(0, -1, 0), V(0, 0, -1)), sx = s * SHOULDER[0] * wide, y = PELVIS + SHOULDER[1], wrist = sx + s * (SIZE.upper + SIZE.fore);
    put(B.upper[k], sx, y, 0, arm); put(B.fore[k], sx + s * SIZE.upper, y, 0, arm); put(B.hand[k], wrist - s * 0.01, y, 0, hand); put(B.finger[k], wrist + s * 0.062, y, 0, hand); put(B.tip[k], wrist + s * 0.1, y, 0, hand);
    const hy = PELVIS + HIP[1]; put(B.thigh[k], s * HIP[0], hy, 0, leg); put(B.shin[k], s * HIP[0], hy - SIZE.thigh, 0, leg); put(B.foot[k], s * HIP[0], hy - SIZE.thigh - SIZE.shin, 0);
  });
  return m;
}

/* ---------- body shape ---------- */
const profile = (list, t) => { let i = 1; while (i < list.length - 1 && t > list[i][0]) i++; const a = list[i - 1], b = list[i], k = smooth(a[0], b[0], t); return a.slice(1).map((v, n) => mix(v, b[n + 1], k)); };
//            along  radius across, radius deep, shift towards the back
const ARM = [[0, 0.06, 0.062, 0], [0.12, 0.059, 0.063, 0], [0.28, 0.047, 0.054, -0.004], [0.44, 0.04, 0.043, 0], [0.5, 0.04, 0.041, 0.003], [0.6, 0.046, 0.043, 0], [0.76, 0.038, 0.035, 0], [0.92, 0.029, 0.024, 0], [1, 0.029, 0.022, 0]];
// The shoulder starts inside the chest and swells into the upper arm.
const SLEEVE = [[-0.3, 0.028, 0.034, 0], [-0.16, 0.05, 0.056, 0], [-0.02, 0.0625, 0.066, 0], [0.1, 0.0615, 0.066, 0], ...ARM.slice(2)];
const LEG = [[0, 0.094, 0.1, 0.006], [0.2, 0.084, 0.09, 0], [0.4, 0.061, 0.066, -0.004], [0.5, 0.055, 0.06, -0.006], [0.58, 0.05, 0.054, 0.004], [0.68, 0.057, 0.062, 0.014], [0.82, 0.042, 0.045, 0.008], [0.93, 0.034, 0.037, 0.002], [1, 0.036, 0.04, 0]];
//             height   half-width  half-depth
const BODY = [[-0.09, 0.165, 0.124], [0, 0.166, 0.122], [0.12, 0.146, 0.107], [0.22, 0.157, 0.112], [0.34, 0.186, 0.126], [0.43, 0.193, 0.115], [0.485, 0.16, 0.09], [0.53, 0.098, 0.073], [0.565, 0.06, 0.058]];

const bodies = new Map();
function buildBody(look, detail, bare, pads) {
  const id = [LOOKS.indexOf(look), detail, bare].join(); if (bodies.has(id)) return bodies.get(id);
  const sk = new Skin(), n = v => Math.max(5, Math.round(v * detail)), wide = look.female ? 0.9 : 1, thin = look.female ? 0.92 : 1, bind = bindPose(wide), white = [1, 1, 1], skin = rgb(look.skin), sleeveless = bare > 0;
  // The jersey keeps u around the body and v up it, in the top half of the texture.
  const torso = (y0, y1, rows, grow, colour, uv, w = null) => sk.grid(rows, n(28) + 1, (i, j) => {
    const cols = n(28), y = mix(y0, y1, i / (rows - 1)), a = j / cols * Math.PI * 2, [rx, rz] = profile(BODY, y), g = grow(y), c = Math.cos(a), s = Math.sin(a); // s > 0 is the front
    const flat = 1 / Math.pow(Math.abs(c) ** 2.5 + Math.abs(s) ** 2.5, 1 / 2.5), chest = smooth(0.2, 0.33, y) * smooth(0.47, 0.38, y);
    let d = 0; const x = c * flat;
    if (s > 0) { d += chest * (look.female ? 0.034 : 0.014) * (bump(x, 0, 0.45, 0, 0.3, 1) + bump(x, 0, -0.45, 0, 0.3, 1)); d -= 0.007 * bump(x, y, 0, 0.13, 0.14, 0.12); } // chest, belly line
    else { d += 0.011 * smooth(0.25, 0.36, y) * smooth(0.5, 0.4, y) * (bump(x, 0, 0.5, 0, 0.25, 1) + bump(x, 0, -0.5, 0, 0.25, 1)) - 0.009 * bump(x, 0, 0, 0, 0.14, 1) * smooth(0.0, 0.2, y); d += 0.022 * smooth(0.05, -0.05, y) * (bump(x, 0, 0.5, 0, 0.35, 1) + bump(x, 0, -0.5, 0, 0.35, 1)); }
    const k = smooth(0, 0.34, y), arm = smooth(0.13, 0.19, Math.abs(c) * rx) * smooth(0.33, 0.43, y) * 0.35, ao = 1 - 0.28 * smooth(0.55, 1, Math.abs(c)) * smooth(0.22, 0.34, y) * smooth(0.44, 0.38, y);
    return { p: [x * (rx * wide + g), PELVIS + y, -(s * flat * (rz * (look.female ? 0.95 : 1) + g + d))], uv: uv ? [j / cols, 0.5 + 0.5 * clamp((y + 0.05) / 0.58, 0.01, 0.99)] : undefined, c: colour.map(q => q * ao), w: w ?? [[B.pelvis, 1 - k], [B.chest, k * (1 - arm)], [B.upper[c > 0 ? 0 : 1], arm * k]] };
  });
  const shorts = [1.0, 1.0, 1.0].map((_, i) => rgb('#1d2733')[i]);
  if (bare === 2) torso(-0.03, 0.565, n(20), () => 0, skin, false); else torso(-0.05, 0.53, n(20), y => y < 0.15 ? 0.013 + 0.022 * smooth(0.13, -0.05, y) : y > 0.5 ? 0.004 : 0.012, white, true);
  torso(-0.115, bare === 2 ? 0.075 : 0.05, n(8), () => 0.013, shorts, false, null);
  // neck, blending into the head
  sk.grid(n(6), n(14) + 1, (i, j) => { const cols = n(14), k = i / (n(6) - 1), a = j / cols * Math.PI * 2, r = mix(0.07, 0.054, smooth(0, 0.6, k)) * (look.female ? 0.84 : 1); return { p: [Math.cos(a) * r * 1.04, PELVIS + mix(0.475, 0.655, k), Math.sin(a) * r - 0.008 * k + 0.004], c: skin.map(q => q * mix(0.74, 0.9, 1 - k)), w: [[B.chest, 1 - smooth(0.2, 0.9, k)], [B.head, smooth(0.2, 0.9, k)]] }; });
  // Limbs. t runs 0 to 1 from the shoulder or hip, 0.5 is the elbow or knee.
  const limb = (k, leg, t0, t1, rows, cols, list, grow, colour, cap = false, hem = 0) => {
    const s = k ? -1 : 1, len = leg ? [SIZE.thigh, SIZE.shin] : [SIZE.upper, SIZE.fore], [a, b] = leg ? [B.thigh[k], B.shin[k]] : [B.upper[k], B.fore[k]], M = bind[a], end = leg ? B.foot[k] : B.hand[k];
    sk.grid(rows, cols + 1, (i, j) => {
      const t = mix(t0, t1, i / (rows - 1)), ang = j / cols * Math.PI * 2, [ra, rd, back] = profile(list, t), c = Math.cos(ang), d = Math.sin(ang), end01 = i / (rows - 1);
      let g = grow + hem * end01 * (1 + 0.35 * Math.sin(ang * 5 + k)), q = cap && i < 3 ? [0.3, 0.8, 0.97][i] : 1; // rounded shoulder
      const y = t < 0.5 ? t * 2 * len[0] : len[0] + (t * 2 - 1) * len[1], h = smooth(0.41, 0.59, t), root = leg ? 0.65 * (1 - smooth(0, 0.17, t)) : 1 - smooth(-0.13, 0.13, t), last = 0.35 * smooth(0.86, 1, t);
      const ao = leg ? 1 - 0.2 * smooth(0.12, 0, t) : 1 - 0.22 * bump(t, 0, sleeveless ? 0.03 : 0.33, 0, 0.05, 1);
      return { p: [c * (ra * thin + g) * q, y, d * (rd * thin + g) * q - back * (leg ? 1 : -1)], c: colour.map(x => x * ao), w: [[a, (1 - h) * (1 - root)], [b, h * (1 - last)], [leg ? B.pelvis : B.chest, root], [end, last]] };
    }, M);
  };
  const sleeve = [2, 2, 2]; // replaced by the kit colour below
  for (const k of [0, 1]) {
    limb(k, false, sleeveless ? -0.3 : 0, 1, n(22), n(12), sleeveless ? SLEEVE : ARM, 0, skin, !sleeveless);
    if (!sleeveless) limb(k, false, -0.3, 0.31, n(13), n(16), SLEEVE, 0.012, sleeve, false, 0.006);
    limb(k, true, 0.03, 1, n(20), n(14), LEG, 0, skin);
    limb(k, true, 0, bare === 2 ? 0.4 : 0.35, n(8), n(16), [[0, 0.094, 0.1, 0.006], [0.36, 0.088, 0.094, 0]], 0.012, shorts, false, 0.012);
    limb(k, true, 0.84, 1, 5, n(12), LEG, 0.006, rgb('#f0f0ea'));
    // hand: palm, fingers in two joints, thumb
    const s = k ? -1 : 1, H = bind[B.hand[k]], at = (M, x, y, z, rz = 0) => M.clone().multiply(new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z)), f = detail < 0.8 ? 6 : 8;
    sk.ball(f, f + 1, [0.034, 0.046, 0.0175], skin, [[B.hand[k], 1]], at(H, 0, 0.042, 0));
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.0168, l = [0.9, 1, 0.98, 0.82][i]; sk.ball(5, 6, [0.0092, 0.026 * l, 0.0092], skin, [[B.finger[k], 1]], at(H, x, 0.09, 0)); sk.ball(5, 6, [0.0082, 0.022 * l, 0.0082], skin.map(q => q * 0.96), [[B.tip[k], 1]], at(H, x, 0.125 * (0.9 + l * 0.1), 0)); }
    sk.ball(5, 6, [0.011, 0.03, 0.011], skin, [[B.hand[k], 1]], at(H, -s * 0.036, 0.05, -0.012, s * 0.6));
    // shoe with a coloured sole and tongue
    const F = bind[B.foot[k]].clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.045, 0)), shoe = (gx, gy, gz, oy, colour) => sk.grid(n(9), n(16) + 1, (i, j) => { const a = i / (n(9) - 1) * Math.PI, b = j / n(16) * Math.PI * 2; let x = Math.sin(a) * Math.cos(b), y = Math.cos(a), z = Math.sin(a) * Math.sin(b); const toe = smooth(0.2, -1, z); y = y > 0 ? y * mix(0.085, 0.042, toe) : Math.max(y * 0.05, -0.028); return { p: [x * mix(0.041, 0.05, toe) * gx, y * gy + oy, (z * 0.142 - 0.05) * gz], c: colour, w: [[B.foot[k], 1]] }; }, F);
    shoe(1, 1, 1, 0, rgb('#f3f4f1')); shoe(1.06, 0.4, 1.04, -0.02, sleeve);
  }
  // Head: only the front half of the skull shows the painted face.
  const HM = new THREE.Matrix4().makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE).setPosition(0, PELVIS + HEAD_Y, -0.012), hw = [[B.head, 1]], cols = n(36), rows = n(30);
  const sphere = (rows, cols, fn, colour, w = hw, uv = false) => sk.grid(rows, cols + 2, (i, j) => { // one doubled column at the back, where the texture ends
    const jj = j > cols / 2 ? j - 1 : j, b = jj / cols * Math.PI * 2 + Math.PI / 2, a = i / (rows - 1) * Math.PI, x = Math.sin(a) * Math.cos(b), y = Math.cos(a), z = -Math.sin(a) * Math.sin(b);
    const turn = Math.atan2(x, -z) / Math.PI; return { p: fn(x, y, z), uv: uv ? [0.25 + clamp(turn, -0.49, 0.49) * 0.5, 0.5 - 0.5 * clamp(i / (rows - 1), 0.01, 0.99)] : undefined, c: colour(x, y, z), w }; }, HM);
  sphere(rows, cols, (x, y, z) => sculpt(x, y, z, look), (x, y, z) => white.map(() => 1 - 0.25 * smooth(-0.55, -0.95, y)), hw, true);
  const at = (x, y, z, r = 0, e = null) => HM.clone().multiply((e ? new THREE.Matrix4().makeRotationFromEuler(e) : new THREE.Matrix4().makeRotationX(r)).setPosition(x, y, z));
  const hair = rgb(look.style === 'turban' ? look.cloth : look.hair), beard = rgb(look.style === 'bald' ? '#77706a' : look.hair, 0.9);
  for (const s of [-1, 1]) {
    const ex = s * 0.029, ey = 0.008, ez = -0.0735;
    sk.grid(9, 11, (i, j) => { const a = i / 8 * 1.5, b = j / 10 * Math.PI * 2, r = 0.0146, c = i < 2 ? [0.006, 0.005, 0.004] : i < 4 ? rgb('#4a2a18') : [0.9, 0.88, 0.85]; return { p: [Math.sin(a) * Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r, -Math.cos(a) * r], c, w: hw }; }, at(ex, ey, ez));
    sk.grid(6, 13, (i, j) => { const a = i / 5 * 1.2, b = j / 12 * Math.PI * 2, r = 0.0158; return { p: [Math.sin(a) * Math.cos(b) * r, Math.cos(a) * r, Math.sin(a) * Math.sin(b) * r], c: rgb(look.skin, look.female ? 0.5 : 0.78), w: hw }; }, at(ex, ey, ez, -0.3));
    sk.ball(7, 9, [0.0085, 0.025, 0.016], skin.map(q => q * 0.92), hw, at(s * 0.079, -0.004, 0.008));
    if (look.moustache) sk.ball(6, 8, [0.0195, 0.0075, 0.0075], beard, hw, at(s * 0.0145, -0.043, -0.0945, 0, new THREE.Euler(0, s * -0.4, s * -0.28)));
  }
  const shell = (line, thick, tex = 0, colour = hair, rn = 24) => sphere(n(rn), n(32), (x, y, z) => { const [a, b, c] = sculpt(x, y, z, look), k = line(x, y, z), w = tex ? (Math.sin(x * 31 + z * 17) * Math.sin(y * 29 + x * 13) + Math.sin(z * 37 + y * 11)) * tex : 0, m = k > 0 ? 1 + Math.min(1, k * 5) * (thick(x, y, z) + w) : 0.93; return [a * m, b * m, c * m]; }, (x, y, z) => colour.map(q => q * (0.85 + 0.3 * Math.abs(Math.sin(Math.atan2(x, z) * 17 + y * 3)) + 0.15 * y)));
  const cut = (x, y, z) => y - (z < -0.35 ? 0.52 + Math.abs(x) * -0.12 : z < 0.25 ? mix(-0.05, 0.42, smooth(0.25, -0.35, z)) : -0.42);
  if (look.style === 'short') shell(cut, () => 0.055, 0.004);
  if (look.style === 'quiff') shell(cut, (x, y, z) => 0.06 + 0.2 * smooth(0.2, -0.6, z) * smooth(0.45, 0.95, y), 0.012);
  if (look.style === 'curly') shell(cut, () => 0.16, 0.035);
  if (look.style === 'ponytail' || look.style === 'bun') { shell(cut, () => 0.065, 0.004); if (look.style === 'bun') sk.ball(9, 12, [0.042, 0.04, 0.042], hair, hw, at(0, 0.075, 0.1)); else { sk.ball(9, 9, [0.029, 0.125, 0.03], hair, [[B.tail, 1]], at(0, -0.08, 0.128)); sk.ball(5, 8, [0.024, 0.012, 0.024], rgb('#f04a7a'), hw, at(0, 0.055, 0.105)); } }
  if (look.style === 'bald') shell((x, y, z) => z > -0.1 ? 0.2 - Math.abs(y - 0.02) : -1, () => 0.035, 0.004);
  if (look.style === 'turban') shell((x, y, z) => y - (z < 0 ? 0.36 - Math.abs(x) * 0.25 : 0.05), (x, y) => 0.24 + 0.05 * Math.sin(y * 34 + Math.abs(x) * 12), 0, hair, 34);
  if (look.beard) shell((x, y, z) => z < 0.12 && y < -0.3 + Math.abs(x) * 0.42 && !(Math.abs(x) < 0.26 && y > -0.6 && y < -0.38 && z < 0) ? 1 : -1, (x, y) => 0.05 + (y < -0.7 ? 0.03 : 0), 0.006, beard, 28);
  const kit = []; for (let i = 0; i < sk.col.length; i += 3) if (sk.col[i] >= 1.3) kit.push(i, sk.col[i] / 2);
  const out = { geometry: sk.geometry(), kit, bind, inverse: bind.map(m => m.clone().invert()), wide }; bodies.set(id, out); return out;
}

function paint(look, { color, trim, number, name, size }) {
  return canvasTexture(size, size, c => {
    c.scale(size / 1024, size / 1024); c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 1024);
    { const W = 1024, H = 512; // jersey: front is at a quarter of the width, back at three quarters
      c.fillStyle = color; c.fillRect(0, 0, W, H);
      c.fillStyle = trim; c.globalAlpha = 0.9; for (const u of [0, 0.5, 1]) { c.beginPath(); c.moveTo(u * W - 26, H); c.quadraticCurveTo(u * W - 6, H * 0.6, u * W - 12, H * 0.2); c.lineTo(u * W + 12, H * 0.2); c.quadraticCurveTo(u * W + 6, H * 0.6, u * W + 26, H); c.fill(); }
      c.globalAlpha = 0.13; for (let i = 0; i < 7; i++) c.fillRect(0, H * (0.46 + i * 0.055), W, 9 - i); c.globalAlpha = 1;
      c.fillRect(0, 0, W, 15); // collar
      c.beginPath(); c.moveTo(W * 0.25 - 60, 0); c.lineTo(W * 0.25, 62); c.lineTo(W * 0.25 + 60, 0); c.fill(); c.fillStyle = look.skin; c.beginPath(); c.moveTo(W * 0.25 - 44, 0); c.lineTo(W * 0.25, 44); c.lineTo(W * 0.25 + 44, 0); c.fill();
      c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = (i * 197) % W, y = H * (0.3 + (i * 71 % 60) / 100), l = 40 + i * 31 % 70, s = i % 2 ? 1 : -1; const g = c.createLinearGradient(x, y - 9, x, y + 9); g.addColorStop(0, '#0000'); g.addColorStop(0.5, i % 3 ? '#0000001c' : '#ffffff1a'); g.addColorStop(1, '#0000'); c.strokeStyle = g; c.lineWidth = 15; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5 * s, y + 9, x + l * s, y - 7); c.stroke(); } // cloth folds
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffffff18'); g.addColorStop(0.4, '#0000'); g.addColorStop(1, '#0003'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = trim; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 200px Bahnschrift, "Arial Narrow", sans-serif'; c.fillText(number, W * 0.75, H * 0.6);
      c.font = '700 46px Bahnschrift, sans-serif'; c.fillText(name.toUpperCase().slice(0, 12), W * 0.75, H * 0.33, 210);
      c.font = '800 40px Bahnschrift, sans-serif'; c.fillText('KHEL ADDA', W * 0.25, H * 0.42, 190); c.font = '800 84px Bahnschrift, sans-serif'; c.fillText(number, W * 0.25, H * 0.62); }
    c.translate(0, 512); { const W = 512, H = 512; c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); // face
      c.fillStyle = look.skin; c.fillRect(0, 0, W, H);
      const at = (x, y) => [W * (0.5 + x * 0.33), H * (0.5 - Math.asin(clamp(y, -1, 1)) / Math.PI)];
      const blob = (x, y, rx, ry, colour, a) => { const [cx, cy] = at(x, y); c.save(); c.translate(cx, cy); c.scale(rx, ry); const r = c.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, colour); r.addColorStop(1, colour + '00'); c.globalAlpha = a; c.fillStyle = r; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
      const dark = shade(look.skin, 0.4), light = '#ffe2c4';
      blob(0, 0.55, 120, 40, light, 0.14); blob(0, -0.05, 9, 40, light, 0.3); blob(0, -0.16, 13, 11, light, 0.3);
      for (const s of [-1, 1]) { blob(s * 0.52, -0.2, 60, 42, '#b5503a', 0.3); blob(s * 0.46, -0.02, 34, 14, light, 0.14); blob(s * 0.36, 0.06, 44, 28, dark, 0.6); blob(s * 0.13, 0.02, 12, 40, dark, 0.32); blob(s * 0.62, -0.5, 46, 60, dark, 0.3); blob(s * 0.2, -0.33, 13, 24, dark, 0.22); blob(s * 0.09, -0.27, 8, 6, '#2a1009', 0.75); }
      blob(0, -0.33, 30, 9, dark, 0.35); blob(0, -0.61, 26, 8, dark, 0.4);
      if (look.stubble) { for (const x of [-0.6, -0.35, 0, 0.35, 0.6]) blob(x, -0.68, 62, 46, look.hair, look.stubble); blob(0, -0.35, 44, 13, look.hair, look.stubble); }
      const [lx, ly] = at(0, -0.485); c.fillStyle = look.female ? '#b0453f' : shade(look.skin, 0.62); c.beginPath(); c.moveTo(lx - 34, ly); c.quadraticCurveTo(lx - 14, ly - 13, lx, ly - 8); c.quadraticCurveTo(lx + 14, ly - 13, lx + 34, ly); c.quadraticCurveTo(lx, ly + 19, lx - 34, ly); c.fill(); blob(0, -0.53, 16, 5, '#ffd9cc', 0.35);
      c.strokeStyle = '#3a120d'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(lx - 35, ly - 2); c.quadraticCurveTo(lx, ly + 6, lx + 35, ly - 2); c.stroke();
      c.strokeStyle = look.style === 'bald' ? '#6d6660' : look.hair; for (const s of [-1, 1]) { const [bx, by] = at(s * 0.36, 0.25); c.lineWidth = look.female ? 5 : 9; c.beginPath(); c.moveTo(bx - s * 30, by + 4); c.quadraticCurveTo(bx + s * 4, by - 10, bx + s * 32, by + 5); c.stroke(); }
      if (look.female) { const [bx, by] = at(0, 0.36); c.fillStyle = '#b3202c'; c.beginPath(); c.arc(bx, by, 4.5, 0, 7); c.fill(); }
      c.restore(); }
  });
}
function bodyMaterial(map) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  // A soft light around the outline lifts the player off the background.
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = 1.0 - max(0.0, dot(normalize(normal), normalize(vViewPosition))); outgoingLight += (diffuseColor.rgb * 0.75 + 0.12) * rim * rim * rim * 0.9;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'body'; return m;
}

/* Scratch vectors, reused so that posing creates no garbage. */
const pool = Array.from({ length: 160 }, () => V()); let next = 0;
const tv = (x = 0, y = 0, z = 0) => pool[next = (next + 1) % 160].set(x, y, z);
const L = a => tv(a[0], a[1], -a[2]);
const M4 = new THREE.Matrix4(), E = new THREE.Euler(), QH = new THREE.Quaternion(), QF = new THREE.Quaternion(), ONE = V(1, 1, 1), XAXIS = V(1, 0, 0);

export class Human {
  constructor({ look, color, trim = '#ffffff', number = 7, name = '', prop = null, sleeveless = false, bare = false, detail = 1 }) {
    this.look = look; this.root = new THREE.Group(); this.female = !!look.female;
    const body = this.body = buildBody(look, detail, bare && !look.female ? 2 : sleeveless || bare ? 1 : 0), g = body.geometry.clone(), kit = rgb(color), col = g.attributes.color.array;
    for (let i = 0; i < body.kit.length; i += 2) for (let k = 0; k < 3; k++) col[body.kit[i] + k] = kit[k] * body.kit[i + 1];
    this.bones = Array.from({ length: BONES }, () => new THREE.Bone()); for (const b of this.bones) this.root.add(b);
    this.mesh = new THREE.SkinnedMesh(g, bodyMaterial(paint(look, { color, trim, number, name, size: detail < 0.8 ? 256 : 1024 })));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh);
    this.mesh.bind(new THREE.Skeleton(this.bones, body.inverse), new THREE.Matrix4());
    this.bind = body.bind; this.color = color; this.extra = {};
    this.prop = makeProp(prop, color); if (this.prop) this.root.add(this.prop);
    this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.palm = V();
  }
  /** Things worn: helmet, pads, boxing gloves, keeper gloves. */
  wear(list) {
    for (const k of Object.keys(this.extra)) for (const o of this.extra[k]) o.visible = list.includes(k);
    for (const k of list) if (!this.extra[k]) this.extra[k] = makeWear(k, this);
  }
  frame(i, pos, y, z) { // place a limb bone: y along it, z towards the side it bends to
    const b = this.bones[i], Y = tv().copy(y).normalize(), Z = tv().copy(z).addScaledVector(Y, -z.dot(Y)).normalize(); b.position.copy(pos); b.quaternion.setFromRotationMatrix(M4.makeBasis(tv().crossVectors(Y, Z), Y, Z));
  }
  /** Middle joint of a two-bone limb from a to b, and the direction it sticks out. */
  joint(a, b, l1, l2, hint, out) {
    const d = tv().copy(b).sub(a), max = (l1 + l2) * 0.998; let l = d.length();
    if (l > max) { b.copy(a).addScaledVector(d, max / l); d.copy(b).sub(a); l = max; }
    l = Math.max(l, 0.09); d.divideScalar(l);
    const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    out.copy(hint).addScaledVector(d, -hint.dot(d)); if (out.lengthSq() < 1e-5) out.set(0, 0, 1).addScaledVector(d, -d.z); out.normalize();
    return tv().copy(a).addScaledVector(d, x).addScaledVector(out, h);
  }
  /**
   * Pose: pelvis [r,u,f], lean, side, twist (radians), hands {R,L}, feet {R,L} as [r,u,f], footPitch {R,L},
   * shaft and face [r,u,f] for whatever is held, look [r,u,f], grip 0-1. Player space: right, up, forward.
   */
  pose(o) {
    const b = this.bones, P = L(o.pelvis), qp = this.q.setFromEuler(E.set(-o.lean * 0.35, -o.twist * 0.3, -o.side * 0.5, 'YXZ')), qc = this.q2.setFromEuler(E.set(-o.lean, -o.twist, -o.side, 'YXZ')), wide = this.body.wide;
    b[B.pelvis].position.copy(P); b[B.pelvis].quaternion.copy(qp);
    const chest = tv(0, CHEST, 0).applyQuaternion(qp).add(P); b[B.chest].position.copy(chest); b[B.chest].quaternion.copy(qc);
    const look = L(o.look).normalize(); QH.setFromEuler(E.set(clamp(Math.asin(clamp(look.y, -1, 1)), -0.7, 0.75), clamp(Math.atan2(-look.x, -look.z), -1.2, 1.2), -o.side * 0.3, 'YXZ'));
    const head = tv(0, 0.415, 0).applyQuaternion(qc).add(chest).add(tv(0, HEAD_Y - CHEST - 0.415, -0.012).applyQuaternion(QH)); b[B.head].position.copy(head); b[B.head].quaternion.copy(QH);
    b[B.tail].position.copy(tv(0, 0.057, 0.117).applyQuaternion(QH)).add(head); b[B.tail].quaternion.copy(QH).multiply(QF.setFromAxisAngle(XAXIS, -clamp(0.22 + (o.speed ?? 0) * 0.12 + look.y * 0.8, 0.06, 1.3)));
    for (let k = 0; k < 2; k++) {
      const s = k ? -1 : 1, key = k ? 'L' : 'R', sh = tv(s * SHOULDER[0] * wide, 0.265, 0).applyQuaternion(qc).add(chest), h = L(o.hands[key]);
      const far = h.distanceTo(sh) - 0.5; if (far > 0) sh.addScaledVector(tv().copy(h).sub(sh).normalize(), Math.min(0.09, far)); // reaching drags the shoulder along
      if (h.y > sh.y) sh.y += Math.min(0.035, (h.y - sh.y) * 0.08);
      const up = smooth(-0.05, 0.25, h.y - sh.y), hint = tv(s * mix(0.75, 1, up), mix(-0.75, -0.15, up), mix(0.35, 0.25, up)).applyQuaternion(qc); if (o.elbow?.[key]) hint.copy(L(o.elbow[key]));
      const out = tv(), el = this.joint(sh, h, SIZE.upper, SIZE.fore, hint, out), dir = tv().copy(h).sub(el).normalize();
      this.frame(B.upper[k], sh, tv().copy(el).sub(sh), out); this.frame(B.fore[k], el, dir, out);
      const back = tv(s, 0.2, 0).applyQuaternion(qc); if (Math.abs(back.dot(dir)) > 0.95) back.set(0, 1, 0);
      const hb = b[B.hand[k]]; this.frame(B.hand[k], tv().copy(h).addScaledVector(dir, -0.01), dir, back);
      const curl = o.grip?.[key] ?? 0.45, f = b[B.finger[k]], t = b[B.tip[k]];
      f.position.copy(tv(0, 0.072, 0).applyQuaternion(hb.quaternion)).add(hb.position); f.quaternion.copy(hb.quaternion).multiply(QF.setFromAxisAngle(XAXIS, -curl * 1.6));
      t.position.copy(tv(0, 0.038, 0).applyQuaternion(f.quaternion)).add(f.position); t.quaternion.copy(f.quaternion).multiply(QF.setFromAxisAngle(XAXIS, -curl * 1.7));
      if (!k) this.palm.copy(tv(0, 0.05, 0).applyQuaternion(hb.quaternion)).add(h);
      const hip = tv(s * HIP[0], HIP[1], 0).applyQuaternion(qp).add(P), foot = L(o.feet[key]); foot.y += 0.075;
      const toe = o.toes?.[key] ?? s * 0.16, kn = this.joint(hip, foot, SIZE.thigh, SIZE.shin, tv(Math.sin(toe) * 1.2 + s * 0.08, 0.05, -1), out);
      this.frame(B.thigh[k], hip, tv().copy(kn).sub(hip), out); this.frame(B.shin[k], kn, tv().copy(foot).sub(kn), out);
      b[B.foot[k]].position.copy(foot); b[B.foot[k]].quaternion.setFromEuler(E.set(-(o.footPitch?.[key] ?? 0), -toe, 0, 'YXZ'));
    }
    if (this.prop) {
      const y = L(o.shaft).normalize(), xx = tv().crossVectors(y, L(o.face)); if (xx.lengthSq() < 1e-4) xx.set(1, 0, 0); xx.normalize();
      this.prop.quaternion.setFromRotationMatrix(M4.makeBasis(xx, y, tv().crossVectors(xx, y))); this.prop.position.copy(this.palm);
    }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.map.dispose(); /* the material stays, or its shader would be rebuilt for the next match */ this.mesh.skeleton.dispose(); }
}

function makeWear(kind, human) {
  const lam = c => new THREE.MeshLambertMaterial({ color: c }), put = (bone, build) => { const g = new THREE.Group(); build((geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, lam(c)); m.position.set(x, y, z); g.add(m); return m; }); mergeStatic(g, { shadows: true }); human.bones[bone].add(g); return g; }, ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  if (kind === 'helmet') return [put(B.head, add => { const s = add(new THREE.SphereGeometry(0.128, 20, 12, 0, 7, 0, 1.62), human.color, 0, 0.035, 0.004); s.scale.set(0.93, 1.05, 1.08); const p = add(new THREE.CylinderGeometry(0.1, 0.11, 0.012, 18, 1, false, Math.PI / 2, Math.PI), human.color, 0, 0.045, -0.075); p.scale.z = 0.8; for (let i = 0; i < 4; i++) { const b = add(new THREE.TorusGeometry(0.1, 0.0035, 5, 16, Math.PI), '#cfd6da', 0, -0.012 - i * 0.026, -0.03); b.rotation.x = -Math.PI / 2; } })];
  if (kind === 'pads') return [0, 1].map(k => put(B.shin[k], add => { for (let i = -2; i <= 2; i++) { const b = add(new THREE.CapsuleGeometry(0.021, 0.36, 3, 8), '#f4f4ef', i * 0.031, 0.2, 0.052 - Math.abs(i) * 0.012); b.castShadow = true; } add(ball(0.066), '#f4f4ef', 0, -0.01, 0.034).scale.set(1.15, 1.1, 0.8); for (const y of [0.1, 0.27]) add(new THREE.CylinderGeometry(0.066, 0.062, 0.025, 14), human.color, 0, y, 0.004); }));
  const box = kind === 'boxing'; return [0, 1].map(k => put(B.hand[k], add => { const c = box ? '#c8201f' : '#f2f3ee', r = box ? 0.072 : 0.052; add(ball(r), c, 0, 0.062, 0).scale.set(0.95, 1.12, box ? 0.92 : 0.55); add(ball(r * 0.5), c, (k ? 1 : -1) * r * 0.75, 0.035, -0.012).scale.set(0.8, 1.25, 0.8); add(new THREE.CylinderGeometry(0.046, 0.041, 0.075, 14), box ? '#f4f4ef' : human.color, 0, -0.03, 0); if (!box) for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.013, 0.045, 3, 6), c, (i - 1.5) * 0.025, 0.125, 0); }));
}
export const STAND = () => ({ pelvis: [0, 0.9, 0], lean: 0.12, side: 0, twist: 0, hands: { R: [0.24, 1.08, 0.36], L: [-0.24, 1.1, 0.34] }, feet: { R: [0.19, 0, 0.02], L: [-0.19, 0, 0.02] }, shaft: [-0.1, 0.8, 0.6], face: [0, -0.5, 0.8], look: [0, 0, 1], grip: { R: 0.95, L: 0.4 } });
