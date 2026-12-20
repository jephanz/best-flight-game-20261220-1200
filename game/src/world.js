// The polar-night fjord: terrain, 14 named strips, lighthouses, villages,
// and the 3 aurora storm fronts that make the north end of the map spicy.
import { WORLD, clamp, hashNoise, seededRandom } from "./config.js";

// The fjord centreline meanders east-west as you fly north.
export function fjordCentreX(y) {
  return 950 * Math.sin(y * 0.00034) + 420 * Math.sin(y * 0.00091 + 1.7);
}

// Terrain height in metres. Open water along the centreline, snowfields and
// then steep mountains as you move away from the fjord.
export function terrainHeight(x, y) {
  const centre = fjordCentreX(y);
  const distFromWater = Math.abs(x - centre);
  const shore = WORLD.fjordHalfWidth;
  if (distFromWater < shore * 0.82) return 0; // open fjord water
  const t = clamp((distFromWater - shore * 0.82) / 2600, 0, 1);
  const ridge =
    0.55 * Math.sin(y * 0.0016 + Math.sign(x - centre) * 2.1) +
    0.3 * Math.sin(x * 0.0011 + y * 0.0007) +
    0.35 * Math.sin((x + y) * 0.0023);
  const peaks = Math.pow(t, 1.6) * WORLD.mountainRise * (0.72 + 0.38 * ridge);
  const foothills = t * 90 * (0.5 + 0.5 * Math.sin(y * 0.004 + x * 0.002));
  // Flatten a shelf where strips and villages sit (handled per-feature below).
  return Math.max(2, peaks + foothills);
}

export function isWater(x, y) {
  return Math.abs(x - fjordCentreX(y)) < WORLD.fjordHalfWidth * 0.82;
}

// 14 named fjord strips, south to north. heading: runway direction (rad, 0=N).
// side: -1 west shore, +1 east shore. elevation: shelf height of the strip.
function strip(id, name, y, side, headingDeg, length, note) {
  const x = fjordCentreX(y) + side * (WORLD.fjordHalfWidth + 260);
  return {
    id,
    name,
    x,
    y,
    side,
    heading: (headingDeg * Math.PI) / 180,
    length,
    width: 46,
    elevation: 18 + (id % 5) * 7,
    note,
  };
}

export const STRIPS = [
  strip(0, "Havnestad", 600, -1, 8, 720, "Home strip. Fuel, flares, hot coffee."),
  strip(1, "Bjornvik", 2300, 1, 352, 640, "Fishing village, cod racks on the shore."),
  strip(2, "Skarvnes", 4100, -1, 14, 600, "Cormorant cliffs guard the threshold."),
  strip(3, "Lysfjord", 5900, 1, 346, 680, "First lighthouse of the chain stands here."),
  strip(4, "Kaldvik", 7700, -1, 4, 560, "Cold bay. Crosswinds funnel off the glacier."),
  strip(5, "Maaneskinn", 9400, 1, 358, 660, "Moonshine strip, mirror-calm water beside it."),
  strip(6, "Stormoya", 11100, -1, 18, 540, "Storm island. Short, honest, unforgiving."),
  strip(7, "Nordlysby", 12800, 1, 342, 700, "Aurora town. Best view in the fjord."),
  strip(8, "Isbrekanten", 14500, -1, 10, 620, "Glacier edge. Blue ice cracks in the dark."),
  strip(9, "Vargnes", 16200, 1, 350, 580, "Wolf point. Howling carries over the water."),
  strip(10, "Trollveggen", 17900, -1, 16, 600, "Under the troll wall. Downdrafts live here."),
  strip(11, "Midnattsol", 19600, 1, 344, 660, "Midnight-sun strip, dark all winter anyway."),
  strip(12, "Polarstjerna", 21300, -1, 6, 640, "North-star strip. Compass gets lazy up here."),
  strip(13, "Verdens Ende", 23200, 1, 354, 760, "World's End. The last light in the fjord."),
];

export function stripById(id) {
  return STRIPS[clamp(id, 0, STRIPS.length - 1)];
}

