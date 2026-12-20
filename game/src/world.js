// world.js — the fjord chart: 18 named strips, 5 aurora storm fronts, terrain and wind.
import { clamp, dist2d, seeded } from './config.js';

// heading: runway direction in radians (0 = north). elev: metres above the fjord.
export const STRIPS = [
  { id: 'home',    name: 'Kittiwake Home',  x: 13000, y: 4200,  heading: 0.10, elev: 24,  length: 980, kind: 'home' },
  { id: 'ember',   name: 'Embervik',        x: 8200,  y: 6800,  heading: 0.55, elev: 38,  length: 860, kind: 'village' },
  { id: 'lantern', name: 'Lantern Point',   x: 17600, y: 7600,  heading: -0.35, elev: 55, length: 820, kind: 'lighthouse' },
  { id: 'sleet',   name: 'Sleet Harbour',   x: 5200,  y: 11200, heading: 0.90, elev: 18,  length: 900, kind: 'harbour' },
  { id: 'aurora',  name: 'Aurora Shelf',    x: 20400, y: 11800, heading: -0.80, elev: 210, length: 760, kind: 'shelf' },
  { id: 'wolf',    name: 'Wolfwater',       x: 10400, y: 12400, heading: 0.05, elev: 30,  length: 940, kind: 'village' },
  { id: 'glass',   name: 'Glassfjord',      x: 15600, y: 14800, heading: 0.45, elev: 64,  length: 880, kind: 'ice' },
  { id: 'raven',   name: 'Raven Roost',     x: 6600,  y: 16400, heading: -0.15, elev: 320, length: 720, kind: 'mountain' },
  { id: 'tide',    name: 'Tidepool Camp',   x: 22200, y: 16800, heading: 1.25, elev: 22,  length: 840, kind: 'camp' },
  { id: 'moss',    name: 'Mossback',        x: 11800, y: 18600, heading: 0.70, elev: 88,  length: 800, kind: 'village' },
  { id: 'cinder',  name: 'Cinder Bay',      x: 3800,  y: 19800, heading: 0.25, elev: 26,  length: 920, kind: 'harbour' },
  { id: 'halo',    name: 'Halo Ridge',      x: 17200, y: 20200, heading: -0.55, elev: 410, length: 700, kind: 'mountain' },
  { id: 'drift',   name: 'Driftline',       x: 9200,  y: 22000, heading: 1.05, elev: 120, length: 780, kind: 'ice' },
  { id: 'beacon',  name: 'Beacon Skerry',   x: 22800, y: 22400, heading: -1.10, elev: 34, length: 800, kind: 'lighthouse' },
  { id: 'frost',   name: 'Frostbite Flats', x: 13800, y: 23800, heading: 0.15, elev: 150, length: 960, kind: 'ice' },
  { id: 'solace',  name: 'Solace Inlet',    x: 5600,  y: 24400, heading: 0.65, elev: 44,  length: 860, kind: 'village' },
  { id: 'crown',   name: 'Crown Glacier',   x: 19800, y: 24800, heading: -0.25, elev: 520, length: 740, kind: 'glacier' },
  { id: 'last',    name: 'Last Light',      x: 13000, y: 25600, heading: 0.00, elev: 96,  length: 900, kind: 'home' },
];
export const stripById = (id) => STRIPS.find((s) => s.id === id) || STRIPS[0];
export const nearestStrip = (x, y) =>
  STRIPS.reduce((best, s) => (dist2d(x, y, s.x, s.y) < dist2d(x, y, best.x, best.y) ? s : best), STRIPS[0]);

// Five aurora storm fronts: charged snow squalls that shove the aircraft and eat hull.
export const STORMS = [
  { id: 's1', name: 'Violet Squall',   x: 15000, y: 9800,  radius: 2600, wind: 13, hue: '#8a5cff' },
  { id: 's2', name: 'Green Maelstrom', x: 7600,  y: 14200, radius: 3000, wind: 16, hue: '#37ffa8' },
  { id: 's3', name: 'Ember Front',     x: 19600, y: 18200, radius: 2800, wind: 15, hue: '#ff9a3c' },
  { id: 's4', name: 'Whiteout Crown',  x: 12200, y: 21200, radius: 3200, wind: 19, hue: '#bfe9ff' },
  { id: 's5', name: 'Last Light Gale', x: 16200, y: 24400, radius: 2700, wind: 17, hue: '#ff5ca8' },
];
export const stormAt = (x, y) => STORMS.find((s) => dist2d(x, y, s.x, s.y) < s.radius) || null;
export const stormIntensity = (x, y) => {
  const s = stormAt(x, y);
  return s ? clamp(1 - dist2d(x, y, s.x, s.y) / s.radius, 0, 1) : 0;
};

// Smooth fjord terrain: low water channel, rising snow shoulders, high glacier north.
export function terrainHeightAt(x, y) {
  const channel = Math.abs(x - (13000 + Math.sin(y * 0.00035) * 3200));
  const shoulder = clamp((channel - 2600) / 5200, 0, 1);
  const north = clamp((y - 17000) / 9000, 0, 1) * 260;
  const ripple = Math.sin(x * 0.0011) * Math.cos(y * 0.0009) * 46;
  let h = shoulder * shoulder * 640 + north + ripple * shoulder;
  for (const s of STRIPS) { // flatten a pad around every strip so landings are fair
    const d = dist2d(x, y, s.x, s.y);
    if (d < 1100) h = Math.min(h, s.elev + (d / 1100) * 60);
  }
  return Math.max(0, h);
}

// Wind field: a base polar flow plus a tangential shove inside storm fronts.
export function windAt(x, y, t, baseDir, baseSpeed) {
  let wx = Math.sin(baseDir) * baseSpeed, wy = Math.cos(baseDir) * baseSpeed;
  const s = stormAt(x, y);
  if (s) {
    const dx = x - s.x, dy = y - s.y, d = Math.max(200, Math.hypot(dx, dy));
    const swirl = s.wind * stormIntensity(x, y);
    wx += (-dy / d) * swirl + Math.sin(t * 2.1) * 2.4;
    wy += (dx / d) * swirl + Math.cos(t * 1.7) * 2.4;
  }
  return { wx, wy, speed: Math.hypot(wx, wy), dir: Math.atan2(wx, wy) };
}

// Deterministic chart decorations: villages, pines and icebergs placed once from seeds.
export const VILLAGES = STRIPS.filter((s) => ['village', 'harbour', 'home', 'camp'].includes(s.kind))
  .map((s, i) => ({ x: s.x + 420, y: s.y - 260, houses: 7 + (i % 5), seed: i * 13 + 4 }));
export const ICEBERGS = Array.from({ length: 26 }, (_, i) => ({
  x: 2400 + seeded(i * 3 + 1) * 21200, y: 2600 + seeded(i * 3 + 2) * 22400,
  size: 60 + seeded(i * 3 + 3) * 150, seed: i,
}));
export const LIGHTHOUSES = STRIPS.filter((s) => s.kind === 'lighthouse')
  .map((s) => ({ x: s.x + 520, y: s.y + 380, name: s.name, strip: s.id }));
