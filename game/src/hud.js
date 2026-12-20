// hud.js — dense readable HUD: ALT / SPEED / HDG, gauges, minimap, mission panel, hangar.
import { PALETTE, VIEW_W, VIEW_H, clamp, deg, compassName, fmtDist, wrapAngle } from './config.js';
import { STRIPS, STORMS } from './world.js';
import { SORTIES } from './missions.js';
import { REFITS } from './refits.js';
import { FEATS } from './feats.js';
import { currentObjective, objectiveDistance, objectiveBearing } from './missions.js';
import { stallSpeedFor } from './flight.js';

const W = VIEW_W, H = VIEW_H;
const FONT = 'system-ui, sans-serif';

function panel(ctx, x, y, w, h, edge = PALETTE.panelEdge) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = edge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}
function text(ctx, str, x, y, size, color = PALETTE.ink, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function bar(ctx, x, y, w, frac, color, label, value) {
  text(ctx, label, x, y + 5, 15, PALETTE.dim);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 62, y - 9, w, 15, 7); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x + 62, y - 9, w * clamp(frac, 0, 1), 15, 7); ctx.fill(); }
  text(ctx, value, x + 70 + w, y + 5, 15, PALETTE.ink);
}

export function drawHud(ctx, state) {
  const p = state.plane;
  drawTopBar(ctx, state);
  drawCompassTape(ctx, state);
  drawFlightData(ctx, state);
  drawMissionPanel(ctx, state);
  drawMinimap(ctx, state);
  drawGauges(ctx, state);
  drawWarnings(ctx, state);
  if (state.banner) drawBanner(ctx, state);
}

function drawTopBar(ctx, state) {
  panel(ctx, 14, 12, 520, 64);
  text(ctx, 'NORTHLIGHT RESCUE II', 30, 42, 27, '#ffffff');
  text(ctx, '12 sorties · 18 strips · 5 storms · 16 refits · 24 feats', 30, 66, 16, PALETTE.teal);
  panel(ctx, W - 322, 12, 308, 64);
  text(ctx, `SALVAGE ${state.salvage}`, W - 30, 42, 24, PALETTE.gold, 'right');
  text(ctx, `SORTIES ${state.stats.sortiesDone}/12   FEATS ${state.feats.length}/24`, W - 30, 66, 16, PALETTE.dim, 'right');
}

