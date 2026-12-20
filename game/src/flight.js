// flight.js — throttle / pitch / roll / yaw model, stall, wind drift, landing and crash.
import { PHYSICS, clamp, wrapAngle } from './config.js';
import { terrainHeightAt, windAt, stormIntensity, nearestStrip } from './world.js';

export const stallSpeedFor = (plane, mods) =>
  (plane.flaps ? PHYSICS.stallSpeedFlaps : PHYSICS.stallSpeed) + mods.stallBonus;

// Advance the aircraft one step. Returns events: 'stall' | 'landed' | 'crashed' | 'scrape'.
export function stepFlight(state, input, dt) {
  const p = state.plane, mods = state.mods, events = [];
  if (p.grounded) { // rolling on skis: steer with yaw, lift off with pitch + speed
    p.speed = clamp(p.speed + (p.throttle * 26 - 6 - p.speed * 0.02) * dt, 0, 220);
    p.heading += input.yaw * 0.5 * dt;
    p.roll = clamp(p.roll + (-p.roll) * 4 * dt, -0.2, 0.2);
    p.pitch = clamp(p.pitch + input.pitch * 0.8 * dt, -0.1, 0.3);
    if (p.speed > stallSpeedFor(p, mods) + 14 && p.pitch > 0.06) {
      p.grounded = false; p.vs = 3.5; events.push('liftoff');
    }
    moveOnGround(state, dt);
    burnFuel(state, dt);
    return events;
  }

  // Controls: roll banks the wing, bank turns the nose, pitch trades speed for climb.
  const agility = mods.agility;
  p.roll = clamp(p.roll + input.roll * 1.9 * agility * dt - p.roll * 0.55 * dt, -PHYSICS.maxRoll, PHYSICS.maxRoll);
  p.pitch = clamp(p.pitch + input.pitch * 0.85 * agility * dt - p.pitch * 0.35 * dt, -PHYSICS.maxPitch, PHYSICS.maxPitch);
  p.heading = wrapAngle(p.heading + (Math.tan(p.roll) * 0.42 + input.yaw * 0.22) * dt * clamp(p.speed / 150, 0.4, 1.3));
  p.throttle = clamp(p.throttle + input.throttle * 0.55 * dt, 0, 1);

  // Energy: thrust pushes, drag and climb bleed, dive pays back.
  const stormDrag = mods.deice ? 1 : 1 - stormIntensity(p.x, p.y) * 0.16;
  const target = (34 + p.throttle * (mods.topSpeed - 34)) * stormDrag;
  p.speed += (target - p.speed) * 0.35 * dt - p.pitch * 46 * dt;
  if (p.brake) p.speed -= 34 * mods.brake * dt;
  p.speed = clamp(p.speed, 28, mods.topSpeed + 30);

  // Lift and stall: below stall speed the nose drops and sink builds fast.
  const stall = stallSpeedFor(p, mods);
  p.stall = p.speed < stall;
  if (p.stall) { p.pitch = clamp(p.pitch - 0.5 * dt, -0.4, 0.4); events.push('stall'); }
  const liftMargin = clamp((p.speed - stall) / 90, -0.6, 1);
  p.vs = p.pitch * p.speed * 0.16 + liftMargin * 2.2 - (p.stall ? PHYSICS.gravitySink * mods.sink : 0);
  p.vs = clamp(p.vs, -26, 20);

  // Wind drift: the whole air mass moves, crosswinds push the track sideways.
  const wind = windAt(p.x, p.y, state.t, state.sortie.windDir, state.sortie.wind);
  state.windNow = wind;
  const airspeedMs = p.speed / 3.6;
  p.x += (Math.sin(p.heading) * airspeedMs + wind.wx) * dt;
  p.y += (Math.cos(p.heading) * airspeedMs + wind.wy) * dt;
  p.alt += p.vs * dt;
  p.x = clamp(p.x, 300, 25700); p.y = clamp(p.y, 300, 25700);
  p.alt = Math.min(p.alt, 2400);
  burnFuel(state, dt);

  // Storm hull wear and slow-flight feat tracking.
  const si = stormIntensity(p.x, p.y);
  if (si > 0.05) {
    state.stats.stormSeconds += dt;
    p.hull = clamp(p.hull - si * 1.5 * mods.damage * dt, 0, 100);
    if (p.hull <= 0) events.push('crashed');
  }
  if (p.speed > stall && p.speed < stall + 12) state.stats.slowSeconds += dt;

  // Ground contact: gentle + aligned + on a strip = landing; anything else hurts.
  const ground = terrainHeightAt(p.x, p.y);
  if (p.alt <= ground + 2) {
    p.alt = ground + 2;
    const strip = nearestStrip(p.x, p.y);
    const onStrip = Math.hypot(p.x - strip.x, p.y - strip.y) < strip.length * 0.62;
    const align = Math.abs(wrapAngle(p.heading - strip.heading));
    const gentle = p.vs > -3.2 && p.speed < 150 && Math.abs(p.roll) < 0.35;
    if (onStrip && gentle && align < 0.55) {
      p.grounded = true; p.vs = 0;
      state.stats.landings++;
      state.stats.bestTouchdown = state.stats.bestTouchdown === 0
        ? Math.abs(p.vs) + 0.4 : Math.min(state.stats.bestTouchdown, Math.abs(p.vs) + 0.4);
      if (!state.stats.stripsVisited.includes(strip.id)) state.stats.stripsVisited.push(strip.id);
      const cross = Math.abs(Math.sin(wrapAngle(wind.dir - strip.heading))) * wind.speed;
      state.stats.crosswindLanding = Math.max(state.stats.crosswindLanding, cross);
      if (p.fuel < 8) state.stats.lowFuelLanding = true;
      events.push('landed');
    } else if (p.vs > -6 && p.speed < 130 && Math.abs(p.roll) < 0.5) {
      p.hull = clamp(p.hull - 14 * mods.damage * mods.landingSoft, 0, 100);
      p.alt = ground + 26; p.vs = 2; p.speed *= 0.82;
      events.push(p.hull <= 0 ? 'crashed' : 'scrape');
    } else {
      p.hull = 0; events.push('crashed');
    }
  }
  return events;
}

function moveOnGround(state, dt) {
  const p = state.plane, ms = p.speed / 3.6;
  p.x += Math.sin(p.heading) * ms * dt;
  p.y += Math.cos(p.heading) * ms * dt;
  p.alt = terrainHeightAt(p.x, p.y) + 2;
  p.vs = 0;
}

function burnFuel(state, dt) {
  const p = state.plane;
  if (p.fuel > 0) p.fuel = clamp(p.fuel - PHYSICS.fuelBurnPerSec * (0.25 + p.throttle) * state.mods.fuelBurn * dt, 0, 100);
  if (p.fuel <= 0) p.throttle = Math.min(p.throttle, 0.08); // dead engine: glide home
}
