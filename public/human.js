// The players: real scanned people (Microsoft Rocketbox, MIT licence) moved by our own 20-bone skeleton, wearing the team's colours.
import * as THREE from 'three';
import { V, canvasTexture, clamp, mix, mergeStatic, smooth } from '/mesh.js';
export { V, canvasTexture };

/** Who you can be. back/front: where the name, number and club name go on the shirt's picture (across, down). */
export const LOOKS = [
  { id: 'ravi', back: [0.2, 0.335], front: 0.6 }, { id: 'asha', female: true, back: [0.13, 0.235], front: 0.5 },
  { id: 'imran', back: [0.17, 0.335], front: 0.62 }, { id: 'chitra', female: true, back: [0.13, 0.225], front: 0.68 },
  { id: 'dev', back: [0.19, 0.29], front: 0.62 }, { id: 'meera', female: true, back: [0.12, 0.22], front: 0 },
  { id: 'bala', back: [0.18, 0.33], front: 0 }, { id: 'zoya', female: true, back: [0.11, 0.19], front: 0.68 },
];

/* ---------- loading ---------- */
const BONES = 20, B = { pelvis: 0, chest: 1, head: 2, tail: 3, upper: [4, 5], fore: [6, 7], hand: [8, 9], finger: [10, 11], tip: [12, 13], thigh: [14, 15], shin: [16, 17], foot: [18, 19] };
/** Used until a person has arrived, and when one cannot be fetched. */
const DIM = { hip: [0.088, -0.03], shoulder: [0.2, 0.3, 0.03], chest: [0.17, 0.007], neck: [0.39, 0.03], head: [0.067, -0.018], upper: 0.27, fore: 0.255, thigh: 0.41, shin: 0.398, ankle: 0.1, finger: 0.095, tip: 0.04 };
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const people = new Map();
/** Fetches a person once. The body, its colours, its folds and the shape of the shirt. */
export function person(look) {
  if (people.has(look.id)) return people.get(look.id).ready;
  const p = { ready: null, done: null }, base = `/people/${look.id}`; people.set(look.id, p);
  p.ready = Promise.all([fetch(base + '.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), picture(base + '.webp'), picture(base + '-folds.webp'), picture(base + '-shirt.webp')]).then(([buf, skin, folds, shirt]) => {
    const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 0, 12000))), g = new THREE.BufferGeometry(), n = h.verts; let at = 12000;
    const take = (T, count) => { const a = new T(buf, at, count); at += a.byteLength; return a; }, pos = take(Int16Array, n * 4), nor = take(Int8Array, n * 4), uv = take(Uint16Array, n * 2), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4), index = take(Uint16Array, h.index), real = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) real[i * 3 + k] = pos[i * 4 + k] / 8000;
    g.setAttribute('position', new THREE.BufferAttribute(real, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1));
    const f = new THREE.Texture(folds); f.flipY = false; f.anisotropy = 4; f.needsUpdate = true;
    return p.done = { geometry: g, dim: h.dim, inverse: h.bind.map(e => new THREE.Matrix4().fromArray(e).invert()), skin, shirt, folds: f };
  }).catch(e => { people.delete(look.id); throw e; });
  return p.ready;
}
export const loaded = look => !!people.get(look.id)?.done;
/** Fetches everybody in the background, one after the other, so a match never waits. */
export async function everybody() { for (const l of LOOKS) await person(l).catch(() => {}); }

