# Phone Badminton

3D badminton for 2, 3 or 4 people around one big screen. Everyone scans a QR code and their phone becomes the racket.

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

1. Put this `badminton` folder in its own GitHub repository (`node_modules` and `.cert` are already ignored).
2. In the Render dashboard choose **New > Blueprint**, connect the repository and apply.
   The region is Singapore; change it in `render.yaml` first if your players are elsewhere, as it is fixed afterwards.
3. Open the `onrender.com` address on the big screen. The QR code uses that address automatically.

- The free plan sleeps after 15 minutes without visitors; the next visit takes about a minute to wake it.
- Swings travel over the internet. The game measures each phone's delay and allows for it, up to 0.35 s each way.
  On the same Wi-Fi, running it locally still feels the most immediate.
- Keep it at one instance: rooms live in memory. If the server restarts mid-match, the match pauses and phones rejoin.
- Anyone with the address can open their own game. Each has its own code and up to 4 phones.

## Play

Your player runs to the shuttle by itself. You choose when and how to swing.

| Do this | To get this |
|---|---|
| Swing as the big ring closes on the small one | A clean hit. Bad timing sprays wide or hits the net |
| Racket up, swing down | Overhead: gentle = drop, medium = clear, hard = smash |
| Racket down, swing up | Underhand: gentle = net shot, hard = lift |
| Swing towards the left or right | Aim |
| Swing up on your serve | Gentle = short serve, hard = long serve |
| Don't swing when the landing circle is red | Let it go out |

- **2 players** singles. **4 players** doubles, with proper service courts and rotation.
- **3 players** 2 against 1. The solo player defends the narrower singles court and is a little faster. "Play again" rotates who is solo.
- **1 player** add computer players in the lobby.
- *Auto* view splits the screen when people are on both sides, so everyone sees their own court from behind.
- On the phone: **Re-aim** if shots drift sideways, **Swing** to change how hard you need to swing, **Use swipes** for phones without motion.
- If a phone drops out, the match pauses until it returns, or the computer can take over.

Hold on tight, and leave space around you.

## Code

    server.js          web pages, certificate, QR code, rooms, message relay
    public/sim.js      rules, shuttle flight, computer players (difficulty: LEVELS)
    public/motion.js   phone sensors to racket pose and swings
    public/play.*      phone page
    public/display.js  big-screen lobby and match flow
    public/scene.js    3D arena, players, cameras
    test/              npm test
