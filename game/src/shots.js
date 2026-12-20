// shots.js — deterministic screenshot scenes (?shot=1..4): cover, crosswind, hangar, storm flare.
import { stripById } from './world.js';
import { sortieById, buildObjectives } from './missions.js';
import { refitModifiers } from './refits.js';

function placeBeforeStrip(state, strip, distance, altAbove, headingOffset = 0) {
  const p = state.plane;
  p.x = strip.x - Math.sin(strip.heading) * distance;
  p.y = strip.y - Math.cos(strip.heading) * distance;
  p.alt = strip.elev + altAbove;
  p.heading = strip.heading + headingOffset;
  p.pitch = 0.03; p.roll = 0.10; p.grounded = false; p.stall = false;
}
function ringsTowardStrip(state, strip, distances, doneCount) {
  state.objectives = distances.map((d, i) => ({
    type: 'ring', label: `Ring ${i + 1}/${distances.length}`,
    x: strip.x - Math.sin(strip.heading) * d,
    y: strip.y - Math.cos(strip.heading) * d,
    alt: strip.elev + 320, done: i < doneCount,
  }));
  state.objectives.push({
    type: 'land', label: `Land at ${strip.name}`, x: strip.x, y: strip.y,
    alt: strip.elev, strip: strip.id, done: false,
  });
  state.objIndex = doneCount;
}
function seedProgress(state) {
  state.salvage = 640;
  state.owned = ['engine2', 'tank', 'skis2', 'flaps2', 'gyro', 'lights'];
  state.mods = refitModifiers(state.owned);
  state.feats = ['first-ring', 'ring-10', 'first-land', 'land-5', 'butter', 'flare', 'drop-3', 'rescue', 'refit-4'];
  state.completed = [1, 2];
  state.stats.sortiesDone = 2;
  state.stats.rings = 14; state.stats.landings = 6;
  state.stats.stripsVisited = ['home', 'ember', 'lantern', 'sleet', 'wolf', 'glass'];
}

export function applyShot(state, shot) {
  state.shot = shot;
  state.banner = null;
  state.flareGlow = 0;
  state.stormName = null;
  seedProgress(state);
  if (shot === 1) { // Cover: gold ring + lit Embervik runway under a full aurora.
    state.sortie = sortieById(1);
    const ember = stripById('ember');
    placeBeforeStrip(state, ember, 1680, 305);
    ringsTowardStrip(state, ember, [1420, 1160, 820, 500, 260], 2);
    Object.assign(state.plane, { speed: 174, throttle: 0.68, fuel: 86, hull: 100, vs: 1.8, flaps: false });
    state.t = 12.4; state.auroraBoost = true; state.lighthouseLit = true;
    state.windNow = { speed: 4, dir: 0.8, wx: 2.9, wy: 2.8 };
    state.message = 'Thread the gold ring — Embervik strip lit beyond';
  } else if (shot === 2) { // Crosswind final at Wolfwater, flaps down, crabbing in.
    state.sortie = sortieById(5);
    const wolf = stripById('wolf');
    placeBeforeStrip(state, wolf, 1250, 80, 0.17);
    state.objectives = buildObjectives(state.sortie);
    state.objectives.forEach((o, i) => { o.done = i < state.objectives.length - 1; });
    state.objIndex = state.objectives.length - 1;
    Object.assign(state.plane, { speed: 121, throttle: 0.44, fuel: 58, hull: 92, vs: -2.4, flaps: true, roll: -0.14, pitch: -0.04 });
    state.t = 7.8; state.auroraBoost = false; state.lighthouseLit = true;
    state.windNow = { speed: 15, dir: 1.65, wx: 14.9, wy: -1.2 };
    state.message = 'Final: crab into the wind, flaps down, aim for the threshold';
  } else if (shot === 3) { // Hangar: all 12 sorties, refit / feat / strip tabs, salvage bank.
    state.sortie = sortieById(3);
    const ember = stripById('ember');
    placeBeforeStrip(state, ember, 2150, 330);
    ringsTowardStrip(state, ember, [1750, 1400, 950, 600, 320], 2);
    Object.assign(state.plane, { speed: 168, throttle: 0.66, fuel: 74, hull: 96, vs: 0.6 });
    state.t = 10.2; state.auroraBoost = true; state.lighthouseLit = true;
    state.windNow = { speed: 7, dir: 1.4, wx: 6.9, wy: 1.2 };
    state.mode = 'hangar'; state.hangarTab = 0; state.hangarSel = 2;
    state.message = null;
  } else if (shot === 4) { // Storm flare: relighting Lantern Point inside the Violet Squall.
    state.sortie = sortieById(2);
    const lantern = stripById('lantern');
    const lh = { x: lantern.x + 520, y: lantern.y + 380 };
    const heading = 0.72, p = state.plane;
    p.x = lh.x - Math.sin(heading) * 1180 - Math.cos(heading) * 310;
    p.y = lh.y - Math.cos(heading) * 1180 + Math.sin(heading) * 310;
    p.alt = lantern.elev + 285; p.heading = heading;
    p.pitch = 0.05; p.roll = -0.16; p.grounded = false; p.stall = false;
    state.objectives = [
      { type: 'ring', label: 'Ring 1/2', x: p.x, y: p.y, alt: p.alt, done: true },
      { type: 'ring', label: 'Ring 2/2', x: p.x, y: p.y, alt: p.alt, done: true },
      { type: 'action', label: 'Flare the lighthouse', x: lh.x, y: lh.y, alt: lantern.elev + 95, done: false },
      { type: 'land', label: `Land at ${lantern.name}`, x: lantern.x, y: lantern.y, alt: lantern.elev, strip: lantern.id, done: false },
    ];
    state.objIndex = 2;
    Object.assign(p, { speed: 159, throttle: 0.72, fuel: 67, hull: 84, vs: 2.6, flaps: false });
    state.t = 15.6; state.auroraBoost = true; state.lighthouseLit = true;
    state.flareGlow = 0.55; state.stormName = 'Violet Squall';
    state.windNow = { speed: 13, dir: 2.2, wx: 10.5, wy: -7.7 };
    state.message = 'Flare away — Lantern Point relit inside the Violet Squall!';
  }
  return state;
}
export const shotFromUrl = () => {
  const n = Number(new URLSearchParams(window.location.search).get('shot'));
  return n >= 1 && n <= 4 ? n : 0;
};
