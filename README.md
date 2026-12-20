# NORTHLIGHT RESCUE: 9 sorties, 14 fjord strips, 3 aurora storms, 12 refits, 18 feats — fly a ski-plane through polar night to relight the dark lighthouses

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jephanz/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jephanz/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

The polar night has swallowed the fjord, and seven lighthouses have gone dark.
You are the night-mail pilot of a red-orange ski-plane: thread golden rings,
drop medicine over fishing villages, punch through aurora storm fronts, and
relight the chain of lights — one flare, one greased snow landing at a time.

The game starts flying immediately: a living chase view over the fjord with a
thin title overlay. Press any key or click, and you are on the Havnestad strip
with the engine idling.

## What's in the game

- **9 named sorties** — First Light, Medicine for Bjornvik, Golden Slalom,
  Crosswind at Stormoya, Two Lights North, Aurora Storm Run, Ringmaster of
  the Fjord, The Long Dark, and the Crown of the North finale. Each is a
  chain of real objectives: relight, drop, ring slalom, storm beacon, land.
- **14 named fjord strips** — Havnestad to Verdens Ende, each with amber edge
  lights, threshold bars, a fishing village of lit cabins, and its own
  crosswind character, all charted on the minimap route strip.
- **3 aurora storm fronts** — the Veil of Embers, the Violet Maw, and the
  Crown of the North: towering aurora curtains with violent crosswinds,
  turbulence, and whiteout squalls.
- **12 refits** bought with salvage — turbocharged engine, three-blade prop,
  wide powder skis, long-range tanks, aurora landing lamps, reinforced hull,
  gyroscopic autopilot, Fowler flaps, cabin insulation, longwave radio,
  double flare rack, and a high-lift wing.
- **18 feats** of polar flying, from "Greased It" to "Northlight Legend".
- **Real flight feel** — throttle, pitch, banked turns, stall with shake and
  warning horn, flaps, retractable skis, crosswind gusts, fuel burn, hull
  damage, and landing grades: greased / firm / hard / off-field / crash,
  judged on sink rate, speed, alignment, and runway.
- **Lit cockpit** — airspeed, altimeter, artificial horizon, and fuel gauges
  with moving needles, a compass tape with target bug, throttle/fuel/hull
  bars, wind readout, mission card, and a fjord minimap.
- **Procedural WebAudio** — engine hum tracking throttle, polar wind,
  ring chimes that rise with your combo, flare pops, landing thuds, and a
  relight fanfare. Starts after your first interaction; **M** mutes.
- **Career save** in `localStorage`: salvage, refits, completed sorties,
  best scores, relit lighthouses, and feats persist between visits.

## How to fly

| Control | Action |
| --- | --- |
| **W / S** or **Shift / Ctrl** | Throttle up / down |
| **ArrowDown / ArrowUp** | Pitch up (pull) / pitch down (push) |
| **ArrowLeft / ArrowRight** or **A / D** | Bank left / right |
| **Mouse hold + move** | Steer pitch and bank (touch works too) |
| **Space** | Drop supply flare / relight a lighthouse (low + close!) |
| **F** | Toggle flaps |
| **G** | Raise / lower skis |
| **H** | Hangar: pick sorties, buy refits, view feats |
| **1–9** | Pick a sortie in the hangar |
| **P** | Pause (with full controls list) |
| **R** | Restart sortie |
| **M** | Mute audio |

Tips from the old pilots: rotate gently at ~90 km/h, crab into crosswinds on
final, flare late and shallow for a greased landing, and drop relight flares
low and slow — they drift with the wind.

## Run it

```sh
node serve.ts        # static server for game/ on http://localhost:8080
node main.ts         # hand-in: copies game/ + screenshots/ to $MAKEFUN_OUTPUT_DIR and writes dossier.json
```

Screenshot states are built in: `?shot=1` cover chase view, `?shot=2`
crosswind final, `?shot=3` hangar, `?shot=4` aurora storm relight.

## Layout

- `game/index.html` — canvas shell, loads the module entrypoint
- `game/src/config.js` — tuning, palette, helpers
- `game/src/world.js` — terrain, 14 strips, lighthouses, villages, 3 storms
- `game/src/flight.js` — flight model, stall, wind, landing grades
- `game/src/missions.js` — 9 sorties, 12 refits, 18 feats, career save
- `game/src/render.js` — pseudo-3D chase-view renderer
- `game/src/aircraft.js` — the hero ski-plane
- `game/src/hud.js` — instruments, compass, minimap, hangar screens
- `game/src/audio.js` — procedural WebAudio
- `game/src/input.js` — keyboard / mouse / touch
- `game/src/shots.js` — deterministic `?shot=` states
- `game/src/main.js` — game loop, objectives, scoring

<sub>Entered on [make.fun](https://make.fun/?ref=nc97zkkt&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