// Distance from a point to a strip centreline segment; used for landing checks.
export function stripLocalCoords(s, x, y) {
  const dx = x - s.x;
  const dy = y - s.y;
  const fx = Math.sin(s.heading);
  const fy = Math.cos(s.heading);
  const along = dx * fx + dy * fy; // metres from centre along runway
  const across = dx * fy - dy * fx; // metres right of centreline
  return { along, across };
}
export function onStrip(s, x, y, margin = 0) {
  const { along, across } = stripLocalCoords(s, x, y);
  return Math.abs(along) <= s.length / 2 + margin && Math.abs(across) <= s.width / 2 + margin;
}
export function nearestStrip(x, y) {
  let best = STRIPS[0];
  let bestDist = Infinity;
  for (const s of STRIPS) {
    const d = Math.hypot(x - s.x, y - s.y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { strip: best, distance: bestDist };
}

// Lighthouses: one near every second strip, each starts dark in a fresh career
// and is relit by a well-aimed supply flare (Space) at low altitude nearby.
export const LIGHTHOUSES = STRIPS.filter((_, i) => i % 2 === 1).map((s, i) => ({
  id: i,
  name: s.name + " Light",
  stripId: s.id,
  x: fjordCentreX(s.y + 420) + s.side * (WORLD.fjordHalfWidth - 90),
  y: s.y + 420,
  height: 34 + (i % 3) * 6,
  lit: false,
  beamPhase: i * 1.37,
}));

// Fishing villages: deterministic clusters of lit houses near each strip.
export const VILLAGES = STRIPS.map((s, i) => {
  const rand = seededRandom(1000 + i * 77);
  const houses = [];
  const count = 9 + Math.floor(rand() * 8);
  for (let h = 0; h < count; h++) {
    houses.push({
      dx: (rand() - 0.5) * 420 + s.side * 130,
      dy: (rand() - 0.5) * 520,
      w: 14 + rand() * 16,
      h: 9 + rand() * 10,
      roof: rand(),
      lit: 0.55 + rand() * 0.45,
    });
  }
  return { stripId: s.id, name: s.name, x: s.x, y: s.y, houses };
});

// 3 aurora storm fronts: charged curtains of light with violent crosswinds,
// turbulence, and whiteout squalls. Flying the gauntlet pays well.
export const STORMS = [
  {
    id: 0,
    name: "Veil of Embers",
    x: fjordCentreX(8200),
    y: 8200,
    radius: 1900,
    windDir: 2.2, // rad the wind blows toward
    windSpeed: 13, // m/s crosswind inside the front
    turbulence: 0.55,
    hue: "green",
  },
  {
    id: 1,
    name: "The Violet Maw",
    x: fjordCentreX(15400),
    y: 15400,
    radius: 2300,
    windDir: -0.7,
    windSpeed: 17,
    turbulence: 0.8,
    hue: "violet",
  },
  {
    id: 2,
    name: "Crown of the North",
    x: fjordCentreX(22100),
    y: 22100,
    radius: 2600,
    windDir: 1.1,
    windSpeed: 21,
    turbulence: 1.0,
    hue: "teal",
  },
];

export function stormAt(x, y) {
  for (const storm of STORMS) {
    const d = Math.hypot(x - storm.x, y - storm.y);
    if (d < storm.radius) return { storm, strength: 1 - d / storm.radius };
  }
  return null;
}

// Ambient wind everywhere else: a gentle polar easterly with slow gusts.
export function ambientWind(timeSeconds, x, y) {
  const gust = 0.5 + 0.5 * Math.sin(timeSeconds * 0.23 + y * 0.0004);
  const dir = 1.35 + 0.35 * Math.sin(timeSeconds * 0.07 + x * 0.0002);
  const speed = 2.2 + 3.4 * gust;
  return { dir, speed, x: Math.sin(dir) * speed, y: Math.cos(dir) * speed };
}

// Golden slalom rings for a sortie: a chain arcing over the fjord between
// two strips, alternating offsets so you must bank through each one.
export function buildRingChain(fromStrip, toStrip, count, seed = 7) {
  const rand = seededRandom(seed * 131 + count);
  const rings = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const y = fromStrip.y + (toStrip.y - fromStrip.y) * t;
    const swing = (i % 2 === 0 ? -1 : 1) * (240 + rand() * 260);
    rings.push({
      id: i,
      x: fjordCentreX(y) + swing,
      y,
      alt: 150 + rand() * 190 + Math.sin(t * Math.PI) * 120,
      radius: 34,
      passed: false,
      missed: false,
    });
  }
  return rings;
}

// Decorative stars, fixed in the sky dome.
export const STARS = (() => {
  const rand = seededRandom(4242);
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      azimuth: rand() * Math.PI * 2,
      elevation: 0.06 + Math.pow(rand(), 1.6) * 1.25,
      size: 0.6 + rand() * 1.7,
      twinkle: rand() * Math.PI * 2,
    });
  }
  return stars;
})();

// Ice floes drifting on the fjord, drawn as pale plates on dark water.
export function iceFloeAt(index) {
  const y = hashNoise(index * 3.1) * WORLD.fjordLength;
  const x = fjordCentreX(y) + (hashNoise(index * 7.7) - 0.5) * WORLD.fjordHalfWidth * 1.3;
  return { x, y, r: 26 + hashNoise(index * 5.3) * 70, rot: hashNoise(index * 9.2) * Math.PI };
}
export const ICE_FLOES = Array.from({ length: 90 }, (_, i) => iceFloeAt(i));
