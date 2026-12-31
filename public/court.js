// Floors you play on: painted lines with wear, photographed grain, and what the floor mirrors: lamps, windows and walls.
import * as THREE from 'three';
import { canvasTexture } from '/mesh.js';
import { KIND, shared } from '/surface.js';

let seed = 11; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const none = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); none.needsUpdate = true;

/**
 * w, d: size in metres. size: pixels of the painted picture. paint(c, k): draws it, already scaled to metres with the middle at 0, 0.
 * kind: grain under the paint; warm: a second grain for bare boards (anything redder than it is blue). shine: [head on, at a glance, blur].
 * above: what hangs over it, see ceiling(). hills: heights in metres, a square of numbers, for sand.
 */
export function courtFloor({ w, d, size = [2048, 2048], paint, kind = 'plain', warm = null, tile = 0.4, grain = 0.6, bump = 0.5, shine = [0.02, 0.3, 3], above = null, room = [0, 0, 1], hills = null, tint = '#000' }) {
  const map = canvasTexture(...size, (c, W, H) => { c.setTransform(W / w, 0, 0, H / d, W / 2, H / 2); paint(c, W / w); }); map.anisotropy = 8;
  const m = new THREE.MeshLambertMaterial({ map }), u = { above: { value: above ?? none }, room: { value: new THREE.Vector3(...room) }, shine: { value: new THREE.Vector4(...shine, above ? 1 : 0) }, grit: { value: new THREE.Vector4(KIND[kind], KIND[warm ?? kind], tile, grain) }, bumpy: { value: bump }, glow: { value: new THREE.Color(tint) }, relief: { value: hills ? relief(hills) : none }, hilly: { value: hills?.every ?? 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, shared);
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = `varying vec3 vW; uniform mediump sampler2DArray sheet; uniform float fine, bumpy, hilly; uniform sampler2D above, relief; uniform vec3 room, glow; uniform vec4 shine, grit;\n` + s.fragmentShader
      .replace('#include <normal_fragment_maps>', `
  float bare = grit.x == grit.y ? 0.0 : smoothstep(0.03, 0.1, diffuseColor.r - diffuseColor.b); float K = bare > 0.5 ? grit.y : grit.x;
  vec4 look = texture(sheet, vec3(vW.xz * grit.z, K)); float wide = texture(sheet, vec3(vW.zx * grit.z * 0.11 + 0.3, K)).r;
  diffuseColor.rgb *= pow(mix(1.0, look.r * 2.0, K > 0.5 ? grit.w * (1.0 + bare * 0.35) : 0.0), 1.4) * mix(1.0, wide * 2.0, K > 0.5 ? 0.3 : 0.0);
  vec2 lean = K > 0.5 ? (look.ba * 2.0 - 1.0) * bumpy : vec2(0.0); if (hilly > 0.5) lean += (texture2D(relief, vW.xz / hilly).rg * 2.0 - 1.0) * 2.0;
  vec3 up = normalize(vec3(lean.x, 1.0, -lean.y)); normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
  if (shine.w > 0.5) { vec2 e = room.xy - abs(vW.xz); diffuseColor.rgb *= (1.0 - 0.5 * exp(-max(e.x, 0.0) * 0.9)) * (1.0 - 0.5 * exp(-max(e.y, 0.0) * 0.9)); }`)
      .replace('#include <opaque_fragment>', `{
    vec3 eye = normalize(vW - cameraPosition), flatUp = normalize(vec3(lean.x * 0.12, 1.0, -lean.y * 0.12)), R = reflect(eye, flatUp); float F = shine.x + shine.y * pow(1.0 - max(0.0, -eye.y), 4.0); F *= mix(1.0, 1.7, bare) * mix(0.75, 1.25, look.r);
    if (shine.w > 0.5) { // follow the mirrored ray to the ceiling or a wall, both laid out flat in one picture
      vec3 t = vec3((sign(R.x) * room.x - vW.x) / (abs(R.x) < 1e-4 ? 1e-4 : R.x), (room.z - vW.y) / max(R.y, 1e-3), (sign(R.z) * room.y - vW.z) / (abs(R.z) < 1e-4 ? 1e-4 : R.z)); float far = min(t.x, min(t.y, t.z)); vec3 at = vW + R * far; vec2 p = at.xz;
      if (far == t.x) p.x += sign(R.x) * (room.z - at.y); else if (far == t.z) p.y += sign(R.z) * (room.z - at.y);
      vec3 seen = textureLod(above, vec2(0.5, 0.5) + vec2(p.x, -p.y) / (2.0 * (room.xy + room.z)), shine.z - bare * 1.2).rgb; seen *= 1.0 + 5.0 * seen * seen; outgoingLight = outgoingLight * (1.0 - F * 0.7) + seen * F;
    } else outgoingLight += glow * F;
  }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'court';
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.receiveShadow = true; o.renderOrder = -1.5; o.userData.keep = true; o.userData.floor = true; const free = () => { map.dispose(); if (hills) u.relief.value.dispose(); above?.dispose(); m.dispose(); }; o.userData.free = free; return o;
}

/** Slopes of a square of heights, as a picture. */
function relief({ n, at, every }) {
  const out = new Uint8Array(n * n * 4), g = (x, y) => at[((y + n) % n) * n + (x + n) % n]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, sx = (g(x - 1, y) - g(x + 1, y)) / (2 * every / n), sy = (g(x, y - 1) - g(x, y + 1)) / (2 * every / n), c = v => Math.max(0, Math.min(255, 128 + v * 64)); out[i] = c(sx); out[i + 1] = c(sy); out[i + 3] = 255; }
  const t = new THREE.DataTexture(out, n, n); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** The ceiling with the four walls folded out around it, for floors to mirror. draw(c): in metres from the middle; walls start at the room's edge and run outwards from top to bottom. */
export function ceiling(x, z, h, draw) {
  const t = canvasTexture(512, 512, (c, W, H) => { c.setTransform(W / (2 * (x + h)), 0, 0, H / (2 * (z + h)), W / 2, H / 2); draw(c); }); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

/* ---------- paint helpers, all in metres ---------- */
/** Use leaves marks: stains, scuffs, ball prints. */
export function wear(c, w, d, { scuffs = 160, stains = 26, dark = '10,20,18', light = '235,240,235', a = 0.05, mid = 1 } = {}) {
  for (let i = 0; i < stains; i++) { const x = (rnd() - 0.5) * w, y = (rnd() - 0.5) * d, r = 0.4 + rnd() * 2.2, g = c.createRadialGradient(x, y, 0, x, y, r), q = i % 3 ? dark : light; g.addColorStop(0, `rgba(${q},${a * (0.6 + rnd())})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.lineCap = 'round'; for (let i = 0; i < scuffs; i++) { const a0 = rnd() * 6.283, x = (rnd() - 0.5) * w * mid, y = (rnd() - 0.5) * d * mid, l = 0.08 + rnd() * 0.4, k = (rnd() - 0.5) * 0.15; c.strokeStyle = `rgba(${i % 4 ? dark : light},${0.08 + rnd() * 0.16})`; c.lineWidth = 0.008 + rnd() * 0.022; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a0) * l / 2 + k, y + Math.sin(a0) * l / 2 + k, x + Math.cos(a0) * l, y + Math.sin(a0) * l); c.stroke(); }
}
/** A painted line, a little thin in places. x, z: middle; w, d: size. */
export function stripe(c, x, z, w, d, color = '#eef1ea', worn = 0.5) {
  c.fillStyle = color; c.fillRect(x - w / 2, z - d / 2, w, d); const n = Math.round((w + d) * 5 * worn), long = w > d; for (let i = 0; i < n; i++) { const u = rnd() - 0.5, r = 0.01 + rnd() * 0.03; c.fillStyle = `rgba(60,70,66,${rnd() * 0.22})`; c.fillRect(x + (long ? u * w : (rnd() - 0.5) * w) - r, z + (long ? (rnd() - 0.5) * d : u * d) - r / 2, long ? r * 5 : r, long ? r : r * 5); }
}
