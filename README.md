[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jephanz/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jephanz/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

# NORTHLIGHT RESCUE II: 12 sorties, 18 fjord strips, 5 aurora storms, 16 refits, 24 feats — a polar-night ski-plane rescue flight game

You fly an orange rescue ski-plane over aurora-lit fjords, starting airborne on
Sortie 1 the moment the page opens. Thread gold rings, flare dark lighthouses
back to life, drop cargo and mail, photograph cracking ice, pick up stranded
crews and patients, crab through crosswind finals and storm fronts, and put
the skis down gently on lit snow strips. Salvage from every sortie buys
hangar refits that change how the aircraft flies; feats track everything you
dare in the air.

## Content

- **12 sorties** with different goals: ring slalom, lighthouse flare, cargo
  drop, rescue pickup, crosswind landing, storm run, night mail, ice-survey
  photography, medevac, beacon repair, aurora chase, and the Final Crown Run.
- **18 named fjord strips**: Kittiwake Home, Embervik, Lantern Point, Sleet
  Harbour, Aurora Shelf, Wolfwater, Glassfjord, Raven Roost, Tidepool Camp,
  Mossback, Cinder Bay, Halo Ridge, Driftline, Beacon Skerry, Frostbite
  Flats, Solace Inlet, Crown Glacier, Last Light.
- **5 aurora storm fronts**: Violet Squall, Green Maelstrom, Ember Front,
  Whiteout Crown, Last Light Gale — swirling wind, ice drag, hull wear.
- **16 refits** bought with salvage: engines, tank, carbon skis, Fowler
  flaps, hull plating, feathering prop, gyro, de-ice boots, floodlights,
  cargo winch, survey camera, heated medbay, aurora turbo, feather frame,
  storm compass, crown livery.
- **24 feats**, from First Ring and Butter Landing to Chart Complete
  (all 18 strips) and Crown of Last Light.

## How to fly

- **W/S or ↑/↓** pitch · **A/D or ←/→** roll (bank to turn) · **Q/E** yaw
- **SHIFT / CTRL** throttle up/down (mouse wheel works too)
- **F** flaps · **G** skis · **B** brake · **SPACE** flare / drop / photo
- **H** hangar (sorties, refits, feats, strips; keys 1–4 switch tabs, click to
  fly a sortie or buy a refit) · **M** sound · **P** pause · **R** refly
- Mouse: hold and drag to steer, wheel for throttle, click the salvage panel
  for the hangar.

Flight model: throttle, pitch/roll/yaw, speed/altitude/heading/vertical
speed, wind and crosswind drift, flaps, skis, fuel burn, hull damage, stall
with nose-drop, glide-slope lamps on final, and landings/crashes that read as
what happened. HUD shows ALT, SPEED, HDG with compass tape, throttle/fuel/hull
bars, five lit gauges (airspeed, altimeter, artificial horizon, heading,
vertical speed), mission objective with distance and bearing, and a fjord
chart minimap with all 18 strips and 5 storm fronts. Procedural WebAudio
engine, wind and chimes (M).

## Run it

Static files, no build step, no network: serve `game/` with any static HTTP
server (or open `game/index.html` in desktop Chrome) and fly. Screenshot
scenes for the dossier live at `?shot=1` (cover ring + runway), `?shot=2`
(crosswind final), `?shot=3` (hangar), `?shot=4` (storm flare).

Source is split one job per file under `game/src/`: `config.js`, `world.js`
(18 strips, 5 storms), `aircraft.js`, `flight.js`, `missions.js` (12
sorties), `refits.js` (16), `feats.js` (24), `hud.js`, `render.js`,
`input.js`, `audio.js`, `shots.js`, `main.js`.

MIT licensed. Original names, art and sound; no library, plain canvas 2D.
