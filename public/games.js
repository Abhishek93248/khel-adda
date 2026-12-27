// The list of games, how each is started, and the desi commentary.
import { Match, COURTS } from '/sim.js';
import { Penalties } from '/solo.js';
import { Bowling } from '/bowling.js';
import { Archery } from '/archery.js';
import { Rickshaw } from '/race.js';
import { Golf } from '/golf.js';
import { Brawl } from '/brawl.js';
import { Kites } from '/kite.js';

const rally = (id, name, blurb, target) => ({ id, name, blurb, teams: true, rally: true, lengths: target.map(t => `${t} points`),
  make: o => new Match({ ...o, sport: id, target: target[['short', 'normal', 'long'].indexOf(o.length)] }) });
export const GAMES = [
  rally('badminton', 'Badminton', 'Jump smashes, drops, net shots', [5, 11, 21]),
  rally('table', 'Table tennis', 'Topspin, chops and big smashes', [5, 11, 21]),
  rally('tennis', 'Tennis', 'Big serves, slices and lobs', [5, 7, 11]),
  rally('volleyball', 'Beach volley', 'Pass it up, jump and spike', [5, 11, 15]),
  { id: 'brawl', name: 'Takiya Fight', blurb: 'Pillow fight on a shrinking roof', lengths: ['2 rounds', '4 rounds', '7 rounds'], make: o => new Brawl(o) },
  { id: 'kites', name: 'Patang Baazi', blurb: 'Cross strings, yank, kai po che', lengths: ['1 minute', '90 seconds', '2.5 minutes'], make: o => new Kites(o) },
  { id: 'rickshaw', name: 'Auto race', blurb: 'Drift, nitro, shove, chappal', lengths: ['1 lap', '2 laps', '4 laps'], make: o => new Rickshaw(o) },
  { id: 'golf', name: 'Gully golf', blurb: 'Silly holes, all at once', lengths: ['2 holes', '4 holes', '6 holes'], make: o => new Golf(o) },
  { id: 'archery', name: 'Archery', blurb: 'Zoom in, read the wind, shoot', lengths: ['3 targets', '5 targets', '8 targets'], make: o => new Archery(o) },
  { id: 'bowling', name: 'Ten-pin bowling', blurb: 'Steer the ball, bring a bomb', lengths: ['3 frames', '5 frames', '10 frames'], make: o => new Bowling(o) },
  { id: 'penalty', name: 'Free kicks', blurb: 'Bend it round the wall, or save it', lengths: ['3 kicks', '5 kicks', '7 kicks'], make: o => new Penalties(o) },
];
export { COURTS };

