// The list of sports, how each is started, and the desi commentary.
import { Match, COURTS } from '/sim.js';
import { Hurdles, Cricket, Penalties } from '/solo.js';
import { Boxing, Bowling, Rickshaw, Tug } from '/arcade.js';

const rally = (id, name, blurb, target) => ({ id, name, blurb, teams: true, rally: true, input: 'swing', lengths: target.map(t => `${t} points`),
  make: o => new Match({ ...o, sport: id, target: target[['short', 'normal', 'long'].indexOf(o.length)] }) });
export const GAMES = [
  rally('badminton', 'Badminton', 'Jump smashes, drops, net shots', [5, 11, 21]),
  rally('table', 'Table tennis', 'Topspin, chops and quick hands', [5, 11, 21]),
  rally('tennis', 'Tennis', 'Big serves, slices and lobs', [5, 7, 11]),
  rally('volleyball', 'Beach volley', 'Dig, set, jump and spike', [5, 11, 15]),
  { id: 'cricket', name: 'Gully cricket', blurb: 'One bowls, one bats, two wickets', input: 'swing', lengths: ['1 over each', '2 overs each', '3 overs each'], make: o => new Cricket(o) },
  { id: 'penalty', name: 'Free kicks', blurb: 'Bend it round the wall, or save it', input: 'swing', lengths: ['3 kicks', '5 kicks', '7 kicks'], make: o => new Penalties(o) },
  { id: 'hurdles', name: 'Hurdles', blurb: 'Pump your arm, tap to jump', input: 'run', lengths: ['1 race', '3 races', '5 races'], make: o => new Hurdles(o) },
  { id: 'boxing', name: 'Boxing', blurb: 'Jab, hook, uppercut, block', input: 'swing', lengths: ['1 round', 'Best of 3', 'Best of 5'], make: o => new Boxing(o) },
  { id: 'bowling', name: 'Ten-pin bowling', blurb: 'Curve it in for a strike', input: 'swing', lengths: ['3 frames', '5 frames', '10 frames'], make: o => new Bowling(o) },
  { id: 'rickshaw', name: 'Auto race', blurb: 'Dodge cows, honk, grab chai', input: 'swing', lengths: ['1 race', '2 races', '4 races'], make: o => new Rickshaw(o) },
  { id: 'tug', name: 'Rassa Kashi', blurb: 'Tug of war, pull on the beat', teams: true, input: 'swing', lengths: ['1 pull', 'Best of 3', 'Best of 5'], make: o => new Tug(o) },
];
export { COURTS };

export const LINES = {
  winner: ['Paisa vasool!', 'Ek number, bhai!', 'Kya baat, kya baat!', 'Khatam! Tata! Bye bye!', 'Just looking like a wow!'],
  smash: ['Aag laga di!', 'Seedha system hang!', 'Itna gussa kis baat ka?', 'Sharma ji ka beta shocked!', 'Zor ka jhatka!'],
  ace: ['Dekhta reh gaya!', 'Pata bhi nahi chala!'],
  out: ['Moye moye…', 'Arre yaar!', 'Ball gaya mohalle mein!', 'Gajab bezzati hai yaar'],
  net: ['Net ne dhokha de diya', 'Bhai, upar se!', 'Moye moye…'],
  dropped: ['Tera ball! Nahi, tera ball!', 'Communication gap ho gaya'],
  long: ['Yeh rally khatam kab hogi?', 'Chai thandi ho gayi, rally nahi!'],
  seven: ['Seven! Thala for a reason!'],
  last: ['Control, Uday, control!', 'Dil thaam ke baithiye!'],
  six: ['Chhakka! Gaya Sharma ji ki chhat pe!', 'Ball kho gaya, naya laao!', 'Chhakka! Kaanch toot gaya, bhaago!'],
  four: ['Chauka! Ek number!', 'Gap mein gaya!'],
  bowled: ['Danda ukhaad diya!', 'Khatam! Tata! Bye bye!'], caught: ['Kaisa laga catch?', 'Moye moye…'],
  dot: ['Log kya kahenge?', 'Bat se bhi khelte hain, bhai'], runs: ['Bhaag Milkha bhaag!', 'Jaldi wahan se bhaago!'],
  goal: ['Goal! Mogambo khush hua!', 'Goalkeeper so raha tha!', 'Kya kick hai!'], save: ['Deewar hai, bhai, deewar!', 'Aaj nahi, beta!'],
  wide: ['Nishaana chook gaya!', 'Ball Pune pahunch gaya!'], post: ['Pole ne bacha liya!'], wall: ['Deewar mein maar diya!', 'Wall ko gol nahi karna tha, bhai'],
  ko: ['Aur kitna maarega, bhai?', 'Taare dikh gaye!', 'Kaan ke neeche bajaya!'], points: ['Judge saab ne faisla suna diya!'], big: ['Dhishoom!', 'Haaye daiyya!'],
  strike: ['Sab ke sab khatam!', 'Strike! Mogambo khush hua!'], spare: ['Bach gaya, spare!'], none: ['Ek bhi nahi? Sharma ji dekh rahe hain!'], gutter: ['Naali mein gaya!', 'Seedha gutter, waah!'],
  cow: ['Gau mata ko jagah do!', 'Bhains… matlab gaay ki poonch!'], cart: ['Mere aam gir gaye!'], pothole: ['Yeh road hai ya chaand?'], cone: ['Under construction, forever!'],
  tug: ['Zor laga ke haisha!', 'Doodh piya tha subah!'],
  crash: ['Arre, sambhal ke!'], finish: ['Bhaag bhai bhaag… jeet gaya!'],
  over: ['Aaj ki chai meri taraf se!', 'Apna time aa gaya!', 'Mummy, main jeet gaya!'],
};
