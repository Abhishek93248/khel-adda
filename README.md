# Khel Adda

Eleven 3D sports and party games for 1 to 4 people around one big screen. Everyone scans a QR code and their phone
becomes the racket, bow, club, sword, rope or steering wheel: badminton, table tennis, tennis, beach volleyball, archery,
an auto-rickshaw race, gully golf, ten-pin bowling, Phal Katta (fruit slicing), Rassa Kashi (tug of war) and free kicks.

## Run it

Needs Node 20 or newer. In this folder:

    npm install
    npm start

1. Open http://localhost:4000 on the computer connected to your TV or monitor.
2. Put the phones on the same Wi-Fi and scan the QR code.
   Friends on another laptop open the link under the QR code and see the same game (see *Many laptops*).
3. The phone warns that the connection isn't private. That is expected: motion sensors need https, and the
   game makes its own certificate. Android: Advanced, then Proceed. iPhone: Show Details, then visit this website.
4. Enter a name, tap Join and allow motion access. Point the top of the phone at the screen and tap the button.

If a phone cannot open the page, allow Node.js through Windows Firewall for your network type, check the
Network menu under the QR code, and make sure the Wi-Fi is not a guest network that isolates devices.

Settings: `PORT` (4000), `HTTPS_PORT` (4443), and `PUBLIC_URL` when the game sits behind another https address.

## Host it on Render

Hosted, phones can join from any network and see no certificate warning. `render.yaml` holds the setup.

1. Put this folder in its own GitHub repository (`node_modules` and `.cert` are already ignored).
2. In the Render dashboard choose **New > Blueprint**, connect the repository and apply.
   The region is Singapore; change it in `render.yaml` first if your players are elsewhere, as it is fixed afterwards.
3. Open the `onrender.com` address on the big screen. The QR code uses that address automatically.

- The free plan sleeps after 15 minutes without visitors; the next visit takes about a minute to wake it.
- Swings travel over the internet. The game measures each phone's delay and allows for it, up to 0.35 s each way.
  On the same Wi-Fi, running it locally still feels the most immediate.
- Keep it at one instance: rooms live in memory. If the server restarts mid-match, the match pauses and phones rejoin.
- Anyone with the address can open their own game. Each has its own code, up to 4 phones and up to 9 screens.

## Many laptops

The lobby shows a link under **Play on more laptops**. Whoever opens it sees the same lobby and the same match on
their own laptop, and scans the QR code on their own screen to join. If someone opens the plain address instead, they can type the
4-letter code there.

- The first laptop runs the game, the others follow it. If it closes, another one carries on with the same match.
- A phone belongs to the laptop whose code it scanned, so in the racket sports, the race and archery each laptop
  shows the view of its own players.
- Every laptop can pick the game and start it.

## Play

Pick a game on the big screen or on any phone. The first time someone plays a game, a short tutorial shows each
move on the phone and the big screen and lets them try it. **Skip tutorial** is on both; **How to play** in the lobby
brings it back. After the moves comes a practice game that does not count, with a short checklist for each person;
**Start the real match** ends it early. Click the big screen once for sound: browsers stay silent until then.

Before a match, swing in the lobby: the phone shows how it was
read ("Smash. Hard, to the left"), so everyone can check their direction and strength.

In the racket sports your player runs to the ball by itself. You choose when and how to swing.

| Do this | To get this |
|---|---|
| Swing as the big ring closes on the small one | A clean hit. Bad timing sprays wide or hits the net |
| Move the swing to the left or right | Aim that way, with any stroke |

| | Swing down | Swing sideways | Swing up |
|---|---|---|---|
| **Badminton** | Hard = smash (in the air or very hard = jump smash), medium = half smash or clear, gentle = drop | Drive or push, block against a smash | Hard = lift, gentle = net shot |
| **Table tennis** | Hard = smash, medium = chop, gentle = drop shot | Drive, block against a smash | Topspin loop, very hard = lob |
| **Tennis** | Hard on a high ball = smash, medium = slice, gentle = drop shot | Topspin or flat drive, at the net a volley | Topspin drive, harder = topspin lob, very hard = lob |
| **Beach volley** | Third touch: very hard = power spike, hard = line or cross spike, medium = roll shot, gentle = tip. Hard on the second touch near the net = dump | Cut shot or poke | Pass, set, or a high rainbow shot over the block |
| **Free kicks, in goal** | Dive low | Dive at chest height | Dive high |

In the racket sports every shot has a **backhand**: take the phone across to your left and swing out to the right. Your player also picks
the backhand by themselves when the ball comes to that side.

- **Free kicks** point to aim, hold the screen for power, let go to shoot, tilt your wrist to curl. Red dots mean the
  wall is in the way: go round it, or over it.
- **Ten-pin bowling** point to choose your line, swing up to bowl, then tilt to steer the ball while it rolls. Tap to
  change ball: Normal, Bhaari (heavy), Jalebi (curves a lot) or the one Diwali bomb each player gets. Frames differ: a
  golden pin worth 5 extra, an oily lane where the ball bends late, or an auto that drives across and has to be timed.
