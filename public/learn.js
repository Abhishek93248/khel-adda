// The tutorial: what each game teaches, and how to tell that a player has done it. Used by the big screen.
// move: the phone animation (gesture.css). show: what the 3D player demonstrates. test: what counts as done.
const timing = { move: 'beat', test: { beat: true } };
const step = (title, text, o) => ({ title, text, ...o });
export const LESSONS = {
  badminton: [
    step('Swing up to lift', 'Move the phone like a racket, from low to high. A gentle swing drops it just over the net.', { move: 'up', show: { name: 'under' }, test: { kind: 'under' } }),
    step('Swing sideways to drive', 'The shuttle goes the way you swing: left to right sends it right.', { move: 'side', show: { name: 'forehand' }, test: { kind: 'flat' } }),
    step('Swing down hard to smash', 'When the shuttle is high, bring the phone down fast. Past the yellow line is a smash.', { move: 'down', show: { name: 'overhead', jump: true }, test: { kind: 'over', power: 0.4 }, meter: 0.4 }),
    step('Hit when the ring closes', 'Your player runs by themselves. You choose the moment: swing when the big ring meets the small one.', { ...timing, show: { name: 'overhead' } }),
  ],
  table: [
    step('Swing sideways to drive', 'Quick, short swings. The ball goes the way you swing.', { move: 'side', show: { name: 'forehand' }, test: { kind: 'flat' } }),
    step('Swing down hard to smash', 'Past the yellow line is a smash. A softer one is a chop.', { move: 'down', show: { name: 'forehand' }, test: { kind: 'over', power: 0.4 }, meter: 0.4 }),
    step('Hit when the ring closes', 'Your player moves by themselves. Swing when the big ring meets the small one.', { ...timing, show: { name: 'backhand' } }),
  ],
  tennis: [
    step('Swing sideways to hit', 'Harder swings go faster. The ball goes the way you swing.', { move: 'side', show: { name: 'forehand' }, test: { kind: 'flat' } }),
    step('Swing up for a lob', 'Low to high sends the ball over a player at the net.', { move: 'up', show: { name: 'forehand' }, test: { kind: 'under' } }),
    step('Hit when the ring closes', 'Your player runs by themselves. Swing when the big ring meets the small one.', { ...timing, show: { name: 'backhand' } }),
  ],
  volleyball: [
    step('Swing up to pass', 'Up digs the ball, then sets it for the attack.', { move: 'up', show: { name: 'dig' }, test: { kind: 'under' } }),
    step('Swing down hard to spike', 'On the third touch your player jumps. Bring the phone down fast.', { move: 'down', show: { name: 'overhead', jump: true }, test: { kind: 'over', power: 0.4 }, meter: 0.4 }),
    step('Hit when the ring closes', 'Three touches, three rings. Swing each time the big ring meets the small one.', { ...timing, show: { name: 'set' } }),
  ],
  cricket: [
    step('Batting: swing when the ring closes', 'The yellow mark shows where the ball will land. Wait for it, then swing.', { ...timing, who: 'batter', show: { name: 'bat' } }),
    step('Swing up for a six', 'Down keeps the ball on the ground, sideways pulls or cuts, up and hard goes over the rope.', { move: 'up', who: 'batter', show: { name: 'bat' }, test: { kind: 'under', power: 0.4 }, meter: 0.4 }),
    step('Bowling: point, tap, then swing', 'Point to choose where the ball lands. Tap the screen to run in. Swing over your shoulder at the line.', { move: 'tap', who: 'bowler', show: { name: 'bowl' }, test: { tapThenSwing: true } }),
  ],
  penalty: [
    step('Point to aim', 'The yellow target follows your phone. Point left, then right.', { move: 'point', who: 'shooter', show: { name: 'point' }, test: { sweep: true } }),
    step('Hold, then let go to shoot', 'Hold a finger on the screen and the power bar fills. Let go when it is where you want it.', { move: 'hold', who: 'shooter', show: { name: 'kick' }, test: { release: true }, meter: 0.85 }),
    step('Tilt your wrist to curl it', 'The dots show the path. When they turn red the wall is in the way: curl round it or aim over it.', { move: 'tilt', who: 'shooter', show: { name: 'kick' }, test: { roll: true } }),
    step('In goal: swing left or right', 'Dive the way the ball is going as soon as it is kicked. Up is high, down is low.', { move: 'side', who: 'keeper', show: { name: 'keeper' }, test: { kind: 'any' } }),
  ],
  hurdles: [
    step('Pump your arm to run', 'Hold the phone tight and move your arm as if you were sprinting. Faster arm, faster runner.', { move: 'pump', show: { name: 'run' }, test: { run: 0.45 }, meter: 0.45 }),
    step('Tap the screen to jump', 'Tap just before each hurdle.', { move: 'tap', show: { name: 'hurdle', lead: 0.3, every: 1.6 }, test: { tap: true } }),
  ],
  boxing: [
    step('Swing down to jab', 'Fast and cheap. Good for finding your distance.', { move: 'down', show: { name: 'jabR', every: 1.3 }, test: { kind: 'over' } }),
    step('Swing sideways to hook', 'Slower but heavier. Swing the way you want the punch to travel.', { move: 'side', show: { name: 'hookR', every: 1.5 }, test: { kind: 'flat' } }),
    step('Swing up for an uppercut', 'The big one. It goes through a guard, but it is slow and tiring.', { move: 'up', show: { name: 'uppercutR', every: 1.7 }, test: { kind: 'under' } }),
    step('Hold the phone upright to block', 'Or hold a finger on the screen. Block, wait for a miss, then hit back.', { move: 'upright', show: { name: 'guard' }, test: { guard: true } }),
  ],
  bowling: [
    step('Point to choose your line', 'The dots on the lane follow your phone. Point left, then right.', { move: 'point', who: 'bowler', show: { name: 'point' }, test: { sweep: true } }),
    step('Swing up to bowl', 'An underarm swing, like the real thing. Harder is faster. Swing across to curve the ball.', { move: 'up', who: 'bowler', show: { name: 'roll', every: 2.4, lead: 0.9 }, test: { kind: 'any' } }),
  ],
  rickshaw: [
    step('Tilt to steer', 'Tilt the phone left and right, or point it where you want to go.', { move: 'tilt', show: { name: 'steer' }, test: { sweep: true } }),
    step('Shake it for the horn', 'Cows get off the road when they hear you coming.', { move: 'side', show: { name: 'steer' }, test: { kind: 'any' } }),
    step('Tap for a chai boost', 'Collect chai on the road, then tap the screen to use it.', { move: 'tap', show: { name: 'steer' }, test: { tap: true } }),
  ],
  tug: [
    step('Pull on every beat', 'Swing the phone towards you when the big ring meets the small one. Pulling between beats makes you slip.', { ...timing, need: 3, show: { name: 'tug' } }),
  ],
};
/** Reads the direction of the phone: x left/right, y down/up, roll wrist tilt (all -1 to 1), up when held upright. */
export function aimFrom(s, n) {
  const clamp = v => Math.min(1, Math.max(-1, v)), up = s[1] > 0.72;
  return { x: clamp(up ? s[0] / 0.45 : Math.atan2(s[0], Math.max(0.2, s[2])) / 0.45), y: clamp((Math.asin(clamp(s[1])) - 0.04) / 0.42), roll: up ? 0 : clamp(Math.atan2(n[0], Math.max(0.15, n[1])) / 0.8), up };
}
/** Follows one player through one step. input: a message from the phone. Returns true once the step is done. */
export class Trial {
  constructor(step) { this.step = step; this.done = false; this.level = 0; this.count = 0; this.low = this.high = false; }
  input(m, beatOff = 9) {
    const t = this.step.test, swing = m.t === 'swing'; if (swing) this.level = m.power; if (m.t === 'run') this.level = m.e;
    let ok = false;
    if (swing && t.kind) ok = (t.kind === 'any' || m.kind === t.kind) && m.power >= (t.power ?? 0);
    if (swing && t.beat && Math.abs(beatOff) < 0.24) ok = ++this.count >= (this.step.need ?? 1);
    if (t.sweep && m.t === 'aim') { const v = Math.abs(m.roll ?? 0) > Math.abs(m.x) ? m.roll : m.x; if (v < -0.4) this.low = true; if (v > 0.4) this.high = true; ok = this.low && this.high; }
    if (t.roll && m.t === 'aim') ok = Math.abs(m.roll) > 0.35 || (m.touch && Math.abs(m.x) > 0.4);
    if (t.guard && ((m.t === 'aim' && m.up) || (m.t === 'hold' && m.on))) ok = true;
    if (m.t === 'hold') { if (m.on) this.held = true; else if (this.held && t.release) ok = true; }
    if (t.tap && (m.t === 'jump' || (m.t === 'hold' && m.on))) ok = true;
    if (t.tapThenSwing) { if (m.t === 'hold' || m.t === 'jump') this.tapped = true; if (swing && this.tapped) ok = true; }
    if (t.run && m.t === 'run' && m.e >= t.run) ok = ++this.count > 7;
    return this.done ||= ok;
  }
}
