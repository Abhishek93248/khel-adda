// Venues, built from code: sports hall, tennis court, beach, athletics track, gully ground, football stadium.
import * as THREE from 'three';
import { COURTS } from '/sim.js';
import { TRACK, PITCH, GOAL } from '/solo.js';
import { LANE, ROAD } from '/arcade.js';
import { V, canvasTexture, mergeStatic } from '/mesh.js';
import { crowdMesh } from '/crowd.js';

const mat = color => new THREE.MeshLambertMaterial({ color });
export const BANNERS = ['SHARMA JI KA BETA FAN CLUB', 'EK NUMBER!', 'PAISA VASOOL', 'KHATAM, TATA, BYE BYE', 'CHAI BREAK?', 'LOG KYA KAHENGE', 'THALA FOR A REASON', 'MAUKA MAUKA', 'APNA TIME AAYEGA', 'HORN OK PLEASE', 'KYA BAAT HAI!', 'JUST LOOKING LIKE A WOW'];
const BOARD_COLORS = [['#f6d743', '#17251f'], ['#d9472f', '#fff'], ['#0f4c81', '#fff'], ['#0d6b50', '#fff'], ['#f3efe2', '#a02c1c'], ['#5b2a86', '#fff']];

export function buildArena(scene, sport) {
  const group = new THREE.Group(); scene.add(group);
  const box = (w, h, d, m, x, y, z, parent = group) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const flat = (w, d, m, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; group.add(o); return o; };
  const white = new THREE.MeshBasicMaterial({ color: '#f3f6ee' });
  const line = (w, d, x, z, y = 0.008) => flat(w, d, white, y, x, z);
  const speckle = (base, spread, n = 9000, size = 2) => { const t = canvasTexture(512, 512, (c, w) => { c.fillStyle = base; c.fillRect(0, 0, w, w); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * spread})`; c.fillRect(Math.random() * w, Math.random() * w, size, size); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const textured = (t, rx, ry, rough = 0.9) => { t.repeat.set(rx, ry); return new THREE.MeshLambertMaterial({ map: t }); };
  let nextBanner = Math.floor(Math.random() * BANNERS.length);
  const ads = new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 1024, (c, W, H) => BANNERS.forEach((text, i) => { // every slogan on one sheet, so all boards draw together
    const [bg, fg] = BOARD_COLORS[i % BOARD_COLORS.length], h = H / 12; c.fillStyle = bg; c.fillRect(0, i * h, W, h); c.fillStyle = fg; c.font = '800 58px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, i * h + h / 2 + 4, W - 60); })) }), signs = [];
  const board = (len, x, z, turn, h = 0.85) => {
    const n = Math.max(1, Math.round(len / 7)), dir = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), turn), out = V(0, 0, 0.05).applyAxisAngle(V(0, 1, 0), turn);
    box(len, h, 0.08, mat('#20302c'), x, h / 2, z).rotation.y = turn;
    for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * len + 0.03, b = ((i + 1) / n - 0.5) * len - 0.03, k = nextBanner++ % 12; signs.push([V(x, 0, z).addScaledVector(dir, a).add(out), V(x, 0, z).addScaledVector(dir, b).add(out), h, 1 - (k + 1) / 12, 1 - k / 12, out]); }
  };
  const seats = [];
  const stand = (len, x, z, turn, rows = 7, color = '#24403b', from = 0.7) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; const m = mat(color, 0.95);
    for (let r = 0; r < rows; r++) { const o = box(len, 0.55 + from, 1, m, 0, from / 2 + r * 0.5, r + 0.6, g); o.castShadow = false;
      for (let i = -len / 2 + 0.5; i < len / 2; i += 0.72) if (Math.random() < 0.78) seats.push(V(i + Math.random() * 0.15, from + 0.62 + r * 0.5, r + 0.6).applyAxisAngle(V(0, 1, 0), turn).add(V(x, 0, z))); }
    group.add(g);
  };
  const netMesh = (halfW, top, height, colour = 'rgba(18,22,22,.9)', gap = 13) => { const t = canvasTexture(1024, 128, (c, W, H) => { c.strokeStyle = colour; c.lineWidth = 2; for (let x = 0; x <= W; x += gap) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y <= H; y += gap) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.fillStyle = '#fbfbf6'; c.fillRect(0, 0, W, 13); });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, height), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })); o.position.y = top - height / 2; group.add(o); return o; };
  const post = (x, h, r = 0.04, color = '#e8ecea') => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.3, h, 14), mat(color, 0.4)); o.position.set(x, h / 2, 0); o.castShadow = true; group.add(o); };
  const wood = () => { const t = canvasTexture(512, 512, (c, w) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { c.fillStyle = `hsl(${29 + Math.random() * 4} 42% ${40 + Math.random() * 7}%)`; c.fillRect(i * w / 16, (j - (i % 3) / 3) * w / 2, w / 16 - 1, w / 2 - 1); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const palm = (x, z, h) => { const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, h, 10), mat('#8a6a48')); trunk.position.set(x, h / 2, z); trunk.rotation.z = 0.08; trunk.castShadow = true; group.add(trunk);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), mat('#3f8a3d')); leaf.scale.set(1.5, 0.05, 0.3); leaf.position.set(x - h * 0.04 + Math.cos(a) * 1.25, h + 0.05, z + Math.sin(a) * 1.25); leaf.rotation.set(0, -a, 0); leaf.rotateZ(-0.42); leaf.castShadow = true; group.add(leaf); } };
  const tree = (x, z, s) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 2.4 * s, 8), mat('#6d4c33')); t.position.set(x, 1.2 * s, z); group.add(t); for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25 * s, 1), mat(['#3e7a3a', '#4b8b41', '#356c36'][i % 3])); o.position.set(x + Math.cos(i * 2.2) * s * 0.9, (2.8 + (i % 3) * 0.7) * s, z + Math.sin(i * 2.2) * s * 0.9); o.castShadow = true; group.add(o); } };

  const env = { sky: '#0c2422', fog: [22, 60], sun: [4, 15, 3], sunPower: 2.5, ambient: 1.5, ground: '#6b5136', shadow: 10 };
  const outdoor = { sky: '#9fd0ea', fog: [60, 170], sunPower: 3, ambient: 1.6, sun: [9, 16, 7] };

  if (sport === 'badminton' || sport === 'table') {
    flat(70, 70, textured(wood(), 9, 9, 0.5), -0.02);
    if (sport === 'badminton') {
      const c = COURTS.badminton, L = c.halfL, X = c.halfW; flat(9.4, 17, mat('#0f7a60', 0.9)); const w = 0.05;
      for (const x of [-X, -c.singleW, 0, c.singleW, X]) if (x) line(w, L * 2, x, 0);
      for (const s of [-1, 1]) { for (const z of [L, c.longD, c.short]) line(X * 2, w, 0, z * s); line(w, L - c.short, 0, s * (L + c.short) / 2); }
      netMesh(X, c.net, 0.76); for (const s of [-1, 1]) post(s * (X + 0.03), c.net);
      for (const s of [-1, 1]) { board(15, 0, s * 10.6, s > 0 ? Math.PI : 0); board(19, s * 6.6, 0, -s * Math.PI / 2); stand(18, 0, s * 11.2, s > 0 ? 0 : Math.PI); stand(30, s * 7.2, 0, s * Math.PI / 2); }
    } else {
      flat(9, 13, mat('#b5402f', 0.9)); const c = COURTS.table, top = mat('#14508f', 0.35);
      box(c.halfW * 2, 0.04, c.halfL * 2, top, 0, c.surface - 0.02, 0);
      const y = c.surface + 0.003; for (const s of [-1, 1]) { line(0.02, c.halfL * 2, s * (c.halfW - 0.01), 0, y); line(c.halfW * 2, 0.02, 0, s * (c.halfL - 0.01), y); for (const z of [-1.05, 1.05]) box(0.05, 0.74, 0.05, mat('#23292d'), s * 0.62, 0.37, z); } line(0.006, c.halfL * 2, 0, 0, y);
      netMesh(c.halfW + 0.12, c.net, 0.1525, 'rgba(240,240,240,.75)', 9); for (const s of [-1, 1]) box(0.02, 0.2, 0.02, mat('#23292d'), s * (c.halfW + 0.12), c.surface + 0.06, 0);
      for (const s of [-1, 1]) { board(9, 0, s * 6.5, s > 0 ? Math.PI : 0, 0.7); board(13, s * 4.5, 0, -s * Math.PI / 2, 0.7); stand(14, 0, s * 7.4, s > 0 ? 0 : Math.PI, 6); stand(20, s * 5.6, 0, s * Math.PI / 2, 6); }
      env.shadow = 5;
    }
  } else if (sport === 'tennis') {
    const c = COURTS.tennis, L = c.halfL, X = c.halfW, w = 0.07; Object.assign(env, outdoor, { shadow: 15 });
    flat(90, 90, textured(speckle('#2e7d5b', 0.05), 16, 16)); flat(X * 2, L * 2, textured(speckle('#2a62a8', 0.05), 6, 10), 0.004);
    for (const s of [-1, 1]) { line(w, L * 2, s * X, 0, 0.012); line(w, L * 2, s * c.singleW, 0, 0.012); line(X * 2, 0.1, 0, s * L, 0.012); line(c.singleW * 2, w, 0, s * c.longD, 0.012); } line(w, c.longD * 2, 0, 0, 0.012);
    netMesh(X + 0.6, c.net, c.net, 'rgba(18,22,22,.8)', 11); for (const s of [-1, 1]) post(s * (X + 0.6), 1.07, 0.05, '#2b3b35');
    for (const s of [-1, 1]) { board(26, 0, s * 18, s > 0 ? Math.PI : 0, 1.1); board(36, s * 9.6, 0, -s * Math.PI / 2, 1.1); stand(28, 0, s * 18.8, s > 0 ? 0 : Math.PI, 9, '#38606b'); stand(38, s * 10.4, 0, s * Math.PI / 2, 9, '#38606b'); }
  } else if (sport === 'volleyball') {
    const c = COURTS.volleyball; Object.assign(env, outdoor, { sky: '#8fd3f0', ground: '#c9a46a', shadow: 12 });
    flat(120, 120, textured(speckle('#e3c48d', 0.09, 16000), 20, 20)); const tape = new THREE.MeshBasicMaterial({ color: '#1c5fb0' }); const band = (w, d, x, z) => flat(w, d, tape, 0.012, x, z);
    for (const s of [-1, 1]) { band(0.08, c.halfL * 2, s * c.halfW, 0); band(c.halfW * 2 + 0.08, 0.08, 0, s * c.halfL); }
    netMesh(c.halfW + 0.3, c.net, 0.95, 'rgba(20,24,24,.75)', 16); for (const s of [-1, 1]) post(s * (c.halfW + 0.5), 2.5, 0.06, '#f6d743');
    const sea = flat(300, 90, new THREE.MeshPhongMaterial({ color: '#1d8fb0', shininess: 90, specular: '#9fd6e6' }), 0.02, 0, -78); sea.receiveShadow = false; flat(300, 1.4, new THREE.MeshBasicMaterial({ color: '#f6fbfb', transparent: true, opacity: 0.7 }), 0.03, 0, -33);
    for (const [x, z, h] of [[-12, -15, 6], [13, -13, 7], [-15, -4, 7.4], [16, 4, 6.4], [-14, 11, 6], [14, 15, 7]]) palm(x, z, h);
    for (const s of [-1, 1]) { board(16, s * 6.6, 0, -s * Math.PI / 2); stand(18, s * 7.4, 0, s * Math.PI / 2, 5, '#b58a52', 0.4); }
    for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (9 + i % 3 * 3.4), u = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10), mat(['#e2553d', '#f6d743', '#2f8fce'][i % 3])); u.position.set(x, 2.4, -19 - i % 2 * 3); u.castShadow = true; group.add(u); box(0.05, 2.4, 0.05, white, x, 1.2, -19 - i % 2 * 3); }
  } else if (sport === 'hurdles') {
    Object.assign(env, outdoor, { shadow: 12 }); const mid = -TRACK.length / 2;
    flat(260, 320, textured(speckle('#4f9a49', 0.08), 50, 60), -0.03, 0, mid); flat(TRACK.lane * 4 + 2.4, 150, textured(speckle('#b8452f', 0.09), 4, 60), 0, 0, mid);
    for (let i = 0; i <= 4; i++) line(0.05, 140, (i - 2) * TRACK.lane, mid); line(TRACK.lane * 4, 0.12, 0, -0.35); line(TRACK.lane * 4, 0.35, 0, -TRACK.length);
    for (let i = 0; i < 4; i++) { const n = flat(0.8, 1.1, new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(64, 96, c => { c.fillStyle = '#fff'; c.font = '800 90px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText(i + 1, 32, 80); }) }), 0.012, (i - 1.5) * TRACK.lane, 1.2); n.name = 'lane'; }
    for (const s of [-1, 1]) { box(0.12, 3.4, 0.12, white, s * 3.5, 1.7, -TRACK.length); board(120, s * 5.6, mid, -s * Math.PI / 2, 0.8); stand(130, s * 6.6, mid, s * Math.PI / 2, 6, '#3b5f72'); }
    const arch = box(7.2, 0.9, 0.15, new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 128, (c, W, H) => { c.fillStyle = '#d9472f'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '800 92px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText('BHAAG BHAI BHAAG', W / 2, 96); }) }), 0, 3.5, -TRACK.length); arch.castShadow = false;
    for (let i = 0; i < 12; i++) tree((i % 2 ? 1 : -1) * (19 + i % 3 * 4), -i * 11, 1.6);
  } else if (sport === 'boxing') {
    Object.assign(env, { sky: '#0b1518', shadow: 5, sun: [2.5, 12, 2], sunPower: 3, ambient: 1.25 }); flat(60, 60, mat('#24343a'), -0.72); const R = 3.1;
    box(R * 2 + 0.9, 0.7, R * 2 + 0.9, mat('#0f4c81'), 0, -0.36, 0); flat(R * 2 + 0.7, R * 2 + 0.7, textured(speckle('#d9d6c8', 0.05), 3, 3), 0);
    const logo = flat(3.4, 3.4, new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(512, 512, (c, W) => { c.strokeStyle = '#d9472f'; c.lineWidth = 16; c.beginPath(); c.arc(W / 2, W / 2, 235, 0, 7); c.stroke(); c.fillStyle = '#d9472f'; c.textAlign = 'center'; c.font = '800 110px Bahnschrift, "Arial Narrow", sans-serif'; c.fillText('DANGAL', W / 2, W / 2 + 10); c.font = '700 44px Bahnschrift, sans-serif'; c.fillText('KHEL ADDA', W / 2, W / 2 + 70); }) }), 0.004); logo.rotation.z = Math.PI / 2;
    for (const [i, c] of ['#d9472f', '#f4f4ef', '#2c6fc0'].entries()) for (const s of [-1, 1]) { const y = 0.5 + i * 0.38; box(R * 2, 0.045, 0.045, mat(c), 0, y, s * R); box(0.045, 0.045, R * 2, mat(c), s * R, y, 0); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 12), mat('#c9d0d2')); o.position.set(x * (R + 0.08), 0.72, z * (R + 0.08)); group.add(o); box(0.2, 1, 0.2, mat(x === z ? '#d9472f' : '#2c6fc0'), x * R, 0.85, z * R); }
    for (const s of [-1, 1]) { board(13, 0, s * 6, s > 0 ? Math.PI : 0, 0.9); board(13, s * 6, 0, -s * Math.PI / 2, 0.9); stand(16, 0, s * 6.6, s > 0 ? 0 : Math.PI, 9, '#1d2a30', 0.1); stand(16, s * 6.6, 0, s * Math.PI / 2, 9, '#1d2a30', 0.1); }
    for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) { const o = box(1.1, 0.1, 1.1, new THREE.MeshBasicMaterial({ color: '#fff6da' }), x, 6.2, z); o.castShadow = false; }
  } else if (sport === 'bowling') {
    Object.assign(env, { sky: '#1a1430', fog: [26, 60], shadow: 7, sun: [3, 11, 5], sunPower: 2, ambient: 1.9 }); const L = LANE.length, mid = -L / 2 - 0.5;
    flat(24, 12, textured(speckle('#5a3f86', 0.12), 6, 3), -0.03, 0, 6.2); flat(24, 36, mat('#2b2140'), -0.12, 0, -10);
    const lanes = canvasTexture(256, 1024, (c, W, H) => { for (let i = 0; i < 13; i++) { c.fillStyle = `hsl(${33 + i % 3 * 2} 56% ${60 + (i * 7 % 5) * 2}%)`; c.fillRect(i * W / 13, 0, W / 13 + 1, H); c.fillStyle = '#7a4d2322'; c.fillRect(i * W / 13, (i * 331) % H, W / 13, 3); } c.fillStyle = '#3b2413'; for (let i = -3; i <= 3; i++) { const x = W / 2 + i * W / 8, y = H * 0.69 + Math.abs(i) * 14; c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 7, y); c.lineTo(x - 7, y); c.fill(); } });
    for (const k of [-3, -2, -1, 0, 1, 2, 3]) { const x = k * 1.75; const f = flat(LANE.half * 2, L + 3.2, new THREE.MeshPhongMaterial({ map: lanes, shininess: 60, specular: '#55504a' }), 0, x, mid - 0.6); f.receiveShadow = true; for (const s of [-1, 1]) flat(0.24, L + 3.2, mat('#3c3550'), -0.07, x + s * (LANE.half + 0.13), mid - 0.6); box(0.18, 0.12, L + 2, mat('#6d55a8'), x + 0.875, -0.02, mid);
      if (k) for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.37, 8), mat('#f6f4ec')); p.position.set(x + (i - r / 2) * LANE.gap, 0.19, -L - r * LANE.gap * 0.866); group.add(p); } }
    flat(13.5, 3.2, textured(wood(), 3, 1), -0.004, 0, 1.9); line(12.3, 0.05, 0, 0.28, 0.004);
    box(13.4, 1.5, 0.3, new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#d9472f'); g.addColorStop(0.5, '#f0a51e'); g.addColorStop(1, '#5b2a86'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '800 80px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText('GIRA DE SAB!  STRIKE!  GIRA DE SAB!', W / 2, 92, W - 40); }) }), 0, 1.85, -L - 0.6); box(16, 3, 0.2, mat('#0e0a18'), 0, 0, -L - 2.4);
    for (const s of [-1, 1]) box(0.3, 5, 26, mat('#3a2c5c'), s * 7, 2, -7); for (let i = 0; i < 6; i++) { const o = box(13, 0.06, 0.12, new THREE.MeshBasicMaterial({ color: ['#ff6a4d', '#f6d743', '#58c7ff'][i % 3] }), 0, 4.3, -i * 2.6 + 1); o.castShadow = false; }
  } else if (sport === 'rickshaw') {
    Object.assign(env, outdoor, { sky: '#f2c9a0', fog: [45, 120], shadow: 16 }); const mid = -ROAD.length / 2, len = ROAD.length + 160;
    flat(200, len, textured(speckle('#c9a873', 0.1), 30, 80), -0.04, 0, mid); flat(ROAD.half * 2, len, textured(speckle('#4b4f52', 0.1), 2, 120), 0, 0, mid); for (const s of [-1, 1]) { line(0.12, len, s * (ROAD.half - 0.2), mid); box(1.6, 0.18, len, mat('#b9ac98'), s * (ROAD.half + 0.8), 0.05, mid); }
    const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 2.2), white, 3 * 110), M = new THREE.Matrix4(); dash.userData.keep = true; for (let i = 0; i < 330; i++) dash.setMatrixAt(i, M.makeRotationX(-Math.PI / 2).setPosition(((i % 3) - 1) * 2.1, 0.012, 30 - Math.floor(i / 3) * 5.4)); dash.frustumCulled = false; group.add(dash);
    line(ROAD.half * 2, 0.3, 0, -0.9); const cloth = ['#e7a977', '#7fb7b3', '#e9cf83', '#c98a9b', '#9db77f', '#8fa6cf', '#d9785a'], shops = ['CHAI WALA', 'SHARMA SWEETS', 'PAAN CORNER', 'MOBILE REPAIR', 'JUICE CENTRE', 'BITTU GARAGE', 'SAREE HOUSE', 'MOMO POINT'];
    const signs2 = shops.map((n, i) => new THREE.MeshLambertMaterial({ map: canvasTexture(256, 48, (c, W, H) => { const [bg, fg] = BOARD_COLORS[i % 6]; c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.font = '800 34px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText(n, W / 2, 36, W - 16); }) }));
    for (let i = 0; i < 62; i++) for (const s of [-1, 1]) { const h = 4 + (i * 37 + (s > 0 ? 11 : 0)) % 6, z = 18 - i * 9, x = s * (ROAD.half + 5), k = (i * 3 + (s > 0 ? 2 : 0)); box(5, h, 8.4, mat(cloth[k % 7]), x, h / 2, z).castShadow = false; const f = x - s * 2.52; box(0.06, 2.1, 5.6, mat('#3a3f42'), f, 1.1, z); box(1.3, 0.07, 6.4, mat(cloth[(k + 3) % 7]), f - s * 0.6, 2.5, z).rotation.z = s * 0.2; for (let w = 0; w < 3; w++) if (h > 5) box(0.06, 1, 1.1, mat(k % 2 ? '#2f4854' : '#f2c66b'), f, 4.1, z + (w - 1) * 2.4);
      if (i < 40) { const b = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.9), signs2[k % 8]); b.position.set(f - s * 0.08, 3.1, z); b.rotation.y = -s * Math.PI / 2; group.add(b); } if (i % 5 === 2) tree(s * (ROAD.half + 1.6), z + 4.5, 0.7); if (i % 2) seats.push(V(s * (ROAD.half + 1.2 + Math.random()), 0.45, z + 2), V(s * (ROAD.half + 1 + Math.random()), 0.45, z - 1.5)); }
    const arch = box(ROAD.half * 2 + 1.4, 1, 0.2, new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 128, (c, W, H) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#fff' : '#111'; c.fillRect(x * 32, y * 32, 32, 32); } c.fillStyle = '#d9472f'; c.fillRect(230, 0, 564, H); c.fillStyle = '#fff'; c.font = '800 84px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText('MANZIL AA GAYI', W / 2, 94, 540); }) }), 0, 4.6, -ROAD.length); arch.castShadow = false; for (const s of [-1, 1]) box(0.16, 4.8, 0.16, white, s * (ROAD.half + 0.6), 2.4, -ROAD.length); line(ROAD.half * 2, 0.8, 0, -ROAD.length);
  } else if (sport === 'tug') {
    Object.assign(env, outdoor, { sky: '#a9d3e6', shadow: 7 }); flat(120, 120, textured(speckle('#6aa152', 0.1), 24, 24), -0.02); flat(13, 4.2, textured(speckle('#c99f63', 0.12), 5, 2), 0); line(0.09, 3.6, 0, 0); for (const s of [-1, 1]) { const o = flat(0.09, 3.6, new THREE.MeshBasicMaterial({ color: '#e0352b' }), 0.009, s * 1.4, 0); o.receiveShadow = false; }
    board(24, 0, -5, 0, 0.9); stand(26, 0, -5.8, Math.PI, 7, '#8a5a3a', 0.3); for (const s of [-1, 1]) { board(9, s * 10, -1.5, -s * Math.PI / 2, 0.9); stand(10, s * 10.8, -1.5, s * Math.PI / 2, 5, '#8a5a3a', 0.3); }
    const flags = ['#e0352b', '#f6d743', '#2f8fce', '#3fa35c', '#f08a24']; for (let r = 0; r < 2; r++) for (let i = 0; i < 40; i++) { const u = i / 39, o = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 3), mat(flags[(i + r) % 5])); o.position.set((u - 0.5) * 24, 4.6 - Math.sin(u * Math.PI) * 1 + r * 0.9, -4.4 - r * 4); o.rotation.x = Math.PI; group.add(o); } for (const s of [-1, 1]) box(0.12, 5, 0.12, mat('#8a6a48'), s * 12, 2.5, -4.4);
    for (let i = 0; i < 9; i++) tree((i - 4) * 6.5, -17 - i % 3 * 3, 1.8);
  } else if (sport === 'cricket') {
    Object.assign(env, outdoor, { sky: '#a9d3e6', shadow: 14 }); const R = PITCH.radius;
    const grass = new THREE.Mesh(new THREE.CircleGeometry(80, 64), textured(speckle('#5f9f4b', 0.1), 26, 26)); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; grass.position.y = -0.02; group.add(grass);
    for (let i = 0; i < 4; i++) { const g = new THREE.Mesh(new THREE.RingGeometry(i * 10, i * 10 + 5, 64), mat('#69aa54')); g.rotation.x = -Math.PI / 2; g.position.y = -0.012; g.receiveShadow = true; group.add(g); }
    const rope = new THREE.Mesh(new THREE.TorusGeometry(R, 0.11, 8, 120), mat('#fbfbf6')); rope.rotation.x = Math.PI / 2; rope.position.y = 0.08; group.add(rope);
    flat(3, 21.5, textured(speckle('#cdae78', 0.1), 2, 10), 0.002);
    for (const s of [-1, 1]) { line(2.6, 0.06, 0, s * 8.7); line(0.06, 1.4, -1.3, s * 9.3); line(0.06, 1.4, 1.3, s * 9.3); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.sin(a) * (R + 1.3), z = Math.cos(a) * (R + 1.3); board(18, x, z, a + Math.PI, 1); if (i % 2 === 0 || i > 8 || i < 4) stand(18, Math.sin(a) * (R + 2.2), Math.cos(a) * (R + 2.2), a, 6, '#4b6f63'); }
    // the gully: painted buildings and a water tank behind the bowler
    const walls = ['#e7a977', '#7fb7b3', '#e9cf83', '#c98a9b', '#9db77f', '#8fa6cf'];
    for (let i = 0; i < 13; i++) { const a = Math.PI + (i - 6) * 0.17, h = 7 + (i * 37 % 6), r = R + 18, w = 9, g = new THREE.Group(); g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a; group.add(g);
      const m = new THREE.MeshLambertMaterial({ map: canvasTexture(256, 256, (c, W) => { c.fillStyle = walls[i % 6]; c.fillRect(0, 0, W, W); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { c.fillStyle = '#f6efe0'; c.fillRect(26 + x * 78, 26 + y * 78, 48, 50); c.fillStyle = (x + y + i) % 3 ? '#37505c' : '#f2c66b'; c.fillRect(31 + x * 78, 31 + y * 78, 38, 40); } }) }); const b = box(w, h, 6, m, 0, h / 2, 0, g); b.castShadow = false; if (i % 3 === 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 14), mat('#20262a')); t.position.set(1.5, h + 0.9, 0); g.add(t); } }
    for (let i = 0; i < 8; i++) tree(Math.sin(i * 0.8 + 0.4) * 54, Math.cos(i * 0.8 + 0.4) * 54, 2);
  } else {
    Object.assign(env, outdoor, { shadow: 14, sky: '#88b9d8' });
    for (let i = 0; i < 14; i++) flat(80, 4, textured(speckle(i % 2 ? '#3f9447' : '#4aa251', 0.07), 14, 1), -0.004, 0, 34 - i * 4);
    line(40, 0.12, 0, GOAL.z); line(18.3, 0.12, 0, GOAL.z + 5.5); line(26, 0.12, 0, GOAL.z + 16.5); for (const s of [-1, 1]) { line(0.12, 5.5, s * 9.15, GOAL.z + 2.75); line(0.12, 16.5, s * 13, GOAL.z + 8.25); }
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), white); spot.rotation.x = -Math.PI / 2; spot.position.y = 0.01; group.add(spot);
    const bar = (x, y, z, l, axis) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, l, 16), mat('#ffffff', 0.35)); o.position.set(x, y, z); if (axis === 'x') o.rotation.z = Math.PI / 2; o.castShadow = true; group.add(o); };
    for (const s of [-1, 1]) bar(s * GOAL.w, GOAL.h / 2, GOAL.z, GOAL.h); bar(0, GOAL.h, GOAL.z, GOAL.w * 2 + 0.12, 'x');
    const mesh = canvasTexture(512, 256, (c, W, H) => { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; for (let x = 0; x <= W; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.moveTo(0, x); c.lineTo(W, x); c.stroke(); } }), nm = new THREE.MeshBasicMaterial({ map: mesh, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(GOAL.w * 2, 2.7), nm); back.position.set(0, 1.2, GOAL.z - 1.75); back.rotation.x = -0.2; group.add(back); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.7, GOAL.h), nm); o.position.set(s * GOAL.w, GOAL.h / 2, GOAL.z - 0.85); o.rotation.y = Math.PI / 2; group.add(o); }
    board(42, 0, GOAL.z - 4.5, 0, 1); stand(50, 0, GOAL.z - 5.6, Math.PI, 12, '#3a5a78', 1); for (const s of [-1, 1]) { board(40, s * 21, 2, -s * Math.PI / 2, 1); stand(44, s * 22, 2, s * Math.PI / 2, 9, '#3a5a78', 1); }
  }

  if (signs.length) {
    const p = [], n = [], u = [], ix = []; signs.forEach(([a, b, h, v0, v1, o], i) => { p.push(a.x, 0.02, a.z, b.x, 0.02, b.z, b.x, h, b.z, a.x, h, a.z); for (let k = 0; k < 4; k++) n.push(o.x * 20, 0, o.z * 20); u.push(0, v0, 1, v0, 1, v1, 0, v1); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); for (const [k, a, c] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, c)); g.setIndex(ix); group.add(new THREE.Mesh(g, ads));
  }
  mergeStatic(group);
  const people = crowdMesh(seats, sport === 'badminton' || sport === 'table' || sport === 'boxing' || sport === 'bowling' ? 0.8 : 1.15); if (people) group.add(people.mesh);
  const crowd = (now, excite) => people?.set(now, excite);
  return { group, env, crowd, box, dispose() { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); } };
}
