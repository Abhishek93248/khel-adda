# Khel Adda

Eleven 3D sports and party games for 1 to 4 people around one big screen. Everyone scans a QR code and their phone
becomes the racket, bat, glove or steering wheel: badminton, table tennis, tennis, beach volleyball, gully cricket,
free kicks, hurdles, boxing, ten-pin bowling, an auto-rickshaw race and Rassa Kashi (tug of war).

## Run it

Needs Node 20 or newer. In this folder:

    npm install
    npm start

1. Open http://localhost:4000 on the computer connected to your TV or monitor.
2. Put the phones on the same Wi-Fi and scan the QR code.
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
- Anyone with the address can open their own game. Each has its own code and up to 4 phones.

## Play

Pick a game on the big screen or on any phone. The first time someone plays a game, a short tutorial shows each
move on the phone and the big screen and lets them try it. **Skip tutorial** is on both; **How to play** in the lobby
brings it back. Click the big screen once for sound: browsers stay silent until then.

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
| **Tennis** | Hard on a high ball = smash, medium = slice, gentle = drop shot | Topspin or flat drive | Topspin drive, very hard = lob |
| **Beach volley** | High ball: hard = spike, medium = roll shot, gentle = tip | Same as down | Dig, then set |
| **Gully cricket, batting** | Drive | Pull or cut | Lofted shot, for sixes |
| **Gully cricket, bowling** | Hard = fast, gentle = slower ball | Spin | Slower ball |
| **Free kicks, in goal** | Dive low | Dive at chest height | Dive high |

- **Cricket, bowling** point the phone to move the mark on the pitch, tap to run in, swing at the line.
- **Free kicks** point to aim, hold the screen for power, let go to shoot, tilt your wrist to curl. Red dots mean the
  wall is in the way: go round it, or over it.
- **Boxing** down = jab, sideways = hook, up = uppercut. Hold the screen or hold the phone upright to block. Point left
  or right to slip a jab. Punching costs breath, the blue bar.
- **Ten-pin bowling** point to choose your line, swing up to bowl, swing across to curve it.
- **Auto race** tilt or point to steer, shake for the horn (cows move), tap for a chai boost.
- **Rassa Kashi** swing on every beat. Pulling between beats makes you slip.
- **Hurdles** pump your arm to run, tap the screen to jump.
- **Racket sports** 2 players singles, 4 doubles, 3 is two against one ("Play again" rotates who is solo).
- **Rassa Kashi** is also played in two sides. The other games are everyone for themselves, taking turns where needed.
- **1 player** a computer player joins by itself. More can be added in the lobby.
- *Auto* view splits the screen when people are on both sides, so everyone sees their own court from behind.
- On the phone: **Re-aim** if shots drift sideways, **Swing** to change how hard you need to swing, **Use swipes** for
  phones without motion, **Change look** for another character.
- If a phone drops out, the match pauses until it returns, or the computer can take over.
- The commentary is spoken when the computer has an Indian English or Hindi voice, otherwise it is a caption. **Voice** turns it off.

Hold on tight, and leave space around you.

## Code

    server.js          web pages, certificate, QR code, rooms, message relay
    public/games.js    list of sports and the commentary lines
    public/sim.js      racket sports and volleyball: rules, flight, computer players (LEVELS, COURTS)
    public/solo.js     hurdles, cricket, free kicks
    public/arcade.js   boxing, bowling, auto race, tug of war
    public/learn.js    tutorial steps and how each one is checked (gesture.* draws the animated phone)
    public/motion.js   phone sensors to racket pose and swings
    public/play.*      phone page
    public/display.js  big-screen lobby and match flow
    public/scene.js    cameras, balls, effects
    public/arenas.js   venues and crowd
    public/crowd.js    spectators, moved by the graphics card
    public/kit.js      pins, rickshaws, cows, rope, aiming marks
    public/human.js    the characters, each a single skinned mesh
    public/mesh.js     geometry helpers that keep draw calls low
    public/audio.js    synthesised sounds and the dhol band
    public/animate.js  strokes, footwork, jumps, dives, celebrations
    test/              npm test
