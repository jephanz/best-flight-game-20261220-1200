// Lit instrument panel, compass strip, mission card, minimap route strip,
// hangar/refit screens, and toast messages. Everything readable at a glance.
import {
  PALETTE, clamp, headingToCompass, compassLabel, formatDistance, formatClock,
  GAME_SHORT_TITLE, GAME_TAGLINE, KEYS_HELP,
} from "./config.js";
import { STRIPS, STORMS, LIGHTHOUSES, fjordCentreX } from "./world.js";
import { SORTIES, REFITS, FEATS } from "./missions.js";
import { roundRect } from "./aircraft.js";

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(6,14,28,${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}
function text(ctx, str, x, y, size, colour, weight = 700, align = "left") {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, game, width, height) {
  drawMissionCard(ctx, game, width);
  drawCompassStrip(ctx, game, width);
  drawFlightData(ctx, game, width, height);
  drawInstrumentPanel(ctx, game, width, height);
  drawMinimap(ctx, game, width, height);
  drawWarnings(ctx, game, width, height);
  drawToasts(ctx, game, width, height);
}

// Top-left: active sortie, current objective, score/salvage/flares.
function drawMissionCard(ctx, game, width) {
  const { sortie, stepIndex, score, career, plane, sortieTime } = game;
  panel(ctx, 14, 14, 392, 104);
  text(ctx, "SORTIE " + (sortie.id + 1) + " — " + sortie.name.toUpperCase(), 28, 40, 17, PALETTE.hudAmber, 800);
  const step = sortie.steps[stepIndex];
  if (step) {
    text(ctx, "▸ " + step.label, 28, 64, 15.5, PALETTE.textMain, 700);
    const dist = game.target
      ? Math.hypot(plane.x - game.target.x, plane.y - game.target.y)
      : 0;
    text(ctx, "Target " + formatDistance(dist) + "  ·  Step " + (stepIndex + 1) + "/" + sortie.steps.length +
      "  ·  " + formatClock(sortieTime) + " / par " + formatClock(sortie.parSeconds), 28, 86, 13.5, PALETTE.textDim, 600);
  } else {
    text(ctx, "Sortie complete — press H for the hangar.", 28, 64, 15.5, PALETTE.hudGreen, 700);
  }
  text(ctx, "SCORE " + Math.round(score), 28, 108, 15, PALETTE.hudGreen, 800);
  text(ctx, "SALVAGE " + career.salvage, 150, 108, 15, PALETTE.hudAmber, 800);
  text(ctx, "FLARES " + plane.flares, 282, 108, 15, "#ffd9a0", 800);
  // Objective pips.
  sortie.steps.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(372 - (sortie.steps.length - 1 - i) * 18, 34, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < stepIndex ? PALETTE.hudGreen : i === stepIndex ? PALETTE.hudAmber : "rgba(150,175,215,0.4)";
    ctx.fill();
  });
}

