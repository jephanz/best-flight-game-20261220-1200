// NORTHLIGHT RESCUE — game loop and state: title demo, sorties, hangar,
// objectives, scoring, feats, and career persistence.
import { clamp, formatDistance } from "./config.js";
import { STRIPS, LIGHTHOUSES, STORMS, fjordCentreX, stormAt } from "./world.js";
import {
  SORTIES, REFITS, sortieById, stepTarget, makeRingsForSortie, refitEffects,
  loadCareer, saveCareer, evaluateFeats,
} from "./missions.js";
import { createAircraft, stepFlight, simulateFlareDrop } from "./flight.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { renderScene } from "./render.js";
import { drawHud, drawTitleOverlay, drawPauseOverlay, drawEndOverlay, drawHangar } from "./hud.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let width = 1280;
let height = 720;
function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
}
window.addEventListener("resize", resize);
resize();

const audio = createAudio();
const career = loadCareer();
const game = {
  state: "title", // title | flying | hangar | paused | ended
  time: 0,
  plane: null,
  sortie: SORTIES[0],
  stepIndex: 0,
  rings: [],
  ringsPassed: 0,
  ringCombo: 0,
  score: 0,
  sortieTime: 0,
  target: null,
  flares: [],
  bursts: [],
  toasts: [],
  career,
  effects: refitEffects(career.ownedRefits),
  hangarCursor: 0,
  endState: null,
  shotMode: 0,
  flareCooldown: 0,
  stallBeepTimer: 0,
  stormsSeenThisSortie: new Set(),
  demoHeading: 0,
};

function toast(text, colour) {
  game.toasts.push({ text, life: 3.4, colour });
  if (game.toasts.length > 3) game.toasts.shift();
}

function refreshTarget() {
  const step = game.sortie.steps[game.stepIndex];
  game.target = step ? stepTarget(step, game.rings) : null;
}

function startSortie(sortieId, airborneDemo = false) {
  game.sortie = sortieById(sortieId);
  game.stepIndex = 0;
  game.score = 0;
  game.sortieTime = 0;
  game.ringsPassed = 0;
  game.ringCombo = 0;
  game.rings = makeRingsForSortie(game.sortie);
  game.flares = [];
  game.bursts = [];
  game.endState = null;
  game.stormsSeenThisSortie = new Set();
  game.effects = refitEffects(career.ownedRefits);
  const startStrip = STRIPS[game.sortie.startStrip];
  game.plane = createAircraft(startStrip, game.effects);
  if (airborneDemo) {
    // Title demo: already flying up the fjord so the first frame is alive.
    const y = 4700;
    game.plane.x = fjordCentreX(y) - 80;
    game.plane.y = y;
    game.plane.alt = 300;
    game.plane.heading = 0.05;
    game.plane.speed = 48;
    game.plane.throttle = 0.82;
    game.plane.airborne = true;
    game.sortie = SORTIES[2];
    game.rings = makeRingsForSortie(game.sortie).map((ring, i) => ({
      ...ring,
      x: fjordCentreX(5450 + i * 900) + (i % 2 === 0 ? -30 : 200),
      y: 5450 + i * 900,
      alt: 305 + i * 30,
    }));
    game.score = 900;
    game.ringsPassed = 2;
  }
  refreshTarget();
  if (!airborneDemo) {
    toast("SORTIE " + (game.sortie.id + 1) + ": " + game.sortie.name + " — " + game.sortie.brief, "#ffcf7a");
  }
}

function awardFeats() {
  career.stats.refitsOwned = career.ownedRefits.length;
  career.stats.lightsLit = career.lightsLit.length;
  career.stats.sortiesDone = career.completedSorties.length;
  career.stats.peakSalvage = Math.max(career.stats.peakSalvage, career.salvage);
  const unlocked = evaluateFeats(career);
  for (const name of unlocked) {
    toast("★ FEAT UNLOCKED: " + name, "#7dffb0");
    audio.featUnlock();
  }
  if (unlocked.length) saveCareer(career);
}

