// Spectators: one batch of simple figures. The graphics card moves them, so a cheering crowd costs nothing extra.
import * as THREE from 'three';

export function crowdMesh(seats, light = 1) {
  if (!seats.length) return null;
  const pos = [], nor = [], part = [], idx = [];
  const ring = (cx, y0, y1, r0, r1, n, kind, cap, dz = 0) => { const b = pos.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(cx + c * r0, y0, s * r0 * 0.75 + dz, cx + c * r1, y1, s * r1 * 0.75 + dz); nor.push(c, 0.1, s, c, 0.35, s); part.push(kind, kind); if (i < n) idx.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2); }
    if (cap) { const t = pos.length / 3; pos.push(cx, y1 + cap, dz); nor.push(0, 1, 0); part.push(kind); for (let i = 0; i < n; i++) idx.push(b + i * 2 + 1, t, b + i * 2 + 3); } };
  ring(0, -0.3, 0.2, 0.17, 0.2, 6, 0, 0.06); // body
  ring(0, 0.22, 0.36, 0.075, 0.115, 6, 1, 0); ring(0, 0.36, 0.45, 0.12, 0.1, 6, 2, 0.05); // face and hair
  for (const s of [-1, 1]) ring(s * 0.23, -0.2, 0.16, 0.045, 0.055, 4, s > 0 ? 3 : 4, 0.02);
  const g = new THREE.InstancedBufferGeometry(), n = seats.length, off = new Float32Array(n * 4), shirt = new Float32Array(n * 3), tone = new Float32Array(n * 3), c = new THREE.Color();
  const shirts = ['#d8573f', '#3b78b8', '#e2c044', '#dfe5df', '#4d8f73', '#815a96', '#e88a3a', '#46586a'], skins = ['#8d5a3b', '#c68a5e', '#a9714b', '#d9a47a'];
  seats.forEach((s, i) => { const r = Math.random(); off.set([s.x, s.y, s.z, r], i * 4); c.set(shirts[Math.floor(r * 8)]).toArray(shirt, i * 3); c.set(skins[i * 7 % 4]).toArray(tone, i * 3); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  g.setAttribute('seat', new THREE.InstancedBufferAttribute(off, 4)); g.setAttribute('shirt', new THREE.InstancedBufferAttribute(shirt, 3)); g.setAttribute('tone', new THREE.InstancedBufferAttribute(tone, 3)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { now: { value: 0 }, excite: { value: 0 }, light: { value: light } }]),
    vertexShader: `attribute float part; attribute vec4 seat; attribute vec3 shirt; attribute vec3 tone; uniform float now; uniform float excite; varying vec3 tint;
#include <fog_pars_vertex>
void main() {
  vec3 p = position; float r = seat.w, up = step(0.3, fract(r * 7.31)) * excite;
  if (part > 2.5) { float s = part < 3.5 ? 1.0 : -1.0, a = min(1.0, up * 1.6) * (2.6 + 0.35 * sin(now * 9.0 + r * 40.0)); vec2 q = vec2(p.x - s * 0.2, p.y - 0.14); q = mat2(cos(a), s * sin(a), -s * sin(a), cos(a)) * q; p.x = s * 0.2 + q.x; p.y = 0.14 + q.y; }
  p.y += abs(sin(now * (5.0 + fract(r * 3.7) * 2.5) + r * 30.0)) * 0.24 * up; p.x += sin(now * 1.3 + r * 50.0) * 0.015;
  vec3 hair = fract(r * 11.0) < 0.1 ? vec3(0.8, 0.24, 0.03) : fract(r * 5.0) < 0.08 ? vec3(0.3) : vec3(0.012, 0.008, 0.006);
  tint = (part < 0.5 ? shirt : part > 1.5 && part < 2.5 ? hair : tone) * (0.55 + 0.45 * normalize(normal).y + 0.25 * normal.x + 0.15) * (0.7 + 0.5 * clamp(p.y + 0.3, 0.0, 1.0));
  vec4 mvPosition = modelViewMatrix * vec4(p + seat.xyz, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float light; varying vec3 tint;
#include <fog_pars_fragment>
void main() { gl_FragColor = vec4(tint * light, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  return { mesh, set(now, e) { m.uniforms.now.value = now % 1000; m.uniforms.excite.value = e; } };
}
