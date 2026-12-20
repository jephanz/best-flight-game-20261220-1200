// Flight model: throttle, pitch, bank, stall, wind, fuel, damage, landings.
// Deliberately forgiving arcade physics with honest consequences.
import { PHYSICS, WORLD, clamp, lerp, wrapAngle } from "./config.js";
import { terrainHeight, ambientWind, stormAt, nearestStrip, onStrip, stripLocalCoords } from "./world.js";

export function createAircraft(startStrip, effects) {
  return {
    x: startStrip.x - Math.sin(startStrip.heading) * (startStrip.length / 2 - 90),
    y: startStrip.y - Math.cos(startStrip.heading) * (startStrip.length / 2 - 90),
    alt: startStrip.elevation + 1.2,
    heading: startStrip.heading,
    pitch: 0, // rad, positive = nose up
    bank: 0, // rad, positive = right wing down
    speed: 0, // m/s airspeed
    verticalSpeed: 0, // m/s
    throttle: 0, // 0..1
    fuel: 100, // percent
    hull: 100, // percent
    flaps: false,
    skisDown: true,
    airborne: false,
    stalled: false,
    flares: effects.flareCapacity,
    groundSpeed: 0,
    windX: 0,
    windY: 0,
    crosswind: 0, // m/s across the nose, for the HUD
    turbulence: 0,
    shake: 0,
    propAngle: 0,
    distanceFlown: 0,
    maxAltitude: 0,
    maxSpeed: 0,
    crashed: false,
    crashReason: "",
    lastLanding: null, // {grade, sink, speed, stripName}
  };
}

export function stallSpeedFor(effects, flaps) {
  return PHYSICS.stallSpeed + effects.stallDelta - (flaps ? 3.5 : 0);
}