/** This player's picture: skin, hair and trousers as they are, and a shirt in the team's colour with name and number. */
function dress(who, look, { color, trim, number, name, size }) {
  const print = document.createElement('canvas'); print.width = print.height = 512; const p = print.getContext('2d');
  p.fillStyle = color; p.fillRect(0, 0, 512, 512); p.textAlign = 'center'; p.textBaseline = 'middle';
  p.fillStyle = trim; p.globalAlpha = 0.9; for (const x of [0.345, 0.655]) p.fillRect(x * 512 - 3, 0, 6, 512); p.globalAlpha = 1;
  const write = (text, y, font, wide, turn) => { p.save(); p.translate(256, y * 512); if (turn) p.rotate(Math.PI); p.font = font; p.fillText(text, 0, 0, wide); p.restore(); };
  write(String(number), look.back[0], '800 82px Bahnschrift, "Arial Narrow", sans-serif', 110, true); write(name.toUpperCase().slice(0, 12), look.back[1], '700 25px Bahnschrift, "Arial Narrow", sans-serif', 105, true);
  if (look.front) write('KHEL ADDA', look.front, '800 20px Bahnschrift, "Arial Narrow", sans-serif', 92);
  p.globalCompositeOperation = 'destination-in'; p.drawImage(who.shirt, 0, 0, 512, 512);
  const t = canvasTexture(1536 * size, 1024 * size, (c, W, H) => { c.drawImage(who.skin, 0, 0, W, H); c.globalCompositeOperation = 'multiply'; c.drawImage(print, 0, 0, W * 2 / 3, H); });
  t.flipY = false; return t;
}
function bodyMaterial(map, folds) {
  const m = new THREE.MeshLambertMaterial({ map, normalMap: folds, normalScale: new THREE.Vector2(1.5, 1.5), side: THREE.DoubleSide, alphaTest: 0.35 });
  // Skin and cloth: light wraps softly round the edges, and a cool sky light picks the player out from the background.
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec2 crease = texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0; float below = 0.5 - 0.5 * dot(normal, viewMatrix[1].xyz); // folds and undersides sit in their own shade
  diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.08)) * (1.0 - min(0.5, dot(crease, crease) * 1.5)) * (1.0 - 0.3 * below * below);`)
    .replace('#include <opaque_fragment>', `vec3 seen = normalize(vViewPosition); float rim = 1.0 - max(0.0, dot(normalize(normal), seen)), skin = smoothstep(0.08, 0.3, diffuseColor.r - diffuseColor.b) * smoothstep(0.02, 0.12, diffuseColor.g - diffuseColor.b * 0.9);
  outgoingLight += diffuseColor.rgb * (0.03 + rim * rim * 0.16) + vec3(0.02, 0.025, 0.03) * rim * rim * rim;
  #if NUM_DIR_LIGHTS > 0
    vec3 sunny = directionalLights[0].direction; float lit = dot(normal, sunny); outgoingLight += skin * (diffuseColor.rgb * vec3(0.5, 0.16, 0.08) * smoothstep(-0.35, 0.1, lit) * smoothstep(0.5, 0.05, lit) + vec3(0.09) * pow(max(0.0, dot(normalize(normal), normalize(sunny + seen))), 22.0)); // light seeps through skin at the edge of a shadow, and it is a little damp
  #endif
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'person'; return m;
}

/** The same person upside down under a polished floor: faint, and gone above the knees or so. */
function mirrorMaterial(map, power) {
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false });
  m.onBeforeCompile = s => { s.uniforms.power = { value: power }; s.vertexShader = 'varying float high;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelMatrix * vec4(transformed, 1.0); high = mvPosition.y; mvPosition.y = -high; mvPosition = viewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;'); s.fragmentShader = 'varying float high; uniform float power;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 0.5; gl_FragColor.a = power * exp(-max(high, 0.0) * 1.7);'); };
  m.customProgramCacheKey = () => 'mirrored'; return m;
}

