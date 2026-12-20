// render.js — pseudo-3D chase view: aurora sky, fjord terrain, rings, lit runway strips.
import { PALETTE, VIEW_W, VIEW_H, clamp, seeded, wrapAngle } from './config.js';
import { STRIPS, STORMS, VILLAGES, ICEBERGS, LIGHTHOUSES, stormIntensity } from './world.js';
import { drawAircraft } from './aircraft.js';
import { currentObjective } from './missions.js';

const W = VIEW_W, H = VIEW_H, FOCAL = 980;

// Project a world point into chase-camera space; null when behind the aircraft.
export function project(state, x, y, alt) {
  const p = state.plane, dx = x - p.x, dy = y - p.y;
  const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
  const fwd = dx * sin + dy * cos;
  const right = dx * cos - dy * sin;
  if (fwd < 24) return null;
  const horizon = horizonY(state);
  return {
    x: W / 2 + (right / fwd) * FOCAL - p.roll * 60,
    y: horizon - ((alt - p.alt) / fwd) * FOCAL + p.pitch * 190,
    scale: FOCAL / fwd, fwd,
  };
}
export const horizonY = (state) => H * 0.44 + state.plane.pitch * 150;

export function drawScene(ctx, state) {
  const p = state.plane, horizon = horizonY(state);
  const storm = stormIntensity(p.x, p.y);
  drawSky(ctx, state, horizon, storm);
  drawAurora(ctx, state, horizon, storm);
  drawMountains(ctx, state, horizon, storm);
  drawFjord(ctx, state, horizon, storm);
  drawWorldObjects(ctx, state);
  drawObjective(ctx, state);
  if (storm > 0.03 || state.sortie.wind >= 13 || state.stormName) drawSnowStreaks(ctx, state, Math.max(storm, 0.45));
  // The aircraft, big in frame, banking with the roll and bobbing with the air.
  const bob = Math.sin(state.t * 2.3) * 4 + storm * Math.sin(state.t * 13) * 7;
  drawAircraft(ctx, W / 2 - p.roll * 46, H * 0.665 + bob, 1.04, p, state.t, state.owned.includes('crown'));
  if (state.flareGlow > 0) drawFlareGlow(ctx, state);
}

function drawSky(ctx, state, horizon, storm) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  g.addColorStop(0, storm > 0.4 ? '#0a1030' : PALETTE.skyTop);
  g.addColorStop(0.62, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 42);
  // Stars, dimmed inside storm fronts.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 170; i++) {
    const sx = ((seeded(i * 2 + 1) * W * 1.6 - state.plane.heading * 240) % W + W) % W;
    const sy = seeded(i * 2 + 2) * horizon * 0.82;
    ctx.globalAlpha = (0.25 + seeded(i + 500) * 0.75) * (1 - storm * 0.8);
    const r = seeded(i + 900) > 0.92 ? 2.2 : 1.2;
    ctx.fillRect(sx, sy, r, r);
  }
  ctx.globalAlpha = 1;
  // Low polar moon with a halo.
  const mx = W * 0.82 - state.plane.heading * 90, my = 74;
  ctx.fillStyle = 'rgba(210,235,255,0.16)';
  ctx.beginPath(); ctx.arc(mx, my, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eaf4ff';
  ctx.beginPath(); ctx.arc(mx, my, 25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,190,220,0.55)';
  ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2); ctx.fill();
}

