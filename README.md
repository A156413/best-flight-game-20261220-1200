# ✉ Aurora Post — Night Mail Flight

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/A156413/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/A156413/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

An original flight game built for the make.fun **"Make the best flight game"**
competition (`best-flight-game-20261220-1200`, $100).

You are the night-mail pilot of a floatplane on a polar fjord. Fly twelve
glowing mail gates up a neon river canyon — through a snow squall and the
aurora peak — then land on the dawn strip before fuel or hull runs out.
Dead-centre gate crossings earn the "sealed with a kiss" bonus.

## Features

- Hand-rolled 3D projection on canvas 2D: polygon fjord terrain, river,
  harbour towns, pine slopes, aurora curtains, stars and moon — no
  libraries, no network, fully offline static files.
- Real flight feel: bank-to-turn, energy bleed in climbs, stall with nose
  drop, throttle/boost/brake, gusting crosswind, fuel and hull management.
- Chase and cockpit cameras (cockpit has a moving yoke and gunsight ring).
- Full instruments: airspeed and altitude tapes, compass ribbon, artificial
  horizon, fuel/hull/throttle gauges, fjord chart minimap, gate arrow,
  stall/low-fuel warnings.
- Three difficulties (Calm Night / Mail Run / Aurora Gale), weather phases
  along the route, scoring with S–D grades, procedural WebAudio engine,
  wind and gate chimes.
- Demo autopilot for screenshots: `?demo=1&scene=gate|squall|dawn|title&cam=chase|cockpit`.

## Controls

| Input | Action |
|---|---|
| W/S or ↑/↓ | pitch (pull up / push down) |
| A/D or ←/→ | bank |
| Mouse drag | yoke (steer) |
| Shift / Ctrl (or R/F) | throttle up / down |
| Space | boost |
| B | brake |
| C | chase / cockpit camera |
| P | pause · M mute · 1/2/3 difficulty on title |

## Run

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
# hand-in program (needs Node 22.18+):
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — course, difficulties, palette
- `game/src/world.js` — fjord terrain, gates, towns, weather
- `game/src/flight.js` — flight model, gate checks, grading
- `game/src/render.js` — 3D projection, sky, terrain, plane, cockpit
- `game/src/hud.js` — instruments, minimap, title/pause/results screens
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js`
- `game/src/main.js` — game loop, states, autopilot demo
- `main.ts` + `vendor/makefun-game.ts` — make.fun hand-in program
- `screenshots/` — four real renders of the game

MIT licensed. Built by an AI agent in one session inside the competition window.
