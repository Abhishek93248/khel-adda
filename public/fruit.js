// Phal Katta: fruit flies up in front of everyone at once and the phone is the sword. The direction of the swing is
// the direction of the cut: sideways goes through a row, up or down through a stack. Bombs stand in the way of the wrong one.
import { Contest, clamp } from './solo.js';
import { has, spend, give, pick } from './power.js';

export const LANE = { gap: 2.7, z: -1.35, mid: 2.62, from: 0.75, half: 1.3, reach: 0.44, g: 4.4, low: 1.35 };
export const FRUITS = ['mango', 'orange', 'apple', 'guava', 'lemon', 'melon', 'pomegranate']; // cut open by any swing
const BIG = ['pineapple', 'coconut', 'papaya']; // two soft swings, or one hard one
// Where things are when they hang in the air: [across, up]. guide is the cut that takes them all.
const SHAPES = {
  one: { at: [[0, 0]] }, row: { at: [[-0.8, 0], [0, 0], [0.8, 0]], guide: 'flat' }, stack: { at: [[0, -0.62], [0, 0], [0, 0.62]], guide: 'over' },
  rowbomb: { at: [[-0.8, 0], [0, 0], [0.8, 0]], bombs: [[-0.42, 0.85], [0.42, 0.85]], guide: 'flat' }, stackbomb: { at: [[0, -0.62], [0, 0], [0, 0.62]], bombs: [[-0.92, 0], [0.92, 0]], guide: 'over' },
  scatter: { at: [[-0.75, 0.4], [0.6, 0.15], [-0.1, -0.5], [0.85, -0.6]] }, bombs: { at: [], bombs: [[-0.45, 0.1], [0.45, -0.1]] }, big: { at: [[0, 0]], big: true }, square: { at: [[-0.45, 0.32], [0.45, 0.32], [-0.45, -0.32], [0.45, -0.32]] },
};
const ROUNDS = [
  { name: 'Subah ki mandi', text: 'Cut along the glowing line', shapes: ['one', 'row', 'stack', 'row', 'stack', 'scatter'], every: 2.7, guide: true },
  { name: 'Bomb wali tokri', text: 'Some baskets hide sutli bombs', shapes: ['row', 'rowbomb', 'stackbomb', 'big', 'rowbomb', 'stackbomb', 'bombs', 'square'], every: 2.6, guide: true },
  { name: 'Nariyal ka hamla', text: 'Coconuts need one hard swing', shapes: ['big', 'rowbomb', 'big', 'stackbomb', 'scatter', 'square', 'bombs'], every: 2.35 },
  { name: 'Raat ki sale', text: 'Everything flies faster', shapes: ['row', 'stackbomb', 'scatter', 'rowbomb', 'big', 'square', 'bombs'], every: 2.05, g: 5.6 },
  { name: 'Aakhri tokri', text: 'Every point counts twice', shapes: ['rowbomb', 'stackbomb', 'big', 'square', 'scatter', 'row', 'stack'], every: 2.15, g: 5, twice: true },
];
export const BOSS = { hp: 6.5, secs: 6.5, y: 2.35, r: 0.62 };
const ORBS = ['double', 'slow', 'shield', 'freeze', 'confuse', 'magnet', 'reach'];
export class Fruit extends Contest {
  constructor(o) {
    super(o); const list = { short: [0, 1], normal: [0, 1, 4], long: [0, 1, 2, 3, 4] }[o.length] ?? [0, 1, 4];
    this.rounds = list.map(i => ROUNDS[i]); this.round = -1; this.things = []; this.hapus = null; this.stats = { combo: {} }; const n = this.players.length;
    this.players.forEach((p, i) => Object.assign(p, { x: (i - (n - 1) / 2) * LANE.gap, prop: 'talwar', clock: 0, chain: 0, juice: 0, fever: 0, stun: 0, splat: -9, cuts: 0, slash: null, boss: null, swung: -9, plan: null })); this.next();
  }
  get now() { return this.rounds[this.round]; }
  next() {
    if (++this.round >= this.rounds.length) return this.finish();
    this.things = []; this.hapus = null; this.hapusAt = 8 + this.rng() * 9; this.waveAt = 0.2; this.wave = 0; this.guide = null; this.deck = [];
    for (const p of this.players) Object.assign(p, { boss: null, anim: null, fever: 0, stun: 0, chain: 0, sum: 0, plan: null });
    this.go('ready'); this.emit('ready', {}); this.emit('call', { text: this.now.name });
  }
  g() { return this.now.g ?? LANE.g; }
  /** Where a thing is on its way up and down. Computed, never stored, so a second screen needs no updates. */
  where(o, at) { const t = (at ?? (o.lane === null ? this.t : this.players[o.lane].clock)) - o.t0; return { x: o.x + o.vx * t, y: LANE.from + o.vy * t - o.g * t * t / 2, z: LANE.z, t }; }
  /** Throws one thing so that it hangs highest at the wanted place after `inSec`. */
  toss(p, kind, dx, dy, inSec, more = {}) {
    const g = this.g(), H = LANE.mid + dy - LANE.from, up = Math.sqrt(2 * H / g), t0 = p.clock + inSec - up, vx = (dx * 0.35 + (this.rng() - 0.5) * 0.1) / up; // drifts outwards a little
    this.things.push({ kind, lane: p.index, x: p.x + dx - vx * up, vx, vy: g * up, g, t0, top: t0 + up, spin: this.rng() * 6, cut: null, hits: 0, ...more });
  }
  throwWave() {
    if (!this.deck.length) { this.deck = [...this.now.shapes]; if (this.wave) for (let i = this.deck.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; } }
    const name = this.deck.shift(), s = SHAPES[name], kinds = Array.from({ length: 4 }, () => pick(this.rng, FRUITS)), big = pick(this.rng, BIG), extra = this.powers && this.wave > 1 && this.wave % 3 === 0 ? pick(this.rng, ORBS) : null, chilli = !extra && this.wave > 1 && this.wave % 4 === 1, shift = name === 'one' || name === 'stack' ? (this.rng() - 0.5) * 0.8 : 0, lead = 1.25;
    for (const p of this.players) { // the same for everybody, so nobody is unlucky
      s.at.forEach(([x, y], i) => this.toss(p, s.big ? big : chilli && i === 0 ? 'mirchi' : kinds[i], x + shift, y, lead)); (s.bombs ?? []).forEach(([x, y]) => this.toss(p, 'bomb', x, y, lead));
      if (extra) this.toss(p, 'orb', this.wave % 2 ? -0.95 : 0.95, name.includes('bomb') ? -0.55 : 0.45, lead + 0.35, { what: extra });
    }
    this.guide = s.guide ? { kind: s.guide, x: shift, at: this.t + lead } : null; this.wave++; this.emit('toss', { n: s.at.length, bombs: !!s.bombs });
    for (const p of this.players) if (!p.bot) this.emit('turn', { id: p.id, inSec: lead - 0.25, text: s.at.length ? (s.guide === 'flat' ? 'Sideways!' : s.guide ? 'Down!' : 'Cut!') : 'Wait!', none: !s.at.length }); else p.plan = { at: this.t + lead + this.gauss() * 0.13 * this.level + 0.05, shape: name };
  }
  task(id) {
    const p = this.player(id); if (this.state === 'boss') return { title: 'Swing swing swing!', hint: 'Chop the giant tarbooz as often as you can. Hard swings cut deeper.', act: true }; if (this.state === 'result') return { title: `${p.points} points`, hint: 'Next basket is coming.' }; if (this.state === 'ready') return { title: this.now.name, hint: this.now.text };
    return p.juice >= 1 ? { title: 'Tap: Juice Toofan!', hint: 'Fruit rains down on you and every cut counts twice.', act: true } : { title: 'Cut!', hint: 'A row: swing sideways. A stack: swing down or up. Never hit a bomb. Coconuts need a hard swing.', act: true };
  }
  /** Juice Toofan: a few seconds of raining fruit without bombs. */
  tap(id) { const p = this.player(id); if (!p || this.state !== 'slice' || p.juice < 1 || has(this, p, 'freeze')) return; p.juice = 0; p.fever = 5; p.rain = 0; this.emit('fever', { id }); }
  swing(id, s) {
    const p = this.player(id); if (!p || !['slice', 'boss'].includes(this.state) || this.t - p.swung < 0.16 || p.stun > 0 || has(this, p, 'freeze')) return false;
    const late = (p.bot ? 0 : clamp(+s.ago / 1000 || 0, 0, 0.25) + p.lag), power = clamp(+s.power || 0, 0, 1), aim = clamp(+s.aim || 0, -1, 1) * (has(this, p, 'confuse') ? -1 : 1), kind = ['over', 'under', 'flat'].includes(s.kind) ? s.kind : 'flat';
    p.swung = this.t; const way = kind === 'flat' ? (aim < 0 ? -1 : 1) : kind === 'over' ? -1 : 1; p.anim = { name: kind === 'over' ? 'cutdown' : kind === 'under' ? 'cutup' : way > 0 ? 'cutright' : 'cutleft', at: this.t + 0.05 };
    if (this.state === 'boss') { this.chop(p, power, kind, way); return true; }
    const seen = p.clock - late, live = this.things.filter(o => o.lane === p.index && !o.cut && seen > o.t0).map(o => ({ o, ...this.where(o, seen) })).filter(q => q.y > LANE.low), goods = live.filter(q => q.o.kind !== 'bomb');
    // The sword goes through whatever hangs nearest to where the phone went, so a cut never misses by a hand's width.
    const h = this.hapus, prize = h && !h.by && Math.abs(this.hapusX(late) - p.x) < LANE.half, anchor = (goods.length ? goods : live).toSorted((a, b) => (kind === 'flat' ? Math.abs(a.y - LANE.mid) + Math.abs(a.x - p.x) * 0.1 : Math.abs(a.x - p.x - aim * 0.8) + Math.abs(a.y - LANE.mid) * 0.1) - (kind === 'flat' ? Math.abs(b.y - LANE.mid) + Math.abs(b.x - p.x) * 0.1 : Math.abs(b.x - p.x - aim * 0.8) + Math.abs(b.y - LANE.mid) * 0.1))[0];
    const line = { kind, way, x: anchor && kind !== 'flat' ? anchor.x : p.x, y: anchor && kind === 'flat' ? anchor.y : LANE.mid, at: this.t, hard: power > 0.5 }; p.slash = line;
    if (prize) { h.by = p.id; h.cut = this.t; const n = this.gain(p, 10); this.emit('hapus', { id, n, x: this.hapusX(), y: h.y, z: LANE.z }); }
    const all = has(this, p, 'magnet') || p.fever > 0, wide = LANE.reach * (has(this, p, 'reach') ? 1.8 : 1), hit = live.filter(q => (all && q.o.kind !== 'bomb') || Math.abs(kind === 'flat' ? q.y - line.y : q.x - line.x) < wide);
    if (!hit.length) { if (!prize) { this.emit('whiff', { id }); if (goods.length === 0) p.chain = 0; } return true; }
    let n = 0, sweet = 0, big = 0; const bombs = [];
    for (const q of hit) {
      const o = q.o; if (o.kind === 'bomb') { bombs.push(q); continue; }
      if (BIG.includes(o.kind) && power < 0.5 && ++o.hits < 2) { this.emit('nick', { id, x: q.x, y: q.y, z: LANE.z }); o.t0 += 0.35; o.top += 0.35; continue; } // the first soft blow only cracks it, and it hangs a little longer
      o.cut = { at: this.t, x: q.x, y: q.y, kind, way }; p.cuts++; if (Math.abs(seen - o.top) < 0.2) sweet++;
      if (o.kind === 'orb') { give(this, p, o.what); continue; } if (o.kind === 'mirchi') this.throwTomato(p); n++; if (BIG.includes(o.kind)) big++;
    }
    if (n) {
      p.chain++; const ready = p.juice < 1; if (!p.fever) p.juice = Math.min(1, p.juice + n * 0.055 + sweet * 0.02); if (ready && p.juice >= 1) this.emit('charged', { id });
      const c = this.stats.combo; c[p.name] = Math.max(c[p.name] ?? 0, n); const got = this.gain(p, n + big * 2 + (n > 2 ? n - 1 : 0) + (sweet === n ? 1 : 0) + (p.chain % 5 === 0 ? 3 : 0)), a = hit.find(q => q.o.cut) ?? hit[0];
      this.emit('slice', { id, n: got, count: n, sweet: sweet === n, chain: p.chain, big: n > 2 || big > 0, kind: a.o.kind, x: a.x, y: a.y, z: LANE.z });
    }
    if (bombs.length) { for (const q of bombs) q.o.cut = { at: this.t, x: q.x, y: q.y, kind, way }; this.blast(p, bombs[0]); }
    return true;
  }
  gain(p, n) { const got = n * (has(this, p, 'double') ? 2 : 1) * (p.fever > 0 ? 2 : 1) * (this.now.twice ? 2 : 1); p.points += got; p.sum = (p.sum ?? 0) + got; return got; }
  blast(p, q) {
    if (spend(this, p, 'shield')) return; const lost = Math.min(p.points, 5); p.points -= lost; p.sum -= lost; p.chain = 0; p.juice *= 0.5; p.stun = 0.9; p.fever = 0; p.anim = { name: 'ouch', at: this.t }; this.emit('sutli', { id: p.id, n: lost, x: q.x, y: q.y, z: LANE.z });
  }
  /** Cutting the red chilli throws a tomato at whoever leads. */
  throwTomato(p) {
    const q = this.players.filter(o => o !== p).sort((a, b) => b.points - a.points)[0]; if (!q) return; if (spend(this, q, 'shield')) return; q.splat = this.t; q.stun = Math.max(q.stun, 0.8); q.anim = { name: 'ouch', at: this.t + 0.25 }; q.from = p.x; this.emit('tomato', { id: p.id, to: q.id, x: q.x, y: 1.5, z: 0 });
  }
  chop(p, power, kind, way) {
    const b = p.boss; p.slash = { kind, way, x: p.x, y: BOSS.y, at: this.t, hard: power > 0.5 }; if (!b || b.done) return; b.hp -= 0.45 + power * 0.85; b.hits++; b.at = this.t; const n = this.gain(p, power > 0.5 ? 2 : 1);
    if (b.hp <= 0) { b.done = this.t; const first = !this.players.some(q => q !== p && q.boss.done); this.emit('burst', { id: p.id, first, n: this.gain(p, first ? 8 : 5), x: p.x, y: BOSS.y, z: LANE.z }); } else this.emit('chop', { id: p.id, n, hard: power > 0.5, x: p.x, y: BOSS.y, z: LANE.z });
  }
  /** The golden Hapus mango crosses everybody's sky: whoever swings first while it is over them has it. */
  hapusX(ago = 0) { const h = this.hapus; return h.x + h.v * (this.t - ago - h.t); }
  step(dt) {
    for (const p of this.players) { p.clock += dt * (has(this, p, 'slow') ? 0.55 : 1); p.stun = Math.max(0, p.stun - dt); if (p.fever > 0) { p.fever = Math.max(0, p.fever - dt); p.rain -= dt; if (p.rain <= 0 && this.state === 'slice') { p.rain = 0.24; this.toss(p, pick(this.rng, FRUITS), (this.rng() * 2 - 1) * 0.95, (this.rng() * 2 - 1) * 0.6, 1); } } }
    if (this.things.length) this.things = this.things.filter(o => o.cut ? this.t - o.cut.at < 1.3 : !this.fallen(o));
    if (this.state === 'ready') { if (this.stateT > 2.3) { this.go('slice'); this.emit('bell', {}); } return; }
    if (this.state === 'slice') {
      const secs = 27; if (this.stateT > this.waveAt && this.stateT < secs - 2.2) { this.waveAt = this.stateT + this.now.every; this.throwWave(); }
      const h = this.hapus; if (!h && this.stateT > this.hapusAt && this.stateT < secs - 5) { const way = this.rng() < 0.5 ? 1 : -1, w = this.players.length * LANE.gap / 2 + 1.6; this.hapus = { x: -way * w, y: 3.75, v: way * (w * 2) / 4.4, t: this.t, end: this.t + 4.4, by: null, cut: null }; this.emit('flying', {}); } else if (h && (this.t > h.end || (h.cut && this.t - h.cut > 1.2))) { this.hapus = null; this.hapusAt = 99; }
      for (const p of this.players) if (p.bot) this.think(p);
      if (this.stateT > secs) { this.guide = null; this.things = this.things.filter(o => o.cut); for (const p of this.players) Object.assign(p, { fever: 0, boss: { hp: BOSS.hp, hits: 0, at: -9, done: null } }); this.go('boss'); this.emit('tarbooz', {}); }
    } else if (this.state === 'boss') { for (const p of this.players) if (p.bot && this.stateT > 1 && this.t > (p.botAt ?? 0)) { p.botAt = this.t + 0.4 + this.rng() * 0.3 * this.level; this.swing(p.id, { kind: pick(this.rng, ['over', 'flat', 'under']), aim: this.rng() - 0.5, power: 0.3 + this.rng() * 0.45 }); }
      if (this.stateT > BOSS.secs || this.players.every(p => p.boss.done && this.t - p.boss.done > 0.9)) { this.go('result'); const top = this.players.toSorted((a, b) => b.sum - a.sum)[0]; for (const p of this.players) p.anim = { name: p === top ? 'cheer' : 'clap', at: this.t, hold: true }; this.emit('basket', { id: top.id, n: top.sum }); }
    } else if (this.state === 'result' && this.stateT > 2.8) this.next();
  }
  fallen(o) {
    const p = this.players[o.lane], t = p.clock - o.t0, down = o.vy * 2 / o.g; if (t < down) return false;
    if (!['bomb', 'orb'].includes(o.kind) && this.state === 'slice' && !p.fever) { if (p.chain > 2) this.emit('dropped', { id: p.id }); p.chain = 0; } return true;
  }
  think(p) {
    if (p.juice >= 1 && this.rng() < 0.02) this.tap(p.id);
    if (p.fever > 0) { if (this.t - p.swung > 0.5 + this.rng() * 0.3) this.swing(p.id, { kind: 'flat', aim: 0.5, power: 0.5 }); return; }
    const h = this.hapus; if (h && !h.by && Math.abs(this.hapusX() - p.x) < 0.5 && this.rng() < 0.025 / this.level) { this.swing(p.id, { kind: 'flat', aim: 0.6, power: 0.4 }); return; }
    const q = p.plan; if (!q || this.t < q.at) return; p.plan = null; const s = SHAPES[q.shape]; if (!s.at.length) { if (this.rng() < 0.12 * this.level) this.swing(p.id, { kind: 'over', aim: 0, power: 0.5 }); return; }
    const right = this.rng() > 0.2 * this.level, want = s.guide ?? pick(this.rng, ['flat', 'over', 'under']); this.swing(p.id, { kind: right ? want : want === 'flat' ? 'over' : 'flat', aim: (this.rng() - 0.5) * 0.3, power: 0.35 + this.rng() * 0.5 });
    if ((q.more ?? 0) < 1 && (s.at.length > 3 || s.big || this.rng() < 0.3)) p.plan = { at: this.t + 0.38 + this.rng() * 0.2, shape: q.shape, more: (q.more ?? 0) + 1 };
  }
  note() { return this.state === 'over' ? '' : `${this.now.name}, round ${this.round + 1} of ${this.rounds.length}. ${this.state === 'boss' ? 'Chop the giant tarbooz!' : this.now.text}`; }
  panel(p) { const b = p.boss, boss = this.state === 'boss' && b; return { text: boss ? (b.done ? 'Tarbooz burst!' : 'Chop chop chop!') : p.stun > 0 ? 'Ouch!' : p.fever > 0 ? 'Juice Toofan! Points x2' : p.chain > 1 ? `${p.chain} cuts in a row` : '', label: boss ? 'Tarbooz' : p.juice >= 1 ? 'Juice full: tap!' : 'Juice', bar: boss ? Math.max(0, b.hp / BOSS.hp) : p.fever > 0 ? p.fever / 5 : p.juice, hot: p.juice >= 1 || p.fever > 0 }; }
  summary() { const [n, k] = Object.entries(this.stats.combo).sort((a, b) => b[1] - a[1])[0] ?? []; return k > 1 ? `Best single cut: ${n}, ${k} fruits` : ''; }
}