function drawCompassTape(ctx, state) {
  const p = state.plane, cx = W / 2, y = 14, w = 430;
  panel(ctx, cx - w / 2, y, w, 62);
  const headingDeg = deg(p.heading);
  for (let d = -60; d <= 60; d += 5) {
    const mark = Math.round((headingDeg + d) / 5) * 5;
    const x = cx + (mark - headingDeg) * 3.4;
    if (x < cx - w / 2 + 14 || x > cx + w / 2 - 14) continue;
    const norm = ((mark % 360) + 360) % 360;
    const major = norm % 45 === 0;
    ctx.strokeStyle = major ? '#ffffff' : PALETTE.dim; ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x, y + (major ? 48 : 43)); ctx.stroke();
    if (major) text(ctx, ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][norm / 45], x, y + 28, 19, norm === 0 ? PALETTE.gold : '#ffffff', 'center');
    else if (norm % 30 === 0) text(ctx, String(norm / 10), x, y + 28, 14, PALETTE.dim, 'center');
  }
  // Objective bug on the tape + centre caret with the numeric heading.
  const rel = wrapAngle(objectiveBearing(state) - p.heading) * 180 / Math.PI;
  if (Math.abs(rel) < 62) {
    ctx.fillStyle = PALETTE.gold;
    const bx = cx + rel * 3.4;
    ctx.beginPath(); ctx.moveTo(bx, y + 50); ctx.lineTo(bx - 8, y + 62); ctx.lineTo(bx + 8, y + 62); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath(); ctx.moveTo(cx, y + 8); ctx.lineTo(cx - 10, y - 2 + 6); ctx.lineTo(cx + 10, y + 4); ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(Math.round(headingDeg)).padStart(3, '0')}° ${compassName(p.heading)}`, cx, y + 86, 21, '#ffffff', 'center');
}

function drawFlightData(ctx, state) {
  const p = state.plane;
  panel(ctx, 14, 92, 252, 196);
  text(ctx, 'ALT', 30, 126, 17, PALETTE.dim);
  text(ctx, `${Math.round(p.alt)} m`, 250, 132, 36, '#ffffff', 'right');
  text(ctx, 'SPEED', 30, 168, 17, PALETTE.dim);
  text(ctx, `${Math.round(p.speed)} km/h`, 250, 174, 32, p.stall ? PALETTE.danger : '#ffffff', 'right');
  text(ctx, 'V/S', 30, 204, 17, PALETTE.dim);
  text(ctx, `${p.vs >= 0 ? '+' : ''}${p.vs.toFixed(1)} m/s`, 250, 208, 24, p.vs < -6 ? PALETTE.danger : PALETTE.teal, 'right');
  const wind = state.windNow;
  text(ctx, 'WIND', 30, 238, 17, PALETTE.dim);
  text(ctx, wind ? `${wind.speed.toFixed(0)} m/s ${compassName(wind.dir)}` : '—', 250, 242, 22, '#ffd76a', 'right');
  text(ctx, `FLAPS ${p.flaps ? 'DOWN' : 'UP'} · SKIS ${p.skis ? 'DOWN' : 'UP'}`, 30, 272, 16, PALETTE.dim);
  // Throttle / fuel / hull bars under the data block.
  panel(ctx, 14, 300, 252, 108);
  bar(ctx, 28, 330, 104, p.throttle, PALETTE.orange, 'THR', `${Math.round(p.throttle * 100)}%`);
  bar(ctx, 28, 362, 104, p.fuel / 100, p.fuel < 20 ? PALETTE.danger : PALETTE.gold, 'FUEL', `${Math.round(p.fuel)}%`);
  bar(ctx, 28, 394, 104, p.hull / 100, p.hull < 35 ? PALETTE.danger : PALETTE.good, 'HULL', `${Math.round(p.hull)}%`);
}

function drawMissionPanel(ctx, state) {
  const obj = currentObjective(state);
  panel(ctx, 14, 420, 342, 164, PALETTE.gold);
  text(ctx, `SORTIE ${state.sortie.id}/12 — ${state.sortie.name.toUpperCase()}`, 28, 446, 14.5, PALETTE.gold);
  if (obj) {
    text(ctx, obj.label.toUpperCase(), 28, 476, 23, '#ffffff');
    text(ctx, `${fmtDist(objectiveDistance(state))} · bearing ${String(Math.round(deg(objectiveBearing(state)))).padStart(3, '0')}°`, 28, 502, 19, PALETTE.teal);
  } else text(ctx, 'SORTIE COMPLETE', 28, 480, 24, PALETTE.good);
  const done = state.objectives.filter((o) => o.done).length;
  text(ctx, `OBJECTIVES ${done}/${state.objectives.length}`, 342, 502, 15, PALETTE.dim, 'right');
  if (state.message) { // pilot message lives in the mission panel, never over the aircraft
    const words = state.message.split(' '), lines = [''];
    for (const word of words) {
      if ((lines[lines.length - 1] + ' ' + word).trim().length > 40) lines.push(word);
      else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + word).trim();
    }
    lines.slice(0, 3).forEach((line, i) => text(ctx, line, 28, 530 + i * 21, 16.5, '#fff3c4'));
  }
  // Controls strip, always visible so the game teaches itself.
  panel(ctx, 14, H - 52, 618, 40);
  text(ctx, 'W/S pitch · A/D roll · Q/E yaw · SHIFT/CTRL throttle · F flaps · SPACE · H hangar', 26, H - 26, 14.5, PALETTE.dim);
}

function drawMinimap(ctx, state) {
  const x = W - 252, y = 92, size = 238;
  panel(ctx, x, y, size, size + 34);
  text(ctx, 'FJORD CHART · 18 STRIPS', x + size / 2, y + 24, 15, PALETTE.teal, 'center');
  const map = (wx, wy) => [x + 14 + (wx / 26000) * (size - 28), y + 36 + (1 - wy / 26000) * (size - 44)];
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 6, y + 32, size - 12, size - 26, 9); ctx.clip();
  for (const s of STORMS) { // storm fronts as violet discs
    const [sx, sy] = map(s.x, s.y);
    ctx.fillStyle = s.hue; ctx.globalAlpha = 0.20;
    ctx.beginPath(); ctx.arc(sx, sy, (s.radius / 26000) * size, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  const obj = currentObjective(state);
  for (const s of STRIPS) {
    const [sx, sy] = map(s.x, s.y);
    ctx.fillStyle = obj && obj.strip === s.id ? PALETTE.gold : '#bfe9ff';
    ctx.beginPath(); ctx.arc(sx, sy, obj && obj.strip === s.id ? 5 : 3.2, 0, Math.PI * 2); ctx.fill();
  }
  if (obj) {
    const [ox, oy] = map(obj.x, obj.y);
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ox, oy, 9 + Math.sin(state.t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  const [px, py] = map(state.plane.x, state.plane.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.plane.heading);
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N ↑', x + size - 26, y + 52, 15, '#ffffff', 'center');
}

function gauge(ctx, cx, cy, r, frac, label, value, color, dangerFrac = -1) {
  ctx.fillStyle = 'rgba(4,18,32,0.88)';
  ctx.strokeStyle = '#3d7ea6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = dangerFrac >= 0 && i / 10 <= dangerFrac ? PALETTE.danger : '#cfe9f7';
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, value, cx, cy + r * 0.52, 17, '#ffffff', 'center');
  text(ctx, label, cx, cy + r + 19, 14, PALETTE.dim, 'center');
}

function drawGauges(ctx, state) {
  const p = state.plane, cy = H - 104, r = 54;
  const xs = [W - 580, W - 458, W - 336, W - 214, W - 92];
  gauge(ctx, xs[0], cy, r, p.speed / 320, 'AIRSPEED km/h', String(Math.round(p.speed)), PALETTE.orange,
    stallSpeedFor(p, state.mods) / 320);
  gauge(ctx, xs[1], cy, r, p.alt / 2000, 'ALTIMETER m', String(Math.round(p.alt)), PALETTE.teal);
  // Artificial horizon: sky/ground ball that rolls and pitches with the aircraft.
  ctx.save();
  ctx.beginPath(); ctx.arc(xs[2], cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(xs[2], cy); ctx.rotate(-p.roll); ctx.translate(0, p.pitch * 90);
  ctx.fillStyle = '#1b6ea8'; ctx.fillRect(-r, -r - 40, r * 2, r + 40);
  ctx.fillStyle = '#6e4a26'; ctx.fillRect(-r, 0, r * 2, r + 40);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r, -1.5, r * 2, 3);
  ctx.restore();
  ctx.strokeStyle = '#3d7ea6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(xs[2], cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(xs[2] - 30, cy); ctx.lineTo(xs[2] - 9, cy); ctx.lineTo(xs[2], cy + 8);
  ctx.lineTo(xs[2] + 9, cy); ctx.lineTo(xs[2] + 30, cy); ctx.stroke();
  text(ctx, 'HORIZON', xs[2], cy + r + 19, 14, PALETTE.dim, 'center');
  gauge(ctx, xs[3], cy, r, deg(p.heading) / 360, 'HEADING °', String(Math.round(deg(p.heading))).padStart(3, '0'), '#ffffff');
  gauge(ctx, xs[4], cy, r, (p.vs + 20) / 40, 'VERT SPEED m/s', p.vs.toFixed(1), p.vs < -6 ? PALETTE.danger : PALETTE.good);
}

function drawWarnings(ctx, state) {
  const p = state.plane, warns = [];
  if (p.stall) warns.push(['STALL — NOSE DOWN, ADD POWER', PALETTE.danger]);
  if (p.fuel < 15) warns.push(['LOW FUEL — LAND SOON', PALETTE.gold]);
  if (p.hull < 35) warns.push(['HULL CRITICAL', PALETTE.danger]);
  if (state.stormName) warns.push([`INSIDE ${state.stormName.toUpperCase()}`, '#c9a6ff']);
  else if (state.sortie.wind >= 13) warns.push([`CROSSWIND ${state.sortie.wind} m/s — CRAB INTO WIND`, '#ffd76a']);
  if (p.grounded) warns.push(['ON SKIS — PITCH UP AT SPEED TO LIFT OFF', PALETTE.teal]);
  warns.slice(0, 2).forEach(([msg, color], i) => {
    const w = 560;
    ctx.fillStyle = 'rgba(40,6,12,0.82)';
    ctx.strokeStyle = color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 112 + i * 46, w, 40, 10); ctx.fill(); ctx.stroke();
    text(ctx, msg, W / 2, 139 + i * 46, 20, color, 'center');
  });
}

function drawBanner(ctx, state) {
  ctx.fillStyle = 'rgba(3,14,28,0.66)';
  ctx.fillRect(0, H * 0.30, W, 132);
  text(ctx, state.banner.title, W / 2, H * 0.30 + 58, 46, PALETTE.gold, 'center');
  text(ctx, state.banner.sub, W / 2, H * 0.30 + 98, 23, '#ffffff', 'center');
}

// ---- Hangar overlay: 12 sorties, 16 refits, 24 feats, 18 strips (tabs 1-4 / click) ----
export const HANGAR = { x: 90, y: 56, w: 1100, h: 600, tabY: 140, rowY: 188, rowH: 33 };
export function drawHangar(ctx, state) {
  ctx.fillStyle = 'rgba(2,10,22,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, HANGAR.x, HANGAR.y, HANGAR.w, HANGAR.h, PALETTE.gold);
  text(ctx, 'KITTIWAKE HANGAR — NORTHLIGHT RESCUE II', HANGAR.x + 28, HANGAR.y + 44, 30, '#ffffff');
  text(ctx, `SALVAGE ${state.salvage} · H / ESC to fly`, HANGAR.x + HANGAR.w - 28, HANGAR.y + 44, 20, PALETTE.gold, 'right');
  const tabs = ['1 SORTIES (12)', '2 REFITS (16)', '3 FEATS (24)', '4 STRIPS (18)'];
  tabs.forEach((label, i) => {
    const tx = HANGAR.x + 28 + i * 262;
    ctx.fillStyle = state.hangarTab === i ? PALETTE.orange : 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.roundRect(tx, HANGAR.tabY - 30, 246, 40, 9); ctx.fill();
    text(ctx, label, tx + 123, HANGAR.tabY - 3, 19, '#ffffff', 'center');
  });
  if (state.hangarTab === 0) drawSortieList(ctx, state);
  else if (state.hangarTab === 1) drawRefitList(ctx, state);
  else if (state.hangarTab === 2) drawFeatGrid(ctx, state);
  else drawStripList(ctx, state);
}

function drawSortieList(ctx, state) {
  SORTIES.forEach((s, i) => {
    const col = i < 6 ? 0 : 1, row = i % 6;
    const x = HANGAR.x + 28 + col * 538, y = HANGAR.rowY + row * 66;
    const selected = state.hangarSel === i;
    ctx.fillStyle = selected ? 'rgba(255,122,26,0.30)' : 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = selected ? PALETTE.orange : 'rgba(120,180,210,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, 518, 58, 10); ctx.fill(); ctx.stroke();
    text(ctx, `${s.id}. ${s.name}`, x + 16, y + 25, 20, '#ffffff');
    text(ctx, `${s.brief}  ·  +${s.reward} salvage`, x + 16, y + 48, 14.5, PALETTE.dim, 'left', 'normal');
    if (state.completed.includes(s.id)) text(ctx, 'DONE ✓', x + 502, y + 25, 16, PALETTE.good, 'right');
  });
  text(ctx, 'Click a sortie (or ↑↓ + ENTER) to fly it now. You start airborne, already moving.', W / 2, HANGAR.y + HANGAR.h - 20, 17, PALETTE.teal, 'center');
}

function drawRefitList(ctx, state) {
  REFITS.forEach((r, i) => {
    const col = i < 8 ? 0 : 1, row = i % 8;
    const x = HANGAR.x + 28 + col * 538, y = HANGAR.rowY + row * 52;
    const owned = state.owned.includes(r.id);
    ctx.fillStyle = owned ? 'rgba(77,255,136,0.14)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(x, y, 518, 45, 9); ctx.fill();
    text(ctx, r.name, x + 14, y + 20, 18, owned ? PALETTE.good : '#ffffff');
    text(ctx, r.desc, x + 14, y + 38, 14, PALETTE.dim, 'left', 'normal');
    text(ctx, owned ? 'FITTED ✓' : `${r.cost} salvage`, x + 502, y + 28, 16, owned ? PALETTE.good : PALETTE.gold, 'right');
  });
  text(ctx, 'Click a refit to buy and fit it. Effects stack and apply immediately.', W / 2, HANGAR.y + HANGAR.h - 14, 17, PALETTE.teal, 'center');
}

function drawFeatGrid(ctx, state) {
  FEATS.forEach((f, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = HANGAR.x + 28 + col * 268, y = HANGAR.rowY + row * 70;
    const got = state.feats.includes(f.id);
    ctx.fillStyle = got ? 'rgba(255,201,60,0.20)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = got ? PALETTE.gold : 'rgba(120,180,210,0.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, 254, 62, 10); ctx.fill(); ctx.stroke();
    text(ctx, `${got ? '★' : '☆'} ${f.name}`, x + 12, y + 24, 16.5, got ? PALETTE.gold : PALETTE.dim);
    text(ctx, f.desc, x + 12, y + 46, 12.5, PALETTE.dim, 'left', 'normal');
  });
  text(ctx, `FEATS ${state.feats.length}/24 — every one is earned in the air, none in a menu.`, W / 2, HANGAR.y + HANGAR.h - 16, 17, PALETTE.teal, 'center');
}

function drawStripList(ctx, state) {
  STRIPS.forEach((s, i) => {
    const col = i < 9 ? 0 : 1, row = i % 9;
    const x = HANGAR.x + 28 + col * 538, y = HANGAR.rowY + row * 46;
    const visited = state.stats.stripsVisited.includes(s.id);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(x, y, 518, 40, 8); ctx.fill();
    text(ctx, `${visited ? '✓' : '·'} ${s.name}`, x + 14, y + 27, 18, visited ? PALETTE.good : '#ffffff');
    text(ctx, `${s.kind} · elev ${s.elev} m · strip ${s.length} m`, x + 502, y + 27, 15, PALETTE.dim, 'right', 'normal');
  });
  text(ctx, '5 aurora storm fronts drift between the strips: Violet Squall, Green Maelstrom, Ember Front, Whiteout Crown, Last Light Gale.', W / 2, HANGAR.y + HANGAR.h - 14, 15.5, '#c9a6ff', 'center');
}
