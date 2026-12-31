// What things are made of: one stack of photographed surfaces (Poly Haven, CC0) shared by every wall and floor, so real wood, brick and grass cost no extra draws.
import * as THREE from 'three';

/** Layer numbers in the picture sheet. Layer 0 is smooth paint. */
export const KIND = { plain: 0, wood: 1, parquet: 2, brick: 3, plaster: 4, grass: 5, sand: 6, asphalt: 7, concrete: 8, rooftile: 9, cloth: 10, carpet: 11, metal: 12, denim: 13 };
const LAYERS = 14, flat = new THREE.DataArrayTexture(new Uint8Array(LAYERS * 4).fill(128), 1, 1, LAYERS); flat.needsUpdate = true;
export const shared = { sheet: { value: flat }, fine: { value: 1 }, walls: { value: new THREE.Vector4(0, 0, 0, 0) } };
/** Corners of a room are darker: tell the walls how big it is (half width, half length, height). Nothing means outdoors. */
export const inRoom = (x, z, h) => shared.walls.value.set(x ?? 0, z ?? 0, h ?? 0, h ? 1 : 0);
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const pixels = (i, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h).data; };
/** Colour and grain share one picture, so a wall needs a single look-up: brightness, warmth, and which way the grain leans. */
async function stack() {
  const [a, b] = await Promise.all([picture('/surface/sheet.webp'), picture('/surface/folds.webp')]), H = 512 * LAYERS, col = pixels(a, 512, H), lean = pixels(b, 512, H), out = new Uint8Array(512 * H * 4);
  for (let i = 0; i < out.length; i += 4) { out[i] = (col[i] + col[i + 1] * 2 + col[i + 2]) >> 2; out[i + 1] = Math.max(0, Math.min(255, 128 + (col[i] - col[i + 2]))); out[i + 2] = lean[i]; out[i + 3] = lean[i + 1]; }
  const t = new THREE.DataArrayTexture(out, 512, 512, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; shared.sheet.value = t;
}
export const photos = {};
/** Fetches the shared pictures once: surfaces and clouds. */
export const surfaces = Promise.all([stack(), picture('/surface/day.webp').then(i => { photos.day = i; })]).catch(() => {});
/** Folds and grain can be left out on slow machines. */
export const setFine = on => { shared.fine.value = on ? 1 : 0; };

const HEAD = `flat varying float vLayer; varying vec3 vAt; varying vec3 vOut;`;
/** Paint with a surface under it. Geometry needs a `layer` number per point; places come from the point's own position, one unit to a metre. */
export function surfaceMaterial(options = {}, still = false) { // still: part of the venue, not carried about
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...options });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, still ? null : { walls: { value: new THREE.Vector4() } });
    s.vertexShader = `attribute float layer; ${HEAD}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = layer; vAt = position; vOut = normal;');
    s.fragmentShader = `uniform mediump sampler2DArray sheet; uniform float fine; uniform vec4 walls; uniform mat3 normalMatrix; ${HEAD}
const float TILE[14] = float[14](1.0, 0.42, 0.5, 0.55, 0.36, 0.42, 0.3, 0.32, 0.34, 0.5, 2.2, 0.9, 0.8, 1.6);\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec3 O = normalize(vOut), U, W; if (abs(O.y) > 0.7) { U = vec3(1.0, 0.0, 0.0); W = vec3(0.0, 0.0, -1.0); } else { U = normalize(vec3(O.z, 0.0, -O.x)); W = vec3(0.0, 1.0, 0.0); }
  int K = int(vLayer + 0.5); vec2 uvs = vec2(dot(U, vAt), dot(W, vAt)) * TILE[K]; vec4 look = texture(sheet, vec3(uvs, vLayer)); vec3 grain = look.r * 2.0 + (look.g - 0.5) * vec3(1.0, 0.0, -1.0);
  
  if (K == 11) grain = mix(vec3(1.0), grain, 0.4); else if (K == 3 || K == 4 || K == 8) grain = mix(vec3(1.0), grain, 0.85); diffuseColor.rgb *= pow(grain, vec3(1.5));
  if (K == 5 || K == 6 || K == 4 || K == 8 || K == 3) diffuseColor.rgb *= mix(1.0, texture(sheet, vec3(uvs.yx * 0.117 + 0.37, vLayer)).r * 2.0, 0.55); // big soft patches, so the pattern does not show
  if (walls.w > 0.5) { vec3 e = max(vec3(0.0), vec3(walls.x - abs(vAt.x), min(vAt.y, walls.z - vAt.y), walls.y - abs(vAt.z))), dim = 1.0 - 0.42 * exp(-e * 0.8) * step(abs(O), vec3(0.7)); diffuseColor.rgb *= dim.x * dim.y * dim.z; }
  if (fine > 0.5 && K > 0) { vec2 b = look.ba * 2.0 - 1.0; normal = normalize(normal + normalMatrix * (U * b.x + W * b.y) * 0.8 * (gl_FrontFacing ? 1.0 : -1.0)); }`)
      .replace('#include <opaque_fragment>', `if (K == 1 || K == 2) { float g = 1.0 - max(0.0, dot(normalize(normal), normalize(vViewPosition))); outgoingLight += (vec3(0.05, 0.055, 0.06) + outgoingLight * 0.5) * g * g * g * g; } // varnish
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'surface'; return m;
}

const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
/** Draws only how far away everything is, before anything else: then every wall and floor is painted once, not once for each thing in front of it. */
export function depthFirst(group) {
  for (const o of [...group.children]) if (o.isMesh && o.geometry.attributes.layer) { const d = new THREE.Mesh(o.geometry, depth); d.matrixAutoUpdate = false; d.renderOrder = -2; d.frustumCulled = o.frustumCulled; group.add(d); }
}