function advanceStep(points, message) {
  game.score += Math.round(points * game.effects.scoreMul);
  if (message) toast(message, "#7dffb0");
  game.stepIndex += 1;
  refreshTarget();
  if (game.stepIndex >= game.sortie.steps.length) completeSortie();
}

function completeSortie() {
  const timeBonus = Math.max(0, Math.round((game.sortie.parSeconds - game.sortieTime) * 2));
  const hullBonus = Math.round(game.plane.hull * 2);
  game.score += Math.round((timeBonus + hullBonus) * game.effects.scoreMul);
  const salvageEarned = game.sortie.reward + Math.floor(game.score / 25);
  career.salvage += salvageEarned;
  if (!career.completedSorties.includes(game.sortie.id)) {
    career.completedSorties.push(game.sortie.id);
  }
  const prevBest = career.bestScores[game.sortie.id] || 0;
  career.bestScores[game.sortie.id] = Math.max(prevBest, Math.round(game.score));
  if (game.rings.length && game.ringsPassed === game.rings.length) {
    career.stats.perfectSlaloms += 1;
  }
  game.state = "ended";
  game.endState = "complete";
  toast("🏆 +" + salvageEarned + " salvage (time +" + timeBonus + ", hull +" + hullBonus + ")", "#ffd34d");
  audio.relightFanfare();
  awardFeats();
  saveCareer(career);
}

function crashSortie() {
  game.state = "ended";
  game.endState = "crashed";
  audio.crash();
  saveCareer(career);
}

// --- objective checks -------------------------------------------------------
function checkObjectives(dt) {
  const step = game.sortie.steps[game.stepIndex];
  if (!step || game.state !== "flying") return;
  const plane = game.plane;
  if (step.kind === "beacon") {
    if (Math.hypot(plane.x - step.x, plane.y - step.y) < 750) {
      advanceStep(180, "✓ Through the storm front! +180");
      audio.ringChime(3);
    }
  }
  if (step.kind === "rings") {
    checkRings();
    const remaining = game.rings.some((r) => !r.passed && !r.missed);
    if (!remaining) {
      const perfect = game.ringsPassed === game.rings.length;
      advanceStep(perfect ? 400 : 120,
        perfect ? "✓ PERFECT SLALOM! +400" : "✓ Slalom done: " + game.ringsPassed + "/" + game.rings.length + " rings");
    }
  }
  // Storm feat tracking, whichever step we are on.
  const hit = stormAt(plane.x, plane.y);
  if (hit && !game.stormsSeenThisSortie.has(hit.storm.id)) {
    game.stormsSeenThisSortie.add(hit.storm.id);
    career.stats.stormsEntered = Math.min(3, career.stats.stormsEntered + 1);
    toast("🌀 Inside " + hit.storm.name + " — crosswind " + hit.storm.windSpeed + " m/s!", "#c9a6ff");
    awardFeats();
  }
  career.stats.maxAltitude = Math.max(career.stats.maxAltitude, Math.round(plane.alt));
  career.stats.maxSpeed = Math.max(career.stats.maxSpeed, Math.round(plane.speed));
  void dt;
}

function checkRings() {
  const plane = game.plane;
  for (const ring of game.rings) {
    if (ring.passed || ring.missed) continue;
    const dy = plane.y - ring.y;
    const radial = Math.hypot(plane.x - ring.x, plane.alt - ring.alt);
    if (Math.abs(dy) < 26 && radial < ring.radius) {
      ring.passed = true;
      game.ringsPassed += 1;
      game.ringCombo += 1;
      career.stats.bestRingsInSortie = Math.max(career.stats.bestRingsInSortie, game.ringsPassed);
      const points = 150 + (game.ringCombo - 1) * 25;
      game.score += Math.round(points * game.effects.scoreMul);
      toast("◎ RING " + (ring.id + 1) + " THREADED! +" + points, "#ffd34d");
      audio.ringChime(game.ringCombo);
      refreshTarget();
      awardFeats();
    } else if (dy > 90) {
      ring.missed = true;
      game.ringCombo = 0;
      toast("◎ Ring " + (ring.id + 1) + " missed — keep flying!", "#ff9d8a");
      refreshTarget();
    }
    break; // rings are threaded in order
  }
}

