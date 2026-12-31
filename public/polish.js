// The look: softer light on every plain surface, painted skies, glowing lamps, and dust, smoke, sparks and splashes.
import * as THREE from 'three';
import { V, canvasTexture } from '/mesh.js';
import { photos } from '/surface.js';

/* Every Lambert surface gets a light outline against the sky and a faint shine from the sun. It is a few sums per pixel, no extra passes. */
const L = THREE.ShaderLib.lambert;
if (!L.polished) {
  L.polished = true; L.fragmentShader = L.fragmentShader.replace('#include <opaque_fragment>', `
  { vec3 N = normalize(normal), E = normalize(vViewPosition); float side = 1.0 - max(0.0, dot(N, E)), flatUp = smoothstep(0.75, 0.98, dot(N, viewMatrix[1].xyz));
    outgoingLight += diffuseColor.rgb * side * side * side * 0.5 * (1.0 - flatUp);
  #if NUM_DIR_LIGHTS > 0
    float shine = pow(max(0.0, dot(N, normalize(directionalLights[0].direction + E))), 34.0); outgoingLight += reflectedLight.directDiffuse / (diffuseColor.rgb + 0.05) * shine * 0.16;
  #endif
  }
  #include <opaque_fragment>`);
}

let cloudCut;
/** The clouds of a sky photograph on their own: white where there was cloud, clear where there was blue. */
function cloudLayer() {
  if (cloudCut || !photos.day) return cloudCut; const c = document.createElement('canvas'), W = c.width = photos.day.width, H = c.height = photos.day.height / 2, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(photos.day, 0, 0); const d = x.getImageData(0, 0, W, H), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const y = Math.floor(i / 4 / W) / H, l = (a[i] + a[i + 1] + a[i + 2]) / 765, grey = 1 - (a[i + 2] - a[i]) / 110, k = Math.max(0, Math.min(1, (grey - 0.42) * 2.4)) * Math.max(0, Math.min(1, (l - 0.32) * 4)) * Math.min(1, (1.0 - y) * 14); const v = Math.min(255, 120 + l * 190); a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = k * 255; }
  x.putImageData(d, 0, 0); return cloudCut = c;
}
/** A sky painted once: colour from the horizon up, clouds, and the glow of a sun or a moon. */
export function skyTexture(e) {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clouds = cloudLayer(), t = canvasTexture(2048, 1024, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H / 2); g.addColorStop(0, e.top); g.addColorStop(0.55, e.top); g.addColorStop(0.84, e.mid ?? e.top); g.addColorStop(0.985, e.sky); g.addColorStop(1, e.sky); c.fillStyle = g; c.fillRect(0, 0, W, H / 2 + 1); c.fillStyle = e.sky; c.fillRect(0, H / 2, W, H / 2);
    const blob = (x, y, r, k, color, a) => { for (const dx of [-W, 0, W]) { if (x + dx + r < 0 || x + dx - r > W) continue; c.save(); c.translate(x + dx, y); c.scale(1, k); const q = c.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, color + a); q.addColorStop(0.5, color + (a === 'ff' ? 'cc' : '55')); q.addColorStop(1, color + '00'); c.fillStyle = q; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); } };
    if (e.stars) for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.7})`; c.fillRect(rnd() * W, rnd() * H * 0.44, 1 + rnd(), 1 + rnd()); }
    if (e.glow) { const [x, y, z] = e.glow, l = Math.hypot(x, y, z), gx = (Math.atan2(z, x) / (2 * Math.PI) + 0.5) * W, gy = (0.5 - Math.asin(y / l) / Math.PI) * H; blob(gx, gy, 330, 0.75, e.sunTint ?? '#ffe2a8', '99'); blob(gx, gy, 90, 1, '#fff3d0', 'dd'); if (e.disc !== false) blob(gx, gy, 26, 1, '#ffffff', 'ff'); }
    if (clouds) { const l = document.createElement('canvas'); l.width = W; l.height = H / 2; const q = l.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(clouds, 0, 0, W, H / 2); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = e.stars ? 0.85 : 0.5; q.fillStyle = e.cloud ?? '#ffffff'; q.fillRect(0, 0, W, H / 2); c.globalAlpha = e.stars ? 0.5 : 0.95; c.drawImage(l, 0, 0); c.globalAlpha = 1; }
    else for (let i = 0; i < (e.clouds ?? 16); i++) { const x = rnd() * W, y = H * (0.27 + rnd() * 0.2), s = (24 + rnd() * 42) * (1.4 - y / H); for (let k = 0; k < 11; k++) { const u = (k / 10 - 0.5) * 2; blob(x + u * s * 2.3, y + s * 0.16 - (1 - u * u) * s * (0.2 + rnd() * 0.45), s * (0.45 + rnd() * 0.45), 0.72, e.cloud ?? '#ffffff', '88'); } }
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

const VERT = `attribute float size; attribute vec4 tint; uniform float px; varying vec4 col; varying float far;
void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(220.0, size * px * projectionMatrix[1][1] / max(0.2, -p.z)); col = tint; far = -p.z; }`;
/** Lamps: soft glowing discs, all in one draw. list: [x, y, z, size, colour]. */
export function glows(list, px) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(l => l.slice(0, 3)), 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(list.map(l => l[3]), 1)); g.setAttribute('tint', new THREE.Float32BufferAttribute(list.flatMap(l => [...c.set(l[4]).toArray(), 1]), 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { px }, vertexShader: VERT, fragmentShader: 'varying vec4 col; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - d); gl_FragColor = vec4(mix(col.rgb, vec3(1.0), smoothstep(0.75, 1.0, a)), a * a * 0.9 + smoothstep(0.7, 0.85, a) * 0.6); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
/** A beam from a ceiling lamp, brightest at the top. */
export function beam(x, y, z, r, color, power = 0.16) {
  const g = new THREE.CylinderGeometry(0.25, r, y, 20, 1, true), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(color); for (let i = 0; i < p.count; i++) { const k = p.getY(i) > 0 ? power : 0; col.set([c.r * k, c.g * k, c.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.set(x, y / 2, z); m.userData.beam = true; return m;
}

const SMOKE = 170;
/** Dust, smoke, sparks and splashes: soft dots that grow and fade, in one draw. */
export class Puffs {
  constructor(px) {
    const f = n => new Float32Array(SMOKE * n); this.pos = f(3); this.tint = f(4); this.size = f(1); this.list = Array.from({ length: SMOKE }, () => ({ v: V(), life: 0 })); this.next = 0; this.live = 0;
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { px }, vertexShader: VERT, fragmentShader: 'varying vec4 col; void main() { float a = 1.0 - smoothstep(0.25, 1.0, length(gl_PointCoord - 0.5) * 2.0); if (a * col.a < 0.01) discard; gl_FragColor = vec4(col.rgb, a * col.a);\n#include <colorspace_fragment>\n}', transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 4; this.c = new THREE.Color();
  }
  /** n dots at a place. o: colour, size, grow, life, speed, up, weight (pulls down), alpha, v (shared speed). */
  add(n, x, y, z, { color = '#d9c9a8', size = 0.25, grow = 1.6, life = 0.6, speed = 1, up = 0.6, weight = 0, alpha = 0.5, v = null, wide = 0.1 } = {}) {
    n = Math.max(1, Math.round(n * (this.share ?? 1))); this.c.set(color); for (let i = 0; i < n; i++) { const k = this.next++ % SMOKE, b = this.list[k], a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.7); b.v.set(Math.cos(a) * s + (v?.[0] ?? 0), up * (0.5 + Math.random()) + (v?.[1] ?? 0), Math.sin(a) * s + (v?.[2] ?? 0)); Object.assign(b, { life, all: life, size: size * (0.7 + Math.random() * 0.6), grow, weight, alpha });
      this.pos.set([x + (Math.random() - 0.5) * wide, y + Math.random() * wide * 0.5, z + (Math.random() - 0.5) * wide], k * 3); this.tint.set([this.c.r, this.c.g, this.c.b, alpha], k * 4); } this.live = Math.max(this.live, life);
  }
  update(dt) {
    this.mesh.visible = this.live > 0; if (this.live <= 0) return; this.live -= dt;
    for (let k = 0; k < SMOKE; k++) { const b = this.list[k]; if (b.life <= 0) { this.size[k] = 0; this.tint[k * 4 + 3] = 0; continue; } b.life -= dt; const f = Math.max(0, b.life / b.all); b.v.y -= b.weight * dt; b.v.multiplyScalar(Math.max(0, 1 - dt * (b.weight ? 0.4 : 2.2))); this.pos[k * 3] += b.v.x * dt; this.pos[k * 3 + 1] = Math.max(0.02, this.pos[k * 3 + 1] + b.v.y * dt); this.pos[k * 3 + 2] += b.v.z * dt; this.size[k] = b.size * (1 + (1 - f) * (b.grow - 1)); this.tint[k * 4 + 3] = b.alpha * f; }
    for (const n of ['position', 'tint', 'size']) this.geo.attributes[n].needsUpdate = true;
  }
}