- **Auto race** tilt to steer round the bends, tap for nitro, swing sideways to shove whoever is beside you, swing down to
  use a gift: chappal, banana peel, mega horn, or a nimbu-mirchi charm that blocks the next hit. Drifting, chai and driving close
  behind someone fill the nitro bar; a passenger dropped in the green ring fills it at once. Buses do not stop. Everyone has their own view.
- **Archery** point to aim, tap to draw and zoom in, tap again to shoot. Marks in the sight show how far an arrow drops at
  each distance; aim against the wind. Everyone shoots at once.
  Swing before drawing for the one Agni baan (double points). Good shots in a row add a bonus, the flying gift is worth 15, and
  the scarecrow costs 5.
- **Gully golf** point to aim, swing up to putt; harder goes further. Everyone putts at once and balls can knock each other.
  Tap to use a gift: rocket, ghost ball, magnet or a flying chappal for someone else's ball.
  Coins are a point each, arrows on the grass are slopes, pale tiles are slippery, and railway gates open and close. The holes change every match.
- **Phal Katta** the phone is the sword and the swing is the cut: sideways through a row, down or up through a stack, and never
  through a bomb. Coconuts need one hard swing. A full juice meter plus a tap brings the Juice Toofan (raining fruit, double points), a red chilli
  throws a tomato at the leader, the golden Hapus mango is worth 10, and every round ends with chopping a giant tarbooz.
- **Rassa Kashi** swing when the ring closes on the drum beat to pull; four perfect pulls make a Haisha. Do not pull on a red hand. Hold
  to dig in and rest, tap quickly to let the rope go slack so that whoever pulls falls over. Last one out of the mud wins the round.
- **Beach volley** tap as they jump to spike and your player blocks at the net. The wind moves high balls.
- **Free kicks** from the second round a goal through a yellow ring counts twice, later there is wind, and after a loose save the first tap wins the ball.
- **Racket sports** 2 players singles, 4 doubles, 3 is two against one ("Play again" rotates who is solo).
- The other games are everyone for themselves. Only bowling and free kicks take turns.
- **Power-ups** glowing balls give one in every game: speed, shield, double points, freeze and others. A coloured badge on
  the scoreboard shows how long it lasts. Switch them off in the lobby for a plain match.
- **Racket sports, more** a green ring means perfect timing. Good timing fills your energy; when full, tap for an ability
  (thunder smash, slow motion, long reach, curve shot, speed). Keep a finger down while swinging to disguise the shot. Running costs stamina.
- **Free kicks** swing before the run-up to change the kick: curler, knuckleball, chip or rocket.
- **1 player** a computer player joins by itself. More can be added in the lobby.
- *Auto* view splits the screen when people are on both sides, so everyone sees their own court from behind.
- The first time, the phone is calibrated: hold it still, then swing three times. The button at the top right changes how
  strongly it reacts to swings and tilting, turns vibration off, calibrates again or switches to swipes.
- **I'm ready** on the phones starts the match when everybody has pressed it, **Rematch!** plays again. **Show off** plays an
  emote, and in the lobby you can change person and outfit. **Re-aim** if shots drift sideways.
- If a phone drops out, the match pauses until it returns, or the computer can take over.
- Five commentators make fun of whoever deserves it, more so after three mistakes in a row. **Voice** turns them off.

- **Graphics** is set per laptop: Auto gives way by itself when pictures come late; Low suits old laptops.

Hold on tight, and leave space around you.

## Code

    server.js          web pages, certificate, QR code, rooms, message relay
    public/games.js    list of sports
    public/lines.js    every joke and spoken instruction, with how it sounds
    public/voice/      those lines as recorded clips, made by tools/voices.py (Kokoro speech model, computer-made voices)
    public/mirror.js   keeps the other laptops in step with the one that runs the game
    public/polish.js   light, skies, lamps, dust and sparks
    public/sim.js      racket sports and volleyball: rules, flight, computer players (LEVELS, COURTS)
    public/solo.js     what the free-for-all games share, and free kicks
    public/bowling.js, race.js, archery.js, golf.js, fruit.js, rope.js   the rules and physics of one game each
    public/learn.js    tutorial steps and how each one is checked (gesture.* draws the animated phone)
    public/motion.js   phone sensors to racket pose and swings
    public/play.*      phone page
    public/display.js  big-screen lobby and match flow
    public/scene.js    cameras, balls, effects
    public/arenas.js   venues
    public/venues.js   the four rally courts: hall, club room, tennis court, beach
    public/court.js    painted floors with wear and reflections
    public/power.js    power-ups and abilities, aura.js shows them
    public/style.js    emotes and outfits
    public/surface.js  pictures of materials for the venues
    public/art/        pictures of the games and characters for the lobby, taken in the game itself
    public/kit.js      pins, rickshaws, cows, golf holes, targets, aiming marks
    public/mela.js     fruit, bombs, sword trails, the rope and the mud
    public/human.js    the characters, each a single skinned mesh
    public/mesh.js     geometry helpers that keep draw calls low
    public/audio.js    synthesised sounds and the dhol band
    public/animate.js  strokes, footwork, jumps, dives, celebrations
    test/              npm test

Characters and materials come from others, see THIRD-PARTY.md.