function drawAurora(ctx, state, horizon, storm) {
  const strength = state.auroraBoost ? 1.35 : 1;
  const bands = [
    { base: 44, amp: 30, color: PALETTE.auroraA, alpha: 0.32 },
    { base: 86, amp: 38, color: PALETTE.auroraB, alpha: 0.24 },
    { base: 124, amp: 26, color: '#19d3c5', alpha: 0.16 },
  ];
  for (const [bi, band] of bands.entries()) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 26) {
        const y = band.base + layer * 15
          + Math.sin(x * 0.0042 + state.t * 0.35 + bi * 1.7) * band.amp
          + Math.sin(x * 0.011 - state.t * 0.22 + layer) * 13
          - state.plane.heading * 26;
        x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      for (let x = W + 20; x >= -20; x -= 26) {
        const y = band.base + 66 + layer * 15
          + Math.sin(x * 0.0042 + state.t * 0.35 + bi * 1.7) * band.amp;
        ctx.lineTo(x, Math.min(y, horizon - 8));
      }
      ctx.closePath();
      ctx.globalAlpha = band.alpha * strength * (1 - layer * 0.28) * (1 - storm * 0.35);
      ctx.fillStyle = band.color; ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawMountains(ctx, state, horizon, storm) {
  const layers = [
    { par: 130, height: 168, color: '#1d425f', snow: 'rgba(220,238,247,0.75)' },
    { par: 240, height: 118, color: PALETTE.rock, snow: 'rgba(230,244,250,0.9)' },
    { par: 390, height: 74, color: PALETTE.rockDark, snow: 'rgba(240,248,252,0.95)' },
  ];
  for (const [li, layer] of layers.entries()) {
    const offset = state.plane.heading * layer.par + state.plane.x * 0.004 * layer.par * 0.01;
    ctx.beginPath(); ctx.moveTo(-30, horizon + 6);
    const peaks = [];
    for (let i = 0; i <= 14; i++) {
      const px = -30 + i * ((W + 60) / 14);
      const seedIdx = Math.floor((px + offset) / 96) + li * 100;
      const peakH = layer.height * (0.42 + seeded(seedIdx) * 0.85);
      peaks.push({ x: px, y: horizon + 6 - peakH, h: peakH });
      ctx.lineTo(px, horizon + 6 - peakH);
      ctx.lineTo(px + 46, horizon + 6 - peakH * 0.38);
    }
    ctx.lineTo(W + 30, horizon + 6); ctx.closePath();
    ctx.fillStyle = layer.color; ctx.globalAlpha = 1 - storm * 0.25; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = layer.snow;
    for (const pk of peaks) {
      if (pk.h < layer.height * 0.62) continue;
      ctx.beginPath();
      ctx.moveTo(pk.x - 17, pk.y + 26); ctx.lineTo(pk.x, pk.y); ctx.lineTo(pk.x + 17, pk.y + 26);
      ctx.lineTo(pk.x + 6, pk.y + 19); ctx.lineTo(pk.x, pk.y + 27); ctx.lineTo(pk.x - 7, pk.y + 18);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawFjord(ctx, state, horizon, storm) {
  const p = state.plane;
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#14506e'); g.addColorStop(0.45, PALETTE.water); g.addColorStop(1, '#062638');
  ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
  // Snow shoulders closing in from both sides, shifting with bank.
  const sway = -p.roll * 130 - Math.sin(p.heading) * 40;
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? '#b9d6e6' : '#c9e2ef';
    ctx.beginPath();
    const edgeX = side < 0 ? 0 : W;
    const nearX = W / 2 + side * (W * 0.46) + sway;
    const farX = W / 2 + side * (W * 0.17) + sway * 0.35;
    ctx.moveTo(edgeX, horizon + 4); ctx.lineTo(farX, horizon + 4);
    ctx.lineTo(nearX, H); ctx.lineTo(edgeX, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,140,170,0.5)';
    for (let i = 0; i < 7; i++) { // pressure ridges on the ice
      const t = i / 7, y = horizon + 12 + t * t * (H - horizon);
      const x = farX + (nearX - farX) * t;
      ctx.fillRect(side < 0 ? 0 : x, y, side < 0 ? x : W - x, 3 + t * 5);
    }
  }
  // Perspective water bands streaming under the aircraft = speed you can feel.
  const travel = (p.x * Math.sin(p.heading) + p.y * Math.cos(p.heading));
  ctx.strokeStyle = 'rgba(150,220,245,0.4)';
  for (let i = 0; i < 16; i++) {
    const frac = ((i / 16 + (travel % 260) / 260 / 16) % 1);
    const y = horizon + 8 + frac * frac * (H - horizon - 16);
    const half = 90 + frac * 430;
    ctx.lineWidth = 1 + frac * 3.4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - half + sway * frac, y);
    ctx.quadraticCurveTo(W / 2 + sway * frac, y + 5 + frac * 9, W / 2 + half + sway * frac, y);
    ctx.stroke();
  }
  // Aurora reflection shimmering on the water.
  ctx.globalAlpha = 0.13 * (state.auroraBoost ? 1.5 : 1);
  ctx.fillStyle = PALETTE.auroraA;
  ctx.beginPath();
  ctx.ellipse(W / 2 + sway * 0.5, horizon + 66, 250, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  if (storm > 0.05) { // storm murk closes the world in
    ctx.fillStyle = `rgba(16,24,54,${storm * 0.34})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawWorldObjects(ctx, state) {
  // Icebergs, villages and lighthouses first (far to near by projection depth).
  const items = [];
  for (const b of ICEBERGS) items.push({ kind: 'berg', x: b.x, y: b.y, alt: 0, size: b.size, seed: b.seed });
  for (const v of VILLAGES) items.push({ kind: 'village', x: v.x, y: v.y, alt: 20, houses: v.houses, seed: v.seed });
  for (const l of LIGHTHOUSES) items.push({ kind: 'lighthouse', x: l.x, y: l.y, alt: 30, name: l.name });
  for (const s of STORMS) items.push({ kind: 'stormwall', x: s.x, y: s.y, alt: 500, name: s.name, hue: s.hue, radius: s.radius });
  const projected = items
    .map((it) => ({ it, pr: project(state, it.x, it.y, it.alt) }))
    .filter((e) => e.pr && e.pr.fwd < 15000)
    .sort((a, b) => b.pr.fwd - a.pr.fwd);
  for (const { it, pr } of projected) {
    if (it.kind === 'berg') drawIceberg(ctx, pr, it);
    else if (it.kind === 'village') drawVillage(ctx, pr, it, state.t);
    else if (it.kind === 'lighthouse') drawLighthouse(ctx, pr, state);
    else drawStormWall(ctx, pr, it, state.t);
  }
  // Every strip is a lit runway; the objective strip glows gold.
  const obj = currentObjective(state);
  const strips = STRIPS
    .map((s) => ({ s, pr: project(state, s.x, s.y, s.elev) }))
    .filter((e) => e.pr && e.pr.fwd < 16000)
    .sort((a, b) => b.pr.fwd - a.pr.fwd);
  for (const { s } of strips) drawRunway(ctx, state, s, obj && obj.strip === s.id);
}

function drawIceberg(ctx, pr, berg) {
  const w = berg.size * pr.scale, h = w * 0.52;
  if (w < 4) return;
  ctx.fillStyle = '#cfe8f4';
  ctx.beginPath();
  ctx.moveTo(pr.x - w / 2, pr.y); ctx.lineTo(pr.x - w * 0.18, pr.y - h);
  ctx.lineTo(pr.x + w * 0.14, pr.y - h * 0.72); ctx.lineTo(pr.x + w / 2, pr.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(90,160,200,0.55)';
  ctx.beginPath();
  ctx.moveTo(pr.x - w * 0.18, pr.y - h); ctx.lineTo(pr.x + w * 0.14, pr.y - h * 0.72);
  ctx.lineTo(pr.x + w * 0.1, pr.y); ctx.lineTo(pr.x - w * 0.22, pr.y); ctx.closePath(); ctx.fill();
}

function drawVillage(ctx, pr, village, t) {
  const u = Math.max(2.2, 26 * pr.scale);
  if (u < 3) return;
  ctx.fillStyle = 'rgba(38,66,84,0.9)'; // snowy headland the houses stand on
  ctx.beginPath(); ctx.ellipse(pr.x, pr.y + u * 0.3, u * 6.4, u * 1.15, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < village.houses; i++) {
    const hx = pr.x + (seeded(village.seed + i) - 0.5) * u * 9;
    const hy = pr.y - seeded(village.seed + i + 40) * u * 0.8;
    ctx.fillStyle = ['#7a3b2e', '#5d4a68', '#31556e'][i % 3];
    ctx.fillRect(hx - u * 0.55, hy - u * 0.8, u * 1.1, u * 0.8);
    ctx.fillStyle = '#e8f2f8';
    ctx.beginPath();
    ctx.moveTo(hx - u * 0.68, hy - u * 0.8); ctx.lineTo(hx, hy - u * 1.3); ctx.lineTo(hx + u * 0.68, hy - u * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = (Math.sin(t * 2 + i * 3) > -0.7) ? '#ffd76a' : '#8a6a2a';
    ctx.fillRect(hx - u * 0.16, hy - u * 0.52, u * 0.32, u * 0.32); // lit window
  }
}

function drawLighthouse(ctx, pr, state) {
  const h = clamp(265 * pr.scale, 8, 300), w = h * 0.20;
  if (h < 10) return;
  const lit = state.lighthouseLit;
  // Rotating beam when lit; a sad dark tower when the flare is still owed.
  if (lit) {
    const ang = Math.sin(state.t * 0.9) * 0.5;
    const grad = ctx.createLinearGradient(pr.x, pr.y - h, pr.x + Math.sin(ang) * h * 4, pr.y - h + Math.cos(ang) * h * 0.4);
    grad.addColorStop(0, 'rgba(255,230,150,0.55)'); grad.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pr.x, pr.y - h);
    ctx.lineTo(pr.x + Math.sin(ang) * h * 4.4, pr.y - h - h * 0.55);
    ctx.lineTo(pr.x + Math.sin(ang) * h * 4.4, pr.y - h + h * 0.75);
    ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e8f2f8' : '#d63a44';
    const segH = h / 5, segW = w * (1 - i * 0.09);
    ctx.fillRect(pr.x - segW / 2, pr.y - segH * (i + 1), segW, segH);
  }
  ctx.fillStyle = lit ? '#ffe98a' : '#33424f';
  ctx.shadowColor = '#ffe98a'; ctx.shadowBlur = lit ? 26 : 0;
  ctx.beginPath(); ctx.arc(pr.x, pr.y - h - w * 0.22, w * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#20262c';
  ctx.beginPath();
  ctx.moveTo(pr.x - w * 0.5, pr.y - h - w * 0.42); ctx.lineTo(pr.x, pr.y - h - w * 0.85);
  ctx.lineTo(pr.x + w * 0.5, pr.y - h - w * 0.42); ctx.closePath(); ctx.fill();
}

function drawStormWall(ctx, pr, storm, t) {
  const w = clamp(storm.radius * 1.5 * pr.scale, 30, 1500), h = clamp(760 * pr.scale, 24, 430);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = storm.hue;
  for (let i = 0; i < 5; i++) {
    const cx = pr.x + (seeded(i * 7 + storm.x) - 0.5) * w + Math.sin(t * 0.4 + i) * 14;
    ctx.beginPath();
    ctx.ellipse(cx, pr.y - h * (0.3 + seeded(i + storm.y) * 0.45), w * 0.24, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (pr.fwd < 6200) {
    ctx.fillStyle = storm.hue; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(storm.name.toUpperCase(), pr.x, pr.y - h - 12);
  }
}

// A runway strip: snow-packed rectangle, edge lamps, threshold bars, name board.
export function drawRunway(ctx, state, strip, isTarget) {
  const sin = Math.sin(strip.heading), cos = Math.cos(strip.heading);
  const halfL = strip.length / 2, halfW = 34;
  const corner = (along, side) => project(state,
    strip.x + sin * along + cos * side, strip.y + cos * along - sin * side, strip.elev);
  const c = [corner(-halfL, -halfW), corner(-halfL, halfW), corner(halfL, halfW), corner(halfL, -halfW)];
  if (c.some((q) => !q)) {
    // Too close / behind: still draw a beacon pillar so the strip reads.
    const centre = project(state, strip.x, strip.y, strip.elev + 60);
    if (centre && centre.fwd < 9000) drawBeacon(ctx, centre, isTarget ? PALETTE.gold : PALETTE.teal, strip.name);
    return;
  }
  ctx.beginPath();
  c.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.closePath();
  ctx.fillStyle = isTarget ? '#3d5a6e' : '#2c4658'; ctx.fill();
  ctx.strokeStyle = isTarget ? PALETTE.gold : 'rgba(190,225,245,0.8)';
  ctx.lineWidth = isTarget ? 4 : 2; ctx.stroke();
  // Centreline dashes converging to the far threshold.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const a = corner(-halfL + i * (strip.length / 7), 0);
    const b = corner(-halfL + (i + 0.55) * (strip.length / 7), 0);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  // Edge lamps: amber rows, chasing toward the far end on the target strip.
  for (let i = 0; i <= 9; i++) {
    for (const side of [-halfW, halfW]) {
      const q = corner(-halfL + i * (strip.length / 9), side);
      if (!q) continue;
      const chase = isTarget && Math.floor(state.t * 6) % 10 === i;
      ctx.fillStyle = chase ? '#ffffff' : '#ffb02e';
      ctx.shadowColor = '#ffb02e'; ctx.shadowBlur = chase ? 20 : 9;
      ctx.beginPath(); ctx.arc(q.x, q.y, clamp(5.5 * q.scale, 1.6, 7), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
  // Threshold piano keys at the near end.
  ctx.fillStyle = '#ffffff';
  for (let i = -2; i <= 2; i++) {
    const a = corner(-halfL + 26, i * 12), b = corner(-halfL + 92, i * 12);
    if (a && b) { ctx.lineWidth = clamp(7 * a.scale, 1.5, 8); ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  const centre = project(state, strip.x, strip.y, strip.elev + 130);
  if (centre && (isTarget || centre.fwd < 7200)) drawBeacon(ctx, centre, isTarget ? PALETTE.gold : 'rgba(25,211,197,0.9)', strip.name, isTarget);
}

function drawBeacon(ctx, pr, color, label, big = false) {
  ctx.strokeStyle = color; ctx.globalAlpha = 0.55; ctx.lineWidth = big ? 4 : 2;
  ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x, pr.y - clamp(120 * pr.scale, 18, 120)); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(pr.x, pr.y - clamp(120 * pr.scale, 18, 120), big ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = `bold ${big ? 21 : 15}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(2,12,24,0.72)';
  const w = ctx.measureText(label.toUpperCase()).width + 16;
  ctx.fillRect(pr.x - w / 2, pr.y - clamp(120 * pr.scale, 18, 120) - (big ? 38 : 30), w, big ? 27 : 21);
  ctx.fillStyle = big ? PALETTE.gold : '#cfeefc';
  ctx.fillText(label.toUpperCase(), pr.x, pr.y - clamp(120 * pr.scale, 18, 120) - (big ? 17 : 14));
}

function drawObjective(ctx, state) {
  const obj = currentObjective(state);
  if (!obj) return;
  const pr = project(state, obj.x, obj.y, obj.alt);
  // Off-screen / behind: an edge arrow keeps the goal findable.
  if (!pr || pr.x < -80 || pr.x > W + 80) {
    const rel = wrapAngle(Math.atan2(obj.x - state.plane.x, obj.y - state.plane.y) - state.plane.heading);
    const ax = clamp(W / 2 + Math.sin(rel) * 520, 70, W - 70), ay = 150;
    ctx.fillStyle = PALETTE.gold; ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(17, 14); ctx.lineTo(-17, 14); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.font = 'bold 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.gold;
    ctx.fillText(obj.label.toUpperCase(), ax, ay + 42);
    return;
  }
  if (obj.type === 'ring') drawRing(ctx, pr, state.t);
  else if (obj.type === 'action' || obj.type === 'pickup') drawActionPad(ctx, pr, obj, state.t);
  // Landing objectives already glow via drawRunway; add a descent guide when close.
  if (obj.type === 'land' && pr.fwd < 4200) drawGlideGuide(ctx, state, obj);
}

function drawRing(ctx, pr, t) {
  const r = clamp(85 * pr.scale, 16, 300);
  const pulse = 1 + Math.sin(t * 4) * 0.035;
  ctx.save(); ctx.translate(pr.x, pr.y);
  ctx.strokeStyle = 'rgba(255,150,20,0.45)'; ctx.lineWidth = r * 0.20;
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = Math.max(4, r * 0.085);
  ctx.shadowColor = PALETTE.gold; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3c4';
  for (let i = 0; i < 8; i++) { // lamps around the ring, chasing
    const a = (i / 8) * Math.PI * 2 + t * 1.6;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * pulse, Math.sin(a) * r * pulse, Math.max(3, r * 0.05), 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = `bold ${clamp(r * 0.34, 15, 30)}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.fillText('RING', 0, -r - 14);
  ctx.restore();
}

function drawActionPad(ctx, pr, obj, t) {
  const r = clamp(120 * pr.scale, 14, 230);
  ctx.save(); ctx.translate(pr.x, pr.y);
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = Math.max(3, r * 0.07);
  ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 40;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(25,211,197,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  // Vertical light pillar + bouncing marker so the pad reads from altitude.
  const grad = ctx.createLinearGradient(0, 0, 0, -r * 2.4);
  grad.addColorStop(0, 'rgba(25,211,197,0.5)'); grad.addColorStop(1, 'rgba(25,211,197,0)');
  ctx.fillStyle = grad; ctx.fillRect(-r * 0.09, -r * 2.4, r * 0.18, r * 2.4);
  const bounce = Math.sin(t * 3.4) * 8;
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15 + bounce); ctx.lineTo(16, -r * 1.15 - 26 + bounce); ctx.lineTo(-16, -r * 1.15 - 26 + bounce);
  ctx.closePath(); ctx.fill();
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#d8fffb';
  ctx.fillText(obj.label.toUpperCase() + '  [SPACE]', 0, -r * 1.15 - 38 + bounce);
  ctx.restore();
}

function drawGlideGuide(ctx, state, obj) {
  // Four glide-slope lamps beside the final: green pair = on slope.
  const p = state.plane;
  const ideal = obj.alt + Math.hypot(obj.x - p.x, obj.y - p.y) * 0.055;
  const err = p.alt - ideal;
  const pr = project(state, obj.x, obj.y, obj.alt + 40);
  if (!pr) return;
  for (let i = 0; i < 4; i++) {
    const on = (i < 2 && err > -18) || (i >= 2 && err < 18);
    ctx.fillStyle = on ? (Math.abs(err) < 18 ? PALETTE.good : '#ffffff') : '#5a2c2c';
    if (Math.abs(err) >= 18 && ((err > 0 && i >= 2) || (err < 0 && i < 2))) ctx.fillStyle = PALETTE.danger;
    ctx.beginPath(); ctx.arc(pr.x + 90 + i * 22, pr.y - 30, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#dff4ff';
  ctx.fillText(Math.abs(err) < 18 ? 'ON GLIDE' : err > 0 ? 'HIGH' : 'LOW', pr.x + 86, pr.y - 48);
}

function drawSnowStreaks(ctx, state, amount) {
  ctx.strokeStyle = `rgba(235,248,255,${0.28 + amount * 0.4})`;
  ctx.lineWidth = 2;
  const windLean = state.windNow ? clamp(state.windNow.wx * 2.2, -46, 46) : 0;
  for (let i = 0; i < 90 * amount + 20; i++) {
    const speed = 380 + seeded(i + 31) * 420;
    const x = (seeded(i * 3 + 7) * (W + 240) + state.t * windLean * 6) % (W + 240) - 120;
    const y = (seeded(i * 5 + 11) * H + state.t * speed) % H;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + windLean * 0.5, y + 17 + amount * 22); ctx.stroke();
  }
}

function drawFlareGlow(ctx, state) {
  const obj = currentObjective(state);
  const pr = obj ? project(state, obj.x, obj.y, obj.alt) : null;
  const x = pr ? pr.x : W / 2, y = pr ? pr.y : H * 0.4;
  const r = 190 * state.flareGlow;
  const g = ctx.createRadialGradient(x, y, 4, x, y, r);
  g.addColorStop(0, 'rgba(255,246,200,0.95)');
  g.addColorStop(0.35, 'rgba(255,180,60,0.55)');
  g.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