// Top-centre compass tape with cardinal points and target bug.
function drawCompassStrip(ctx, game, width) {
  const { plane } = game;
  const w = 430;
  const x = width / 2 - w / 2;
  panel(ctx, x, 14, w, 46, 0.78);
  const headingDeg = headingToCompass(plane.heading);
  const pxPerDeg = w / 90;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 6, 16, w - 12, 42);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    if (Math.abs(offset) > 44) continue;
    const tx = width / 2 + offset * pxPerDeg;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? PALETTE.hudAmber : "rgba(170,200,240,0.6)";
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, 20);
    ctx.lineTo(tx, major ? 34 : 28);
    ctx.stroke();
    if (major) text(ctx, compassLabel(deg), tx, 52, 15, PALETTE.textMain, 800, "center");
    else if (deg % 30 === 0) text(ctx, String(deg / 10).padStart(2, "0"), tx, 52, 11, PALETTE.textDim, 600, "center");
  }
  // Target bug on the tape.
  if (game.target) {
    const bearing = Math.atan2(game.target.x - plane.x, game.target.y - plane.y);
    const bearingDeg = headingToCompass(bearing);
    const offset = ((bearingDeg - headingDeg + 540) % 360) - 180;
    if (Math.abs(offset) < 44) {
      const tx = width / 2 + offset * pxPerDeg;
      ctx.fillStyle = PALETTE.hudAmber;
      ctx.beginPath();
      ctx.moveTo(tx, 16);
      ctx.lineTo(tx - 7, 6 + 14);
      ctx.lineTo(tx + 7, 6 + 14);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // Centre caret + digital heading.
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.beginPath();
  ctx.moveTo(width / 2, 62);
  ctx.lineTo(width / 2 - 8, 50);
  ctx.lineTo(width / 2 + 8, 50);
  ctx.closePath();
  ctx.fill();
  text(ctx, String(Math.round(headingDeg)).padStart(3, "0") + "°", x + 10, 44, 16, PALETTE.hudGreen, 800, "left");
}

// Left data block: altitude, speed, vertical speed, wind. Right: throttle,
// fuel, hull bars plus flap/ski state.
function drawFlightData(ctx, game, width, height) {
  const { plane } = game;
  panel(ctx, 14, height - 252, 196, 128);
  const rows = [
    ["ALT", Math.round(plane.alt) + " m", PALETTE.textMain],
    ["SPEED", Math.round(plane.speed * 3.6) + " km/h", plane.stalled ? PALETTE.hudRed : PALETTE.textMain],
    ["V/S", (plane.verticalSpeed >= 0 ? "+" : "") + plane.verticalSpeed.toFixed(1) + " m/s",
      plane.verticalSpeed < -4 ? PALETTE.hudRed : PALETTE.hudGreen],
    ["WIND", Math.round(Math.hypot(plane.windX, plane.windY)) + " m/s  X " +
      (plane.crosswind >= 0 ? "→" : "←") + Math.abs(plane.crosswind).toFixed(0),
      Math.abs(plane.crosswind) > 9 ? PALETTE.hudRed : PALETTE.textMain],
  ];
  rows.forEach(([label, value, colour], i) => {
    text(ctx, label, 28, height - 222 + i * 27, 13, PALETTE.textDim, 700);
    text(ctx, value, 196, height - 222 + i * 27, 16.5, colour, 800, "right");
  });
  if (plane.stalled) text(ctx, "⚠ STALL — nose down!", 28, height - 132, 14.5, PALETTE.hudRed, 800);
  else if (!plane.airborne) text(ctx, plane.speed > 8 ? "Rotate… pull ↓" : "W throttle, ↓ rotate", 28, height - 132, 13.5, PALETTE.hudAmber, 700);

  const bx = width - 224;
  panel(ctx, bx, height - 252, 210, 128);
  bar(ctx, bx + 14, height - 228, 182, "THROTTLE", plane.throttle, PALETTE.hudAmber);
  bar(ctx, bx + 14, height - 192, 182, "FUEL", plane.fuel / 100,
    plane.fuel < 18 ? PALETTE.hudRed : PALETTE.hudGreen);
  bar(ctx, bx + 14, height - 156, 182, "HULL", plane.hull / 100,
    plane.hull < 35 ? PALETTE.hudRed : "#8fd0ff");
  text(ctx, "FLAPS " + (plane.flaps ? "DOWN" : "UP"), bx + 14, height - 132, 13,
    plane.flaps ? PALETTE.hudGreen : PALETTE.textDim, 800);
  text(ctx, "SKIS " + (plane.skisDown ? "DOWN" : "UP"), bx + 196, height - 132, 13,
    plane.skisDown ? PALETTE.hudGreen : PALETTE.hudAmber, 800, "right");
}

function bar(ctx, x, y, w, label, fraction, colour) {
  text(ctx, label, x, y - 5, 12, PALETTE.textDim, 700);
  text(ctx, Math.round(fraction * 100) + "%", x + w, y - 5, 12.5, colour, 800, "right");
  ctx.fillStyle = "rgba(120,160,220,0.22)";
  roundRect(ctx, x, y, w, 11, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) {
    roundRect(ctx, x, y, Math.max(8, w * clamp(fraction, 0, 1)), 11, 5);
    ctx.fill();
  }
}

// Bottom-centre lit panel: four round gauges with moving needles.
function drawInstrumentPanel(ctx, game, width, height) {
  const { plane, time } = game;
  const pw = 470;
  const px = width / 2 - pw / 2;
  const py = height - 118;
  panel(ctx, px, py, pw, 104, 0.9);
  // Panel screws + warm backlight strip.
  ctx.fillStyle = "rgba(255,190,100,0.16)";
  ctx.fillRect(px + 10, py + 6, pw - 20, 3);
  const gauges = [
    { label: "AIRSPEED", value: plane.speed * 3.6, min: 0, max: 280, unit: "km/h" },
    { label: "ALTIMETER", value: plane.alt, min: 0, max: 1600, unit: "m" },
    { label: "HORIZON", horizon: true },
    { label: "FUEL", value: plane.fuel, min: 0, max: 100, unit: "%" },
  ];
  gauges.forEach((gauge, i) => {
    const cx = px + 68 + i * 112;
    const cy = py + 52;
    drawGauge(ctx, cx, cy, 42, gauge, plane, time);
  });
}

function drawGauge(ctx, cx, cy, r, gauge, plane, time) {
  // Bezel + face.
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = "#2a3348";
  ctx.fill();
  ctx.strokeStyle = "rgba(190,215,255,0.5)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#0a1424";
  ctx.fill();
  if (gauge.horizon) {
    // Artificial horizon: sky/ground split rolls and pitches with the plane.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy + clamp(plane.pitch, -0.5, 0.5) * r * 0.9);
    ctx.rotate(-plane.bank);
    ctx.fillStyle = "#2b5f9e";
    ctx.fillRect(-r - 8, -r - 20, (r + 8) * 2, r + 20);
    ctx.fillStyle = "#6e4a2f";
    ctx.fillRect(-r - 8, 0, (r + 8) * 2, r + 24);
    ctx.fillStyle = "#eef4ff";
    ctx.fillRect(-r - 8, -1.2, (r + 8) * 2, 2.4);
    ctx.restore();
    // Fixed aircraft symbol.
    ctx.strokeStyle = PALETTE.hudAmber;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx - 8, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx + 24, cy);
    ctx.stroke();
    text(ctx, "HORIZON", cx, cy + r + 16, 11, PALETTE.textDim, 700, "center");
    return;
  }
  const frac = clamp((gauge.value - gauge.min) / (gauge.max - gauge.min), 0, 1);
  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  // Tick marks.
  for (let i = 0; i <= 10; i++) {
    const a = startA + (i / 10) * sweep;
    const major = i % 5 === 0;
    ctx.strokeStyle = i >= 9 && gauge.label === "AIRSPEED" ? PALETTE.hudRed : "rgba(200,225,255,0.75)";
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - (major ? 11 : 7)), cy + Math.sin(a) * (r - (major ? 11 : 7)));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  // Coloured arc showing the healthy band.
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, startA, startA + frac * sweep);
  ctx.strokeStyle = gauge.label === "FUEL" && gauge.value < 18 ? PALETTE.hudRed : PALETTE.hudGreen;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // Needle with a whisper of vibration at high throttle.
  const jitter = plane.throttle > 0.7 ? Math.sin(time * 47 + cx) * 0.008 : 0;
  const a = startA + frac * sweep + jitter;
  ctx.strokeStyle = "#ffb84d";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * 8, cy - Math.sin(a) * 8);
  ctx.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13));
  ctx.stroke();
  ctx.fillStyle = "#dfe9f7";
  ctx.beginPath();
  ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, String(Math.round(gauge.value)), cx, cy + 22, 14, PALETTE.textMain, 800, "center");
  text(ctx, gauge.label, cx, cy + r + 16, 11, PALETTE.textDim, 700, "center");
}

