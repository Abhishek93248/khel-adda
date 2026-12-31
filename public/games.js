// The list of games, how each is started, and the desi commentary.
import { Match, COURTS } from '/sim.js';
import { Penalties } from '/solo.js';
import { Bowling } from '/bowling.js';
import { Archery } from '/archery.js';
import { Rickshaw } from '/race.js';
import { Golf } from '/golf.js';
import { Fruit } from '/fruit.js';
import { Rope } from '/rope.js';

const rally = (id, name, blurb, target) => ({ id, name, blurb, teams: true, rally: true, lengths: target.map(t => `${t} points`),
  make: o => new Match({ ...o, powers: o.powers !== false, sport: id, target: target[['short', 'normal', 'long'].indexOf(o.length)] }) });
export const GAMES = [
  rally('badminton', 'Badminton', 'Smashes, drops and backhands', [5, 11, 21]),
  rally('table', 'Table tennis', 'Topspin, chops and backhands', [5, 11, 21]),
  rally('tennis', 'Tennis', 'Topspin, slices and volleys', [5, 7, 11]),
  rally('volleyball', 'Beach volley', 'Pass, set, jump and spike', [5, 11, 15]),
  { id: 'fruit', name: 'Phal Katta', blurb: 'Your phone is the sword', lengths: ['2 rounds', '3 rounds', '5 rounds'], make: o => new Fruit(o) },
  { id: 'rope', name: 'Rassa Kashi', blurb: 'Tug of war over a mud pit', lengths: ['3 rounds', '5 rounds', '7 rounds'], make: o => new Rope(o) },
  { id: 'rickshaw', name: 'Auto race', blurb: 'Drift, nitro, shove, chappal', lengths: ['1 lap', '2 laps', '4 laps'], make: o => new Rickshaw(o) },
  { id: 'golf', name: 'Gully golf', blurb: 'Silly holes, all at once', lengths: ['2 holes', '4 holes', '6 holes'], make: o => new Golf(o) },
  { id: 'archery', name: 'Archery', blurb: 'Zoom in, read the wind, shoot', lengths: ['3 targets', '5 targets', '8 targets'], make: o => new Archery(o) },
  { id: 'bowling', name: 'Ten-pin bowling', blurb: 'Steer the ball, bring a bomb', lengths: ['3 frames', '5 frames', '10 frames'], make: o => new Bowling(o) },
  { id: 'penalty', name: 'Free kicks', blurb: 'Bend it round the wall, or save it', lengths: ['3 kicks', '5 kicks', '7 kicks'], make: o => new Penalties(o) },
];
export { COURTS };
export { LINES } from '/lines.js';

