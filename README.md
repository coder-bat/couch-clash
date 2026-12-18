<p align="center">
  <img src="docs/banner.png" alt="Couch Clash: the neon party arcade for your TV" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-ff2e88?style=for-the-badge"></a>
  <img alt="Node 18 or newer" src="https://img.shields.io/badge/node-%E2%89%A518-00e5ff?style=for-the-badge&logo=node.js&logoColor=white">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-zero-b6ff00?style=for-the-badge">
  <img alt="2 to 16 players" src="https://img.shields.io/badge/players-2%E2%80%9316-ffe600?style=for-the-badge">
  <img alt="No app needed" src="https://img.shields.io/badge/phones-no%20app%20needed-a259ff?style=for-the-badge">
</p>

<h3 align="center">Plug a laptop into the TV. Everyone scans a QR code. Chaos begins.</h3>

<p align="center">
  Couch Clash is a party arcade built for a full living room. The TV shows the game,<br>
  every guest plays from their own phone's browser, and it all runs on your own computer over home Wi-Fi.<br>
  Seven games, built for 14 people at once. Nothing to install on the phones, nothing to pay for, nothing to sign up for.
</p>

<p align="center">
  <a href="#-quick-start"><b>Quick start</b></a> ·
  <a href="#-the-games"><b>The games</b></a> ·
  <a href="#-on-your-phone"><b>On your phone</b></a> ·
  <a href="#%EF%B8%8F-tv-controls"><b>TV controls</b></a> ·
  <a href="#-troubleshooting"><b>Troubleshooting</b></a> ·
  <a href="#-under-the-hood"><b>Under the hood</b></a>
</p>

<br>

<p align="center">
  <img src="docs/tv-lobby.jpg" alt="The TV lobby with a QR code, a room code and 14 players" width="92%">
</p>

## ⚡ Quick start

You need **Node.js 18 or newer** (check with `node -v`) and a computer on the same Wi-Fi as the phones.

```bash
git clone https://github.com/coder-bat/couch-clash.git
cd couch-clash
node server.js
```

1. Open **http://localhost:8080/tv** on the computer that's plugged into the TV. Press **F** for full screen, then press any key to power up the cabinet (this also switches the sound on).
2. Guests scan the QR code on the TV with their phone camera, type a name, pick a critter, and they're in.
3. The first person to join is the **host**. Their phone gets the START button and moves things along. The whole room votes on each next game.

> [!TIP]
> On a Mac, the first run may ask whether `node` can accept incoming connections. Click **Allow**, or the phones won't be able to reach it.

No guests yet? Bring some robots:

```bash
node server.js --bots 13          # 13 practice bots, you join as the 14th player
node server.js --bots 14 --demo   # the bots play the whole show while you watch the TV
```

