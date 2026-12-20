// 9 named sorties, 12 refits bought with salvage, 18 feats of polar flying.
// A sortie is a chain of objective steps; each step names what to do and where.
import { STRIPS, LIGHTHOUSES, STORMS, buildRingChain } from "./world.js";

// Step kinds: relight (flare a lighthouse), drop (flare over a village),
// rings (thread a golden chain), land (touch down at a strip),
// beacon (reach a point, storms optional), home (land back at Havnestad).
export const SORTIES = [
  {
    id: 0,
    name: "First Light",
    brief: "Relight Lysfjord Light, then land at Lysfjord strip.",
    startStrip: 0,
    parSeconds: 300,
    reward: 120,
    steps: [
      { kind: "relight", lighthouse: 1, label: "Relight Lysfjord Light (Space, low + close)" },
      { kind: "land", strip: 3, label: "Land at Lysfjord" },
    ],
  },
  {
    id: 1,
    name: "Medicine for Bjornvik",
    brief: "Drop a medicine flare over Bjornvik village, then come home.",
    startStrip: 0,
    parSeconds: 240,
    reward: 100,
    steps: [
      { kind: "drop", strip: 1, label: "Drop medicine over Bjornvik (Space)" },
      { kind: "home", label: "Land back at Havnestad" },
    ],
  },
  {
    id: 2,
    name: "Golden Slalom",
    brief: "Thread 7 golden rings up the fjord to Kaldvik and land.",
    startStrip: 2,
    parSeconds: 320,
    reward: 160,
    ringCount: 7,
    ringFrom: 2,
    ringTo: 4,
    steps: [
      { kind: "rings", label: "Thread the golden rings" },
      { kind: "land", strip: 4, label: "Land at Kaldvik" },
    ],
  },
  {
    id: 3,
    name: "Crosswind at Stormoya",
    brief: "The Veil of Embers is blowing. Land at Stormoya in the crosswind.",
    startStrip: 5,
    parSeconds: 300,
    reward: 190,
    steps: [
      { kind: "beacon", x: STORMS[0].x, y: STORMS[0].y, label: "Punch through the Veil of Embers" },
      { kind: "land", strip: 6, label: "Land at Stormoya (mind the crosswind)" },
    ],
  },
  {
    id: 4,
    name: "Two Lights North",
    brief: "Relight Nordlysby Light and Vargnes Light in one flight.",
    startStrip: 7,
    parSeconds: 420,
    reward: 240,
    steps: [
      { kind: "relight", lighthouse: 3, label: "Relight Nordlysby Light (Space)" },
      { kind: "relight", lighthouse: 4, label: "Relight Vargnes Light (Space)" },
      { kind: "land", strip: 9, label: "Land at Vargnes" },
    ],
  },
  {
    id: 5,
    name: "Aurora Storm Run",
    brief: "Ride the Violet Maw from Isbrekanten to Trollveggen. Hold on.",
    startStrip: 8,
    parSeconds: 360,
    reward: 280,
    steps: [
      { kind: "beacon", x: STORMS[1].x, y: STORMS[1].y, label: "Enter the Violet Maw" },
      { kind: "drop", strip: 9, label: "Drop supplies over Vargnes (Space)" },
      { kind: "land", strip: 10, label: "Land at Trollveggen" },
    ],
  },
  {
    id: 6,
    name: "Ringmaster of the Fjord",
    brief: "10 rings, no shortcuts, from Maaneskinn to Isbrekanten.",
    startStrip: 5,
    parSeconds: 420,
    reward: 320,
    ringCount: 10,
    ringFrom: 5,
    ringTo: 8,
    steps: [
      { kind: "rings", label: "Thread all 10 golden rings" },
      { kind: "land", strip: 8, label: "Land at Isbrekanten" },
    ],
  },
  {
    id: 7,
    name: "The Long Dark",
    brief: "Relight Polarstjerna Light, drop at Midnattsol, land World's End.",
    startStrip: 11,
    parSeconds: 540,
    reward: 380,
    steps: [
      { kind: "relight", lighthouse: 5, label: "Relight Polarstjerna Light (Space)" },
      { kind: "drop", strip: 11, label: "Drop mail over Midnattsol (Space)" },
      { kind: "land", strip: 13, label: "Land at Verdens Ende" },
    ],
  },
  {
    id: 8,
    name: "Crown of the North",
    brief: "Finale: relight the last light inside the Crown storm, then land.",
    startStrip: 12,
    parSeconds: 480,
    reward: 520,
    steps: [
      { kind: "beacon", x: STORMS[2].x, y: STORMS[2].y, label: "Enter the Crown of the North" },
      { kind: "relight", lighthouse: 6, label: "Relight Verdens Ende Light (Space)" },
      { kind: "land", strip: 13, label: "Land at Verdens Ende — bring her home" },
    ],
  },
];