// One physics step. input: {throttleDelta, pitchCmd, rollCmd} each -1..1.
export function stepFlight(plane, input, dt, time, effects) {
  if (plane.crashed) return;
  const stallSpeed = stallSpeedFor(effects, plane.flaps);

  // --- controls -----------------------------------------------------------
  plane.throttle = clamp(
    plane.throttle + input.throttleDelta * PHYSICS.throttleRate * effects.throttleMul * dt,
    0,
    1
  );
  const pitchTarget = input.pitchCmd * 0.42;
  plane.pitch = lerp(plane.pitch, pitchTarget, clamp(dt * 3.2, 0, 1));
  const bankTarget = input.rollCmd * PHYSICS.maxBank;
  const rollAuthority = clamp(plane.speed / 30, 0.25, 1);
  plane.bank = lerp(plane.bank, bankTarget, clamp(dt * PHYSICS.rollRate * rollAuthority, 0, 1));

  // --- wind: ambient polar easterly plus storm fronts ---------------------
  const ambient = ambientWind(time, plane.x, plane.y);
  let windX = ambient.x;
  let windY = ambient.y;
  let turbulence = 0;
  const stormHit = stormAt(plane.x, plane.y);
  if (stormHit) {
    const { storm, strength } = stormHit;
    windX += Math.sin(storm.windDir) * storm.windSpeed * strength;
    windY += Math.cos(storm.windDir) * storm.windSpeed * strength;
    turbulence = storm.turbulence * strength * effects.turbulenceMul;
  }
  plane.windX = windX;
  plane.windY = windY;
  plane.turbulence = turbulence;
  // Crosswind across the nose (positive = pushing you right).
  plane.crosswind = windX * Math.cos(plane.heading) - windY * Math.sin(plane.heading);

  // --- airspeed: thrust vs drag, gravity along the flight path ------------
  const maxSpeed =
    PHYSICS.maxSpeed * effects.speedMul *
    (plane.flaps ? 1 - PHYSICS.flapDrag : 1) *
    (plane.skisDown ? 1 - PHYSICS.skiDrag * effects.skiDragMul : 1);
  const thrustTarget = plane.fuel > 0 ? plane.throttle * maxSpeed : 0;
  plane.speed = lerp(plane.speed, thrustTarget, clamp(dt * 0.45, 0, 1));
  plane.speed -= Math.sin(plane.pitch) * PHYSICS.gravity * dt * 1.15; // climb bleeds speed
  plane.speed = clamp(plane.speed, 0, maxSpeed * 1.18);

  // --- lift, stall, vertical speed ----------------------------------------
  const liftRatio = clamp(plane.speed / (stallSpeed * 1.55), 0, 1.25);
  plane.stalled = plane.airborne && plane.speed < stallSpeed;
  const ground = groundHeightAt(plane);
  const agl = plane.alt - ground;
  const groundEffect = agl < PHYSICS.groundEffectHeight && plane.airborne ? 1.12 : 1;
  const flapLift = plane.flaps ? 1 + effects.flapLift : 1;
  let climb =
    Math.sin(plane.pitch) * plane.speed * 0.92 * effects.climbMul * liftRatio * groundEffect;
  if (plane.stalled) climb -= PHYSICS.sinkWhenStalled * (1 - plane.speed / stallSpeed);
  if (liftRatio < 0.72 && plane.airborne) climb -= (0.72 - liftRatio) * 14;
  // Storm turbulence tosses the little ski-plane around.
  if (turbulence > 0 && plane.airborne) {
    climb += Math.sin(time * 7.3 + plane.x * 0.01) * turbulence * 6.5;
    plane.bank += Math.sin(time * 5.1 + plane.y * 0.008) * turbulence * dt * 1.4;
    plane.shake = Math.max(plane.shake, turbulence * 0.7);
  }
  if (plane.stalled) plane.shake = Math.max(plane.shake, 0.45);
  plane.shake = Math.max(0, plane.shake - dt * 1.6);
  plane.verticalSpeed = lerp(plane.verticalSpeed, climb, clamp(dt * 2.4, 0, 1));

  // --- heading from bank (coordinated turn) -------------------------------
  if (plane.airborne) {
    const turn = Math.sin(plane.bank) * PHYSICS.turnRatePerBank * clamp(plane.speed / PHYSICS.cruiseSpeed, 0.4, 1.3);
    plane.heading = wrapAngle(plane.heading + turn * dt);
  } else if (plane.speed > 4) {
    // Ski steering on the snow: gentle, and only with speed.
    plane.heading = wrapAngle(plane.heading + input.rollCmd * dt * 0.22);
  }

  // --- integrate position ---------------------------------------------------
  const vx = Math.sin(plane.heading) * plane.speed + windX * (plane.airborne ? 1 : 0.15);
  const vy = Math.cos(plane.heading) * plane.speed + windY * (plane.airborne ? 1 : 0.15);
  plane.groundSpeed = Math.hypot(vx, vy);
  plane.x += vx * dt;
  plane.y += vy * dt;
  plane.alt += plane.verticalSpeed * dt;
  plane.alt = Math.min(plane.alt, WORLD.ceiling);
  plane.distanceFlown += plane.groundSpeed * dt;
  plane.maxAltitude = Math.max(plane.maxAltitude, plane.alt);
  plane.maxSpeed = Math.max(plane.maxSpeed, plane.speed);
  plane.propAngle += dt * (4 + plane.throttle * 46 + plane.speed * 0.35);

  // --- fuel -----------------------------------------------------------------
  if (plane.throttle > 0.02) {
    const burn = (PHYSICS.idleFuelBurn + PHYSICS.fuelBurnPerSecond * plane.throttle) * effects.fuelMul;
    plane.fuel = clamp(plane.fuel - burn * dt, 0, 100);
  }

  // --- ground contact: takeoff, landing, or terrain strike ----------------
  handleGroundContact(plane, effects);
}

export function groundHeightAt(plane) {
  const { strip, distance } = nearestStrip(plane.x, plane.y);
  if (distance < strip.length && onStrip(strip, plane.x, plane.y, 60)) {
    return strip.elevation;
  }
  return terrainHeight(plane.x, plane.y);
}

