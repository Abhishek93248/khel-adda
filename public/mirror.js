// Copies a running match to other computers. Both sides build the same match from the same seed, so every object
// that exists at the start has the same number on both. After that only what changed is sent, and the copy runs the
// same rules in between, which keeps it smooth on a slow connection. No DOM here, so it can be tested in Node.

/** A random generator with a state that can be copied. */
export function dice(seed) {
  const r = () => { let t = r.s = (r.s + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.s = seed | 0; return r;
}
// events travel separately, the rest is written by the screen itself and differs per computer
const LOCAL = new Set(['events', 'trail', 'kept', 'keptAt']);
const isObject = v => typeof v === 'object' && v !== null;
const keysOf = o => Object.keys(o).filter(k => !LOCAL.has(k) && typeof o[k] !== 'function');

/** Numbers every object reachable from the match, in an order that is the same on both sides. */
function walk(root, visit) {
  const seen = new Set([root]), todo = [root];
  for (let i = 0; i < todo.length; i++) { visit(todo[i]); for (const k of keysOf(todo[i])) { const v = todo[i][k]; if (isObject(v) && !seen.has(v)) { seen.add(v); todo.push(v); } } }
}

export class Sender {
  constructor(match) { this.match = match; this.ids = new Map(); this.last = new Map(); this.next = 1; walk(match, o => this.ids.set(o, this.next++)); }
  pack(v) {
    if (isObject(v)) { let id = this.ids.get(v); if (!id) this.ids.set(v, id = this.next++); return `@${id}`; }
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 1e5) / 1e5 : `!n${v}`;
    if (typeof v === 'string') return v[0] === '@' || v[0] === '!' ? `!s${v}` : v;
    return v === undefined ? '!u' : v;
  }
  /** Everything that changed since the last call. */
  delta() {
    const out = {}, seen = new Set(), gone = [];
    walk(this.match, o => {
      let id = this.ids.get(o); if (!id) this.ids.set(o, id = this.next++); seen.add(o);
      let old = this.last.get(id), news = null; if (!old) { this.last.set(id, old = {}); news = { '#': Array.isArray(o) ? '[]' : o.constructor?.name ?? 'Object' }; }
      const keys = keysOf(o); if (Array.isArray(o)) keys.push('length');
      for (const k of keys) { const v = this.pack(o[k]); if (old[k] !== v) { old[k] = v; (news ??= {})[k] = v; } }
      if (Object.keys(old).length !== keys.length) { const now = new Set(keys); for (const k of Object.keys(old)) if (!now.has(k)) { delete old[k]; (news ??= {})[k] = '!d'; } }
      if (news) out[id] = news;
    });
    for (const [o, id] of this.ids) if (!seen.has(o)) { gone.push(id); this.ids.delete(o); this.last.delete(id); }
    return { o: out, ...(gone.length && { gone }) };
  }
  /** The whole state as of the last delta, for a computer that has just joined. */
  full() { const out = {}, made = new Map([...this.ids].map(([o, id]) => [id, Array.isArray(o) ? '[]' : o.constructor?.name ?? 'Object'])); for (const [id, props] of this.last) out[id] = { '#': made.get(id), ...props }; return { o: out, all: true }; }
}

export class Receiver {
  constructor(match) { this.match = match; this.objects = new Map(); this.shadow = new Map(); this.kinds = new Map(); let n = 1; walk(match, o => { this.objects.set(n++, o); if (!Array.isArray(o)) this.kinds.set(o.constructor?.name, Object.getPrototypeOf(o)); }); }
  unpack(v) {
    if (typeof v !== 'string') return v;
    if (v[0] === '@') return this.objects.get(+v.slice(1));
    return v[0] !== '!' ? v : v[1] === 's' ? v.slice(2) : v[1] === 'n' ? Number(v.slice(2)) : undefined;
  }
  /** Takes in the changes and puts every value back to what the host has, undoing anything guessed since. */
  apply({ o, gone, all }) {
    if (all) this.shadow.clear();
    for (const id in o) {
      const { '#': kind, ...props } = o[id], n = +id; if (kind && !this.objects.has(n)) this.objects.set(n, kind === '[]' ? [] : Object.create(this.kinds.get(kind) ?? Object.prototype));
      const s = kind ? {} : this.shadow.get(n) ?? {}; this.shadow.set(n, s); for (const k in props) if (props[k] === '!d') delete s[k]; else s[k] = props[k];
    }
    for (const id of gone ?? []) { this.objects.delete(id); this.shadow.delete(id); }
    for (const [id, s] of this.shadow) {
      const it = this.objects.get(id); if (!it) continue; if (Array.isArray(it) && it.length !== s.length) it.length = s.length;
      for (const k in s) if (k !== 'length' || !Array.isArray(it)) { const v = this.unpack(s[k]); if (it[k] !== v) it[k] = v; }
      for (const k of Object.keys(it)) if (!(k in s) && !LOCAL.has(k) && typeof it[k] !== 'function') delete it[k];
    }
  }
}

/** Keeps a copy at the host's moment although messages arrive unevenly: runs it forward to where it already was. */
export class Follower {
  constructor(match) { this.match = match; this.receiver = new Receiver(match); this.clock = null; this.quiet = 0; }
  take({ h, r, d }) {
    this.receiver.apply(d); if (this.match.rng && r !== undefined) this.match.rng.s = r; this.quiet = 0;
    const ahead = this.clock === null ? 0 : this.clock - h;
    if (!(ahead > 0) || ahead > 0.4) { this.clock = h; return; }
    this.clock = h; this.run(ahead * 0.97); // slowly gives up the lead, so that a single late message does not leave a lasting delay
  }
  run(dt) { while (dt > 1e-4) { const s = Math.min(dt, 0.05); this.match.update(s); this.clock += s; dt -= s; } this.match.takeEvents(); }
  step(dt) { if (this.clock === null || (this.quiet += dt) > 0.6) return; this.run(dt); }
}
