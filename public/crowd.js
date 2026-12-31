// Spectators: photographs of our own players sitting, clapping and cheering, one batch for the whole stand. The graphics card picks who does what.
import * as THREE from 'three';
import { photos, surfaces } from '/surface.js';

let map;
function sheet() {
  if (map) return map; map = new THREE.Texture(); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2; map.flipY = false;
  surfaces.then(() => { if (photos.crowd) { map.image = photos.crowd; map.needsUpdate = true; } }); return map;
}
export function crowdMesh(seats, light = 1) {
  if (!seats.length) return null;
  const g = new THREE.InstancedBufferGeometry(), n = seats.length, off = new Float32Array(n * 4);
  seats.forEach((s, i) => off.set([s.x, s.y, s.z, Math.random()], i * 4));
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('seat', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = n;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { now: { value: 0 }, excite: { value: 0 }, light: { value: light } }]); uniforms.map = { value: sheet() };
  const m = new THREE.ShaderMaterial({ fog: true, uniforms, alphaToCoverage: true,
    vertexShader: `attribute vec4 seat; uniform float now; uniform float excite; varying vec2 at; varying float shade;
#include <fog_pars_vertex>
void main() {
  float r = seat.w, up = step(0.25, fract(r * 7.31)) * excite, beat = fract(now * (1.3 + fract(r * 3.7)) + r * 9.0), who = floor(fract(r * 57.0) * 16.0);
  float pose = up > 0.35 ? (beat < 0.5 ? 2.0 : 3.0) : up > 0.08 ? (fract(now * 3.2 + r * 7.0) < 0.5 ? 1.0 : 0.0) : (fract(now * 0.07 + r * 13.0) < 0.06 ? 3.0 : 0.0);
  float hop = abs(sin(now * (5.0 + fract(r * 3.7) * 2.5) + r * 30.0)) * 0.2 * up, size = 0.94 + fract(r * 23.0) * 0.14;
  vec4 c = modelMatrix * vec4(seat.xyz + vec3(0.0, -0.66 + hop, 0.0), 1.0); vec3 away = cameraPosition - c.xyz; vec2 side = normalize(vec2(away.z, -away.x) + 0.0001);
  vec2 crop = pose < 0.5 ? vec2(0.6, 0.76) : pose < 1.5 ? vec2(0.72, 0.76) : vec2(0.97, 0.99), q = position.xy * crop; // only as much paper as the figure needs
  c.xyz += vec3(side.x, 0.0, side.y) * q.x * 0.96 * size; c.y += q.y * 1.6 * size; c.xyz += normalize(vec3(away.x, 0.0, away.z)) * 0.3;
  at = vec2((who + 0.5 + q.x) / 16.0, (pose + 0.995 - q.y) / 4.0); shade = 0.72 + 0.28 * q.y + 0.12 * fract(r * 31.0);
  vec4 mvPosition = viewMatrix * c; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float light; uniform sampler2D map; varying vec2 at; varying float shade;
#include <fog_pars_fragment>
void main() { vec4 c = texture2D(map, at, -0.6); if (c.a < 0.3) discard; gl_FragColor = vec4(c.rgb / c.a * light * shade, smoothstep(0.3, 0.7, c.a));
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  return { mesh, set(now, e) { m.uniforms.now.value = now % 1000; m.uniforms.excite.value = e; } };
}
