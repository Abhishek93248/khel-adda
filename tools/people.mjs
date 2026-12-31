// Turns Microsoft Rocketbox avatars (MIT licence) into the small files in public/people/.
// node tools/people.mjs <folder with Name__file.fbx and Name__*.tga>    needs ffmpeg
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import path from 'node:path';
globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js'); const THREE = await import('three');
const dir = process.argv[2], out = 'public/people', W = 1536, H = 1024; fs.mkdirSync(out, { recursive: true });
const grey = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 34, V = (x, y, z) => new THREE.Vector3(x, y, z);
// shirt: where it lies on the body picture (u0, v0, u1, v1) and which colours belong to it
const PEOPLE = {
  ravi: ['Sports_Male_02', [[0.255, 0.07, 0.745, 0.86]], () => true, true], asha: ['Female_Adult_08', [[0.33, 0, 0.67, 0.79]], grey],
  imran: ['Sports_Male_03', [[0.255, 0.0, 0.745, 0.95]], () => true, true], chitra: ['Female_Adult_03', [[0.28, 0, 0.72, 0.84]], (r, g, b) => b > g * 1.25 && r > g * 1.15],
  dev: ['Sports_Male_04', [[0.3, 0.03, 0.7, 0.86]], (r, g, b) => b > r * 1.1], meera: ['Female_Adult_05', [[0, 0, 1, 0.56], [0.3, 0.5, 0.7, 0.78]], (r, g, b) => r > b * 1.12 && r > 120 && b > g * 0.93],
  bala: ['Male_Adult_10', [[0, 0, 1, 0.86], [0.3, 0.8, 0.7, 1]], (r, g, b) => r > g * 1.9 && r > b * 1.7], zoya: ['Sports_Female_02', [[0.33, 0, 0.67, 0.83]], (r, g, b) => grey(r, g, b) && r + g + b > 270],
};
const read = (f, w, h) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e9 });
const save = (buf, w, h, f, q) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', f], { input: buf });
const paste = (to, tw, from, fw, fh, x, y) => { for (let j = 0; j < fh; j++) from.copy(to, ((y + j) * tw + x) * 4, j * fw * 4, (j + 1) * fw * 4); };
const basis = (y, z) => { const Y = y.clone().normalize(), Z = z.clone().addScaledVector(Y, -z.dot(Y)).normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(Y, Z), Y, Z); };
const B = { pelvis: 0, chest: 1, head: 2, tail: 3, upper: [4, 5], fore: [6, 7], hand: [8, 9], finger: [10, 11], tip: [12, 13], thigh: [14, 15], shin: [16, 17], foot: [18, 19] };
/** Which of our 20 bones move what the original bone moved. */
function share(name) {
  const n = name.replace('Bip01_', ''), k = /^L_/.test(n) ? 1 : 0;
  if (/Finger0$/.test(n)) return [[B.hand[k], 1]]; if (/Finger0/.test(n)) return [[B.hand[k], 0.6], [B.finger[k], 0.4]]; if (/Finger\d$/.test(n)) return [[B.finger[k], 1]]; if (/Finger/.test(n)) return [[B.tip[k], 1]];
  for (const [r, b] of [[/Hand/, 'hand'], [/Forearm/, 'fore'], [/UpperArm/, 'upper'], [/Thigh/, 'thigh'], [/Calf/, 'shin'], [/Foot|Toe/, 'foot']]) if (r.test(n)) return [[B[b][k], 1]];
  if (/Clavicle/.test(n)) return [[B.chest, 0.72], [B.upper[k], 0.28]]; if (n === 'Neck') return [[B.chest, 0.45], [B.head, 0.55]]; if (n === 'Spine2') return [[B.chest, 1]]; if (n === 'Spine1') return [[B.chest, 0.72], [B.pelvis, 0.28]]; if (n === 'Spine') return [[B.pelvis, 0.68], [B.chest, 0.32]];
  return /Pelvis|Bip01$/.test(n) ? [[B.pelvis, 1]] : [[B.head, 1]];
}
for (const [id, [file, rects, rule, plain]] of Object.entries(PEOPLE)) {
  const b = fs.readFileSync(path.join(dir, `${file}__${file}.fbx`)), scene = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); scene.updateMatrixWorld(true);
  let mesh; const at = {}; scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; if (o.isBone) { const p = V().setFromMatrixPosition(o.matrixWorld); at[o.name] = V(-p.x / 100, p.y / 100, -p.z / 100); } }); // metres, facing -z
  const j = n => at['Bip01_' + n].clone(), side = k => (k ? 'L_' : 'R_'), hipY = j('R_Thigh').y, P = V(0, hipY + 0.03, 0), C = V(0, hipY + 0.2, j('Spine1').z), bind = Array.from({ length: 20 }, () => new THREE.Matrix4()), put = (i, p, r) => { if (r) bind[i].copy(r); bind[i].setPosition(p); };
  put(B.pelvis, P); put(B.chest, C); put(B.head, j('Head')); put(B.tail, j('Head'));
  for (const k of [0, 1]) { const q = side(k), s = k ? -1 : 1, sh = j(q + 'UpperArm'), el = j(q + 'Forearm'), wr = j(q + 'Hand'), f = j(q + 'Finger2'), t = j(q + 'Finger21'), hp = j(q + 'Thigh'), kn = j(q + 'Calf'), an = j(q + 'Foot'), d = (x, y) => y.clone().sub(x);
    const out1 = d(sh, el).normalize(), mid = sh.clone().add(wr).multiplyScalar(0.5), bend = d(mid, el); if (bend.length() < 0.012) bend.set(0, 0, 1); bend.addScaledVector(out1, -bend.dot(out1)); if (bend.z < 0) bend.negate();
    const back = V(s, 0.55, 0.5), front = V(0, 0, -1); // back of the hand; front of the knee
    put(B.upper[k], sh, basis(d(sh, el), bend)); put(B.fore[k], el, basis(d(el, wr), bend)); const hand = basis(d(wr, f), back); put(B.hand[k], wr, hand); put(B.finger[k], f, hand); put(B.tip[k], t, hand);
    put(B.thigh[k], hp, basis(d(hp, kn), front)); put(B.shin[k], kn, basis(d(kn, an), front)); put(B.foot[k], an); }
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, part = new Uint8Array(pos.count), mats = [].concat(mesh.material).map(m => /head/.test(m.name) ? 1 : /opacity/.test(m.name) ? 2 : 0);
  for (const r of g.groups) part.fill(mats[r.materialIndex], r.start, r.start + r.count);
  const CELL = [[0, 0, 1024, 1024], [1024, 0, 512, 512], [1024, 512, 512, 512]], seen = new Map(), idx = [], P3 = [], N3 = [], U2 = [], SI = [], SW = [], bones = mesh.skeleton.bones.map(x => share(x.name)), M = mesh.matrixWorld, NM = new THREE.Matrix3().getNormalMatrix(M), p = V(), n = V();
  const wrist = [0, 1].map(k => [j(side(k) + 'Forearm'), j(side(k) + 'Hand')]);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(M).divideScalar(100); n.fromBufferAttribute(nor, i).applyMatrix3(NM).normalize(); p.x *= -1; p.z *= -1; n.x *= -1; n.z *= -1;
    const w = new Float32Array(20); for (let c = 0; c < 4; c++) { const k = sw.getComponent(i, c); if (k > 0) for (const [bone, f] of bones[si.getComponent(i, c)]) w[bone] += k * f; }
    for (const k of [0, 1]) if (w[B.fore[k]] > 0) { const [e, h] = wrist[k], d = h.clone().sub(e), t = p.clone().sub(e).dot(d) / d.lengthSq(), q = Math.max(0, Math.min(1, (t - 0.45) / 0.5)) * 0.5 * w[B.fore[k]]; w[B.fore[k]] -= q; w[B.hand[k]] += q; } // the forearm turns with the hand
    const top = [...w].map((v, q) => [v, q]).sort((x, y) => y[0] - x[0]).slice(0, 4), sum = top.reduce((a, x) => a + x[0], 0), [cx, cy, cw, ch] = CELL[part[i]], fr = x => Math.min(0.9985, Math.max(0.0015, x - Math.floor(x === 1 ? 0 : x)));
    const u = (cx + fr(uv.getX(i)) * cw) / W, v = (cy + (1 - fr(uv.getY(i))) * ch) / H, row = [Math.round(p.x * 8000), Math.round(p.y * 8000), Math.round(p.z * 8000), ...n.toArray().map(x => Math.round(x * 127)), Math.round(u * 65535), Math.round(v * 65535), part[i]], id2 = row.join();
    let q = seen.get(id2); if (q === undefined) { q = seen.size; seen.set(id2, q); P3.push(...row.slice(0, 3), 0); N3.push(...row.slice(3, 6), 0); U2.push(row[6], row[7]); let left = 255; top.forEach(([x, bone], c) => { const y = c === 3 ? 0 : Math.round(x / sum * 255); SI.push(bone); SW.push(y); left -= y; }); SW[SW.length - 4] += left; }
    idx.push(q);
  }
  // opaque triangles first is not needed: one draw, hair is cut out by its transparency
  const dim = { hip: [Math.abs(j('R_Thigh').x), -0.03], shoulder: [Math.abs(j('R_UpperArm').x), j('R_UpperArm').y - C.y, j('R_UpperArm').z - C.z], chest: [0.17, C.z], neck: [j('Neck').y - C.y, j('Neck').z - C.z], head: j('Head').sub(j('Neck')).toArray().slice(1), upper: j('R_UpperArm').distanceTo(j('R_Forearm')), fore: j('R_Forearm').distanceTo(j('R_Hand')), thigh: j('R_Thigh').distanceTo(j('R_Calf')), shin: j('R_Calf').distanceTo(j('R_Foot')), ankle: j('R_Foot').y, finger: j('R_Hand').distanceTo(j('R_Finger2')), tip: j('R_Finger2').distanceTo(j('R_Finger21')), pelvis: P.y };
  const head = Buffer.from(JSON.stringify({ verts: seen.size, index: idx.length, bind: bind.map(m => m.elements.map(x => +x.toFixed(5))), dim }).padEnd(12000)); const f32 = [new Int16Array(P3), new Int8Array(N3), new Uint16Array(U2), new Uint8Array(SI), new Uint8Array(SW), new Uint16Array(idx)].map(a => Buffer.from(a.buffer));
  fs.writeFileSync(`${out}/${id}.bin`, Buffer.concat([head, ...f32]));
  // pictures: colour, folds, and where the shirt is
  const find = r => { const f = fs.readdirSync(dir).find(x => x.startsWith(file + '__') && r.test(x)); return f && path.join(dir, f); };
  const body = read(find(/body_color/), 1024, 1024), all = Buffer.alloc(W * H * 4), mask = Buffer.alloc(1024 * 1024 * 4); let sum = 0, cnt = 0; const lum = i => body[i] * 0.3 + body[i + 1] * 0.59 + body[i + 2] * 0.11;
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) { const i = (y * 1024 + x) * 4, u = x / 1024, v = y / 1024; body[i + 3] = 255; if (rects.some(r => u > r[0] && v > r[1] && u < r[2] && v < r[3]) && rule(body[i], body[i + 1], body[i + 2])) { mask[i + 3] = 255; sum += lum(i); cnt++; } }
  const mean = sum / cnt; for (let i = 0; i < mask.length; i += 4) if (mask[i + 3]) { const l = plain ? 214 : Math.max(60, Math.min(255, 205 * (0.35 + 0.65 * lum(i) / mean))); body[i] = body[i + 1] = body[i + 2] = l; }
  paste(all, W, body, 1024, 1024, 0, 0); const hd = read(find(/head_color/), 512, 512); for (let i = 3; i < hd.length; i += 4) hd[i] = 255; paste(all, W, hd, 512, 512, 1024, 0); if (find(/opacity/)) paste(all, W, read(find(/opacity/), 512, 512), 512, 512, 1024, 512);
  save(all, W, H, `${out}/${id}.webp`, 84); const half = Buffer.alloc(512 * 512 * 4); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) half[(y * 512 + x) * 4 + 3] = mask[(y * 2 * 1024 + x * 2) * 4 + 3]; save(half, 512, 512, `${out}/${id}-shirt.webp`, 60);
  const folds = Buffer.alloc(768 * 512 * 4); for (let i = 0; i < folds.length; i += 4) { folds[i] = folds[i + 1] = 128; folds[i + 2] = folds[i + 3] = 255; } paste(folds, 768, read(find(/body_normal/), 512, 512), 512, 512, 0, 0); paste(folds, 768, read(find(/head_normal/), 256, 256), 256, 256, 512, 0); save(folds, 768, 512, `${out}/${id}-folds.webp`, 86);
  console.log(id, seen.size, 'verts', idx.length / 3, 'tris, shirt', (cnt / 1048576 * 100).toFixed(1) + '%', JSON.stringify(dim));
}