export function sortieById(id) {
  return SORTIES[Math.max(0, Math.min(SORTIES.length - 1, id))];
}

// Resolve a step to a world target the HUD can point at.
export function stepTarget(step, rings) {
  if (step.kind === "relight") {
    const lh = LIGHTHOUSES[step.lighthouse];
    return { x: lh.x, y: lh.y, alt: lh.height + 40 };
  }
  if (step.kind === "drop" || step.kind === "land") {
    const s = STRIPS[step.strip];
    return { x: s.x, y: s.y, alt: s.elevation + 60 };
  }
  if (step.kind === "home") {
    const s = STRIPS[0];
    return { x: s.x, y: s.y, alt: s.elevation + 60 };
  }
  if (step.kind === "beacon") return { x: step.x, y: step.y, alt: 320 };
  if (step.kind === "rings") {
    const next = (rings || []).find((r) => !r.passed && !r.missed);
    if (next) return { x: next.x, y: next.y, alt: next.alt };
    const last = (rings || [])[rings.length - 1];
    return last ? { x: last.x, y: last.y, alt: last.alt } : { x: 0, y: 0, alt: 200 };
  }
  return { x: 0, y: 0, alt: 200 };
}

export function makeRingsForSortie(sortie) {
  if (!sortie.ringCount) return [];
  return buildRingChain(
    STRIPS[sortie.ringFrom],
    STRIPS[sortie.ringTo],
    sortie.ringCount,
    sortie.id + 3
  );
}

// 12 refits. Each is a one-time purchase with salvage; effects stack into
// the flight model through refitEffects().
export const REFITS = [
  { id: "engine", name: "Turbocharged Engine", cost: 180, desc: "+14% top speed, stronger climb." },
  { id: "prop", name: "Three-Blade Prop", cost: 120, desc: "Snappier throttle, +6% speed." },
  { id: "skis", name: "Wide Powder Skis", cost: 110, desc: "Forgiving landings, less ski drag." },
  { id: "tanks", name: "Long-Range Tanks", cost: 140, desc: "Fuel burns 35% slower." },
  { id: "lamps", name: "Aurora Landing Lamps", cost: 90, desc: "Brighter runway + target glow." },
  { id: "hull", name: "Reinforced Hull", cost: 160, desc: "Half damage from hard arrivals." },
  { id: "autopilot", name: "Gyroscopic Autopilot", cost: 220, desc: "Calms turbulence and stall shake." },
  { id: "flaps", name: "Fowler Flaps", cost: 100, desc: "Bigger flap lift, slower approaches." },
  { id: "insulation", name: "Cabin Insulation", cost: 70, desc: "Warm pilot: +10% score on every sortie." },
  { id: "radio", name: "Longwave Radio", cost: 80, desc: "Minimap shows the whole fjord route." },
  { id: "flares", name: "Flare Rack ×2", cost: 60, desc: "Carry twice the supply flares." },
  { id: "wing", name: "High-Lift Wing", cost: 200, desc: "Stall speed drops 4 m/s. Floats forever." },
];

export function refitEffects(owned) {
  const has = (id) => owned.includes(id);
  return {
    speedMul: (has("engine") ? 1.14 : 1) * (has("prop") ? 1.06 : 1),
    climbMul: has("engine") ? 1.25 : 1,
    throttleMul: has("prop") ? 1.5 : 1,
    skiDragMul: has("skis") ? 0.4 : 1,
    landingTolerance: has("skis") ? 1.45 : 1,
    fuelMul: has("tanks") ? 0.65 : 1,
    lampGlow: has("lamps") ? 1.8 : 1,
    damageMul: has("hull") ? 0.5 : 1,
    turbulenceMul: has("autopilot") ? 0.35 : 1,
    flapLift: has("flaps") ? 0.3 : 0.16,
    scoreMul: has("insulation") ? 1.1 : 1,
    minimapFull: has("radio"),
    flareCapacity: has("flares") ? 12 : 6,
    stallDelta: has("wing") ? -4 : 0,
  };
}

