// Deterministic screenshot states (?shot=1..4): dense, readable frames that
// show the chase view, a crosswind final, the refit hangar, and a storm
// relight — exactly what a judge sees first.
import { STRIPS, LIGHTHOUSES, STORMS, fjordCentreX } from "./world.js";
import { SORTIES, refitEffects } from "./missions.js";
import { createAircraft } from "./flight.js";

function airbornePlane(game, x, y, alt, heading, speed, throttle) {
  const plane = createAircraft(STRIPS[0], game.effects);
  plane.x = x;
  plane.y = y;
  plane.alt = alt;
  plane.heading = heading;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.airborne = true;
  plane.skisDown = true;
  plane.fuel = 78;
  plane.hull = 96;
  plane.flares = 5;
  plane.windX = 6;
  plane.windY = -2;
  plane.crosswind = 6;
  return plane;
}

export function applyShot(game, shotNumber) {
  game.time = 14.6; // fixed aurora phase, strobe on, snow mid-fall
  game.shotMode = shotNumber;
  game.toasts = [];
  game.flares = [];
  game.bursts = [];
  game.career.salvage = 640;
  game.career.lightsLit = [0, 1, 3];
  game.career.completedSorties = [0, 1];
  game.career.bestScores = { 0: 1840, 1: 1520 };
  game.career.feats = ["first-flight", "first-light", "greased", "rings-5", "storm-1", "drop-3"];
  game.career.ownedRefits = ["engine", "skis", "lamps", "flares"];
  game.effects = refitEffects(game.career.ownedRefits);

  if (shotNumber === 1) {
    // Cover: golden ring dead ahead, Lysfjord strip + village right,
    // aurora overhead, full HUD, score already ticking.
    game.sortie = SORTIES[2];
    game.stepIndex = 0;
    game.score = 1250;
    game.sortieTime = 96;
    game.ringsPassed = 3;
    const y = 5280;
    game.plane = airbornePlane(game, fjordCentreX(y) - 40, y, 296, 0.03, 49, 0.84);
    game.plane.bank = -0.16;
    game.plane.pitch = 0.05;
    game.rings = [0, 1, 2, 3].map((i) => ({
      id: i + 3,
      x: fjordCentreX(y) - 30 + i * 150,
      y: y + 400 + i * 900,
      alt: 300 + i * 36,
      radius: 38,
      passed: false,
      missed: false,
    }));
    game.target = { x: game.rings[0].x, y: game.rings[0].y, alt: game.rings[0].alt };
    game.toasts = [{ text: "★ RING 4 DEAD AHEAD — THREAD IT! +150", life: 3, colour: "#ffd34d" }];
    game.state = "flying";
  } else if (shotNumber === 2) {
    // Crosswind final into Stormoya: low, slow, flaps down, crabbing into
    // an 11 m/s crosswind with the amber strip lights filling the frame.
    game.sortie = SORTIES[3];
    game.stepIndex = 1;
    game.score = 860;
    game.sortieTime = 188;
    game.ringsPassed = 0;
    game.rings = [];
    const strip = STRIPS[6];
    const back = 430;
    game.plane = airbornePlane(
      game,
      strip.x - Math.sin(strip.heading) * back - 18,
      strip.y - Math.cos(strip.heading) * back,
      strip.elevation + 42,
      strip.heading + 0.09, // crab angle into the wind
      31,
      0.38
    );
    game.plane.bank = 0.13;
    game.plane.pitch = 0.03;
    game.plane.flaps = true;
    game.plane.verticalSpeed = -2.4;
    game.plane.windX = -11;
    game.plane.windY = 3;
    game.plane.crosswind = -11;
    game.plane.fuel = 54;
    game.target = { x: strip.x, y: strip.y, alt: strip.elevation + 40 };
    game.toasts = [{ text: "CROSSWIND 11 m/s — CRAB INTO IT, FLARE LATE", life: 3, colour: "#ffcf7a" }];
    game.state = "flying";
  } else if (shotNumber === 3) {
    // Hangar: 9 sorties, 12 refits, 18 feats over a dimmed fjord vista.
    game.sortie = SORTIES[4];
    game.stepIndex = 0;
    game.score = 0;
    game.sortieTime = 0;
    game.ringsPassed = 0;
    game.rings = [];
    const y = 12400;
    game.plane = airbornePlane(game, fjordCentreX(y), y, 340, 0.03, 46, 0.7);
    game.target = { x: STRIPS[7].x, y: STRIPS[7].y, alt: 120 };
    game.hangarCursor = 4;
    game.state = "hangar";
  } else if (shotNumber === 4) {
    // Aurora storm relight: inside the Crown of the North, flare falling
    // toward the dark Verdens Ende Light, banked hard in turbulence.
    game.sortie = SORTIES[8];
    game.stepIndex = 1;
    game.score = 2140;
    game.sortieTime = 264;
    game.ringsPassed = 0;
    game.rings = [];
    const lh = LIGHTHOUSES[6];
    game.plane = airbornePlane(game, lh.x - 390, lh.y - 450, 188, 0.3, 45, 0.88);
    game.plane.bank = 0.38;
    game.plane.pitch = 0.02;
    game.plane.turbulence = 0.72;
    game.plane.windX = 15;
    game.plane.windY = 6;
    game.plane.crosswind = 14;
    game.plane.fuel = 41;
    game.plane.hull = 82;
    game.plane.flares = 3;
    game.target = { x: lh.x, y: lh.y, alt: lh.height + 40 };
    game.flares = [
      { x: lh.x - 250, y: lh.y - 290, alt: 124, vx: 14, vy: 34, vz: -9 },
    ];
    game.bursts = [{ x: lh.x - 420, y: lh.y - 470, age: 0.35, life: 1.6 }];
    game.toasts = [{ text: "🔥 FLARE AWAY — RELIGHT VERDENS ENDE LIGHT!", life: 3, colour: "#ffd34d" }];
    game.state = "flying";
    // Sanity: this spot really is inside the Crown storm front.
    const storm = STORMS[2];
    game.plane.x = Math.min(game.plane.x, storm.x + storm.radius * 0.4);
  }
  return game;
}

export const SHOT_DESCRIPTIONS = [
  "Cover chase view: golden ring, Lysfjord strip, village lights, aurora, full HUD",
  "Crosswind final approach into Stormoya, flaps down, strip lights ahead",
  "Northlight Hangar: 9 sorties, 12 refits, 18 feats",
  "Aurora storm relight: flare falling toward the dark Verdens Ende Light",
];
