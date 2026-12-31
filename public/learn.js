// The tutorial: what each game teaches, and how to tell that a player has done it. Used by the big screen.
// move: the phone animation (gesture.css). show: what the 3D player demonstrates. test: what counts as done.
const timing = { move: 'beat', test: { beat: true } };
const step = (title, text, o) => ({ title, text, ...o });
// say: the spoken version, a clip from public/voice (see TEACH in lines.js).
// goal: the game in one sentence. steps: movements to try one by one. play: what to do in the practice game: [event, how often, words].
export const LESSONS = {
  badminton: { goal: 'Land the shuttle on their side. Your player runs, you swing.', play: [['hit', 3, 'Hit the shuttle 3 times']], steps: [
    step('Swing when the ring closes', 'Your player runs by themselves. When the big ring meets the small one, swing.', { say: 'timing', ...timing, need: 2, show: { name: 'overhead' } }),
    step('Swing down hard to smash', 'When the shuttle is high, bring the phone down fast. Past the yellow line is a smash.', { say: 'smash', move: 'down', show: { name: 'overhead', jump: true }, test: { kind: 'over', power: 0.4 }, meter: 0.4 }),
    step('Up lifts, sideways drives', 'Try a swing up. Swinging to the left or right also aims the shot.', { say: 'lift', move: 'up', show: { name: 'under' }, test: { kind: 'under' } }),
    step('Backhand: from left to right', 'When the shuttle comes to your left, take the phone across your body and swing out to the right. High, low or flat: every shot has a backhand.', { say: 'backhand', move: 'side', show: { name: 'bhover' }, test: { right: true } }),
    step('Hide your shot', 'Keep a finger on the screen while you swing. It looks like a smash, but the shuttle drops just over the net.', { say: 'trick', move: 'down', show: { name: 'overhead' }, test: { kind: 'any' } }),
    step('Charge up, then tap', 'Good timing fills your bar. When it is full, tap to use it: thunder smash, slow motion, fast feet, long arms or a curve shot. Hit the ball through a floating capsule for a power, too.', { say: 'ability', move: 'tap', show: { name: 'overhead', jump: true }, test: { tap: true } }),
  ] },
  table: { goal: 'Keep the ball on the table and out of their reach.', play: [['hit', 3, 'Hit the ball 3 times']], steps: [
    step('Swing when the ring closes', 'Your player moves by themselves. Swing when the big ring meets the small one.', { say: 'timing', ...timing, need: 2, show: { name: 'backhand' } }),
    step('Swing down hard to smash', 'The ball sits up nice and high: hit it! Past the yellow line is a smash.', { say: 'smash', move: 'down', show: { name: 'forehand' }, test: { kind: 'over', power: 0.4 }, meter: 0.4 }),
    step('Swing left or right to aim', 'The ball goes the way you swing. Up gives topspin.', { say: 'aimswing', move: 'side', show: { name: 'forehand' }, test: { kind: 'flat' } }),
    step('Backhand: from left to right', 'Bat in front of your stomach, then flick it out to the right. Up gives topspin, down a chop.', { say: 'backhand', move: 'side', show: { name: 'ttback' }, test: { right: true } }),
    step('Charge up, then tap', 'Good timing fills your bar. When it is full, tap to use it: thunder smash, slow motion, fast feet, long arms or a curve shot. Hit the ball through a floating capsule for a power, too.', { say: 'ability', move: 'tap', show: { name: 'forehand', jump: false }, test: { tap: true } }),
  ] },
  tennis: { goal: 'Hit it past them, inside the lines.', play: [['hit', 3, 'Hit the ball 3 times']], steps: [
    step('Swing when the ring closes', 'Your player runs by themselves. Swing when the big ring meets the small one.', { say: 'timing', ...timing, need: 2, show: { name: 'backhand' } }),
    step('Swing sideways to hit', 'Harder swings go faster. The ball goes the way you swing.', { say: 'aimswing', move: 'side', show: { name: 'forehand' }, test: { kind: 'flat' } }),
    step('Backhand: from left to right', 'Take the racket across to your left, then swing out to the right: your player hits a backhand. Down makes it a slice.', { say: 'backhand', move: 'side', show: { name: 'twohand' }, test: { right: true } }),
    step('Swing up for topspin or a lob', 'Low to high gives topspin. Harder sends the ball over a player at the net.', { say: 'lift', move: 'up', show: { name: 'topspin' }, test: { kind: 'under' } }),
    step('Charge up, then tap', 'Good timing fills your bar. When it is full, tap to use it: thunder smash, slow motion, fast feet, long arms or a curve shot. Hit the ball through a floating capsule for a power, too.', { say: 'ability', move: 'tap', show: { name: 'forehand', jump: false }, test: { tap: true } }),
  ] },
  volleyball: { goal: 'Pass it up, then spike it into their sand.', play: [['hit', 3, 'Touch the ball 3 times']], steps: [
    step('Pass, then set', 'You have three touches. Your player runs and jumps by themselves: swing up when the big ring meets the small one.', { say: 'pass', ...timing, need: 2, show: { name: 'dig' } }),
    step('Third touch: swing down to spike', 'Your player jumps at the net. Bring the phone down fast. Sideways cuts it short, gently tips it over.', { say: 'spike', move: 'down', show: { name: 'overhead', jump: true }, test: { kind: 'over', power: 0.4 }, meter: 0.4 }),
    step('Tap to block their spike', 'When they jump to spike, tap: your player puts up a wall of hands at the net. Watch out for a gentle tip over it.', { say: 'block', move: 'tap', show: { name: 'overhead', jump: true }, test: { tap: true } }),
    step('Charge up, then tap', 'Good timing fills your bar. When it is full, tap to use it: thunder smash, slow motion, fast feet, long arms or a curve shot. Hit the ball through a floating capsule for a power, too.', { say: 'ability', move: 'tap', show: { name: 'overhead', jump: true }, test: { tap: true } }),
  ] },
  fruit: { goal: 'Cut as much fruit as you can. Never hit a bomb.', play: [['slice', 4, 'Cut fruit 4 times'], ['chop', 3, 'Chop the giant tarbooz']], steps: [
    step('A row: swing sideways', 'Your phone is the sword. When fruit hangs side by side, one sideways swing cuts them all.', { say: 'sideways', move: 'side', show: { name: 'cutright', every: 1.5 }, test: { kind: 'flat' }, need: 2 }),
    step('A stack: swing down or up', 'Fruit above fruit? Swing straight down, or straight up.', { say: 'downcut', move: 'down', show: { name: 'cutdown', every: 1.5 }, test: { kind: 'over' }, need: 2 }),
    step('Bombs: cut past them', 'Bombs above a row: swing sideways. Bombs beside a stack: swing down. Only bombs? Do not move! Coconuts need one hard swing: go past the yellow line.', { say: 'bombs', move: 'side', show: { name: 'cutleft', every: 1.7 }, test: { kind: 'any', power: 0.5 }, meter: 0.5 }),
    step('Juice full? Tap!', 'Every cut fills your juice. Tap for the Juice Toofan: raining fruit and double points. A red chilli throws a tomato at the leader.', { say: 'toofan', move: 'tap', show: { name: 'cutup', every: 1.7 }, test: { tap: true } }),
  ] },
  rope: { goal: 'Pull the others into the mud. The last one standing wins the round.', play: [['heave', 4, 'Pull on the beat 4 times']], steps: [
    step('Pull when the ring closes', 'Your phone buzzes on every drum beat. Swing it towards you just when the ring meets the line. Four perfect pulls in a row make a HAISHA!', { say: 'heave', ...timing, need: 3, show: { name: 'heave', every: 1.4 } }),
    step('Red hand: do not pull', 'Ruko! Whoever pulls on a red ring falls over. Keep the phone still, or hold a finger on the screen.', { say: 'ruko', move: 'hold', show: { name: 'grip' }, test: { release: true } }),
    step('Hold to dig in', 'Holding a finger down digs your heels in. You are harder to drag, and your strength comes back.', { say: 'digin', move: 'hold', show: { name: 'dug' }, test: { release: true } }),
    step('Quick tap: a mean trick', 'Dheel! The rope goes slack for a moment. Whoever pulls just then sits down. You lose a step if nobody falls for it.', { say: 'letgo', move: 'tap', show: { name: 'trip', every: 2.4, lead: 0.4 }, test: { tap: true } }),
  ] },
  rickshaw: { goal: 'First home wins. Shoving is allowed.', play: [['boost', 1, 'Use nitro'], ['drift', 1, 'Drift round a bend']], steps: [
    step('Tilt to steer', 'Hold the phone like a handlebar and tilt it. Tilt hard in a bend to drift: it fills your nitro, and a long drift ends in a turbo.', { say: 'steer', move: 'tilt', show: { name: 'steer' }, test: { sweep: true } }),
    step('Tap for nitro', 'Chai fills it too. Pick up a waving passenger and drive through the green ring for full nitro.', { say: 'nitro', move: 'tap', show: { name: 'steer' }, test: { tap: true } }),
    step('Swing sideways to shove', 'Push the auto next to you off its line.', { say: 'shove', move: 'side', show: { name: 'steer' }, test: { kind: 'flat' } }),
    step('Swing down to use a gift', 'Gift boxes hold a chappal, a banana peel, a mega horn or a lemon charm that protects you.', { say: 'throw', move: 'down', show: { name: 'steer' }, test: { kind: 'over' } }),
  ] },
  golf: { goal: 'Get your ball in the hole in as few shots as you can. Everyone plays at once.', play: [['putt', 2, 'Hit your ball twice']], steps: [
    step('Point to aim', 'The coloured dots show where your ball will go. Point left, then right.', { say: 'point', move: 'point', show: { name: 'putt', every: 2.4 }, test: { sweep: true } }),
    step('Swing to putt', 'A soft swing rolls a little, a hard swing goes far. Try a soft one: stay below the yellow line.', { say: 'putt', move: 'up', show: { name: 'putt', every: 1.9 }, test: { kind: 'any', soft: 0.5 }, meter: 0.5 }),
    step('Tap to use a gift', 'Boxes give powers: rocket, ghost ball, magnet, freeze and more. Coins are a point each. Arrows on the grass are slopes.', { say: 'gift', move: 'tap', show: { name: 'putt', every: 2.4 }, test: { tap: true } }),
  ] },
  archery: { goal: 'Three arrows at each target. Closest to the middle scores 10.', play: [['arrow', 3, 'Shoot 3 arrows']], steps: [
    step('Point to look around', 'Your part of the screen moves with the phone. Point left, then right.', { say: 'point', move: 'point', show: { name: 'archer' }, test: { sweep: true } }),
    step('Tap to draw, tap to shoot', 'The first tap pulls the string and zooms in. Get steady, then tap again.', { say: 'draw', move: 'tap', show: { name: 'draw' }, test: { tap: true }, need: 2 }),
    step('Swing before you draw: Agni baan', 'It lights a burning arrow that counts double. You get one per match.', { say: 'agni', move: 'up', show: { name: 'archer' }, test: { kind: 'any' } }),
    step('Aim against the wind', 'Wind to the right? Aim left. Far targets: use the lower marks in the sight. Try it: point left, then right.', { say: 'wind', move: 'point', show: { name: 'draw' }, test: { sweep: true } }),
  ] },
  bowling: { goal: 'Knock down all ten pins, in two balls at most.', play: [['pins', 1, 'Bowl one ball']], steps: [
    step('Point to choose your line', 'Yellow dots show the path. Tilt your wrist and it bends: that is a hook.', { say: 'point', move: 'point', who: 'bowler', show: { name: 'roll', every: 3, lead: 1.2 }, test: { sweep: true } }),
    step('Swing up to bowl', 'An underarm swing. Harder is faster.', { say: 'bowl', move: 'up', who: 'bowler', show: { name: 'roll', every: 2.4, lead: 0.9 }, test: { kind: 'any' } }),
    step('Tilt to steer it as it rolls', 'You can still nudge the ball after letting go. Try tilting left, then right.', { say: 'curve', move: 'tilt', who: 'bowler', show: { name: 'roll', every: 3, lead: 1.2 }, test: { sweep: true } }),
    step('Tap to change the ball', 'Heavy, curvy, or the one Diwali bomb. Some frames have a golden pin, an oily lane, or an auto crossing: wait for a gap.', { say: 'ballpick', move: 'tap', who: 'bowler', show: { name: 'roll', every: 3, lead: 1.2 }, test: { tap: true } }),
  ] },
  penalty: { goal: 'Score past the wall and the keeper, then keep goal yourself.', play: [['kick', 1, 'Take one kick']], steps: [
    step('Point to aim', 'The yellow target follows your phone. Point left, then right.', { say: 'point', move: 'point', who: 'shooter', show: { name: 'point' }, test: { sweep: true } }),
    step('Hold, then let go to shoot', 'Hold a finger on the screen and the power bar fills. Let go when it is where you want it.', { say: 'power', move: 'hold', who: 'shooter', show: { name: 'kick' }, test: { release: true }, meter: 0.85 }),
    step('Tilt your wrist to curl it', 'The dots show the path. When they turn red the wall is in the way. A goal through a yellow ring counts twice. Swing before you shoot to pick another kick: knuckleball, chip or rocket.', { say: 'curl', move: 'tilt', who: 'shooter', show: { name: 'kick' }, test: { roll: true } }),
    step('In goal: swing left or right', 'Dive the way the ball is going as soon as it is kicked. If the ball comes loose after a save, tap fast!', { say: 'dive2', move: 'side', who: 'keeper', show: { name: 'keeper' }, test: { kind: 'any' } }),
  ] },
};
/** Reads the direction of the phone: x left/right, y down/up, roll wrist tilt (all -1 to 1), up when held upright. steer: how far it leans to
 *  the side however it is held, without using the compass: like a remote, upright, or sideways in two hands like a handlebar. */
