// main.js — NORTHLIGHT RESCUE II game loop, sortie flow, hangar clicks, win/crash states.
// 12 sorties, 18 fjord strips, 5 aurora storms, 16 refits, 24 feats. Starts airborne.
import { PHYSICS, VIEW_W, VIEW_H, clamp, dist2d, bearingTo } from './config.js';
import { stripById, nearestStrip, stormAt } from './world.js';
import { createAircraft } from './aircraft.js';
import { stepFlight } from './flight.js';
import { SORTIES, sortieById, buildObjectives, currentObjective } from './missions.js';
import { REFITS, refitModifiers, buyRefit } from './refits.js';
import { checkFeats } from './feats.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { drawHud, drawHangar, HANGAR } from './hud.js';
import { applyShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = createAudio();

function freshStats() {
  return { rings: 0, landings: 0, drops: 0, photos: 0, flares: 0, rescues: 0,
    sortiesDone: 0, stormSorties: 0, stormSeconds: 0, slowSeconds: 0,
    bestTouchdown: 0, crosswindLanding: 0, medevacHull: 0, lowFuelLanding: false,
    crownDone: false, stripsVisited: [] };
}

const state = {
  t: 0, mode: 'fly', shot: 0, paused: false,
  plane: null, sortie: SORTIES[0], objectives: [], objIndex: 0,
  salvage: 120, owned: [], feats: [], completed: [], mods: refitModifiers([]),
  stats: freshStats(), message: null, messageUntil: 0, banner: null, bannerUntil: 0,
  windNow: null, stormName: null, flareGlow: 0, auroraBoost: false,
  lighthouseLit: false, hangarTab: 0, hangarSel: 0,
};

function say(message, seconds = 4) {
  state.message = message;
  state.messageUntil = state.t + seconds;
  statusEl.textContent = message;
}
function banner(title, sub, seconds = 3) {
  state.banner = { title, sub };
  state.bannerUntil = state.t + seconds;
}

// Start (or restart) a sortie airborne, already moving, aimed at the first objective.
function startSortie(id) {
  state.sortie = sortieById(id);
  state.objectives = buildObjectives(state.sortie);
  state.objIndex = 0;
  const from = stripById(state.sortie.from);
  state.plane = createAircraft(from);
  const first = currentObjective(state);
  state.plane.x = from.x; state.plane.y = from.y;
  state.plane.alt = from.elev + 330;
  state.plane.heading = bearingTo(from.x, from.y, first.x, first.y);
  state.plane.fuel = 100; state.plane.hull = 100;
  state.mode = 'fly'; state.paused = false;
  state.lighthouseLit = state.sortie.kind !== 'flare' && state.sortie.kind !== 'crown';
  state.auroraBoost = state.sortie.kind === 'chase' || state.sortie.kind === 'crown';
  banner(`SORTIE ${state.sortie.id}/12 — ${state.sortie.name.toUpperCase()}`, state.sortie.brief, 3.2);
  say(state.sortie.brief, 6);
}

function advanceObjective(note) {
  const obj = currentObjective(state);
  if (obj) obj.done = true;
  state.objIndex++;
  audio.chime(true);
  const next = currentObjective(state);
  say(next ? `${note} Next: ${next.label}.` : note, 5);
  unlockFeats();
}
function unlockFeats() {
  const fresh = checkFeats(state);
  if (fresh.length) say(`★ Feat unlocked: ${fresh.join(', ')} (${state.feats.length}/24)`, 5);
}

function completeSortie() {
  const s = state.sortie;
  let pay = Math.round(s.reward * state.mods.pay);
  if (s.kind === 'medevac') {
    state.stats.medevacHull = Math.max(state.stats.medevacHull, state.plane.hull);
    if (state.mods.medbay) pay = Math.round(pay * 1.5);
  }
  if (s.kind === 'pickup') state.stats.rescues++;
  if (s.storm) state.stats.stormSorties++;
  if (s.kind === 'crown') state.stats.crownDone = true;
  state.salvage += pay;
  if (!state.completed.includes(s.id)) state.completed.push(s.id);
  state.stats.sortiesDone = state.completed.length;
  state.mode = 'done';
  banner('SORTIE COMPLETE ✓', `${s.name} — +${pay} salvage (bank ${state.salvage}). ENTER: next sortie · H: hangar`, 999);
  audio.chime(true);
  unlockFeats();
}

function crash(reason) {
  state.mode = 'crashed';
  banner('DOWN IN THE FJORD', `${reason} ENTER / R: refly this sortie · H: hangar`, 999);
  audio.chime(false);
}

// SPACE: flare, cargo drop, mail, photo or repair kit, judged by distance + altitude.
function doAction() {
  if (state.mode !== 'fly') return;
  const obj = currentObjective(state), p = state.plane;
  if (!obj || obj.type !== 'action') { say('Nothing to drop here — follow the gold objective.'); return; }
  const d = dist2d(p.x, p.y, obj.x, obj.y);
  const altOk = Math.abs(p.alt - obj.alt) < (state.mods.camera && state.sortie.kind === 'photo' ? 520 : 340);
  if (d > PHYSICS.actionRadius * state.mods.actionRadius || !altOk) {
    say(`${obj.label}: ${Math.round(d)} m away${altOk ? '' : ', wrong altitude'} — get closer, then SPACE.`);
    audio.chime(false);
    return;
  }
  if (/Flare/.test(obj.label)) {
    state.stats.flares++; state.flareGlow = 1; state.lighthouseLit = true;
    advanceObjective('Flare away — the lighthouse burns again!');
  } else if (/Photograph/.test(obj.label)) {
    state.stats.photos++;
    advanceObjective('Ice shelf photographed, cracks mapped.');
  } else {
    state.stats.drops++;
    advanceObjective('Drop landed dead centre on the pad.');
  }
}

function checkObjectives(events) {
  const obj = currentObjective(state), p = state.plane;
  if (!obj || state.mode !== 'fly') return;
  const d = dist2d(p.x, p.y, obj.x, obj.y);
  if (obj.type === 'ring' && d < PHYSICS.ringRadius && Math.abs(p.alt - obj.alt) < 150) {
    state.stats.rings++;
    advanceObjective(`Ring threaded! (${state.stats.rings} total)`);
  } else if (obj.type === 'pickup' && p.grounded && d < 560) {
    state.stats.rescues += state.sortie.kind === 'pickup' ? 0 : 0; // counted on completion
    advanceObjective(state.sortie.kind === 'medevac'
      ? 'Patient aboard — gentle flying now. Throttle up, pitch to lift off.'
      : 'Crew aboard! Throttle up, pitch up at speed to lift off.');
  } else if (obj.type === 'land' && p.grounded && d < 760) {
    obj.done = true; state.objIndex++;
    completeSortie();
  }
  if (events.includes('landed') && state.mode === 'fly') {
    const strip = nearestStrip(p.x, p.y);
    if (currentObjective(state)?.type !== 'land')
      say(`Down safe at ${strip.name}. Refuelled on the roll — throttle up and pitch to lift off.`, 5);
    p.fuel = Math.min(100, p.fuel + 34); // strip crews top the tank on any landing
    unlockFeats();
  }
}

function update(dt) {
  if (state.paused) return;
  state.t += dt;
  if (state.message && state.t > state.messageUntil) state.message = null;
  if (state.banner && state.t > state.bannerUntil) state.banner = null;
  state.flareGlow = Math.max(0, state.flareGlow - dt * 0.35);
  if (state.mode !== 'fly') return;
  const p = state.plane;
  p.brake = input.brakeHeld();
  const events = stepFlight(state, input.read(), dt);
  const storm = stormAt(p.x, p.y);
  state.stormName = storm ? storm.name : null;
  if (events.includes('crashed')) crash(p.hull <= 0 && storm ? 'The storm tore the hull apart.' : 'Too fast, too steep, or off the strip.');
  else if (events.includes('scrape')) { say('Scraped the ice! Hull damaged — climb away and try again.'); audio.chime(false); }
  else if (events.includes('liftoff')) say('Airborne! Gear clear, climb on course.');
  checkObjectives(events);
  if (Math.floor(state.t * 2) !== Math.floor((state.t - dt) * 2)) unlockFeats();
  audio.update(p, storm ? 0.7 : 0);
}

function hangarClick(x, y) {
  for (let i = 0; i < 4; i++) {
    const tx = HANGAR.x + 28 + i * 262;
    if (x >= tx && x <= tx + 246 && y >= HANGAR.tabY - 30 && y <= HANGAR.tabY + 10) { state.hangarTab = i; return; }
  }
  if (state.hangarTab === 0) {
    SORTIES.forEach((s, i) => {
      const col = i < 6 ? 0 : 1, row = i % 6;
      const rx = HANGAR.x + 28 + col * 538, ry = HANGAR.rowY + row * 66;
      if (x >= rx && x <= rx + 518 && y >= ry && y <= ry + 58) startSortie(s.id);
    });
  } else if (state.hangarTab === 1) {
    REFITS.forEach((r, i) => {
      const col = i < 8 ? 0 : 1, row = i % 8;
      const rx = HANGAR.x + 28 + col * 538, ry = HANGAR.rowY + row * 52;
      if (x >= rx && x <= rx + 518 && y >= ry && y <= ry + 45) { say(buyRefit(state, r.id)); unlockFeats(); }
    });
  }
}

function onAction(action, arg) {
  if (action === 'click') {
    const rect = canvas.getBoundingClientRect();
    const x = (arg.clientX - rect.left) / rect.width * VIEW_W;
    const y = (arg.clientY - rect.top) / rect.height * VIEW_H;
    if (state.mode === 'hangar') hangarClick(x, y);
    else if (x > VIEW_W - 330 && y < 86) { state.mode = 'hangar'; } // salvage panel = hangar button
    return;
  }
  if (action === 'wheel') { if (state.plane) state.plane.throttle = clamp(state.plane.throttle + arg, 0, 1); return; }
  if (action === 'sound') { say(audio.toggle() ? 'Sound on: engine, wind and chimes.' : 'Sound off.'); return; }
  if (action === 'hangar') {
    state.mode = state.mode === 'hangar' ? 'fly' : 'hangar';
    if (state.mode === 'fly' && state.banner && state.bannerUntil > 900) state.mode = 'done';
    return;
  }
  if (action === 'escape') { if (state.mode === 'hangar') state.mode = 'fly'; return; }
  if (action === 'digit' && state.mode === 'hangar') { state.hangarTab = clamp(Number(arg) - 1, 0, 3); return; }
  if (state.mode === 'hangar') {
    if (action === 'arrowdown') state.hangarSel = (state.hangarSel + 1) % SORTIES.length;
    if (action === 'arrowup') state.hangarSel = (state.hangarSel + SORTIES.length - 1) % SORTIES.length;
    if (action === 'confirm') startSortie(SORTIES[state.hangarSel].id);
    return;
  }
  if (action === 'pause') { state.paused = !state.paused; say(state.paused ? 'Paused — P to resume.' : 'Flying again.'); return; }
  if (action === 'restart') { startSortie(state.sortie.id); return; }
  if (action === 'confirm' && state.mode === 'done') { startSortie(Math.min(12, state.sortie.id + 1)); return; }
  if (action === 'confirm' && state.mode === 'crashed') { startSortie(state.sortie.id); return; }
  if (action === 'action') doAction();
  if (action === 'flaps' && state.plane) {
    state.plane.flaps = !state.plane.flaps;
    say(state.plane.flaps ? 'Flaps DOWN — slower, steeper, stall speed lower.' : 'Flaps UP — clean wing, faster cruise.');
  }
  if (action === 'skis' && state.plane && !state.plane.grounded) {
    state.plane.skis = !state.plane.skis;
    say(state.plane.skis ? 'Skis DOWN for the snow strips.' : 'Skis UP — remember to lower them before landing!');
  }
}

const input = createInput(canvas, onAction);
startSortie(1);
const shot = shotFromUrl();
if (shot) applyShot(state, shot);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  if (!state.shot) update(dt); // screenshot scenes hold one deterministic frame
  drawScene(ctx, state);
  drawHud(ctx, state);
  if (state.mode === 'hangar') drawHangar(ctx, state);
  if (state.paused && !state.shot) {
    ctx.fillStyle = 'rgba(2,10,22,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.font = 'bold 54px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
