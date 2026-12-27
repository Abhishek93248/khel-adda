// Venues, built from code: sports hall, courts, beach, archery range, bowling alley, street circuit, fairground, rooftops, stadium.
import * as THREE from 'three';
import { COURTS } from '/sim.js';
import { GOAL } from '/solo.js';
import { LANE } from '/bowling.js';
import { ROAD, HALF, place } from '/race.js';
import { BOW } from '/archery.js';
import { SKY } from '/kite.js';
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

  const cloth = ['#e7a977', '#7fb7b3', '#e9cf83', '#c98a9b', '#9db77f', '#8fa6cf', '#d9785a'];
  /** A painted house: flat roof, windows, sometimes a water tank. All plain colours, so a whole street draws at once. */
  const house = (x, z, w, d, h, turn, k, base = 0) => {
    const g = new THREE.Group(); g.position.set(x, base, z); g.rotation.y = turn; group.add(g); const put = (...a) => { const o = box(...a, g); o.castShadow = false; return o; };
    put(w, h, d, mat(cloth[k % 7]), 0, h / 2, 0); put(w + 0.3, 0.35, d + 0.3, mat(cloth[(k + 2) % 7]), 0, h + 0.1, 0);
    for (let y = 1.6; y < h - 1.2; y += 2.7) for (let i = 0; i < Math.floor(w / 2.4); i++) { const wx = (i - (Math.floor(w / 2.4) - 1) / 2) * 2.3; put(1.15, 1.3, 0.08, mat('#f6efe0'), wx, y + 0.5, d / 2 + 0.02); put(0.9, 1.05, 0.1, mat((k + i + Math.floor(y)) % 3 ? '#37505c' : '#f2c66b'), wx, y + 0.5, d / 2 + 0.04); }
    if (k % 3 === 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 12), mat('#20262a')); t.position.set(w * 0.2, h + 0.95, 0); g.add(t); }
  };
  const bunting = (x0, z0, x1, z1, y, n = 26) => { const c = ['#e0352b', '#f6d743', '#2f8fce', '#3fa35c', '#f08a24', '#e0357f']; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, o = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 3), mat(c[i % 6])); o.position.set(x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI) * 0.9, z0 + (z1 - z0) * u); o.rotation.x = Math.PI; group.add(o); } for (const [x, z] of [[x0, z0], [x1, z1]]) box(0.12, y + 0.2, 0.12, mat('#8a6a48'), x, y / 2, z); };
  const banner = (w, h, text, bg, x, y, z, turn = 0, size = 88) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvasTexture(1024, 128, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = `800 ${size}px Bahnschrift, "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 5, W - 40); }) })); o.position.set(x, y, z); o.rotation.y = turn; group.add(o); return o; };

  const env = { sky: '#0c2422', fog: [22, 60], sun: [4, 15, 3], sunPower: 2.5, ambient: 1.5, ground: '#6b5136', shadow: 10 };
  const outdoor = { top: '#3f93d6', sky: '#bfe0ee', fog: [60, 170], sunPower: 3, ambient: 1.6, sun: [9, 16, 7] };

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
    const c = COURTS.volleyball; Object.assign(env, outdoor, { sky: '#cdebf2', shadow: 12 });
    flat(120, 120, textured(speckle('#e3c48d', 0.09, 16000), 20, 20)); const tape = new THREE.MeshBasicMaterial({ color: '#1c5fb0' }); const band = (w, d, x, z) => flat(w, d, tape, 0.012, x, z);
    for (const s of [-1, 1]) { band(0.08, c.halfL * 2, s * c.halfW, 0); band(c.halfW * 2 + 0.08, 0.08, 0, s * c.halfL); }
    netMesh(c.halfW + 0.3, c.net, 0.95, 'rgba(20,24,24,.75)', 16); for (const s of [-1, 1]) post(s * (c.halfW + 0.5), 2.5, 0.06, '#f6d743');
    const sea = flat(300, 90, new THREE.MeshPhongMaterial({ color: '#1d8fb0', shininess: 90, specular: '#9fd6e6' }), 0.02, 0, -78); sea.receiveShadow = false; flat(300, 1.4, new THREE.MeshBasicMaterial({ color: '#f6fbfb', transparent: true, opacity: 0.7 }), 0.03, 0, -33);
    for (const [x, z, h] of [[-12, -15, 6], [13, -13, 7], [-15, -4, 7.4], [16, 4, 6.4], [-14, 11, 6], [14, 15, 7]]) palm(x, z, h);
    for (const s of [-1, 1]) { board(16, s * 6.6, 0, -s * Math.PI / 2); stand(18, s * 7.4, 0, s * Math.PI / 2, 5, '#b58a52', 0.4); }
    for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (9 + i % 3 * 3.4), u = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10), mat(['#e2553d', '#f6d743', '#2f8fce'][i % 3])); u.position.set(x, 2.4, -19 - i % 2 * 3); u.castShadow = true; group.add(u); box(0.05, 2.4, 0.05, white, x, 1.2, -19 - i % 2 * 3); }
  } else if (sport === 'archery') {
    Object.assign(env, outdoor, { shadow: 9, fog: [90, 230] }); flat(300, 300, textured(speckle('#5da04c', 0.08), 60, 60), -0.03, 0, -40);
    for (let i = 0; i < 9; i++) flat(BOW.gap * 4 + 5, 5, mat('#68ad55'), -0.015, 0, -5 - i * 10); line(BOW.gap * 4 + 3, 0.1, 0, -0.5); for (let i = -2; i <= 2; i++) { line(0.06, 76, i * BOW.gap, -39); }
    for (const d of [20, 30, 40, 50, 60]) { for (const s of [-1, 1]) { const o = banner(1.5, 0.7, `${d} m`, '#0f4c81', s * (BOW.gap * 2 + 1.6), 0.75, -d, 0, 110); o.scale.x = 1; box(0.06, 0.5, 0.06, white, s * (BOW.gap * 2 + 1.6), 0.25, -d); } }
    for (const s of [-1, 1]) { board(70, s * (BOW.gap * 2 + 3.4), -35, -s * Math.PI / 2, 0.9); stand(50, s * (BOW.gap * 2 + 4.6), -26, s * Math.PI / 2, 5, '#8a5a3a', 0.3); } board(24, 0, -74, 0, 1.2); banner(16, 2, 'TEER NISHAANE PE', '#d9472f', 0, 4.4, -75); for (const s of [-1, 1]) box(0.25, 5.4, 0.25, mat('#8a6a48'), s * 8.1, 2.7, -75.1);
    for (let i = 0; i < 26; i++) tree(-50 + i * 4, -84 - (i * 7) % 5 * 2.4, 1.8 + (i % 3) * 0.4); for (let i = 0; i < 7; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(30, 14, 8), mat(i % 2 ? '#7fae78' : '#6f9f74')); h.scale.y = 0.42; h.position.set(-120 + i * 40, -4, -150 - (i % 3) * 14); group.add(h); }
  } else if (sport === 'brawl') {
    Object.assign(env, outdoor, { top: '#4b3f8f', sky: '#ffb27a', fog: [50, 150], shadow: 8, sun: [6, 13, 5], ambient: 1.55 }); flat(300, 300, mat('#7a6250'), -14);
    const c = ['#ee4a35', '#2c86f0', '#f0a51e', '#2fa36b', '#8a5fd0']; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (Math.hypot(i - 3, j - 3) < 3.7) box(2.6, 0.5, 2.6, mat(c[(i * 2 + j) % 5]), (i - 3) * 2.65, -3.3 + ((i * 3 + j) % 3) * 0.07, (j - 3) * 2.65); box(21, 10, 21, mat('#c98a6b'), 0, -8.6, 0); // mattresses below catch whoever falls
    for (let ring = 0; ring < 3; ring++) for (let i = 0, n = 14 + ring * 7; i < n; i++) { const a = i / n * Math.PI * 2 + ring * 0.2, r = 21 + ring * 13, h = 9 + (i * 37 + ring * 11) % 8 + ring * 2; house(Math.sin(a) * r, Math.cos(a) * r, 7.5, 7.5, h, a + Math.PI, i * 3 + ring, -14); if (ring === 0 && i % 2) for (let k = 0; k < 6; k++) seats.push(V(Math.sin(a) * (r - 2.6) + Math.cos(a) * (k - 2.5) * 1.1, h - 13.4, Math.cos(a) * (r - 2.6) - Math.sin(a) * (k - 2.5) * 1.1)); }
    for (const [x0, z0, x1, z1] of [[-10, -10, 10, -10], [-10, -10, -10, 10], [10, -10, 10, 10]]) bunting(x0, z0, x1, z1, 4.4, 30); banner(9, 1.2, 'TAKIYA FIGHT', '#e0357f', 0, 3.2, -9.9); for (const s of [-1, 1]) banner(5, 0.9, 'KHEL ADDA', '#0f4c81', s * 9.9, 2.8, 0, -s * Math.PI / 2);
  } else if (sport === 'bowling') {
    Object.assign(env, { top: '#0f0a22', sky: '#1a1430', fog: [26, 60], shadow: 8, sun: [2.4, 11, 4], sunPower: 2.3, ambient: 1.7 }); const L = LANE.length, end = L + LANE.deck, glow = c => new THREE.MeshBasicMaterial({ color: c });
    flat(26, 12, textured(speckle('#5a3f86', 0.12), 6, 3), -0.03, 0, 6.4); flat(26, 44, mat('#120d1f'), -0.8, 0, -12);
    const lanes = canvasTexture(512, 2048, (c, W, H) => { for (let i = 0; i < 26; i++) for (let j = -1; j < 5; j++) { c.fillStyle = `hsl(${31 + (i * 5 + j * 3) % 6} 55% ${55 + ((i * 7 + j * 11) % 5) * 2.4}%)`; c.fillRect(i * W / 26, (j + (i % 4) / 4) * H / 5, W / 26 - 0.6, H / 5 - 2); } const oil = c.createLinearGradient(0, H * 0.45, 0, H); oil.addColorStop(0, '#fff0'); oil.addColorStop(0.3, '#ffffff30'); oil.addColorStop(1, '#ffffff22'); c.fillStyle = oil; c.fillRect(0, H * 0.45, W, H); c.fillStyle = '#3b2413'; for (let i = -3; i <= 3; i++) { const x = W / 2 + i * W / 8, y = H * 0.7 + Math.abs(i) * 26; c.beginPath(); c.moveTo(x, y - 46); c.lineTo(x + 13, y); c.lineTo(x - 13, y); c.fill(); } for (let i = -4; i <= 4; i++) { c.beginPath(); c.arc(W / 2 + i * W / 11, H * 0.86, 6, 0, 7); c.fill(); } });
    for (const k of [-3, -2, -1, 0, 1, 2, 3]) { const x = k * 1.95, m = new THREE.MeshPhongMaterial({ map: lanes, shininess: 90, specular: '#5d5850', transparent: !k, opacity: k ? 1 : 0.86 }), f = flat(LANE.half * 2, end + 0.4, m, 0, x, -end / 2 + 0.2); f.receiveShadow = true;
      for (const s of [-1, 1]) { flat(0.29, L + 0.4, mat('#2a243c'), -0.1, x + s * (LANE.half + 0.145), -L / 2 + 0.2); box(0.03, 0.12, L, mat('#8d7bc4'), x + s * (LANE.wall - 0.01), -0.03, -L / 2); box(0.05, 0.75, LANE.deck + 0.9, mat('#241d38'), x + s * (LANE.wall + 0.03), 0.33, -L - LANE.deck / 2 - 0.2).castShadow = false; box(0.035, 0.03, L, glow(k ? '#6a4fd0' : '#ff5fa2'), x + s * (LANE.wall + 0.08), 0.05, -L / 2).castShadow = false; }
      if (k) for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.055, 0.37, 8), mat('#f6f4ec')); p.position.set(x + (i - r / 2) * LANE.gap, 0.19, -L - r * LANE.gap * 0.866); group.add(p); } }
    flat(14.6, 5.4, textured(wood(), 4, 2), -0.004, 0, 2.95); line(LANE.half * 2, 0.05, 0, 0.24, 0.004); box(16, 1.2, 0.1, mat('#0a0714'), 0, -0.1, -L - 2.05);
    box(14.6, 1.7, 0.3, new THREE.MeshLambertMaterial({ emissive: '#555', map: canvasTexture(2048, 220, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, 0); ['#d9472f', '#f0a51e', '#e0357f', '#5b2a86', '#1f65b8'].forEach((k, i) => g.addColorStop(i / 4, k)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '800 130px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText('GIRA DE SAB!   STRIKE!   GIRA DE SAB!', W / 2, 155, W - 60); }) }), 0, 1.6, -L - 0.35).castShadow = false;
    for (const s of [-1, 1]) { box(0.3, 5, 28, mat('#33265a'), s * 7.6, 2, -7); for (let i = 0; i < 6; i++) box(0.06, 0.12, 3.2, glow(['#ff5fa2', '#58c7ff', '#f6d743'][i % 3]), s * 7.42, 1.2 + (i % 3) * 0.6, 3 - i * 3.6).castShadow = false; } for (let i = 0; i < 7; i++) box(14.4, 0.06, 0.12, glow(['#ff6a4d', '#f6d743', '#58c7ff'][i % 3]), 0, 4.3, -i * 2.5 + 1).castShadow = false;
    const rack = V(3.1, 0, 3.4); box(0.5, 0.5, 2.2, mat('#2b2140'), rack.x, 0.25, rack.z); ['#2b3fb8', '#5a2020', '#e0357f', '#1c1c1c', '#2fa36b', '#f08a24'].forEach((c, i) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), mat(c)); o.position.set(rack.x, 0.62, rack.z - 0.85 + i * 0.34); o.castShadow = true; group.add(o); });
  } else if (sport === 'rickshaw') {
    Object.assign(env, outdoor, { top: '#5aa6dd', sky: '#f6d9b4', fog: [70, 210], shadow: 13, ambient: 1.7 }); flat(500, 420, textured(speckle('#c4a26c', 0.1), 90, 76), -0.06, 60, -20);
    const ribbon = (in0, out0, y, m, from = 0, to = ROAD.length, rep = 6) => { const p = [], n = [], u = [], ix = [], k = to - from; for (let i = 0; i <= k; i++) { const s = from + i, a = place(s, in0), b = place(s, out0); p.push(a.x, y, a.z, b.x, y, b.z); n.push(0, 1, 0, 0, 1, 0); u.push(0, i / rep, 1, i / rep); if (i < k) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new THREE.BufferGeometry(); for (const [t, a, c] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2]]) g.setAttribute(t, new THREE.Float32BufferAttribute(a, c)); g.setIndex(ix); const o = new THREE.Mesh(g, m); o.receiveShadow = true; group.add(o); return o; };
    ribbon(-HALF, HALF, 0, textured(speckle('#55595c', 0.12), 1, 1)); for (const s of [-1, 1]) { const a = s * (HALF - 0.35), b = s * (HALF - 0.2); ribbon(Math.min(a, b), Math.max(a, b), 0.012, white); const c = s * HALF, d = s * (HALF + 2.2); ribbon(Math.min(c, d), Math.max(c, d), 0.03, mat('#b9ac98')); }
    const L = ROAD.length, away = (x, z, d) => { for (let s = 0; s < L; s += 4) { const p = ROAD.at[s]; if (Math.hypot(p.x - x, p.z - z) < d) return false; } return true; };
    for (let s = 0; s < L; s += 6) flat(0.14, 2.4, white, 0.014, place(s).x, place(s).z).rotation.z = -place(s).face;
    for (let s = 0; s < L; s += 2) for (const e of [-1, 1]) { const w = place(s + 1, e * (HALF + 0.12)), bend = Math.abs(w.bend) > 0.014, o = box(0.3, bend ? 0.42 : 0.24, 2.12, mat(bend ? (s / 2 % 2 ? '#e0352b' : '#f6f4ec') : s / 2 % 2 ? '#22272a' : '#f6d743'), w.x, 0.1, w.z); o.rotation.y = -w.face; o.castShadow = false; }
    for (let s = 6; s < L; s += 3) { const w = place(s); if (Math.abs(w.bend) > 0.02 && s % 9 === 0) { const e = -Math.sign(w.bend), p = place(s, e * (HALF + 1.1)); const o = banner(2.2, 0.9, w.bend > 0 ? '> > >' : '< < <', '#d9472f', p.x, 0.85, p.z, -p.face - e * 0.9, 110); o.userData.keep = false; } }
    const used = []; for (let s = 4, i = 0; s < L; s += 9.4, i++) for (const e of [-1, 1]) { const w = place(s, e * (HALF + 7.2)), h = 4 + (i * 37 + (e > 0 ? 11 : 0)) % 7; if (!away(w.x, w.z, HALF + 6.4) || used.some(q => Math.hypot(q.x - w.x, q.z - w.z) < 8.2)) continue; used.push(w); const turn = -w.face - e * Math.PI / 2; house(w.x, w.z, 8, 6.5, h, turn, i * 3 + (e > 0 ? 2 : 0)); const f = place(s, e * (HALF + 3.6)); const awn = box(6.4, 0.08, 1.4, mat(cloth[(i + 4) % 7]), f.x, 2.55, f.z); awn.rotation.set(0, turn, 0); awn.rotateX(0.2); awn.castShadow = false; if (i % 2) for (let k = 0; k < 3; k++) { const q = place(s + k * 1.4 - 1.4, e * (HALF + 1.5)); seats.push(V(q.x, 0.45, q.z)); } }
    const shops = ['CHAI WALA', 'SHARMA SWEETS', 'PAAN CORNER', 'MOBILE REPAIR', 'JUICE CENTRE', 'BITTU GARAGE', 'SAREE HOUSE', 'MOMO POINT'], sheet = new THREE.MeshLambertMaterial({ map: canvasTexture(512, 512, (c, W) => shops.forEach((n, i) => { const [bg, fg] = BOARD_COLORS[i % 6]; c.fillStyle = bg; c.fillRect(0, i * 64, W, 64); c.fillStyle = fg; c.font = '800 46px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText(n, W / 2, i * 64 + 48, W - 20); })) }), P = [], N = [], U = [], I = [];
    for (let i = 0; i < used.length; i++) { const w = used[i], e = 1, o = V(-w.x, 0, -w.z), near = ROAD.at.reduce((a, p) => Math.hypot(p.x - w.x, p.z - w.z) < Math.hypot(a.x - w.x, a.z - w.z) ? p : a), out = V(near.x - w.x, 0, near.z - w.z).normalize(), side = V(out.z, 0, -out.x), c = V(w.x, 3.15, w.z).addScaledVector(out, 3.38), k = i % 8, q = i * 4; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = c.clone().addScaledVector(side, a * 2.6); P.push(v.x, v.y + b * 0.42, v.z); N.push(out.x, 0, out.z); U.push((a + 1) / 2, 1 - (k + (1 - b) / 2) / 8); } I.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    const sg = new THREE.BufferGeometry(); for (const [t, a, c] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) sg.setAttribute(t, new THREE.Float32BufferAttribute(a, c)); sg.setIndex(I); group.add(new THREE.Mesh(sg, sheet));
    for (let s = 10, i = 0; s < L; s += 17, i++) { const e = i % 2 ? 1 : -1, w = place(s, e * (HALF + 2.6)); if (away(w.x, w.z, HALF + 2.2)) tree(w.x, w.z, 0.75); } for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, x = 70 + Math.cos(a) * 118, z = -30 + Math.sin(a) * 118; if (away(x, z, 22)) tree(x, z, 2.2); }
    for (let i = 0; i < 9; i++) { const x = 28 + (i % 3) * 9, z = -62 + Math.floor(i / 3) * 24; if (away(x, z, 13)) tree(x, z, 1.6); }
    const go = (s, text, bg) => { const w = place(s); banner(HALF * 2 + 1.4, 1.3, text, bg, w.x, 4.9, w.z, -w.face); for (const e of [-1, 1]) { const p = place(s, e * (HALF + 0.7)); box(0.22, 5.6, 0.22, mat('#f6f4ec'), p.x, 2.8, p.z); } }; go(1, 'MANZIL AA GAYI', '#d9472f'); go(L * 0.36, 'HORN OK PLEASE', '#0f4c81'); go(L * 0.7, 'DHEERE CHALO, GHAR PE KOI WAIT KAR RAHA HAI', '#0d6b50');
    for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) { const w = place(0.4 + j * 0.5, (i - 9.5) * 0.5); flat(0.5, 0.5, mat((i + j) % 2 ? '#111' : '#fff'), 0.02, w.x, w.z); }
  } else if (sport === 'golf') {
    Object.assign(env, outdoor, { shadow: 13, fog: [70, 200] }); flat(300, 300, textured(speckle('#79b257', 0.09), 60, 60), -0.14); const c = ['#e0352b', '#f6d743', '#2f8fce', '#3fa35c', '#e0357f'];
    for (const [x, z, k] of [[-17, -15, 0], [-8, -19, 1], [8, -19, 2], [17, -15, 3], [-20, -3, 4], [20, -3, 0], [-20, 9, 2], [20, 9, 1]]) { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, o = box(1.5, 2.4, 0.08, mat(i % 2 ? '#fffaf0' : c[k]), x + Math.sin(a) * 1.8, 1.2, z + Math.cos(a) * 1.8); o.rotation.y = a; } const top = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.7, 8), mat(c[k])); top.position.set(x, 3.2, z); top.castShadow = true; group.add(top); }
    const wheel = new THREE.Group(); wheel.position.set(-3, 9.2, -33); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const sp = box(0.14, 8, 0.14, mat('#f4efe2'), Math.sin(a) * 4, Math.cos(a) * 4, 0, wheel); sp.rotation.z = -a; box(1.3, 1.1, 1.1, mat(c[i % 5]), Math.sin(a) * 8, Math.cos(a) * 8 - 0.6, 0, wheel); } wheel.add(new THREE.Mesh(new THREE.TorusGeometry(8, 0.14, 6, 40), mat('#d9472f'))); group.add(wheel); for (const s of [-1, 1]) box(0.3, 10, 0.3, mat('#5b2a86'), -3 + s * 2.6, 4.4, -33).rotation.z = s * 0.26;
    bunting(-15, -12.5, 0, -15.5, 4.6); bunting(0, -15.5, 15, -12.5, 4.6); banner(8, 1.1, 'GULLY GOLF MELA', '#e0357f', 0, 3.6, -15.6); for (let i = 0; i < 30; i++) { const a = -2.5 + i / 29 * 5; tree(Math.sin(a) * 38, -Math.cos(a) * 38, 1.9); } for (let i = 0; i < 60; i++) { const a = Math.random() * 5 - 2.5, r = 13.6 + Math.random() * 3; seats.push(V(Math.sin(a) * r, 0.4, -Math.cos(a) * r)); }
  } else if (sport === 'kites') {
    Object.assign(env, outdoor, { top: '#2f86d8', sky: '#ffe0b0', fog: [80, 260], shadow: 8, sun: [-7, 13, 8] }); flat(400, 400, mat('#a98c6d'), -10);
    box(15, 10, 5, mat('#d98f63'), 0, -5.02, 0.6); flat(15, 5, textured(speckle('#c9784f', 0.12), 6, 2), 0, 0, 0.6); for (let i = 0; i < 38; i++) box(0.12, 0.62, 0.12, mat('#f4e6cf'), -7.4 + i * 0.4, 0.3, -1.75); box(15.2, 0.12, 0.3, mat('#f4e6cf'), 0, 0.66, -1.75); for (const s of [-1, 1]) box(0.2, 0.75, 5, mat('#f4e6cf'), s * 7.5, 0.36, 0.6);
    for (const [x, c] of [[-6.6, '#20262a'], [6.6, '#2f6fa8']]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.3, 16), mat(c)); t.position.set(x, 0.65, 1.9); t.castShadow = true; group.add(t); } bunting(-7.3, 2.8, 7.3, 2.8, 2.5, 22);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 15; i++) { const h = 7 + (i * 37 + row * 13) % 5 + row * 0.7, x = (i - 7) * (8.6 + row), z = -13 - row * 13; house(x, z, 7.6, 7.6, h, 0, i * 3 + row * 2, -10); if (row < 2) for (let k = 0; k < 4; k++) if ((i + k) % 2) seats.push(V(x - 2.4 + k * 1.6, h - 9.4, z + 2)); }
    for (let i = 0; i < 16; i++) { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 4), new THREE.MeshBasicMaterial({ color: ['#e0352b', '#7d6bf2', '#f08a24', '#3fa35c'][i % 4], side: THREE.DoubleSide })); o.scale.set(0.8, 1, 1); o.position.set((i * 17 % 90) - 45, 14 + (i * 7) % 26, -70 - (i % 4) * 8); group.add(o); }
    for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) { const o = new THREE.Mesh(new THREE.SphereGeometry(5 - k * 0.6, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff8ec' })); o.scale.y = 0.42; o.position.set(-75 + i * 25 + k * 5 - 7, 30 + (i * 5) % 14 + (k % 2), -120); group.add(o); }
  } else {
    Object.assign(env, outdoor, { shadow: 14 });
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
  mergeStatic(group, { cell: sport === 'rickshaw' ? 45 : 0 });
  const people = crowdMesh(seats, ['badminton', 'table', 'bowling'].includes(sport) ? 0.8 : 1.15); if (people) group.add(people.mesh);
  const crowd = (now, excite) => people?.set(now, excite);
  return { group, env, crowd, box, dispose() { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); } };
}
