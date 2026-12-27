// Venues, built from code: sports hall, tennis court, beach, athletics track, gully ground, football stadium.
import * as THREE from 'three';
import { COURTS } from '/sim.js';
import { TRACK, PITCH, GOAL } from '/solo.js';
import { V, canvasTexture } from '/human.js';

const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
export const BANNERS = ['SHARMA JI KA BETA FAN CLUB', 'EK NUMBER!', 'PAISA VASOOL', 'KHATAM, TATA, BYE BYE', 'CHAI BREAK?', 'LOG KYA KAHENGE', 'THALA FOR A REASON', 'MAUKA MAUKA', 'APNA TIME AAYEGA', 'HORN OK PLEASE', 'KYA BAAT HAI!', 'JUST LOOKING LIKE A WOW'];
const BOARD_COLORS = [['#f6d743', '#17251f'], ['#d9472f', '#fff'], ['#0f4c81', '#fff'], ['#0d6b50', '#fff'], ['#f3efe2', '#a02c1c'], ['#5b2a86', '#fff']];

export function buildArena(scene, sport) {
  const group = new THREE.Group(); scene.add(group);
  const box = (w, h, d, m, x, y, z, parent = group) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const flat = (w, d, m, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; group.add(o); return o; };
  const white = new THREE.MeshBasicMaterial({ color: '#f3f6ee' });
  const line = (w, d, x, z, y = 0.008) => flat(w, d, white, y, x, z);
  const speckle = (base, spread, n = 9000, size = 2) => { const t = canvasTexture(512, 512, (c, w) => { c.fillStyle = base; c.fillRect(0, 0, w, w); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * spread})`; c.fillRect(Math.random() * w, Math.random() * w, size, size); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const textured = (t, rx, ry, rough = 0.9) => { t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: rough }); };
  let nextBanner = Math.floor(Math.random() * BANNERS.length);
  const board = (len, x, z, turn, h = 0.85) => { // advertising boards, two slogans per side
    const n = Math.max(1, Math.round(len / 7)), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn;
    for (let i = 0; i < n; i++) { const [bg, fg] = BOARD_COLORS[(nextBanner + i) % BOARD_COLORS.length], text = BANNERS[nextBanner++ % BANNERS.length];
      const o = new THREE.Mesh(new THREE.BoxGeometry(len / n - 0.05, h, 0.1), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTexture(1024, 128, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.font = '800 78px Bahnschrift, "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 5, W - 60); }) }));
      o.position.set((i - (n - 1) / 2) * len / n, h / 2, 0); o.castShadow = true; g.add(o); }
    group.add(g);
  };
  const seats = [];
  const stand = (len, x, z, turn, rows = 7, color = '#24403b', from = 0.7) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; const m = mat(color, 0.95);
    for (let r = 0; r < rows; r++) { const o = box(len, 0.55 + from, 1, m, 0, from / 2 + r * 0.5, r + 0.6, g); o.castShadow = false;
      for (let i = -len / 2 + 0.5; i < len / 2; i += 0.66) if (Math.random() < 0.8) seats.push(V(i + Math.random() * 0.15, from + 0.62 + r * 0.5, r + 0.6).applyAxisAngle(V(0, 1, 0), turn).add(V(x, 0, z))); }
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
    const sea = flat(300, 90, new THREE.MeshStandardMaterial({ color: '#1d8fb0', roughness: 0.18, metalness: 0.1 }), 0.02, 0, -78); sea.receiveShadow = false; flat(300, 1.4, new THREE.MeshBasicMaterial({ color: '#f6fbfb', transparent: true, opacity: 0.7 }), 0.03, 0, -33);
    for (const [x, z, h] of [[-12, -15, 6], [13, -13, 7], [-15, -4, 7.4], [16, 4, 6.4], [-14, 11, 6], [14, 15, 7]]) palm(x, z, h);
    for (const s of [-1, 1]) { board(16, s * 6.6, 0, -s * Math.PI / 2); stand(18, s * 7.4, 0, s * Math.PI / 2, 5, '#b58a52', 0.4); }
    for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (9 + i % 3 * 3.4), u = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10), mat(['#e2553d', '#f6d743', '#2f8fce'][i % 3])); u.position.set(x, 2.4, -19 - i % 2 * 3); u.castShadow = true; group.add(u); box(0.05, 2.4, 0.05, white, x, 1.2, -19 - i % 2 * 3); }
  } else if (sport === 'hurdles') {
    Object.assign(env, outdoor, { shadow: 12 }); const mid = -TRACK.length / 2;
    flat(260, 320, textured(speckle('#4f9a49', 0.08), 50, 60), -0.03, 0, mid); flat(TRACK.lane * 4 + 2.4, 150, textured(speckle('#b8452f', 0.09), 4, 60), 0, 0, mid);
    for (let i = 0; i <= 4; i++) line(0.05, 140, (i - 2) * TRACK.lane, mid); line(TRACK.lane * 4, 0.12, 0, -0.35); line(TRACK.lane * 4, 0.35, 0, -TRACK.length);
    for (let i = 0; i < 4; i++) { const n = flat(0.8, 1.1, new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(64, 96, c => { c.fillStyle = '#fff'; c.font = '800 90px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText(i + 1, 32, 80); }) }), 0.012, (i - 1.5) * TRACK.lane, 1.2); n.name = 'lane'; }
    for (const s of [-1, 1]) { box(0.12, 3.4, 0.12, white, s * 3.5, 1.7, -TRACK.length); board(120, s * 5.6, mid, -s * Math.PI / 2, 0.8); stand(130, s * 6.6, mid, s * Math.PI / 2, 6, '#3b5f72'); }
    const arch = box(7.2, 0.9, 0.15, new THREE.MeshStandardMaterial({ map: canvasTexture(1024, 128, (c, W, H) => { c.fillStyle = '#d9472f'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '800 92px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText('BHAAG BHAI BHAAG', W / 2, 96); }) }), 0, 3.5, -TRACK.length); arch.castShadow = false;
    for (let i = 0; i < 12; i++) tree((i % 2 ? 1 : -1) * (19 + i % 3 * 4), -i * 11, 1.6);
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
      const m = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(256, 256, (c, W) => { c.fillStyle = walls[i % 6]; c.fillRect(0, 0, W, W); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { c.fillStyle = '#f6efe0'; c.fillRect(26 + x * 78, 26 + y * 78, 48, 50); c.fillStyle = (x + y + i) % 3 ? '#37505c' : '#f2c66b'; c.fillRect(31 + x * 78, 31 + y * 78, 38, 40); } }) }); const b = box(w, h, 6, m, 0, h / 2, 0, g); b.castShadow = false; if (i % 3 === 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 14), mat('#20262a')); t.position.set(1.5, h + 0.9, 0); g.add(t); } }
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

  // Spectators: instanced bodies, heads and raised arms
  const N = seats.length, up = V(0, 1, 0);
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.17, 0.3, 3, 8), mat('#fff', 1), N), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 10, 8), mat('#fff', 0.9), N), hair = new THREE.InstancedMesh(new THREE.SphereGeometry(0.124, 10, 6, 0, 7, 0, 1.5), mat('#fff', 1), N), arms = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.36, 2, 6), mat('#fff', 0.9), N * 2);
  const c = new THREE.Color(), shirts = ['#d8573f', '#3b78b8', '#e2c044', '#dfe5df', '#4d8f73', '#815a96', '#e88a3a', '#2f3f49'], skins = ['#8d5a3b', '#c68a5e', '#a9714b', '#d9a47a'];
  seats.forEach((s, i) => { const r = Math.random(); body.setColorAt(i, c.set(shirts[Math.floor(r * 8)])); heads.setColorAt(i, c.set(skins[i * 7 % 4])); hair.setColorAt(i, c.set(i % 9 === 0 ? '#e8872e' : i % 13 === 0 ? '#8d8782' : '#17110e')); arms.setColorAt(i * 2, c.set(skins[i * 7 % 4])); arms.setColorAt(i * 2 + 1, c); });
  for (const m of [body, heads, hair, arms]) { m.frustumCulled = false; if (N) group.add(m); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), at = V();
  const crowd = (now, excite) => { for (let i = 0; i < N; i++) { const s = seats[i], up_ = i % 3 !== 0 && excite > 0.05, y = s.y + (up_ ? Math.abs(Math.sin(now * (5 + i % 3) + i)) * 0.26 * excite : 0);
    m.makeTranslation(s.x, y, s.z); body.setMatrixAt(i, m); m.makeTranslation(s.x, y + 0.41, s.z); heads.setMatrixAt(i, m); m.makeTranslation(s.x, y + 0.43, s.z); hair.setMatrixAt(i, m);
    for (const k of [0, 1]) { const lift = up_ ? 0.42 * Math.min(1, excite * 1.6) : 0; q.setFromAxisAngle(up, i + k * Math.PI); at.set(s.x + (k ? 0.19 : -0.19), y + 0.02 + lift, s.z); m.compose(at, q, one); arms.setMatrixAt(i * 2 + k, m); } }
    for (const o of [body, heads, hair, arms]) o.instanceMatrix.needsUpdate = true; };
  crowd(0, 0);
  return { group, env, crowd, box, dispose() { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } o.dispose?.(); }); } };
}
