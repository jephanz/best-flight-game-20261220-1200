// NORTHLIGHT RESCUE — shared tuning, palette, and identity constants.
export const GAME_TITLE =
  "NORTHLIGHT RESCUE: 9 sorties, 14 fjord strips, 3 aurora storms, 12 refits, 18 feats — fly a ski-plane through polar night to relight the dark lighthouses";
export const GAME_SHORT_TITLE = "NORTHLIGHT RESCUE";
export const GAME_TAGLINE = "Fly a ski-plane through polar night to relight the dark lighthouses";

export const VIEW = {
  width: 1280,
  height: 720,
  focal: 620, // perspective focal length in pixels
  horizonRatio: 0.46, // horizon line as a fraction of canvas height
  cameraBack: 26, // metres behind the aircraft
  cameraUp: 7.5, // metres above the aircraft
  nearPlane: 6, // metres; geometry closer than this is clipped
  farPlane: 9000, // metres of visible world
};

export const PHYSICS = {
  gravity: 9.81,
  maxSpeed: 72, // m/s at full throttle, sea level, clean airframe
  stallSpeed: 21, // m/s; below this the wing stops holding you up
  cruiseSpeed: 46,
  throttleRate: 0.55, // throttle units per second while W/S held
  pitchRate: 0.85, // rad/s of pitch command at full deflection
  rollRate: 1.9, // rad/s toward commanded bank
  maxBank: 1.05, // rad (~60 degrees)
  turnRatePerBank: 0.62, // heading rad/s at full bank and cruise speed
  climbPerPitch: 26, // m/s vertical at full pitch-up and cruise
  sinkWhenStalled: 9.5, // m/s extra sink in a full stall
  flapLiftBonus: 0.16, // fractional lift bonus with flaps down
  flapDrag: 0.18, // fractional speed loss with flaps down
  skiDrag: 0.05, // fractional speed loss with skis lowered
  fuelBurnPerSecond: 0.16, // percent of tank per second at full throttle
  idleFuelBurn: 0.02,
  groundEffectHeight: 14, // metres AGL where lift gets a friendly cushion
};

export const WORLD = {
  fjordLength: 26000, // metres of flyable fjord, south to north
  fjordHalfWidth: 780, // metres of open water either side of centreline
  mountainRise: 1150, // metres of peak height away from the water
  ceiling: 1600, // soft altitude ceiling in metres
  seaLevel: 0,
};

export const PALETTE = {
  skyTop: "#050914",
  skyMid: "#0b1633",
  skyLow: "#1b2f5e",
  auroraGreen: "rgba(64,255,170,",
  auroraViolet: "rgba(168,110,255,",
  auroraTeal: "rgba(60,220,255,",
  moon: "#f4ecd8",
  star: "#dfe8ff",
  snowFar: "#8fa8cf",
  snowMid: "#b9cbe8",
  snowNear: "#e8f0fc",
  rockShadow: "#42557a",
  waterDeep: "#0a1e3d",
  waterShine: "#2b5f9e",
  villageLight: "#ffcf7a",
  runwaySnow: "#dfe9f7",
  runwayEdge: "#ffb84d",
  ringGold: "#ffd34d",
  ringGoldHot: "#fff3b0",
  planeRed: "#e8451f",
  planeOrange: "#ff7a26",
  planeCream: "#ffe8c8",
  cockpitGlass: "#9fd8ff",
  hudGreen: "#7dffb0",
  hudAmber: "#ffcf7a",
  hudRed: "#ff6b5e",
  hudPanel: "rgba(6,14,28,0.82)",
  hudLine: "rgba(140,200,255,0.55)",
  textMain: "#eef4ff",
  textDim: "#a9bede",
};

export const KEYS_HELP = [
  ["W / S or Shift / Ctrl", "Throttle up / down"],
  ["ArrowUp / ArrowDown", "Pitch down / up (stick)"],
  ["ArrowLeft / ArrowRight or A / D", "Bank left / right"],
  ["Mouse (hold + move)", "Steer pitch and bank"],
  ["Space", "Drop supply flare / relight beacon"],
  ["F", "Toggle flaps"],
  ["G", "Raise / lower skis"],
  ["H", "Hangar: sorties + refits"],
  ["1–9", "Pick sortie in hangar"],
  ["P", "Pause"],
  ["R", "Restart sortie"],
  ["M", "Mute audio"],
];

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function angleLerp(a, b, t) {
  return a + wrapAngle(b - a) * t;
}
export function headingToCompass(headingRad) {
  // heading 0 = north, clockwise positive, returned in degrees 0..359
  const deg = ((headingRad * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}
export function compassLabel(deg) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(deg / 45) % 8];
}
export function formatDistance(metres) {
  if (metres >= 1000) return (metres / 1000).toFixed(1) + " km";
  return Math.round(metres) + " m";
}
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
// Deterministic hash noise so the fjord looks identical on every visit.
export function hashNoise(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