function onLanded() {
  const plane = game.plane;
  const landing = plane.lastLanding;
  if (!landing) return;
  if (!plane.skisDown && landing.grade !== "crash") {
    plane.hull = clamp(plane.hull - 18, 0, 100);
    toast("⚠ Landed with skis UP — belly scrape! (G lowers skis)", "#ff6b5e");
  }
  const hardness = landing.grade === "greased" ? 0.1 : landing.grade === "firm" ? 0.4 : 0.85;
  audio.landingThud(hardness);
  if (landing.grade === "greased") career.stats.greasedLandings += 1;
  if (landing.grade === "hard") career.stats.hardLandings += 1;
  if (plane.crashed) {
    crashSortie();
    return;
  }
  toast("🛬 " + landing.grade.toUpperCase() + " landing at " + landing.stripName + " — " + landing.reason,
    landing.grade === "greased" ? "#7dffb0" : "#ffcf7a");
  const gradeBonus = { greased: 350, firm: 200, hard: 60, "off-field": 20 }[landing.grade] || 0;
  const step = game.sortie.steps[game.stepIndex];
  if (step && (step.kind === "land" || step.kind === "home")) {
    const wanted = step.kind === "home" ? STRIPS[0] : STRIPS[step.strip];
    if (landing.stripName === wanted.name && landing.grade !== "off-field") {
      advanceStep(gradeBonus, "✓ " + wanted.name + " reached! +" + gradeBonus);
      awardFeats();
      return;
    }
    toast("That is " + landing.stripName + " — objective is " + wanted.name + ". Take off again!", "#ffcf7a");
  } else if (gradeBonus > 0) {
    game.score += Math.round(gradeBonus * 0.4 * game.effects.scoreMul);
  }
  awardFeats();
  saveCareer(career);
}

// --- flares: relights and supply drops --------------------------------------
function dropFlare() {
  const plane = game.plane;
  if (game.state !== "flying" || game.flareCooldown > 0) return;
  if (!plane.airborne) {
    toast("Take off first — flares drop from the air!", "#ffcf7a");
    return;
  }
  if (plane.flares <= 0) {
    toast("Out of flares! Land and press R, or buy the Flare Rack.", "#ff6b5e");
    return;
  }
  plane.flares -= 1;
  game.flareCooldown = 0.7;
  game.flares.push({
    x: plane.x,
    y: plane.y,
    alt: plane.alt - 2,
    vx: Math.sin(plane.heading) * plane.speed * 0.82,
    vy: Math.cos(plane.heading) * plane.speed * 0.82,
    vz: plane.verticalSpeed,
  });
  audio.flarePop();
  toast("🔥 Flare away! (" + plane.flares + " left)", "#ffd9a0");
}

function updateFlares(dt) {
  const remaining = [];
  for (const flare of game.flares) {
    flare.vz -= 9.81 * dt * 0.72;
    flare.vx += (game.plane.windX - flare.vx) * dt * 0.5;
    flare.vy += (game.plane.windY - flare.vy) * dt * 0.5;
    flare.x += flare.vx * dt;
    flare.y += flare.vy * dt;
    flare.alt += flare.vz * dt;
    if (flare.alt <= 2) {
      game.bursts.push({ x: flare.x, y: flare.y, age: 0, life: 1.8 });
      judgeFlareImpact(flare.x, flare.y);
    } else {
      remaining.push(flare);
    }
  }
  game.flares = remaining;
  for (const burst of game.bursts) burst.age += dt;
  game.bursts = game.bursts.filter((b) => b.age < b.life);
}

