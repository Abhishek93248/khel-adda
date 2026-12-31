// Stacks Poly Haven pictures (CC0) into one sheet for the venues, and turns a sky photograph into a picture.
// node tools/surfaces.mjs <folder with the 1k jpg and hdr files>    needs ffmpeg
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import path from 'node:path';
const dir = process.argv[2], out = 'public/surface', S = 512; fs.mkdirSync(out, { recursive: true });
/** The order is the layer number used in public/surface.js; layer 0 is plain. */
const LIST = ['laminate_floor_02', 'herringbone_parquet', 'brick_wall_001', 'painted_plaster_wall', 'leafy_grass', 'coast_sand_01', 'asphalt_02', 'concrete_floor_02', 'clay_roof_tiles_02', 'waffle_pique_cotton', 'dirty_carpet', 'corrugated_iron_02', 'denim_fabric'];
const read = f => execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, f), '-vf', `scale=${S}:${S}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e9 });
const save = (buf, w, h, name, q) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', `${out}/${name}.webp`], { input: buf });
const N = LIST.length + 1, skin = Buffer.alloc(S * S * 4 * N, 128), folds = Buffer.alloc(S * S * 4 * N); for (let i = 0; i < folds.length; i += 4) { folds[i] = folds[i + 1] = 128; folds[i + 2] = folds[i + 3] = 255; }
LIST.forEach((id, k) => { // colours are kept as "brighter or darker than usual", so any paint can go on top
  const a = read(id + '_c.jpg'), m = [0, 0, 0], at = (k + 1) * S * S * 4; for (let i = 0; i < a.length; i++) if (i % 4 < 3) m[i % 4] += a[i] / (S * S);
  for (let i = 0; i < a.length; i++) if (i % 4 < 3) skin[at + i] = Math.max(0, Math.min(255, Math.round(a[i] / m[i % 4] * 128))); read(id + '_n.jpg').copy(folds, at);
}); for (let i = 3; i < skin.length; i += 4) skin[i] = 255;
save(skin, S, S * N, 'sheet', 80); save(folds, S, S * N, 'folds', 82);
function hdr(f) { // Radiance picture: header, then run-length coded rows of red, green, blue, exponent
  const b = fs.readFileSync(path.join(dir, f)); let p = b.indexOf('\n\n') + 2, e = b.indexOf('\n', p); const [, h, , w] = b.toString('latin1', p, e).split(' ').map(Number); p = e + 1; const o = new Float32Array(w * h * 3), row = Buffer.alloc(w * 4);
  for (let y = 0; y < h; y++) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < w;) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * w + x++] = v; } else while (n--) row[c * w + x++] = b[p++]; }
    for (let x = 0; x < w; x++) { const k = 2 ** (row[3 * w + x] - 136); for (let c = 0; c < 3; c++) o[(y * w + x) * 3 + c] = row[c * w + x] * k; } }
  return { w, h, o };
}
for (const [id, name, gain] of [['kloofendal_48d_partly_cloudy_puresky', 'day', 0.75]]) {
  const { w, h, o } = hdr(id + '.hdr'), a = Buffer.alloc(w * h * 4, 255); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) { const v = o[i * 3 + c] * gain, t = v * (1 + v / 9) / (1 + v); a[i * 4 + c] = Math.max(0, Math.min(255, 255 * t ** (1 / 2.2))); } save(a, w, h, name, 88);
}
