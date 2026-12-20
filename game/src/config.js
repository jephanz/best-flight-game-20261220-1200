// config.js — title, counts, palette and physics constants for NORTHLIGHT RESCUE II.
export const GAME_TITLE = 'NORTHLIGHT RESCUE II';
export const GAME_SUBTITLE = '12 sorties, 18 fjord strips, 5 aurora storms, 16 refits, 24 feats';
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_SIZE = 26000; // metres, square fjord chart
export const COUNTS = { sorties: 12, strips: 18, storms: 5, refits: 16, feats: 24 };

export const PALETTE = {
  ink: '#eaf6ff', dim: '#9fc3d8', panel: 'rgba(4,18,32,0.93)', panelEdge: '#2e7ea6',
  gold: '#ffc93c', orange: '#ff7a1a', orangeDark: '#c24e08', teal: '#19d3c5',
  auroraA: '#37ffa8', auroraB: '#8a5cff', danger: '#ff4d5e', good: '#4dff88',
  skyTop: '#04122e', skyMid: '#0a2a52', horizon: '#1b5a7a', water: '#0a3d57',
  snow: '#dceef7', rock: '#274b63', rockDark: '#162f42',
};

export const PHYSICS = {
  stallSpeed: 72,        // km/h, clean wing
  stallSpeedFlaps: 56,   // km/h with flaps down
  maxSpeed: 285,         // km/h
  cruiseThrottle: 0.62,
  fuelBurnPerSec: 0.16,  // percent at full throttle
  maxPitch: 0.42, maxRoll: 0.95,
  gravitySink: 9.5,      // m/s sink at zero lift margin
  ringRadius: 85,        // metres, generous rescue-ring capture
  actionRadius: 260,     // metres for flare / drop / photo / pickup actions
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const deg = (rad) => ((rad * 180 / Math.PI) % 360 + 360) % 360;
export const compassName = (headingRad) =>
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg(headingRad) / 45) % 8];
export const dist2d = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const bearingTo = (ax, ay, bx, by) => Math.atan2(bx - ax, by - ay); // 0 = north(+y)
// Deterministic pseudo-random in [0,1) from an integer seed: stars, pines and ice never flicker.
export const seeded = (n) => {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m');