export function aimFrom(s, n, gain = 1) {
  const g = v => Math.min(1, Math.max(-1, v * gain));
  const clamp = v => Math.min(1, Math.max(-1, v)), up = s[1] > 0.72;
  const wide = Math.abs(s[0]) > 0.72, roll = clamp(Math.atan2(n[0], Math.max(0.15, n[1])) / 0.8), steer = wide ? clamp(-Math.sign(s[0]) * s[1] / 0.5) : up ? clamp(s[0] / 0.5) : roll;
  return { steer: g(steer), x: g(up ? s[0] / 0.45 : Math.atan2(s[0], Math.max(0.2, s[2])) / 0.45), y: g((Math.asin(clamp(s[1])) - 0.04) / 0.42), roll: up ? 0 : g(Math.atan2(n[0], Math.max(0.15, n[1])) / 0.8), up };
}
/** Follows one player through one step. input: a message from the phone. Returns true once the step is done. */
export class Trial {
  constructor(step) { this.step = step; this.done = false; this.level = 0; this.count = 0; this.low = this.high = false; }
  input(m, beatOff = 9) {
    const t = this.step.test, swing = m.t === 'swing'; if (swing) this.level = m.power;
    let ok = false;
    const often = () => ++this.count >= (this.step.need ?? 1);
    if (swing && t.kind) ok = (t.kind === 'any' || m.kind === t.kind) && m.power >= (t.power ?? 0) && m.power <= (t.soft ?? 1) && often();
    if (swing && t.right) ok = m.aim > 0.3 && often();
    if (swing && t.beat && Math.abs(beatOff) < 0.24) ok = often();
    if (t.sweep && m.t === 'aim') { const v = this.step.move === 'tilt' && m.steer !== undefined ? m.steer : Math.abs(m.roll ?? 0) > Math.abs(m.x) ? m.roll : m.x; if (v < -0.4) this.low = true; if (v > 0.4) this.high = true; ok = this.low && this.high; }
    if (t.roll && m.t === 'aim') ok = Math.abs(m.roll) > 0.35 || (m.touch && Math.abs(m.x) > 0.4);
    if (m.t === 'hold') { if (m.on) this.held = true; else if (this.held && t.release) ok = true; }
    if (t.tap && m.t === 'tap') ok = often();
    return this.done ||= ok;
  }
}
