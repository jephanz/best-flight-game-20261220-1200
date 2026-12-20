// missions.js — 12 sorties with different goals over the 18-strip fjord chart.
import { bearingTo, dist2d } from './config.js';
import { stripById, STORMS } from './world.js';

// kind drives the objective chain and the SPACE action:
// rings | flare | drop | pickup | landing | storm | mail | photo | medevac | repair | chase | crown
export const SORTIES = [
  { id: 1,  name: 'First Rings over Embervik', kind: 'rings',   from: 'home',    to: 'ember',   rings: 5, wind: 4,  windDir: 0.8,  storm: null, reward: 60,  brief: 'Thread 5 gold rings, then land at Embervik.' },
  { id: 2,  name: 'Relight Lantern Point',     kind: 'flare',   from: 'home',    to: 'lantern', rings: 2, wind: 6,  windDir: 2.2,  storm: 's1', reward: 90,  brief: 'Drop a flare (SPACE) on the dark lighthouse, then land.' },
  { id: 3,  name: 'Cargo for Sleet Harbour',   kind: 'drop',    from: 'ember',   to: 'sleet',   rings: 0, wind: 7,  windDir: 1.4,  storm: null, reward: 95,  brief: 'Drop 3 supply crates (SPACE) on the harbour pads.' },
  { id: 4,  name: 'Rescue at Aurora Shelf',    kind: 'pickup',  from: 'lantern', to: 'aurora',  rings: 2, wind: 8,  windDir: -0.6, storm: null, reward: 120, brief: 'Land slow by the stranded crew, pick them up, fly home.' },
  { id: 5,  name: 'Crosswind at Wolfwater',    kind: 'landing', from: 'sleet',   to: 'wolf',    rings: 3, wind: 15, windDir: 1.65, storm: null, reward: 130, brief: 'A hard crosswind final: crab in, flaps down, land gentle.' },
  { id: 6,  name: 'Storm Run: Green Maelstrom',kind: 'storm',   from: 'wolf',    to: 'glass',   rings: 6, wind: 12, windDir: 2.8,  storm: 's2', reward: 170, brief: 'Six rings inside the Green Maelstrom. Hull will complain.' },
  { id: 7,  name: 'Night Mail to Raven Roost', kind: 'mail',    from: 'glass',   to: 'raven',   rings: 0, wind: 9,  windDir: 0.4,  storm: null, reward: 150, brief: 'Deliver mail sacks (SPACE) to 3 mountain pads before fuel fades.' },
  { id: 8,  name: 'Ice Survey: Glassfjord',    kind: 'photo',   from: 'raven',   to: 'glass',   rings: 0, wind: 6,  windDir: -1.2, storm: null, reward: 160, brief: 'Photograph 4 cracking ice shelves (SPACE, low and level).' },
  { id: 9,  name: 'Medevac from Tidepool',     kind: 'medevac', from: 'glass',   to: 'tide',    rings: 3, wind: 10, windDir: 2.0,  storm: 's3', reward: 200, brief: 'Pick up the patient at Tidepool, gentle flying, land at Mossback.' },
  { id: 10, name: 'Beacon Repair: Skerry',     kind: 'repair',  from: 'moss',    to: 'beacon',  rings: 2, wind: 11, windDir: -2.4, storm: 's3', reward: 220, brief: 'Hover-drop 2 repair kits (SPACE) on the Beacon Skerry light.' },
  { id: 11, name: 'Aurora Chase',              kind: 'chase',   from: 'beacon',  to: 'frost',   rings: 8, wind: 9,  windDir: 0.9,  storm: 's4', reward: 260, brief: 'Chase 8 aurora rings north through the Whiteout Crown.' },
  { id: 12, name: 'Final Crown Run',           kind: 'crown',   from: 'frost',   to: 'crown',   rings: 6, wind: 14, windDir: 2.6,  storm: 's5', reward: 400, brief: 'Rings, a flare, a drop, then land on Crown Glacier. Last Light awaits.' },
];
export const sortieById = (id) => SORTIES.find((s) => s.id === id) || SORTIES[0];

const midPoint = (a, b, t, sway) => ({
  x: a.x + (b.x - a.x) * t + Math.sin(t * Math.PI) * sway,
  y: a.y + (b.y - a.y) * t + Math.cos(t * Math.PI) * sway * 0.4,
});

// Build the ordered objective chain for a sortie: rings / action pads, then a landing.
export function buildObjectives(sortie) {
  const from = stripById(sortie.from), to = stripById(sortie.to);
  const objs = [];
  const sway = (sortie.id % 2 ? 1 : -1) * 900;
  for (let i = 0; i < sortie.rings; i++) {
    const p = midPoint(from, to, (i + 1) / (sortie.rings + 1), sway);
    objs.push({ type: 'ring', label: `Ring ${i + 1}/${sortie.rings}`, x: p.x, y: p.y, alt: to.elev + 300 + (i % 3) * 90, done: false });
  }
  const pads = { drop: 3, mail: 3, photo: 4, repair: 2 }[sortie.kind] || 0;
  for (let i = 0; i < pads; i++) {
    const p = midPoint(from, to, 0.55 + i * 0.13, -sway * 0.7);
    const verb = { drop: 'Drop crate', mail: 'Drop mail', photo: 'Photograph ice', repair: 'Drop repair kit' }[sortie.kind];
    objs.push({ type: 'action', label: `${verb} ${i + 1}/${pads}`, x: p.x, y: p.y, alt: to.elev + 160, done: false });
  }
  if (sortie.kind === 'flare' || sortie.kind === 'crown')
    objs.push({ type: 'action', label: 'Flare the lighthouse', x: to.x + 520, y: to.y + 380, alt: to.elev + 220, done: false });
  if (sortie.kind === 'pickup' || sortie.kind === 'medevac')
    objs.push({ type: 'pickup', label: sortie.kind === 'medevac' ? 'Pick up patient' : 'Pick up crew', x: to.x, y: to.y, alt: to.elev, done: false });
  if (sortie.kind === 'crown')
    objs.push({ type: 'action', label: 'Drop the crown beacon', x: to.x - 600, y: to.y - 500, alt: to.elev + 200, done: false });
  const landAt = sortie.kind === 'pickup' ? from : sortie.kind === 'medevac' ? stripById('moss') : to;
  objs.push({ type: 'land', label: `Land at ${landAt.name}`, x: landAt.x, y: landAt.y, alt: landAt.elev, strip: landAt.id, done: false });
  return objs;
}

export const currentObjective = (state) => state.objectives[state.objIndex] || null;
export const objectiveDistance = (state) => {
  const o = currentObjective(state);
  return o ? dist2d(state.plane.x, state.plane.y, o.x, o.y) : 0;
};
export const objectiveBearing = (state) => {
  const o = currentObjective(state);
  return o ? bearingTo(state.plane.x, state.plane.y, o.x, o.y) : state.plane.heading;
};
export const sortieStorm = (sortie) => STORMS.find((s) => s.id === sortie.storm) || null;
