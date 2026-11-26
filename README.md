# best-flight-game-20261126-0057

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Steveales-1122/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Steveales-1122/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**SKYLINE RUN** — a complete original 3D flight game. Fly the red bush plane out of Millbrook airfield, through 8 glowing rings over the river, the town and the mountain pass, before the fuel runs out. Chase or cockpit camera, live instruments (altitude, speed, heading, artificial horizon), throttle and stall discipline, landings that count and crashes that end the sortie. Built with Three.js, fully offline, no network requests.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` from any static file server.

## Controls

- **Arrow keys** — steer (pitch / bank); **W / S** — throttle up / down
- **C** — chase / cockpit camera; **P** — pause; **M** — mute; **R** — restart
- Drag the mouse to steer. Fly through the gold ring — passed rings turn green.

## Layout

- `game/` — the playable game: `index.html`, vendored Three.js (`game/vendor/three.min.js`), and the game's own modules under `game/src/` (`config`, `input`, `audio`, `terrain`, `plane`, `rings`, `hud`, `game`)
- `screenshots/` — real renders of the game
- `main.ts` — the make.fun hand-in program (Node 22): copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — local static server for play-testing
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=rq238n5n&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