function judgeFlareImpact(x, y) {
  const step = game.sortie.steps[game.stepIndex];
  // Any dark lighthouse within reach of the burst relights, step or not.
  for (const lh of LIGHTHOUSES) {
    if (career.lightsLit.includes(lh.id)) continue;
    if (Math.hypot(x - lh.x, y - lh.y) < 300) {
      career.lightsLit.push(lh.id);
      toast("🗼 " + lh.name + " RELIT! The beam sweeps the fjord again.", "#fff3b0");
      audio.relightFanfare();
      if (step && step.kind === "relight" && step.lighthouse === lh.id) {
        advanceStep(320, "✓ Lighthouse relit! +320");
      } else {
        game.score += Math.round(320 * game.effects.scoreMul);
      }
      awardFeats();
      saveCareer(career);
      return;
    }
  }
  if (step && step.kind === "drop") {
    const village = STRIPS[step.strip];
    const dist = Math.hypot(x - village.x, y - village.y);
    if (dist < 380) {
      career.stats.drops += 1;
      advanceStep(240, "✓ Supplies delivered to " + village.name + "! +240");
      audio.ringChime(5);
      awardFeats();
      saveCareer(career);
      return;
    }
    toast("Drop landed " + formatDistance(dist) + " from " + village.name + " — aim closer, lower, slower.", "#ffcf7a");
    return;
  }
  if (step && step.kind === "relight") {
    const lh = LIGHTHOUSES[step.lighthouse];
    const dist = Math.hypot(x - lh.x, y - lh.y);
    toast("Flare burst " + formatDistance(dist) + " from " + lh.name + " — drop low and close!", "#ffcf7a");
  }
}

// --- input wiring -------------------------------------------------------------
function beginFlyingFromTitle() {
  if (game.state !== "title") return;
  game.state = "flying";
  startSortie(0);
  toast("W throttle up · ↓ rotate · follow the amber diamond!", "#7dffb0");
}

const input = createInput(canvas, {
  onAnyInput() {
    audio.ensureStarted();
    if (game.state === "title" && !game.shotMode) beginFlyingFromTitle();
  },
  onFlare() {
    dropFlare();
  },
  onFlaps() {
    if (game.state === "flying") {
      game.plane.flaps = !game.plane.flaps;
      toast("Flaps " + (game.plane.flaps ? "DOWN — slower, floatier" : "UP — clean wing"), "#cfe4ff");
      audio.click();
    }
  },
  onSkis() {
    if (game.state === "flying") {
      game.plane.skisDown = !game.plane.skisDown;
      toast("Skis " + (game.plane.skisDown ? "DOWN for landing" : "UP — less drag"), "#cfe4ff");
      audio.click();
    }
  },
  onHangar() {
    if (game.shotMode) return;
    if (game.state === "hangar") game.state = "flying";
    else if (game.state === "flying" || game.state === "ended" || game.state === "paused") {
      game.state = "hangar";
      audio.click();
    }
  },
  onPause() {
    if (game.state === "flying") game.state = "paused";
    else if (game.state === "paused") game.state = "flying";
  },
  onRestart() {
    if (game.shotMode) return;
    if (game.state === "flying" || game.state === "ended" || game.state === "paused") {
      game.state = "flying";
      startSortie(game.sortie.id);
    }
  },
  onMute() {
    const muted = audio.toggleMute();
    toast(muted ? "🔇 Audio muted (M to unmute)" : "🔊 Audio on", "#cfe4ff");
  },
  onConfirm() {
    if (game.state === "hangar") {
      game.state = "flying";
      startSortie(game.hangarCursor);
    }
  },
  onEscape() {
    if (game.state === "hangar") game.state = "flying";
    else if (game.state === "paused") game.state = "flying";
  },
  onDigit(digit) {
    if (game.state === "hangar" && digit >= 1 && digit <= 9) {
      game.hangarCursor = digit - 1;
      game.state = "flying";
      startSortie(digit - 1);
      audio.click();
    }
  },
});