/** Commentary by moment: a face, a sound, and lines. {n} is the player it is about, {m} the other one. Cheeky, never abusive. */
export const LINES = {
  winner: ['😎', 'airhorn', 'Paisa vasool, {n}!', 'Ek number, bhai!', 'Khatam! Tata! Bye bye!', '{n} ne toh bawaal kar diya!', 'Jhakaas! Ekdum raapchik!', '{n}, +1000 aura!', 'Kya scene hai, boss!'],
  smash: ['🔥', 'boom', 'Aag laga di, {n}!', 'Seedha system hang!', 'Itna gussa kis baat ka, {n}?', 'Zor ka jhatka!', 'Bhai ne vaat laga di!', 'OP bhai, OP!', 'Hawa tight kar di!'],
  ace: ['🫨', 'airhorn', 'Dekhta reh gaya!', 'Pata bhi nahi chala!', 'Blink kiya, gaya!'],
  out: ['🤡', 'sad', 'Moye moye…', 'Ball gaya mohalle mein!', 'Gajab bezzati hai yaar', '{n} ka popat ho gaya!', '{n}, minus 500 aura', 'Bhai, court idhar hai!'],
  net: ['🥲', 'sad', 'Net ne dhokha de diya', 'Bhai, upar se!', 'Dil ke armaan net mein beh gaye', 'L lag gaya, {n}'],
  dropped: ['🙈', 'sad', 'Tera ball! Nahi, tera ball!', 'Communication gap ho gaya', 'Reels dekh rahe the kya?', 'So gaya kya, bhai?'],
  long: ['🥵', 'airhorn', 'Yeh rally khatam kab hogi?', 'Chai thandi ho gayi, rally nahi!', 'Stamina hai ya jugaad?'],
  seven: ['7️⃣', 'airhorn', 'Seven! Thala for a reason!'],
  last: ['😰', 'boom', 'Control, control!', 'Dil thaam ke baithiye!', 'Ab toh jaan haath mein aa gayi!', 'Pressure cooker ki seeti bajne wali hai!'],
  goal: ['⚽', 'airhorn', 'Goal! Mogambo khush hua!', 'Keeper so raha tha!', 'Kya kick hai, {n}!', 'Net phaad diya, boss!'], save: ['🧱', 'boom', 'Deewar hai, bhai, deewar!', 'Aaj nahi, beta!', 'Popat ho gaya kicker ka!'],
  wide: ['🛰️', 'sad', 'Nishaana chook gaya!', 'Ball Pune pahunch gaya!', 'ISRO ko signal mila hai!'], post: ['😬', 'sad', 'Pole ne bacha liya!', 'Itna paas, phir bhi itna door'], wall: ['🧱', 'sad', 'Deewar mein maar diya!', 'Wall ko gol nahi karna tha, bhai'],
  strike: ['🎳', 'airhorn', 'Sab ke sab khatam!', 'Strike! {n} ne bhaukaal macha diya!', 'Ek baar mein das, boss!', '{n}, +1000 aura!'], spare: ['😌', 'airhorn', 'Bach gaya, spare!', 'Jugaad se ho gaya!'],
  none: ['🫠', 'sad', 'Ek bhi nahi? Sharma ji dekh rahe hain!', 'Pins hass rahe hain, {n}!'], gutter: ['🚽', 'sad', 'Naali mein gaya!', 'Swachh Bharat, seedha gutter!', 'Naali se pyaar hai kya?'], split: ['😵', 'sad', 'Do kinaare, beech mein lafda!', 'Yeh toh breakup ho gaya!'], bomb: ['💣', 'boom', 'Diwali aa gayi!', 'Dhamaaka! Padosi jaag gaye!'],
  cow: ['🐄', 'moo', 'Gau mata ko jagah do!', 'Gaay bhi bol rahi hai: andha hai kya?', 'Traffic police on duty!'], cart: ['🥭', 'sad', 'Mere aam gir gaye!', 'Aam aadmi ka nuksaan!'], pothole: ['🌙', 'sad', 'Yeh road hai ya chaand?', 'Kamar gayi, bhai!'], cone: ['🚧', 'sad', 'Under construction, forever!'], wallhit: ['💥', 'sad', 'Licence kahan se banwaya?', 'Arre, sambhal ke, {n}!'],
  shove: ['😤', 'boom', 'Side please, {m}!', 'Dhakka plate, side!', '{n} ne lafda shuru kar diya!'], ram: ['🚀', 'boom', '{m} ko uda diya!', 'Hatt ja, taau!'], chappal: ['🩴', 'boom', 'Flying chappal! Mummy style!', 'Seedha chappal, {m}!', 'Yeh lo, home delivery!'], drift: ['🌀', '', 'Drift king, {n}!', 'Tyre jal gaye, boss!', 'Fast and Bhailog!'],
  finish: ['🏁', 'airhorn', '{n} pehle, baaki traffic mein!', 'Meter se chalega, bhaiya!', 'Bhai ne udaan bhar di!'],
  bull: ['🎯', 'airhorn', 'Arjun ho kya, {n}?', 'Machhli ki aankh!', 'Seedha 10! Ekdum kadak!', 'Bawaal nishaana!'], missed: ['🌳', 'sad', 'Ped ko laga hai, {n}!', 'Hawa mein teer!', 'Kis taraf dekh ke maara?'], pot: ['🏺', 'boom', 'Matka phod diya!', 'Govinda aala re!'], oops: ['🖤', 'sad', 'Kaala gubbara! Popat!', 'Minus mein gaya, {n}'],
  hole1: ['🤯', 'airhorn', 'Ek hi shot mein? {n}, tu banda hai ya cheat code?'], birdie: ['🐦', 'airhorn', 'Chidiya ud, {n} bhi ud!', 'Kya set kiya hai, boss!'], par: ['👌', '', 'Bindaas, {n}!', 'Theek hai, chalega!'], bogey: ['🐌', 'sad', 'Der aaye, durust aaye', 'Aaram se, chai pi ke aaya hai'],
  splash: ['💦', 'sad', 'Ball nahane gaya!', 'Naali mein doob gaya, {n}!', 'Machhli ne gol kar diya!'], bonk: ['🐮', 'moo', 'Gaay: mera mohalla, mere rules!', 'Raaste mein lafda!'], clack: ['😈', 'boom', '{m} ki ball ko tapkaa diya!', 'Dosti gayi tel lene!'], picked: ['🏳️', 'sad', 'Bas kar pagle, rulayega kya?'],
  fell: ['🪂', 'boom', '{m} ka ticket kat gaya!', 'Tata! Bye bye! Gaya!', '{m}, neeche chai mil rahi hai!', 'Hawa mein udta jaaye!'], slip: ['🍌', 'sad', 'Kele ne game kar diya, {n}!', 'Seedha phisal!'], last1: ['👑', 'airhorn', '{n}, mohalle ka don!', '{n} ka bhaukaal!', 'Akela sab pe bhaari!'], big: ['💫', 'boom', 'Dhishoom!', 'Taare dikh gaye, {m}!', 'Dimaag ka dahi ho gaya!', 'Mummy ko bula, {m}!'],
  kati: ['🪁', 'airhorn', 'Kai po che!', '{m} ki patang kati! Lapet!', 'Kaat daala, {n}!', 'Lapet le, {m}, lapet!'], loot: ['🏃', '', 'Patang loot li!', 'Free ka maal, {n}!'], crow: ['🐦‍⬛', 'sad', 'Kauwa bhi against hai!', 'Kauwe ne dhaaga kha liya!'],
  over: ['🏆', 'airhorn', '{n}: apna time aa gaya!', 'Aaj ki chai {n} ki taraf se!', 'Mummy, {n} ki jeet!', '{n}, unlimited aura!', 'Baaki sab: moye moye…'],
};