## 🕹️ The games

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/game-scribble.jpg" alt="Scribble Showdown on the TV">
      <h3>🖍️ Scribble Showdown</h3>
      One artist secretly gets a word and draws it on their phone. The drawing appears live on the TV and everyone else races to type the answer. Letter hints flip in as the clock runs down, and faster guesses score more. Some rounds are shout rounds: guess out loud and the artist taps whoever said it first. The last round is **Fake Artist**: everyone adds one line to the same drawing, but one player never saw the word, and the room has to talk it out and vote on who the fake is.
    </td>
    <td width="50%" valign="top">
      <img src="docs/game-tug.jpg" alt="Tug Wars on the TV">
      <h3>🪢 Tug Wars</h3>
      Team Volt against Team Blaze, one glowing rope. With four or more players it opens with a live schoolyard draft: the two lowest scorers are captains and pick teams on the TV while everyone else begs from their phone. Then your whole phone becomes one big pull pad, so you can mash it while watching the rope on the TV. It buzzes when your team is slipping. Best of three, and the last pick gets a bonus if their team wins. Each team has a secret mole who wins by losing, so after the pull the team argues and votes on who it was. Anyone who joins late becomes the crowd and cheers the rope along.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/game-zoomies.jpg" alt="Zoomies on the TV">
      <h3>🐕 Zoomies</h3>
      Fourteen pups, one track, absolute chaos, shown like a TV broadcast with a camera that follows the pack. Tap to run, swipe up or hit JUMP to clear the hurdles and grab floating bones; three bones give your dog the zoomies. When a squirrel shows up on the TV, freeze: anyone still tapping sends their dog off after it. Mud slows you down, close finishes get a slow-mo replay, and each race ends on a podium. Two races.
    </td>
    <td width="50%" valign="top">
      <img src="docs/game-boom.jpg" alt="Tick Tick Boom on the TV">
      <h3>💣 Tick Tick Boom</h3>
      The bomb lands on you with a category, like "a fruit". Type something that fits, then choose who gets it next: a neighbour, anyone in the ring, or straight back at whoever threw it to you for a revenge bonus. Say it out loud and a judge from the room rules YES or NO, the crowd can boo a bad call, and a snip cuts someone's fuse short. Holding it when it blows? You're out. Last one standing wins.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🤠 Quick Draw</h3>
      Two critters, one sunset, a duel. Phone down by your side, thumb on the screen: that's your holster. The TV teases with fake-outs, and the moment it yells DRAW you lift and slam. Flinch early and you misfire. Winners stay on as king of the hill, and everyone watching bets chips on who walks away.
    </td>
    <td width="50%" valign="top">
      <h3>🧊 FREEZE!</h3>
      Musical statues, for real. Phones down: everyone gets up and dances while the penguin DJ plays. When the music cuts, the TV shows a pose (superhero, flamingo, little teapot...) and the whole room has to strike it and hold still. Then everyone votes on their phone for who moved, and the most-voted dancer is zapped into an ice cube. Iced players and anyone on the couch become ice judges and keep voting. The last few go into a pose-off, where the room crowns the best statue. Needs 3 or more.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🔥 Hot Seat</h3>
      One player takes the hot seat and secretly sets a dial about themselves, like "how scared of spiders are you?". Everyone else grills them out loud while they answer with reaction buttons only, then the room locks in guesses. Dead-on guesses score big, and the player in the seat scores when the room reads them well. Needs 3 or more.
    </td>
    <td width="50%" valign="top"></td>
  </tr>
</table>

### 🌙 The night

A night is eight games with a shape (fewer if a small room runs out of games it can play). Two warm-up games, then the **main event** at double points, then a **finale** at double points where the players at the bottom get a catch-up power: a rocket that triples their points, a pickpocket that steals from the leader, or a head start. Before each game the TV shows two options and every phone votes. When a game comes back a second time it comes back as a **remix**, like Scribble's ONE CRAYON or Tick Tick Boom's THREE BOMBS.