/* ---------- things in hand ---------- */
export function makeProp(kind, color) {
  if (!kind) return null;
  const g = new THREE.Group(); g.reach = 0;
  const add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  const std = (c, r = 0.45, metalness = 0) => new THREE.MeshLambertMaterial({ color: c });
  if (kind === 'badminton' || kind === 'tennis') { // a dark frame with a flash of the player's colour, taped grip, real strings
    const t = kind === 'tennis', w = t ? 0.122 : 0.1, h = t ? 1.27 : 1.24, mid = t ? 0.45 : 0.53, gloss = c => new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: '#8a8f94' }), dark = '#1b1e22';
    for (let i = 0; i < 9; i++) { const r = (t ? 0.0165 : 0.0128) + (i % 2) * 0.0007 + (i === 0 ? 0.002 : 0); add(new THREE.CylinderGeometry(r, r, 0.0225, 12), std(i === 8 ? color : '#e9e8e1'), -0.08 + i * 0.0222); }
    if (t) for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.009, 0.0085, 0.2, 8), gloss(dark), 0.205); a.position.x = s * 0.031; a.rotation.z = -s * 0.31; } else { add(new THREE.CylinderGeometry(0.0062, 0.01, 0.05, 10), gloss(dark), 0.135); add(new THREE.CylinderGeometry(0.0036, 0.0042, 0.27, 8), gloss('#c9cfd3'), 0.28); }
    for (let i = 0; i < 6; i++) { const a = add(new THREE.TorusGeometry(w, t ? 0.0095 : 0.0052, 7, 9, Math.PI / 3 + 0.01), gloss(i % 3 === 1 ? color : dark), mid); a.rotation.z = i * Math.PI / 3; a.updateMatrix(); a.geometry.applyMatrix4(new THREE.Matrix4().makeRotationZ(i * Math.PI / 3)); a.rotation.z = 0; a.scale.set(1, h, t ? 1.35 : 1); }
    const strings = canvasTexture(256, 256, (c, W) => { c.strokeStyle = t ? 'rgba(236,232,206,1)' : 'rgba(250,250,250,1)'; c.lineWidth = t ? 2.2 : 1.6; for (let i = 6; i < W; i += t ? 15 : 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, W); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); } });
    const f = add(new THREE.CircleGeometry(w, 32), new THREE.MeshBasicMaterial({ map: strings, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.8 }), mid); f.scale.y = h; f.castShadow = false;
    g.reach = mid;
  } else if (kind === 'paddle') {
    add(new THREE.CylinderGeometry(0.013, 0.015, 0.1, 12), std('#c99a5c', 0.6), 0.01);
    for (const [s, c] of [[1, '#c4231f'], [-1, '#17181a']]) { const d = add(new THREE.CylinderGeometry(0.078, 0.078, 0.006, 32), std(c, 0.65), 0.13); d.rotation.x = Math.PI / 2; d.position.z = s * 0.0035; }
    g.reach = 0.13;
  } else if (kind === 'putter') {
    add(new THREE.CylinderGeometry(0.014, 0.012, 0.26, 10), std('#22262b'), 0.02); add(new THREE.CylinderGeometry(0.006, 0.006, 0.66, 8), std('#cfd6da'), 0.45);
    const h = add(new THREE.BoxGeometry(0.035, 0.045, 0.14), std(color), 0.79); h.position.x = 0.0; g.reach = 0.8;
  } else if (kind === 'talwar') { // a curved blade with a brass guard and a tassel in the player's colour
    const b = new THREE.Shape(); b.moveTo(-0.02, 0.1); b.quadraticCurveTo(-0.045, 0.5, 0.075, 0.9); b.quadraticCurveTo(0.075, 0.5, 0.03, 0.1); const blade = add(new THREE.ExtrudeGeometry(b, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 12 }), new THREE.MeshPhongMaterial({ color: '#dfe8ee', shininess: 140, specular: '#ffffff', emissive: '#4a545c' })); blade.rotation.y = Math.PI / 2; blade.position.x = -0.003;
    add(new THREE.CylinderGeometry(0.017, 0.019, 0.15, 10), std('#4a2a1a'), 0.01); add(new THREE.BoxGeometry(0.03, 0.022, 0.17), std('#d9a62e'), 0.095); const k = add(new THREE.TorusGeometry(0.062, 0.008, 6, 14, Math.PI), std('#d9a62e'), 0.02); k.rotation.set(0, Math.PI / 2, -Math.PI / 2); add(new THREE.SphereGeometry(0.028, 10, 8), std('#d9a62e'), -0.075); add(new THREE.ConeGeometry(0.028, 0.13, 8), std(color), -0.15); g.reach = 0.55;
  } else if (kind === 'bow') { // limbs along the shaft, the string on the archer's side
    const H = 0.72, curve = t => new THREE.Vector3(0, t * H, 0.02 - 0.2 * t * t + (Math.abs(t) > 0.8 ? (Math.abs(t) - 0.8) * 0.35 : 0)), pts = Array.from({ length: 17 }, (_, i) => curve(i / 8 - 1));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.013, 6), std('#8a4b22')); add(new THREE.CylinderGeometry(0.02, 0.02, 0.17, 10), std(color)).position.z = 0.02;
    mergeStatic(g, { shadows: true }); const line = new THREE.BufferGeometry().setFromPoints([pts[0], new THREE.Vector3(0, 0, pts[0].z), pts[16]]), string = new THREE.Line(line, new THREE.LineBasicMaterial({ color: '#f4f0e2' })); string.frustumCulled = false;
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.72, 6), std('#e9d9b0')); arrow.rotation.x = Math.PI / 2; g.add(string, arrow); g.userData = { string, arrow, rest: pts[0].z }; return g;
  } else if (kind === 'gloves') g.reach = 0.05;
  return mergeStatic(g, { shadows: true });
}