// Right-edge vertical route strip: 14 strips, storms, lighthouses, you.
function drawMinimap(ctx, game, width, height) {
  const { plane, career, effects } = game;
  const mw = 86;
  const mh = Math.min(430, height - 300);
  const mx = width - mw - 14;
  const my = 76;
  panel(ctx, mx, my, mw, mh, 0.78);
  text(ctx, "FJORD", mx + mw / 2, my + 20, 12, PALETTE.textDim, 800, "center");
  const top = my + 34;
  const bottom = my + mh - 16;
  const yToMap = (y) => bottom - clamp(y / 24500, 0, 1) * (bottom - top);
  const xToMap = (x, y) => mx + mw / 2 + clamp((x - fjordCentreX(y)) / 2600, -1, 1) * (mw / 2 - 12);
  // Fjord water ribbon.
  ctx.strokeStyle = "rgba(70,140,220,0.75)";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let y = 0; y <= 24500; y += 900) {
    const px = xToMap(fjordCentreX(y), y);
    const py = yToMap(y);
    if (y === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Storm fronts as violet blobs.
  for (const storm of STORMS) {
    ctx.beginPath();
    ctx.arc(xToMap(storm.x, storm.y), yToMap(storm.y), 15, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(168,110,255,0.4)";
    ctx.fill();
    ctx.strokeStyle = "rgba(200,160,255,0.8)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // Strips + lighthouses.
  for (const strip of STRIPS) {
    const px = xToMap(strip.x, strip.y);
    const py = yToMap(strip.y);
    ctx.fillStyle = "#ffe2ae";
    ctx.fillRect(px - 3.4, py - 1.6, 6.8, 3.2);
  }
  for (const lh of LIGHTHOUSES) {
    const px = xToMap(lh.x, lh.y);
    const py = yToMap(lh.y);
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = career.lightsLit.includes(lh.id) ? "#fff3b0" : "#ff5040";
    ctx.fill();
  }
  // Target + route line.
  if (game.target) {
    const tx = xToMap(game.target.x, game.target.y);
    const ty = yToMap(game.target.y);
    ctx.strokeStyle = "rgba(255,207,122,0.75)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xToMap(plane.x, plane.y), yToMap(plane.y));
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = PALETTE.hudAmber;
    ctx.lineWidth = 2;
    ctx.strokeRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }
  // You: a little red plane triangle pointing along heading.
  const px = xToMap(plane.x, plane.y);
  const py = yToMap(plane.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.heading);
  ctx.fillStyle = "#ff5a2a";
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  if (!effects.minimapFull) {
    text(ctx, "radio = full map", mx + mw / 2, my + mh - 4, 8.5, "rgba(150,175,215,0.75)", 600, "center");
  }
}

function drawWarnings(ctx, game, width, height) {
  const { plane, time } = game;
  const warnings = [];
  if (plane.stalled) warnings.push("STALL");
  if (plane.fuel < 15 && plane.fuel > 0) warnings.push("LOW FUEL");
  if (plane.fuel <= 0) warnings.push("ENGINE OUT — GLIDE!");
  if (plane.hull < 35) warnings.push("HULL CRITICAL");
  if (plane.turbulence > 0.25) warnings.push("AURORA STORM");
  warnings.forEach((warning, i) => {
    if ((time * 2 + i * 0.3) % 1 > 0.72) return; // blink
    const y = 86 + i * 34;
    panel(ctx, width / 2 - 110, y, 220, 28, 0.85);
    text(ctx, "⚠ " + warning, width / 2, y + 20, 15, PALETTE.hudRed, 800, "center");
  });
}

function drawToasts(ctx, game, width, height) {
  game.toasts.forEach((toast, i) => {
    const alpha = clamp(toast.life / 0.6, 0, 1);
    const y = height * 0.3 + i * 40;
    ctx.save();
    ctx.globalAlpha = alpha;
    panel(ctx, width / 2 - 280, y - 26, 560, 38, 0.88);
    text(ctx, toast.text, width / 2, y, 17, toast.colour || PALETTE.hudGreen, 800, "center");
    ctx.restore();
  });
}

// Thin title overlay over live gameplay: press anything to fly.
export function drawTitleOverlay(ctx, game, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.42);
  grad.addColorStop(0, "rgba(3,6,16,0.72)");
  grad.addColorStop(1, "rgba(3,6,16,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height * 0.42);
  text(ctx, "✦ " + GAME_SHORT_TITLE + " ✦", width / 2, 74, 46, "#ffffff", 900, "center");
  text(ctx, GAME_TAGLINE, width / 2, 106, 17.5, "#cfe4ff", 600, "center");
  text(ctx, "9 sorties · 14 fjord strips · 3 aurora storms · 12 refits · 18 feats",
    width / 2, 132, 15, PALETTE.hudAmber, 700, "center");
  const blink = (game.time * 1.1) % 1 < 0.68;
  if (blink) {
    panel(ctx, width / 2 - 240, height - 196, 480, 44, 0.88);
    text(ctx, "PRESS ANY KEY / CLICK TO FLY", width / 2, height - 167, 20, PALETTE.hudGreen, 900, "center");
  }
  text(ctx, "W/S throttle · Arrows pitch+bank · Space flare · F flaps · G skis · H hangar",
    width / 2, height - 132, 14, "rgba(220,235,255,0.92)", 600, "center");
}

export function drawPauseOverlay(ctx, width, height) {
  ctx.fillStyle = "rgba(3,6,16,0.55)";
  ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 230, height / 2 - 170, 460, 330, 0.94);
  text(ctx, "PAUSED", width / 2, height / 2 - 118, 34, "#ffffff", 900, "center");
  KEYS_HELP.forEach(([key, action], i) => {
    text(ctx, key, width / 2 - 200, height / 2 - 76 + i * 24, 14.5, PALETTE.hudAmber, 700);
    text(ctx, action, width / 2 + 200, height / 2 - 76 + i * 24, 14.5, PALETTE.textMain, 600, "right");
  });
  text(ctx, "P resume · R restart sortie · H hangar", width / 2, height / 2 + 132, 14.5, PALETTE.hudGreen, 700, "center");
}

export function drawEndOverlay(ctx, game, width, height) {
  const { plane, sortie, score, career, endState } = game;
  ctx.fillStyle = "rgba(3,6,16,0.5)";
  ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 320, height / 2 - 190, 640, 380, 0.95);
  if (endState === "crashed") {
    text(ctx, "💥 SORTIE LOST", width / 2, height / 2 - 128, 36, PALETTE.hudRed, 900, "center");
    text(ctx, plane.crashReason, width / 2, height / 2 - 92, 16.5, PALETTE.textMain, 600, "center");
  } else {
    text(ctx, "🏆 SORTIE COMPLETE", width / 2, height / 2 - 128, 36, PALETTE.hudGreen, 900, "center");
    text(ctx, sortie.name + " — the fjord glows a little brighter.", width / 2, height / 2 - 92, 16.5, PALETTE.textMain, 600, "center");
  }
  const lines = [
    ["Score", String(Math.round(score))],
    ["Time", formatClock(game.sortieTime) + "  (par " + formatClock(sortie.parSeconds) + ")"],
    ["Rings threaded", game.ringsPassed + (game.rings.length ? " / " + game.rings.length : "")],
    ["Landing", plane.lastLanding ? plane.lastLanding.grade.toUpperCase() + " at " + plane.lastLanding.stripName : "—"],
    ["Salvage", String(career.salvage)],
    ["Lighthouses lit", career.lightsLit.length + " / 7"],
    ["Feats", career.feats.length + " / 18"],
  ];
  lines.forEach(([label, value], i) => {
    text(ctx, label, width / 2 - 260, height / 2 - 48 + i * 32, 16, PALETTE.textDim, 700);
    text(ctx, value, width / 2 + 260, height / 2 - 48 + i * 32, 16.5, PALETTE.textMain, 800, "right");
  });
  text(ctx, "H hangar (next sortie + refits) · R fly it again", width / 2, height / 2 + 162, 16, PALETTE.hudAmber, 800, "center");
}

// Hangar: pick 1–9 sorties, buy 12 refits with salvage, view 18 feats.
export function drawHangar(ctx, game, width, height) {
  ctx.fillStyle = "rgba(3,7,18,0.78)";
  ctx.fillRect(0, 0, width, height);
  const { career, hangarCursor } = game;
  text(ctx, "🛠 NORTHLIGHT HANGAR", 44, 56, 32, "#ffffff", 900);
  text(ctx, "Salvage " + career.salvage + "  ·  Lights " + career.lightsLit.length + "/7  ·  Feats " +
    career.feats.length + "/18  ·  H / Esc back to flying", width - 44, 56, 16, PALETTE.hudAmber, 800, "right");

  // Left column: 9 sorties.
  panel(ctx, 36, 78, 560, 452, 0.92);
  text(ctx, "SORTIES — press 1–9 to fly", 56, 108, 17, PALETTE.hudAmber, 800);
  SORTIES.forEach((sortie, i) => {
    const y = 122 + i * 44;
    const done = career.completedSorties.includes(sortie.id);
    const best = career.bestScores[sortie.id];
    if (i === hangarCursor) {
      ctx.fillStyle = "rgba(255,190,90,0.16)";
      roundRect(ctx, 48, y - 4, 536, 40, 8);
      ctx.fill();
    }
    text(ctx, (i + 1) + ". " + sortie.name, 60, y + 16, 16.5, done ? PALETTE.hudGreen : PALETTE.textMain, 800);
    text(ctx, (done ? "✓ " : "") + "+" + sortie.reward + " salvage · par " + formatClock(sortie.parSeconds) +
      (best ? " · best " + best : ""), 572, y + 16, 13, PALETTE.textDim, 600, "right");
    text(ctx, sortie.brief, 60, y + 33, 12.5, "rgba(190,210,240,0.85)", 500);
  });

  // Right column: 12 refits in two sub-columns, click/keys handled in main.
  panel(ctx, 620, 78, width - 656, 452, 0.92);
  text(ctx, "REFITS — click to buy with salvage", 640, 108, 17, PALETTE.hudAmber, 800);
  REFITS.forEach((refit, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 636 + col * ((width - 688) / 2);
    const y = 122 + row * 66;
    const w = (width - 688) / 2 - 8;
    const owned = career.ownedRefits.includes(refit.id);
    const afford = career.salvage >= refit.cost;
    ctx.fillStyle = owned ? "rgba(80,200,130,0.16)" : afford ? "rgba(255,190,90,0.12)" : "rgba(120,140,180,0.08)";
    roundRect(ctx, x, y, w, 58, 8);
    ctx.fill();
    ctx.strokeStyle = owned ? "rgba(110,255,170,0.6)" : "rgba(150,185,235,0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, refit.name, x + 10, y + 20, 13.5, owned ? PALETTE.hudGreen : PALETTE.textMain, 800);
    text(ctx, owned ? "OWNED ✓" : refit.cost + " salvage", x + w - 10, y + 20, 12.5,
      owned ? PALETTE.hudGreen : afford ? PALETTE.hudAmber : PALETTE.hudRed, 800, "right");
    wrapText(ctx, refit.desc, x + 10, y + 38, w - 18, 12, "rgba(195,215,245,0.92)");
    refit._hit = { x, y, w, h: 58 };
  });

  // Bottom strip: 18 feats as lit/unlit badges.
  panel(ctx, 36, 544, width - 72, 148, 0.92);
  text(ctx, "FEATS OF THE POLAR NIGHT", 56, 574, 16, PALETTE.hudAmber, 800);
  FEATS.forEach((feat, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 56 + col * ((width - 112) / 6);
    const y = 588 + row * 34;
    const got = career.feats.includes(feat.id);
    text(ctx, (got ? "★ " : "☆ ") + feat.name, x, y + 14, 13,
      got ? PALETTE.hudGreen : "rgba(160,185,225,0.75)", got ? 800 : 600);
  });
  text(ctx, "14 strips: " + STRIPS.map((s) => s.name).join(" · "), 56, 684, 11.5, "rgba(170,195,235,0.8)", 500);
}

function wrapText(ctx, str, x, y, maxWidth, size, colour) {
  ctx.font = `500 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillStyle = colour;
  const words = str.split(" ");
  let line = "";
  let ly = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, ly);
      line = word;
      ly += size + 3;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, ly);
}