// Hangar refit purchases by click; sortie rows too.
canvas.addEventListener("click", (event) => {
  if (game.state !== "hangar" || game.shotMode) return;
  const rect = canvas.getBoundingClientRect();
  const mx = event.clientX - rect.left;
  const my = event.clientY - rect.top;
  for (const refit of REFITS) {
    const hit = refit._hit;
    if (!hit) continue;
    if (mx >= hit.x && mx <= hit.x + hit.w && my >= hit.y && my <= hit.y + hit.h) {
      buyRefit(refit);
      return;
    }
  }
  SORTIES.forEach((sortie, i) => {
    const y = 118 + i * 44;
    if (mx >= 48 && mx <= 584 && my >= y && my <= y + 40) {
      game.hangarCursor = i;
      game.state = "flying";
      startSortie(i);
    }
  });
});

function buyRefit(refit) {
  if (career.ownedRefits.includes(refit.id)) {
    toast(refit.name + " already fitted.", "#cfe4ff");
    return;
  }
  if (career.salvage < refit.cost) {
    toast("Need " + refit.cost + " salvage for " + refit.name + " — fly more sorties!", "#ff6b5e");
    return;
  }
  career.salvage -= refit.cost;
  career.ownedRefits.push(refit.id);
  game.effects = refitEffects(career.ownedRefits);
  toast("🛠 Fitted: " + refit.name + " (−" + refit.cost + " salvage)", "#7dffb0");
  audio.relightFanfare();
  awardFeats();
  saveCareer(career);
}

// --- main loop ----------------------------------------------------------------
startSortie(0, true);
const shotParam = new URLSearchParams(window.location.search).get("shot");
if (shotParam) applyShot(game, clamp(parseInt(shotParam, 10) || 1, 1, 4));

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (game.shotMode) dt = 0; // frozen deterministic frame for screenshots

  if (game.state === "title" && !game.shotMode) {
    // Autopilot demo: gentle S-turns up the fjord behind the title.
    game.time += dt;
    const demo = { throttleDelta: 0, pitchCmd: Math.sin(game.time * 0.4) * 0.24, rollCmd: Math.sin(game.time * 0.31) * 0.55 };
    game.plane.throttle = 0.82;
    stepFlight(game.plane, demo, dt, game.time, game.effects);
    if (game.plane.y > 8200) startSortie(0, true);
    updateFlares(dt);
  } else if (game.state === "flying" && !game.shotMode) {
    game.time += dt;
    game.sortieTime += dt;
    game.flareCooldown = Math.max(0, game.flareCooldown - dt);
    input.poll();
    const wasAirborne = game.plane.airborne;
    stepFlight(game.plane, input, dt, game.time, game.effects);
    if (!wasAirborne && game.plane.airborne && game.plane.justTookOff) {
      career.stats.takeoffs += 1;
      toast("🛫 Airborne! Follow the amber diamond.", "#7dffb0");
      awardFeats();
    }
    game.plane.justTookOff = false;
    if (wasAirborne && !game.plane.airborne && game.plane.justLanded) onLanded();
    game.plane.justLanded = false;
    if (game.plane.crashed && game.state === "flying") crashSortie();
    checkObjectives(dt);
    updateFlares(dt);
    if (game.plane.stalled) {
      game.stallBeepTimer -= dt;
      if (game.stallBeepTimer <= 0) {
        audio.stallWarning();
        game.stallBeepTimer = 0.65;
      }
    }
    audio.update(game.plane, Boolean(stormAt(game.plane.x, game.plane.y)));
  } else if (!game.shotMode) {
    game.time += dt * 0.25; // aurora keeps breathing behind panels
    for (const burst of game.bursts) burst.age += dt;
  }

  for (const toastItem of game.toasts) toastItem.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  renderScene(ctx, game, width, height);
  if (game.state === "hangar") {
    drawHangar(ctx, game, width, height);
  } else {
    drawHud(ctx, game, width, height);
    if (game.state === "title") drawTitleOverlay(ctx, game, width, height);
    if (game.state === "paused") drawPauseOverlay(ctx, width, height);
    if (game.state === "ended") drawEndOverlay(ctx, game, width, height);
  }
}
requestAnimationFrame(frame);

// Keep the flare-drop predictor honest: exported for tests/tools.
export { simulateFlareDrop };