/* Scratch vectors, reused so that posing creates no garbage. */
const pool = Array.from({ length: 160 }, () => V()); let next = 0;
const tv = (x = 0, y = 0, z = 0) => pool[next = (next + 1) % 160].set(x, y, z);
const L = a => tv(a[0], a[1], -a[2]);
const M4 = new THREE.Matrix4(), E = new THREE.Euler(), QH = new THREE.Quaternion(), QF = new THREE.Quaternion(), ONE = V(1, 1, 1), XAXIS = V(1, 0, 0);

export class Human {
  constructor({ look, color, trim = '#ffffff', number = 7, name = '', prop = null, detail = 1 }) {
    this.look = look; this.root = new THREE.Group(); this.female = !!look.female; this.dim = DIM; this.color = color; this.extra = {};
    this.bones = Array.from({ length: BONES }, () => new THREE.Bone()); for (const b of this.bones) this.root.add(b);
    this.prop = makeProp(prop, color); if (this.prop) this.root.add(this.prop);
    this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.palm = V();
    const put = who => { if (this.gone) return; this.dim = who.dim;
      this.mesh = new THREE.SkinnedMesh(who.geometry, bodyMaterial(dress(who, look, { color, trim, number, name, size: detail < 0.8 ? 0.5 : 1 }), who.folds)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
      this.mesh.bind(new THREE.Skeleton(this.bones, who.inverse), new THREE.Matrix4()); this.root.add(this.mesh); if (this.shiny) this.mirror(this.shiny); };
    const here = people.get(look.id)?.done; if (here) put(here); else person(look).then(put, () => {});
  }
  /** Things worn: keeper gloves. */
  wear(list) {
    for (const k of Object.keys(this.extra)) for (const o of this.extra[k]) o.visible = list.includes(k);
    for (const k of list) if (!this.extra[k]) this.extra[k] = makeWear(k, this);
  }
  /** Something extra to wear, chosen in the lobby. */
  gear(kind) { if (this.geared === kind) return; this.geared = kind; if (this.gearing) this.gearing.visible = false; this.gearing = kind ? (this.gears ??= {})[kind] ??= makeGear(kind, this) : null; if (this.gearing) this.gearing.visible = true; }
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
    const b = this.bones, d = this.dim, P = L(o.pelvis), qp = this.q.setFromEuler(E.set(-o.lean * 0.4, -o.twist * 0.35, -o.side * 0.5, 'YXZ')), qc = this.q2.setFromEuler(E.set(-o.lean, -o.twist, -o.side, 'YXZ'));
    P.y -= 0.965 - (d.thigh + d.shin + d.ankle); // everybody's legs have their own length
    b[B.pelvis].position.copy(P); b[B.pelvis].quaternion.copy(qp);
    const chest = tv(0, d.chest[0], d.chest[1]).applyQuaternion(qp).add(P); b[B.chest].position.copy(chest); b[B.chest].quaternion.copy(qc);
    const look = L(o.look).normalize(); QH.setFromEuler(E.set(clamp(Math.asin(clamp(look.y, -1, 1)), -0.6, 0.65), clamp(Math.atan2(-look.x, -look.z), -1.2, 1.2), -o.side * 0.3, 'YXZ'));
    const head = tv(0, d.neck[0], d.neck[1]).applyQuaternion(qc).add(chest).add(tv(0, d.head[0], d.head[1]).applyQuaternion(QF.copy(qc).slerp(QH, 0.5))); for (const i of [B.head, B.tail]) { b[i].position.copy(head); b[i].quaternion.copy(QH); }
    for (let k = 0; k < 2; k++) {
      const s = k ? -1 : 1, key = k ? 'L' : 'R', sh = tv(s * d.shoulder[0], d.shoulder[1], d.shoulder[2]).applyQuaternion(qc).add(chest), h = L(o.hands[key]), arm = d.upper + d.fore;
      const far = h.distanceTo(sh) - arm * 0.92; if (far > 0) sh.addScaledVector(tv().copy(h).sub(sh).normalize(), Math.min(0.08, far)); // reaching drags the shoulder along
      if (h.y > sh.y) { sh.y += Math.min(0.045, (h.y - sh.y) * 0.1); sh.addScaledVector(tv(-s, 0, 0).applyQuaternion(qc), Math.min(0.03, (h.y - sh.y) * 0.06)); }
      const up = smooth(-0.05, 0.25, h.y - sh.y), hint = tv(s * mix(0.62, 1, up), mix(-0.85, -0.15, up), mix(0.45, 0.25, up)).applyQuaternion(qc); if (o.elbow?.[key]) hint.copy(L(o.elbow[key]));
      const out = tv(), el = this.joint(sh, h, d.upper, d.fore, hint, out), dir = tv().copy(h).sub(el).normalize();
      this.frame(B.upper[k], sh, tv().copy(el).sub(sh), out); this.frame(B.fore[k], el, dir, out);
      const back = tv(s, 0.35, 0.15).applyQuaternion(qc); if (Math.abs(back.dot(dir)) > 0.95) back.set(0, 1, 0);
      const hb = b[B.hand[k]]; this.frame(B.hand[k], h, dir, back);
      const curl = o.grip?.[key] ?? 0.45, f = b[B.finger[k]], t = b[B.tip[k]];
      f.position.copy(tv(0, d.finger, 0).applyQuaternion(hb.quaternion)).add(hb.position); f.quaternion.copy(hb.quaternion).multiply(QF.setFromAxisAngle(XAXIS, -curl * 1.5));
      t.position.copy(tv(0, d.tip, 0).applyQuaternion(f.quaternion)).add(f.position); t.quaternion.copy(f.quaternion).multiply(QF.setFromAxisAngle(XAXIS, -curl * 1.5));
      if (!k) this.palm.copy(tv(0, d.finger * 0.85, -0.025).applyQuaternion(hb.quaternion)).add(h);
      const hip = tv(s * d.hip[0], d.hip[1], 0).applyQuaternion(qp).add(P), foot = L(o.feet[key]); foot.y += d.ankle;
      const toe = o.toes?.[key] ?? s * 0.16, kn = this.joint(hip, foot, d.thigh, d.shin, tv(Math.sin(toe) * 1.2 + s * 0.08, 0.05, -1), out);
      this.frame(B.thigh[k], hip, tv().copy(kn).sub(hip), out); this.frame(B.shin[k], kn, tv().copy(foot).sub(kn), out);
      b[B.foot[k]].position.copy(foot); b[B.foot[k]].quaternion.setFromEuler(E.set(-(o.footPitch?.[key] ?? 0), -toe * 0.5, 0, 'YXZ'));
    }
    if (this.prop) {
      const y = L(o.shaft).normalize(), xx = tv().crossVectors(y, L(o.face)); if (xx.lengthSq() < 1e-4) xx.set(1, 0, 0); xx.normalize();
      this.prop.quaternion.setFromRotationMatrix(M4.makeBasis(xx, y, tv().crossVectors(xx, y))); this.prop.position.copy(this.palm);
    }
  }
  /** Shows the person in the floor. */
  mirror(power) {
    this.shiny = power; if (this.double) this.double.visible = !!power; if (!power || !this.mesh || this.double) return;
    const o = this.double = new THREE.SkinnedMesh(this.mesh.geometry, mirrorMaterial(this.mesh.material.map, power)); o.bind(this.mesh.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.renderOrder = -1.4; this.root.add(o);
  }
  /** Makes the person see-through. */
  fade(v) { this.faded = v; if (this.mesh) { this.mesh.material.transparent = v < 1; this.mesh.material.opacity = v; this.mesh.material.needsUpdate = true; } }
  dispose() { this.gone = true; if (!this.mesh) return; this.mesh.material.map.dispose(); /* the material stays, or its shader would be rebuilt for the next match */ this.mesh.skeleton.dispose(); }
}

function makeGear(kind, human) {
  const g = new THREE.Group(), add = (geo, c, x = 0, y = 0, z = 0, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, ...o })); m.position.set(x, y, z); g.add(m); return m; }, { SphereGeometry: S, CylinderGeometry: C, TorusGeometry: T, BoxGeometry: X } = THREE;
  if (kind === 'cap') { add(new S(0.118, 20, 10, 0, 7, 0, 1.45), human.color, 0, 0.125, 0).scale.set(0.92, 0.95, 1.1); const v = add(new C(0.092, 0.1, 0.012, 20, 1, false, -1.5, 3), human.color, 0, 0.13, -0.075); v.rotation.y = Math.PI; v.scale.set(0.95, 1, 1.45); add(new S(0.012, 8, 6), '#ffffff', 0, 0.238, 0); }
  if (kind === 'shades') { for (const s of [-1, 1]) { add(new X(0.056, 0.036, 0.01), '#0a0b0d', s * 0.034, 0.1, -0.112); add(new X(0.006, 0.008, 0.1), '#0a0b0d', s * 0.072, 0.108, -0.06); } add(new X(0.02, 0.007, 0.008), '#0a0b0d', 0, 0.108, -0.113); }
  if (kind === 'pagdi') { for (let i = 0; i < 5; i++) { const t = add(new T(0.103 - i * 0.012, 0.03, 8, 26), i % 2 ? '#ff8a2b' : '#f5b32f', 0, 0.15 + i * 0.024, 0); t.rotation.set(Math.PI / 2 + (i % 2 ? 0.16 : -0.16), 0, 0); t.scale.set(0.95, 1.12, 1); } add(new S(0.09, 16, 10), '#ff8a2b', 0, 0.205, 0).scale.y = 0.7; add(new S(0.018, 10, 8), '#ffe9a0', 0, 0.19, -0.135); const f = add(new THREE.ConeGeometry(0.022, 0.1, 8), '#fff4dc', 0, 0.25, -0.125); f.rotation.x = -0.15; }
  if (kind === 'band') { const t = add(new T(0.096, 0.014, 6, 28), '#ffffff', 0, 0.152, 0); t.rotation.x = Math.PI / 2 - 0.08; t.scale.set(0.95, 1.14, 1.8); }
  if (kind === 'crown') { const c = new C(0.098, 0.088, 0.055, 20, 1, true); add(c, '#ffc928', 0, 0.21, 0, { side: THREE.DoubleSide, emissive: '#6a4a00' }).scale.z = 1.1; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(new THREE.ConeGeometry(0.022, 0.06, 6), '#ffc928', Math.sin(a) * 0.096, 0.262, Math.cos(a) * 0.105, { emissive: '#6a4a00' }); add(new S(0.01, 8, 6), i % 2 ? '#e8364a' : '#36a0ff', Math.sin(a) * 0.098, 0.21, Math.cos(a) * 0.108); } }
  if (kind === 'mala') for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, x = Math.sin(a) * 0.135, y = Math.cos(a), f = (1 - y) / 2; add(new S(0.026, 8, 6), i % 3 ? '#ff9a1f' : '#ffd43a', x, 0.2 - f * 0.4, -0.06 - Math.sin(f * Math.PI) * 0.1 + (f < 0.2 ? 0.11 : 0)); }
  if (kind === 'cape') { const c = new THREE.PlaneGeometry(0.5, 0.95, 6, 8), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (0.475 - y) / 0.95; p.setXYZ(i, p.getX(i) * (0.7 + k * 0.75), y, 0.12 + k * 0.2 + Math.cos(p.getX(i) * 22) * 0.022 * k); } c.computeVertexNormals(); add(c, '#d3213a', 0, -0.26, 0.02, { side: THREE.DoubleSide }); add(new T(0.1, 0.014, 6, 20), '#ffc928', 0, 0.21, 0).rotation.x = Math.PI / 2; }
  g.traverse(m => { m.castShadow = true; }); human.bones[kind === 'mala' || kind === 'cape' ? B.chest : B.head].add(g); return g;
}
function makeWear(kind, human) {
  const lam = c => new THREE.MeshLambertMaterial({ color: c }), put = (bone, build) => { const g = new THREE.Group(); build((geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, lam(c)); m.position.set(x, y, z); g.add(m); return m; }); mergeStatic(g, { shadows: true }); human.bones[bone].add(g); return g; }, ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  return [0, 1].map(k => put(B.hand[k], add => { const c = '#f2f3ee', r = 0.052; add(ball(r), c, 0, 0.062, 0).scale.set(0.95, 1.12, 0.55); add(ball(r * 0.5), c, (k ? 1 : -1) * r * 0.75, 0.035, -0.012).scale.set(0.8, 1.25, 0.8); add(new THREE.CylinderGeometry(0.046, 0.041, 0.075, 14), human.color, 0, -0.03, 0); for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.013, 0.045, 3, 6), c, (i - 1.5) * 0.025, 0.125, 0); }));
}