// 18 feats. check(stats) runs after notable events; unlocks are permanent.
export const FEATS = [
  { id: "first-flight", name: "Wheels Up, Skis Down", desc: "Take off for the first time.", check: (s) => s.takeoffs >= 1 },
  { id: "first-light", name: "Let There Be Light", desc: "Relight your first lighthouse.", check: (s) => s.lightsLit >= 1 },
  { id: "all-lights", name: "Keeper of the Chain", desc: "Relight all 7 lighthouses.", check: (s) => s.lightsLit >= 7 },
  { id: "greased", name: "Greased It", desc: "Score a greased landing.", check: (s) => s.greasedLandings >= 1 },
  { id: "greased-5", name: "Butter on Snow", desc: "5 greased landings.", check: (s) => s.greasedLandings >= 5 },
  { id: "rings-5", name: "Ring Runner", desc: "Thread 5 golden rings in one sortie.", check: (s) => s.bestRingsInSortie >= 5 },
  { id: "rings-all", name: "Perfect Slalom", desc: "Thread every ring of a slalom sortie.", check: (s) => s.perfectSlaloms >= 1 },
  { id: "storm-1", name: "Storm Chaser", desc: "Fly inside an aurora storm front.", check: (s) => s.stormsEntered >= 1 },
  { id: "storm-3", name: "Crown Jewels", desc: "Enter all 3 aurora storms.", check: (s) => s.stormsEntered >= 3 },
  { id: "drop-3", name: "Santa of the Fjord", desc: "Make 3 supply drops.", check: (s) => s.drops >= 3 },
  { id: "sorties-3", name: "Night Mail Pilot", desc: "Complete 3 sorties.", check: (s) => s.sortiesDone >= 3 },
  { id: "sorties-9", name: "Northlight Legend", desc: "Complete all 9 sorties.", check: (s) => s.sortiesDone >= 9 },
  { id: "refits-4", name: "Hangar Rat", desc: "Own 4 refits.", check: (s) => s.refitsOwned >= 4 },
  { id: "refits-12", name: "Fully Refitted", desc: "Own all 12 refits.", check: (s) => s.refitsOwned >= 12 },
  { id: "high", name: "Touching the Aurora", desc: "Climb above 900 m.", check: (s) => s.maxAltitude >= 900 },
  { id: "fast", name: "Polar Express", desc: "Exceed 65 m/s in level flight.", check: (s) => s.maxSpeed >= 65 },
  { id: "survivor", name: "Walked Away", desc: "Survive a hard landing.", check: (s) => s.hardLandings >= 1 },
  { id: "rich", name: "Salvage Baron", desc: "Hold 1000 salvage at once.", check: (s) => s.peakSalvage >= 1000 },
];

export function freshCareer() {
  return {
    salvage: 90, // enough for a first small refit after sortie one
    ownedRefits: [],
    completedSorties: [],
    bestScores: {},
    feats: [],
    lightsLit: [],
    stats: {
      takeoffs: 0, lightsLit: 0, greasedLandings: 0, bestRingsInSortie: 0,
      perfectSlaloms: 0, stormsEntered: 0, drops: 0, sortiesDone: 0,
      refitsOwned: 0, maxAltitude: 0, maxSpeed: 0, hardLandings: 0, peakSalvage: 90,
    },
  };
}

const SAVE_KEY = "northlight-rescue-career-v1";
export function loadCareer() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshCareer();
    const parsed = JSON.parse(raw);
    const base = freshCareer();
    return { ...base, ...parsed, stats: { ...base.stats, ...(parsed.stats || {}) } };
  } catch {
    return freshCareer();
  }
}
export function saveCareer(career) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(career));
  } catch {
    /* private mode: career simply does not persist */
  }
}

// Returns names of newly unlocked feats so the HUD can celebrate them.
export function evaluateFeats(career) {
  const unlocked = [];
  for (const feat of FEATS) {
    if (!career.feats.includes(feat.id) && feat.check(career.stats)) {
      career.feats.push(feat.id);
      unlocked.push(feat.name);
    }
  }
  return unlocked;
}