During Tug Wars and Quick Draw the whole room can **bet chips** on a side for a few seconds. At the end of the night the TV plays a **highlight reel** of the best moments (the comeback pull, the fastest draw, the bullseye guess), hands out **awards**, then crowns the champ. Champions, records and rivalries go into a **hall of fame** that the lobby shows next time (saved to `data/hall.json`; bots don't count).

After every game the **room court** asks a question like "Who pulled hardest?" and everyone votes on their phone; the winner gets +50. In the lobby, players can drop their own secret words and categories into the **house jar**, and they turn up in Scribble and Tick Tick Boom.

Scores carry across games. The leader wears the crown, and anyone who beats them in a game steals a bounty off their score. When two players are neck and neck the standings call a grudge match. At the end the TV crowns a **Champion of the Couch**, and the host can tap **Run it back** for another night: everyone but the champ gets a head start, and nights won show as stars.

<p align="center">
  <img src="docs/tv-podium.jpg" alt="The champion podium on the TV" width="92%">
</p>

## 📱 On your phone

<p align="center">
  <img src="docs/phones.jpg" alt="Four phone screens: the game picker, a game intro with emote buttons, Tug Wars and Zoomies" width="92%">
</p>

- **Shout at the TV.** Between games, every phone has eight emote buttons (HI!, LET'S GO, HAHA, BOO, GG, WOW, OOF, DANCE). They pop up over your critter on the TV, and DANCE makes it dance.
- **Juicy controls.** Sparks on every tap, a speed meter that climbs from COLD to NUCLEAR when you mash, buzzes on phones that support it, confetti, count-up scores and medals for the top three.
- **Hype moments.** The TV calls out COMEBACK!, PHOTO FINISH!, CLOSE CALL! and SPEED DEMON! when something dramatic happens.
- **Drop in, drop out.** If a phone locks or the browser closes, open the same link again to rejoin with the same name and score.
- **16 original critters.** Every player picks one, and it follows them through every game.

## ⌨️ TV controls

| Key | What it does |
| :-: | --- |
| <kbd>F</kbd> | Full screen |
| <kbd>M</kbd> | Mute or unmute |
| <kbd>Space</kbd> / <kbd>Enter</kbd> | Start, or move to the next screen |
| <kbd>Space</kbd> on the vote | Skip the vote and take the leader |
| <kbd>B</kbd> / <kbd>Shift</kbd>+<kbd>B</kbd> | Add a practice bot / remove all bots |
| <kbd>E</kbd> | End the current game early |
| <kbd>L</kbd> | Back to the lobby (scores stay) |

### Server options

| Flag | What it does |
| --- | --- |
| `--port 3000` | Use another port (default 8080) |
| `--url http://192.168.1.20:8080` | Force the address shown in the QR code |
| `--bots 13` | Add practice bots |
| `--demo` | Let the bots play every game by themselves |
| `--hall data/hall.json` | Where the hall of fame is saved |

## 🛟 Troubleshooting

<details>
<summary><b>Phones can't connect</b></summary>

Make sure the phones are on the same Wi-Fi as the computer, not mobile data or a guest network (many routers stop devices on a guest network from talking to each other). On a Mac, check that `node` was allowed to accept incoming connections.
</details>

<details>
<summary><b>The QR code shows the wrong address</b></summary>

If your computer has more than one network, start it with your own address, for example `node server.js --url http://192.168.1.20:8080`.
</details>

<details>
<summary><b>Port 8080 is already in use</b></summary>

Run `node server.js --port 3000`, and open http://localhost:3000/tv on the TV.
</details>

<details>
<summary><b>Using the TV's own browser instead of a laptop</b></summary>

Open the "Phones" address the server prints, with `/tv` on the end instead of `/?c=...`. Smart TV browsers vary a lot, so a laptop on HDMI is the safer bet.
</details>

## 🔧 Under the hood

- **Zero dependencies, no build step.** Plain Node.js on the server and plain ES modules in the browser. Clone it and run it.
- **Hand-written WebSocket server** with a 20-updates-a-second authoritative game loop. Each screen only receives what changed since its last update.
- **All art is code.** The critters are hand-built SVG, the sounds are synthesised live with the Web Audio API, and the neon scenes are CSS and canvas.
- **Runs offline.** Fonts and the QR code library are bundled, so nothing is fetched from the internet during a game.

```
server.js            HTTP + WebSocket server, rooms, lobby and scoring
lib/games/           one file per game (scribble, tug, zoomies, boom, quickdraw, freeze, hotseat)
lib/moments.js       the night's highlight reel and awards
lib/hall.js          the hall of fame file
lib/bets.js          chip bets during a game
lib/content.js       drawing words and bomb categories
lib/bots.js          practice bots
public/tv.html       the TV screen       → public/js/tv/
public/play.html     the phone screen    → public/js/phone.js
test/sim.js          14 simulated phones play every game
```

Run the full 14-player simulation with:

```bash
npm test
```

It plays a whole night, every game at least once, end to end and prints `PASS` or `FAIL`. Want your own words? Add them to `lib/content.js`.

## 📜 License

Couch Clash is released under the [MIT License](LICENSE), so you're free to use it, change it and share it.
It bundles the Bungee, Monoton and Rubik fonts (SIL Open Font License 1.1) and a QR code generator by Kazuhiko Arase (MIT). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="center"><br><b>Now go clash on the couch. 🛋️⚡</b></p>
