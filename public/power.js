// Power-ups shared by the games: what they are called, how long they last, and who has which. No DOM here.
// icon: a 24 by 24 drawing, used on the floating capsule, on the big screen and on the phone.
export const POWERS = {
  speed: { name: 'Speed', hint: 'You move much faster.', color: '#ffd23a', secs: 6, icon: 'M13 2 4 14h6l-1 8 9-12h-6z' },
  super: { name: 'Super hit', hint: 'Your next hit is a monster.', color: '#ff5a36', secs: 12, icon: 'M12 1l3 6 7-1-4 6 4 6-7-1-3 6-3-6-7 1 4-6-4-6 7 1z' },
  shield: { name: 'Shield', hint: 'Blocks the next bad thing.', color: '#4ec3ff', secs: 14, icon: 'M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z' },
  slow: { name: 'Slow motion', hint: 'Everything slows down for you.', color: '#b78bff', secs: 5, icon: 'M6 2h12v4l-4.5 6L18 18v4H6v-4l4.5-6L6 6z' },
  double: { name: 'Double points', hint: 'Every point counts twice.', color: '#ffb02e', secs: 12, icon: 'M2 7l5 5-5 5h5l5-5-5-5zM12 7l5 5-5 5h5l5-5-5-5z' },
  magnet: { name: 'Magnet', hint: 'Good things come to you.', color: '#ff4f8b', secs: 9, icon: 'M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0z' },
  confuse: { name: 'Chakkar', hint: 'The others go left when they want right.', color: '#56d66a', secs: 4, bad: true, icon: 'M12 2a10 10 0 1 0 10 10h-3a7 7 0 1 1-7-7 5 5 0 1 0 5 5h-3a2 2 0 1 1-2-2z' },
  freeze: { name: 'Freeze', hint: 'The others are frozen stiff.', color: '#9fe8ff', secs: 1.8, bad: true, icon: 'M11 1h2v7l5-4 1.5 2-5.5 3.500L22 12l-8 2.5L19.5 18 18 20l-5-4v7h-2v-7l-5 4-1.5-2 5.5-3.500L2 12l8-2.5L4.5 6 6 4l5 4z' },
  reach: { name: 'Long arms', hint: 'You reach balls that are far away.', color: '#41e0c0', secs: 12, icon: 'M2 12l5-5v3h10V7l5 5-5 5v-3H7v3z' },
  curve: { name: 'Curve shot', hint: 'Your shots bend in the air.', color: '#ff8bd0', secs: 12, icon: 'M4 21c0-9 5-14 12-14V3l6 6-6 6v-4c-5 0-8 3-8 10z' },
  life: { name: 'Second chance', hint: 'You get one more try.', color: '#ff6f7d', secs: 60, icon: 'M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z' },
  ghost: { name: 'Invisible', hint: 'They cannot see you coming.', color: '#dfe6f2', secs: 7, icon: 'M4 22V10a8 8 0 0 1 16 0v12l-3-3-2.5 3L12 19l-2.5 3L7 19zM9 9a1.5 1.5 0 1 0 .1 0zM15 9a1.5 1.5 0 1 0 .1 0z' },
};
/** Is this power working for this player right now? */
export const has = (m, p, kind) => (p?.fx?.[kind] ?? 0) > m.t;
/** Uses up a power that works once. */
export function spend(m, p, kind) { if (!has(m, p, kind)) return false; p.fx = { ...p.fx, [kind]: 0 }; m.emit('spent', { id: p.id, what: kind }); return true; }
/** Gives a power. Freeze and Chakkar hit everybody else, unless a shield stops them. */
export function give(m, p, kind, others = m.players.filter(q => q !== p && !q.out)) {
  const k = POWERS[kind], to = []; if (!k) return;
  if (k.bad) { for (const q of others) if (!spend(m, q, 'shield')) { q.fx = { ...q.fx, [kind]: m.t + k.secs * (m.tempo ?? 1) }; to.push(q.id); } } else p.fx = { ...p.fx, [kind]: m.t + k.secs * (m.tempo ?? 1) };
  m.emit('powered', { id: p.id, what: kind, to, x: p.x, y: (p.y ?? 0) + 1, z: p.z });
}
/** What to show for a player: [kind, share of the time left]. */
export const active = (m, p) => Object.keys(p.fx ?? {}).filter(k => p.fx[k] > m.t).map(k => [k, Math.min(1, (p.fx[k] - m.t) / (POWERS[k].secs * (m.tempo ?? 1)))]);
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