function handleGroundContact(plane, effects) {
  const ground = groundHeightAt(plane);
  const gearHeight = 1.2;
  if (!plane.airborne) {
    plane.alt = ground + gearHeight;
    plane.verticalSpeed = Math.max(0, plane.verticalSpeed);
    const liftOffSpeed = stallSpeedFor(effects, plane.flaps) * 1.12;
    if (plane.speed > liftOffSpeed && plane.pitch > 0.04) {
      plane.airborne = true;
      plane.alt += 0.6;
      plane.justTookOff = true;
    }
    // Rolling off the strip into rough snow slows you hard.
    const { strip } = nearestStrip(plane.x, plane.y);
    if (!onStrip(strip, plane.x, plane.y, 10) && plane.speed > 16) {
      plane.speed = lerp(plane.speed, 10, 0.04);
      plane.shake = Math.max(plane.shake, 0.3);
    }
    return;
  }
  if (plane.alt <= ground + gearHeight) {
    plane.alt = ground + gearHeight;
    const { strip } = nearestStrip(plane.x, plane.y);
    const onRunway = onStrip(strip, plane.x, plane.y, 6);
    const sink = -plane.verticalSpeed; // positive = descending
    const alignment = Math.abs(wrapAngle(plane.heading - strip.heading));
    const aligned = alignment < 0.35 || Math.abs(alignment - Math.PI) < 0.35;
    plane.lastLanding = gradeLanding({ sink, speed: plane.speed, onRunway, aligned, strip, effects });
    plane.airborne = false;
    if (plane.lastLanding.grade === "crash") {
      plane.crashed = true;
      plane.crashReason = plane.lastLanding.reason;
      plane.hull = 0;
    } else {
      plane.hull = clamp(plane.hull - plane.lastLanding.damage, 0, 100);
      if (plane.hull <= 0) {
        plane.crashed = true;
        plane.crashReason = "The hull gave up. The fjord keeps the wreck.";
      }
    }
    plane.verticalSpeed = 0;
    plane.justLanded = true;
  }
}

// Landing judgement: sink rate, speed, runway, and alignment decide the grade.
export function gradeLanding({ sink, speed, onRunway, aligned, strip, effects }) {
  const tol = effects.landingTolerance;
  if (!onRunway) {
    if (sink > 7.5 * tol || speed > 58) {
      return { grade: "crash", damage: 100, stripName: strip.name, reason: "You hit rough terrain too fast. The skis folded." };
    }
    return { grade: "off-field", damage: 26 * effects.damageMul, stripName: strip.name, reason: "Off-field arrival in deep snow." };
  }
  if (!aligned && speed > 34) {
    return { grade: "crash", damage: 100, stripName: strip.name, reason: "Sideways across the strip at speed. Cartwheel." };
  }
  if (sink > 8.5 * tol) {
    return { grade: "crash", damage: 100, stripName: strip.name, reason: "You dropped it in from the sky. Gear collapsed." };
  }
  if (sink <= 1.1 * tol && speed <= 40) {
    return { grade: "greased", damage: 0, stripName: strip.name, reason: "Greased it. Passengers would applaud." };
  }
  if (sink <= 2.8 * tol) {
    return { grade: "firm", damage: 3 * effects.damageMul, stripName: strip.name, reason: "Firm but honest arrival." };
  }
  if (sink <= 5.2 * tol) {
    return { grade: "hard", damage: 16 * effects.damageMul, stripName: strip.name, reason: "Hard landing. The airframe felt that." };
  }
  return { grade: "hard", damage: 34 * effects.damageMul, stripName: strip.name, reason: "Very hard landing. Mechanics will glare." };
}

// Where a dropped flare lands: inherits aircraft velocity, falls with gravity,
// and drifts with the wind. Used to judge relights and supply drops.
export function simulateFlareDrop(plane, windX, windY) {
  let x = plane.x;
  let y = plane.y;
  let alt = plane.alt;
  let vx = Math.sin(plane.heading) * plane.speed * 0.82;
  let vy = Math.cos(plane.heading) * plane.speed * 0.82;
  let vz = plane.verticalSpeed;
  const dt = 0.08;
  let guard = 0;
  while (alt > 0 && guard++ < 400) {
    vz -= PHYSICS.gravity * dt * 0.72; // flare has a little parachute drag
    vx = lerp(vx, windX, dt * 0.5);
    vy = lerp(vy, windY, dt * 0.5);
    x += vx * dt;
    y += vy * dt;
    alt += vz * dt;
  }
  return { x, y };
}
