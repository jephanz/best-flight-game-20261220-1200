// Pseudo-3D chase-view renderer: polar sky, aurora curtains, parallax
// mountains, a projected terrain mesh, lit strips, villages, lighthouses,
// golden rings, storm fronts, snow, and the hero ski-plane.
import { VIEW, PALETTE, clamp, lerp, wrapAngle, hashNoise, formatDistance } from "./config.js";
import {
  STRIPS, LIGHTHOUSES, VILLAGES, STORMS, STARS, ICE_FLOES,
  terrainHeight, isWater, fjordCentreX, stormAt,
} from "./world.js";
import { drawAircraft } from "./aircraft.js";

// Camera projection: world (x east, y north, alt) -> screen pixels.
export function makeProjector(plane, width, height) {
  const fx = Math.sin(plane.heading);
  const fy = Math.cos(plane.heading);
  const rx = fy; // right vector
  const ry = -fx;
  const camX = plane.x - fx * VIEW.cameraBack;
  const camY = plane.y - fy * VIEW.cameraBack;
  const camAlt = plane.alt + VIEW.cameraUp;
  const cx = width / 2;
  const horizonY = height * VIEW.horizonRatio + plane.pitch * height * 0.52;
  const roll = -plane.bank * 0.52;
  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);
  return function project(x, y, alt) {
    const dx = x - camX;
    const dy = y - camY;
    const fwd = dx * fx + dy * fy;
    const right = dx * rx + dy * ry;
    const up = alt - camAlt;
    if (fwd < VIEW.nearPlane) return null;
    const scale = VIEW.focal / fwd;
    let sx = cx + right * scale;
    let sy = horizonY - up * scale;
    // Roll the whole world opposite the bank, around screen centre.
    const ox = sx - cx;
    const oy = sy - height / 2;
    sx = cx + ox * cosR - oy * sinR;
    sy = height / 2 + ox * sinR + oy * cosR;
    return { x: sx, y: sy, fwd, scale };
  };
}

export function renderScene(ctx, game, width, height) {
  const { plane, time } = game;
  const project = makeProjector(plane, width, height);
  const stormHit = stormAt(plane.x, plane.y);
  const stormStrength = stormHit ? stormHit.strength : 0;

  drawSky(ctx, game, width, height, stormStrength);
  drawAurora(ctx, game, width, height, stormStrength);
  drawMountainSilhouettes(ctx, game, width, height);
  drawTerrainMesh(ctx, game, project, width, height);
  drawIceFloes(ctx, project);
  drawStrips(ctx, game, project);
  drawVillages(ctx, game, project);
  drawLighthouses(ctx, game, project);
  drawStormCurtains(ctx, game, project, width, height);
  drawRings(ctx, game, project);
  drawFlares(ctx, game, project);
  drawPlaneShadow(ctx, game, project);
  drawTargetMarker(ctx, game, project, width, height);

  // The aircraft itself: big, centred low, always the hero of the frame.
  const shakeX = plane.shake ? (hashNoise(Math.floor(time * 40)) - 0.5) * plane.shake * 14 : 0;
  const shakeY = plane.shake ? (hashNoise(Math.floor(time * 40) + 9) - 0.5) * plane.shake * 10 : 0;
  drawAircraft(ctx, plane, width / 2 + shakeX, height * 0.66 + shakeY, width / 1280, time);

  drawSnowfall(ctx, game, width, height, stormStrength);
  if (stormStrength > 0.03) {
    // Whiteout squall inside a storm front.
    ctx.fillStyle = `rgba(190,215,245,${stormStrength * 0.17})`;
    ctx.fillRect(0, 0, width, height);
    const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.24, width / 2, height / 2, height * 0.85);
    vg.addColorStop(0, "rgba(10,16,40,0)");
    vg.addColorStop(1, `rgba(24,20,64,${stormStrength * 0.5})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
  }
  // Gentle vignette to seat the HUD.
  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.55, width / 2, height / 2, height * 1.05);
  vignette.addColorStop(0, "rgba(0,0,10,0)");
  vignette.addColorStop(1, "rgba(0,0,12,0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function drawSky(ctx, game, width, height, stormStrength) {
  const { plane, time } = game;
  const horizonY = height * VIEW.horizonRatio + plane.pitch * height * 0.52;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, stormStrength > 0.2 ? "#2a2f6e" : PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Stars, fixed to the sky dome, drifting with heading.
  for (const star of STARS) {
    const rel = wrapAngle(star.azimuth - plane.heading);
    if (Math.abs(rel) > 1.25) continue;
    const sx = width / 2 + Math.tan(rel) * VIEW.focal;
    const sy = horizonY - Math.tan(star.elevation) * VIEW.focal * 0.62;
    if (sy < -4 || sy > horizonY) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 2.2 + star.twinkle);
    ctx.globalAlpha = tw * (1 - stormStrength * 0.75);
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The moon, high over the north end of the fjord.
  const moonRel = wrapAngle(0.42 - plane.heading);
  if (Math.abs(moonRel) < 1.2) {
    const mx = width / 2 + Math.tan(moonRel) * VIEW.focal;
    const my = horizonY - height * 0.34;
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
    halo.addColorStop(0, "rgba(244,236,216,0.5)");
    halo.addColorStop(1, "rgba(244,236,216,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(mx, my, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(190,180,150,0.55)";
    for (const [ox, oy, r] of [[-9, -6, 6], [8, 9, 4.5], [12, -11, 3.4], [-14, 10, 3]]) {
      ctx.beginPath();
      ctx.arc(mx + ox, my + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Three waving aurora curtains; they blaze brighter inside storm fronts.
function drawAurora(ctx, game, width, height, stormStrength) {
  const { plane, time } = game;
  const horizonY = height * VIEW.horizonRatio + plane.pitch * height * 0.52;
  const bands = [
    { base: 0.1, amp: 46, colour: PALETTE.auroraGreen, alpha: 0.46, speed: 0.16, depth: 150 },
    { base: 0.2, amp: 58, colour: PALETTE.auroraTeal, alpha: 0.24, speed: 0.11, depth: 190 },
    { base: 0.3, amp: 40, colour: PALETTE.auroraViolet, alpha: 0.36, speed: 0.2, depth: 130 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let b = 0; b < bands.length; b++) {
    const band = bands[b];
    const boost = 1 + stormStrength * 1.5;
    ctx.beginPath();
    const steps = 44;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * width;
      const wave =
        Math.sin(i * 0.42 + time * band.speed * 6 + plane.heading * 2 + b * 2.1) * band.amp +
        Math.sin(i * 0.13 - time * band.speed * 3.1) * band.amp * 0.7;
      const y = horizonY * band.base + wave + height * 0.04 * b;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const x = (i / steps) * width;
      const wave =
        Math.sin(i * 0.42 + time * band.speed * 6 + plane.heading * 2 + b * 2.1) * band.amp +
        Math.sin(i * 0.13 - time * band.speed * 3.1) * band.amp * 0.7;
      const y = horizonY * band.base + wave + height * 0.04 * b;
      const ray = 0.72 + 0.28 * Math.sin(i * 1.7 + time * 1.3 + b);
      ctx.lineTo(x, y + band.depth * ray);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
    grad.addColorStop(0, band.colour + "0)");
    grad.addColorStop(0.35, band.colour + Math.min(0.85, band.alpha * boost).toFixed(3) + ")");
    grad.addColorStop(1, band.colour + "0)");
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}

// Far ridge silhouettes for parallax depth above the terrain mesh.
function drawMountainSilhouettes(ctx, game, width, height) {
  const { plane } = game;
  const horizonY = height * VIEW.horizonRatio + plane.pitch * height * 0.52;
  const layers = [
    { colour: "#22355e", amp: 118, seed: 3.7, lift: 6 },
    { colour: "#2c4470", amp: 82, seed: 8.2, lift: 0 },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * width;
      const bearing = plane.heading + (i / steps - 0.5) * 1.9;
      const n =
        Math.abs(Math.sin(bearing * 5.3 + layer.seed)) * 0.62 +
        Math.abs(Math.sin(bearing * 11.7 + layer.seed * 2)) * 0.38;
      const y = horizonY - layer.lift - n * layer.amp * clamp(1.25 - plane.alt / 900, 0.35, 1.2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, horizonY + 4);
    ctx.closePath();
    ctx.fillStyle = layer.colour;
    ctx.fill();
    // Snow glints along the ridge line.
    ctx.strokeStyle = "rgba(200,220,250,0.35)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

// Projected ground mesh: rows of terrain/water quads, far to near, fogged.
function drawTerrainMesh(ctx, game, project, width, height) {
  const { plane, time } = game;
  const fx = Math.sin(plane.heading);
  const fy = Math.cos(plane.heading);
  const rx = fy;
  const ry = -fx;
  const rows = [36, 70, 115, 175, 255, 370, 530, 750, 1050, 1450, 2000, 2750, 3750, 5100, 7000, 9200];
  const cols = 27;
  const grid = rows.map((dist) => {
    const halfWidth = dist * 1.55 + 120;
    const points = [];
    for (let c = 0; c < cols; c++) {
      const right = -halfWidth + (2 * halfWidth * c) / (cols - 1);
      const wx = plane.x + fx * dist + rx * right;
      const wy = plane.y + fy * dist + ry * right;
      const h = terrainHeight(wx, wy);
      points.push({ wx, wy, h, water: isWater(wx, wy), p: project(wx, wy, h) });
    }
    return points;
  });
  for (let r = rows.length - 2; r >= 0; r--) {
    const fog = clamp(rows[r] / 8200, 0, 0.88);
    for (let c = 0; c < cols - 1; c++) {
      const a = grid[r][c];
      const b = grid[r][c + 1];
      const cFar = grid[r + 1][c + 1];
      const dFar = grid[r + 1][c];
      if (!a.p || !b.p || !cFar.p || !dFar.p) continue;
      const avgH = (a.h + b.h + cFar.h + dFar.h) / 4;
      const waterCount = [a, b, cFar, dFar].filter((q) => q.water).length;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(cFar.p.x, cFar.p.y);
      ctx.lineTo(dFar.p.x, dFar.p.y);
      ctx.closePath();
      ctx.fillStyle = groundColour(avgH, waterCount, fog, time, a.wx + a.wy);
      ctx.fill();
    }
  }
  // Aurora shimmer path on the fjord water, straight ahead.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const dist = 260 + i * 190;
    const wx = plane.x + fx * dist + Math.sin(time * 0.7 + i * 1.9) * 90;
    const wy = plane.y + fy * dist;
    if (!isWater(wx, wy)) continue;
    const p = project(wx, wy, 0);
    if (!p) continue;
    const w = clamp(15000 / dist, 8, 120);
    ctx.fillStyle = `rgba(80,255,190,${0.1 * (1 - dist / 5600)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, Math.max(1.6, w * 0.09), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function groundColour(height, waterCount, fog, time, seed) {
  let r, g, b;
  if (waterCount >= 3) {
    const shimmer = 0.5 + 0.5 * Math.sin(time * 1.4 + seed * 0.012);
    r = 10 + shimmer * 14; g = 30 + shimmer * 26; b = 64 + shimmer * 44;
  } else {
    // Continuous height ramp: shore snow -> foothills -> flanks -> moonlit caps.
    const stops = [
      [0, 158, 180, 216],
      [120, 128, 156, 202],
      [420, 96, 124, 176],
      [800, 150, 172, 212],
      [1200, 196, 212, 240],
    ];
    let lo = stops[0];
    let hi = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) {
      if (height >= stops[i][0] && height <= stops[i + 1][0]) {
        lo = stops[i];
        hi = stops[i + 1];
        break;
      }
    }
    const t = clamp((height - lo[0]) / Math.max(1, hi[0] - lo[0]), 0, 1);
    r = lerp(lo[1], hi[1], t);
    g = lerp(lo[2], hi[2], t);
    b = lerp(lo[3], hi[3], t);
  }
  // Slope shading variation so the mesh reads as terrain, not flat bands.
  const shade = 0.94 + 0.06 * Math.sin(seed * 0.004);
  r *= shade; g *= shade; b *= shade;
  // Fog toward the horizon sky colour.
  r = lerp(r, 27, fog); g = lerp(g, 47, fog); b = lerp(b, 94, fog);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawIceFloes(ctx, project) {
  for (const floe of ICE_FLOES) {
    const p = project(floe.x, floe.y, 1);
    if (!p || p.fwd > 4200) continue;
    const rx = floe.r * p.scale;
    if (rx < 2) continue;
    ctx.beginPath();
    for (let i = 0; i <= 7; i++) {
      const a = floe.rot + (i / 7) * Math.PI * 2;
      const rr = rx * (0.72 + hashNoise(floe.x + i * 13) * 0.4);
      const px = p.x + Math.cos(a) * rr;
      const py = p.y + Math.sin(a) * rr * 0.32;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(214,230,250,0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(140,180,230,0.7)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// Snow runways with amber edge lights, threshold bars, and name boards.
function drawStrips(ctx, game, project) {
  const { plane, effects } = game;
  for (const strip of STRIPS) {
    const dist = Math.hypot(plane.x - strip.x, plane.y - strip.y);
    if (dist > 6500) continue;
    const fx = Math.sin(strip.heading);
    const fy = Math.cos(strip.heading);
    const rx = fy;
    const ry = -fx;
    const hl = strip.length / 2;
    const hw = strip.width / 2;
    const corners = [
      [strip.x - fx * hl - rx * hw, strip.y - fy * hl - ry * hw],
      [strip.x - fx * hl + rx * hw, strip.y - fy * hl + ry * hw],
      [strip.x + fx * hl + rx * hw, strip.y + fy * hl + ry * hw],
      [strip.x + fx * hl - rx * hw, strip.y + fy * hl - ry * hw],
    ].map(([x, y]) => project(x, y, strip.elevation));
    if (corners.some((p) => !p)) continue;
    ctx.beginPath();
    corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = "#5f7fb8";
    ctx.fill();
    ctx.strokeStyle = "rgba(30,50,90,0.9)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Centreline dashes.
    ctx.strokeStyle = "rgba(70,100,160,0.85)";
    ctx.lineWidth = clamp(900 / dist, 1, 4);
    ctx.setLineDash([10, 12]);
    const a = project(strip.x - fx * hl, strip.y - fy * hl, strip.elevation + 0.5);
    const b = project(strip.x + fx * hl, strip.y + fy * hl, strip.elevation + 0.5);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Edge lights: the amber necklace every night pilot dreams of.
    const lightCount = 11;
    for (let i = 0; i < lightCount; i++) {
      const t = -hl + (strip.length * i) / (lightCount - 1);
      for (const side of [-1, 1]) {
        const p = project(
          strip.x + fx * t + rx * side * (hw + 4),
          strip.y + fy * t + ry * side * (hw + 4),
          strip.elevation + 1.6
        );
        if (!p) continue;
        const r = clamp(2600 / p.fwd, 1.2, 5.5) * effects.lampGlow;
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
        glow.addColorStop(0, "rgba(255,190,90,0.95)");
        glow.addColorStop(1, "rgba(255,160,60,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe2ae";
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Threshold bars at both ends.
    ctx.fillStyle = "#ffffff";
    for (const end of [-1, 1]) {
      for (let bar = -2; bar <= 2; bar++) {
        const p = project(
          strip.x + fx * end * (hl - 26) + rx * bar * (hw / 2.6),
          strip.y + fy * end * (hl - 26) + ry * bar * (hw / 2.6),
          strip.elevation + 0.6
        );
        if (!p) continue;
        const w = clamp(5200 / p.fwd, 1.5, 9);
        ctx.fillRect(p.x - w / 2, p.y - w / 4, w, w / 2);
      }
    }
    if (dist < 2600) {
      const label = project(strip.x, strip.y, strip.elevation + 34);
      if (label) {
        ctx.font = `700 ${clamp(15000 / dist, 11, 21)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(4,10,24,0.55)";
        const text = strip.name.toUpperCase();
        const w = ctx.measureText(text).width + 16;
        ctx.fillRect(label.x - w / 2, label.y - 15, w, 22);
        ctx.fillStyle = "#ffe2ae";
        ctx.fillText(text, label.x, label.y);
      }
    }
  }
}

// Fishing villages: dark cabins, warm windows, reflections on the water.
function drawVillages(ctx, game, project) {
  const { plane, time } = game;
  for (const village of VILLAGES) {
    const dist = Math.hypot(plane.x - village.x, plane.y - village.y);
    if (dist > 3800) continue;
    for (const house of village.houses) {
      const hx = village.x + house.dx;
      const hy = village.y + house.dy;
      const base = project(hx, hy, 16);
      const roof = project(hx, hy, 16 + house.h);
      if (!base || !roof) continue;
      const w = clamp(house.w * base.scale, 1.5, 46);
      const h = Math.max(1.5, base.y - roof.y);
      if (w < 2) continue;
      ctx.fillStyle = house.roof > 0.5 ? "#3a2c28" : "#2c3448";
      ctx.fillRect(base.x - w / 2, roof.y, w, h);
      ctx.fillStyle = "#e8f0fc"; // snow roof
      ctx.beginPath();
      ctx.moveTo(base.x - w / 2 - 2, roof.y + 1);
      ctx.lineTo(base.x, roof.y - h * 0.42);
      ctx.lineTo(base.x + w / 2 + 2, roof.y + 1);
      ctx.closePath();
      ctx.fill();
      // Lit windows.
      const flicker = 0.82 + 0.18 * Math.sin(time * 3 + hx);
      ctx.fillStyle = `rgba(255,207,122,${house.lit * flicker})`;
      const winW = Math.max(1, w * 0.16);
      ctx.fillRect(base.x - w * 0.28, roof.y + h * 0.38, winW, Math.max(1, h * 0.3));
      ctx.fillRect(base.x + w * 0.14, roof.y + h * 0.38, winW, Math.max(1, h * 0.3));
      // Window light shimmering on the fjord beside the village.
      if (dist < 2200) {
        const refl = project(hx - Math.sign(house.dx || 1) * 60, hy, 0.5);
        if (refl) {
          ctx.fillStyle = `rgba(255,190,100,${0.16 * house.lit})`;
          ctx.beginPath();
          ctx.ellipse(refl.x, refl.y, w * 0.7, Math.max(1, w * 0.12), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

// Lighthouses: striped towers; lit ones sweep a beam across the fjord.
function drawLighthouses(ctx, game, project) {
  const { plane, time, career } = game;
  for (const lh of LIGHTHOUSES) {
    const dist = Math.hypot(plane.x - lh.x, plane.y - lh.y);
    if (dist > 7000) continue;
    const lit = career.lightsLit.includes(lh.id);
    const base = project(lh.x, lh.y, 4);
    const top = project(lh.x, lh.y, 4 + lh.height);
    if (!base || !top) continue;
    const w = clamp(15 * base.scale, 2, 34);
    const h = Math.max(3, base.y - top.y);
    // Rocky islet.
    ctx.fillStyle = "#33415e";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, w * 2.1, Math.max(2, w * 0.5), 0, 0, Math.PI * 2);
    ctx.fill();
    // Striped tower, bands narrowing toward the lamp.
    const bands = 5;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands;
      const t1 = (i + 1) / bands;
      const y0 = base.y - h * t0;
      const y1 = base.y - h * t1;
      const w0 = w * (1 - t0 * 0.42);
      const w1 = w * (1 - t1 * 0.42);
      ctx.fillStyle = i % 2 === 0 ? "#e8451f" : "#f2ede2";
      ctx.beginPath();
      ctx.moveTo(base.x - w0 / 2, y0);
      ctx.lineTo(base.x + w0 / 2, y0);
      ctx.lineTo(base.x + w1 / 2, y1);
      ctx.lineTo(base.x - w1 / 2, y1);
      ctx.closePath();
      ctx.fill();
    }
    // Lamp room + roof.
    ctx.fillStyle = "#1c2436";
    ctx.fillRect(base.x - w * 0.34, top.y - h * 0.1, w * 0.68, h * 0.11);
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.42, top.y - h * 0.1);
    ctx.lineTo(base.x, top.y - h * 0.24);
    ctx.lineTo(base.x + w * 0.42, top.y - h * 0.1);
    ctx.closePath();
    ctx.fillStyle = "#8c2b12";
    ctx.fill();
    const lampY = top.y - h * 0.045;
    if (lit) {
      // Sweeping twin beams.
      const beamAngle = time * 0.55 + lh.beamPhase;
      for (const dir of [0, Math.PI]) {
        const bx = Math.sin(beamAngle + dir) * 1500;
        const by = Math.cos(beamAngle + dir) * 1500;
        const tip = project(lh.x + bx, lh.y + by, 10);
        if (!tip) continue;
        const grad = ctx.createLinearGradient(base.x, lampY, tip.x, tip.y);
        grad.addColorStop(0, "rgba(255,238,180,0.5)");
        grad.addColorStop(1, "rgba(255,238,180,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(base.x, lampY);
        ctx.lineTo(tip.x, tip.y - clamp(9000 / dist, 4, 26));
        ctx.lineTo(tip.x, tip.y + clamp(9000 / dist, 4, 26));
        ctx.closePath();
        ctx.fill();
      }
      const glow = ctx.createRadialGradient(base.x, lampY, 0, base.x, lampY, w * 2.6);
      glow.addColorStop(0, "rgba(255,244,200,0.95)");
      glow.addColorStop(1, "rgba(255,220,140,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(base.x, lampY, w * 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dark lighthouse: a faint red blink begs for a flare.
      const blink = (time * 0.8 + lh.beamPhase) % 1 < 0.12;
      ctx.fillStyle = blink ? "#ff5040" : "rgba(120,40,36,0.8)";
      ctx.beginPath();
      ctx.arc(base.x, lampY, Math.max(1.6, w * 0.16), 0, Math.PI * 2);
      ctx.fill();
      if (dist < 3000) {
        ctx.font = `700 ${clamp(13000 / dist, 10, 18)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffb3a6";
        ctx.fillText(lh.name.toUpperCase() + " — DARK", base.x, top.y - h * 0.32);
      }
    }
  }
}

// Storm fronts seen from outside: towering aurora curtains on the horizon.
function drawStormCurtains(ctx, game, project, width, height) {
  const { plane, time } = game;
  for (const storm of STORMS) {
    const dist = Math.hypot(plane.x - storm.x, plane.y - storm.y);
    if (dist > 11000 || dist < storm.radius * 0.55) continue;
    const centre = project(storm.x, storm.y, 0);
    if (!centre) continue;
    const w = clamp((storm.radius * 2 * VIEW.focal) / dist, 60, width * 1.2);
    const topY = centre.y - clamp((950 * VIEW.focal) / dist, 40, height * 0.62);
    const colour =
      storm.hue === "violet" ? PALETTE.auroraViolet :
      storm.hue === "teal" ? PALETTE.auroraTeal : PALETTE.auroraGreen;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let ray = 0; ray < 22; ray++) {
      const t = ray / 21;
      const x = centre.x - w / 2 + t * w;
      const sway = Math.sin(time * 0.9 + ray * 1.7) * w * 0.02;
      const rayTop = topY + Math.abs(t - 0.5) * (centre.y - topY) * 0.55 +
        Math.sin(ray * 2.3 + time * 1.4) * 14;
      const grad = ctx.createLinearGradient(0, rayTop, 0, centre.y);
      grad.addColorStop(0, colour + "0)");
      grad.addColorStop(0.4, colour + "0.17)");
      grad.addColorStop(1, colour + "0.05)");
      ctx.fillStyle = grad;
      ctx.fillRect(x + sway, rayTop, Math.max(2, w / 30), centre.y - rayTop);
    }
    ctx.restore();
    if (dist < 6500) {
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(220,240,255,0.9)";
      ctx.fillText(storm.name.toUpperCase() + " — AURORA STORM", centre.x, topY - 12);
    }
  }
}

// Golden slalom rings: glowing hoops you thread with the whole aeroplane.
function drawRings(ctx, game, project) {
  const { rings, time } = game;
  if (!rings || rings.length === 0) return;
  const nextIndex = rings.findIndex((r) => !r.passed && !r.missed);
  // Draw far rings first so near ones overlap correctly.
  const ordered = rings
    .map((ring, i) => ({ ring, i, d: Math.hypot(game.plane.x - ring.x, game.plane.y - ring.y) }))
    .sort((a, b) => b.d - a.d);
  for (const { ring, i } of ordered) {
    if (ring.passed || ring.missed) continue;
    const isNext = i === nextIndex;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.05 : 1;
    const points = [];
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const p = project(
        ring.x + Math.cos(a) * ring.radius * pulse,
        ring.y,
        ring.alt + Math.sin(a) * ring.radius * pulse
      );
      if (!p) { points.length = 0; break; }
      points.push(p);
    }
    if (points.length === 0) continue;
    const centre = project(ring.x, ring.y, ring.alt);
    const lineW = clamp(5200 / (centre ? centre.fwd : 900), 2, 13);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.beginPath();
    points.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = isNext ? "rgba(255,211,77,0.4)" : "rgba(255,190,70,0.16)";
    ctx.lineWidth = lineW * 2.6;
    ctx.stroke();
    ctx.strokeStyle = isNext ? PALETTE.ringGoldHot : PALETTE.ringGold;
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.restore();
    if (isNext && centre) {
      // Chevron pointing through the hoop + ring number.
      const bob = Math.sin(time * 4) * 5;
      ctx.fillStyle = PALETTE.ringGoldHot;
      ctx.beginPath();
      ctx.moveTo(centre.x, centre.y - 16 + bob);
      ctx.lineTo(centre.x - 13, centre.y - 34 + bob);
      ctx.lineTo(centre.x + 13, centre.y - 34 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.font = "800 17px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("RING " + (ring.id + 1), centre.x, centre.y + 6);
    }
  }
}

// Supply flares in flight and their ground bursts.
function drawFlares(ctx, game, project) {
  for (const flare of game.flares) {
    const p = project(flare.x, flare.y, flare.alt);
    if (!p) continue;
    const r = clamp(1500 / p.fwd, 2, 9);
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    glow.addColorStop(0, "rgba(255,250,220,1)");
    glow.addColorStop(0.35, "rgba(255,190,80,0.75)");
    glow.addColorStop(1, "rgba(255,140,40,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
    ctx.fill();
    // Spark trail.
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = `rgba(255,200,110,${0.5 - i * 0.1})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - i * r * 1.4, Math.max(1, r * (1 - i * 0.18)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const burst of game.bursts) {
    const p = project(burst.x, burst.y, 6);
    if (!p) continue;
    const t = burst.age / burst.life;
    const r = (30 + t * 190) * p.scale;
    ctx.strokeStyle = `rgba(255,220,140,${0.85 * (1 - t)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,190,90,${0.3 * (1 - t)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.7, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlaneShadow(ctx, game, project) {
  const { plane } = game;
  const ground = terrainHeight(plane.x, plane.y);
  const agl = plane.alt - ground;
  if (agl > 420) return;
  const p = project(plane.x, plane.y, ground + 0.6);
  if (!p) return;
  const alpha = clamp(0.42 - agl / 1100, 0.05, 0.42);
  const w = clamp(16 * p.scale, 8, 130);
  ctx.fillStyle = `rgba(4,10,26,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.3, plane.bank * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

// Objective diamond, clamped to the screen edge with a direction arrow.
function drawTargetMarker(ctx, game, project, width, height) {
  const target = game.target;
  if (!target) return;
  const { plane, time } = game;
  const dist = Math.hypot(plane.x - target.x, plane.y - target.y);
  const p = project(target.x, target.y, target.alt);
  const margin = 64;
  let x, y, offscreen = false;
  if (!p) {
    // Behind us: point to the correct screen edge by relative bearing.
    const bearing = Math.atan2(target.x - plane.x, target.y - plane.y);
    const rel = wrapAngle(bearing - plane.heading);
    x = rel > 0 ? width - margin : margin;
    y = height * 0.42;
    offscreen = true;
  } else {
    x = clamp(p.x, margin, width - margin);
    y = clamp(p.y, 90, height - 190);
    offscreen = x !== p.x || y !== p.y;
  }
  const pulse = 1 + Math.sin(time * 4.4) * 0.14;
  const r = 15 * pulse;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 3;
  ctx.strokeRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
  ctx.fillStyle = "rgba(255,207,122,0.25)";
  ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
  ctx.restore();
  if (offscreen) {
    const bearing = Math.atan2(target.x - plane.x, target.y - plane.y);
    const rel = wrapAngle(bearing - plane.heading);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rel);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(-8, -16);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(4,10,24,0.6)";
  const label = formatDistance(dist);
  ctx.fillRect(x - 34, y + 20, 68, 20);
  ctx.fillStyle = "#ffe2ae";
  ctx.fillText(label, x, y + 35);
}

// Screen-space snow: gentle drift normally, horizontal fury in storms.
function drawSnowfall(ctx, game, width, height, stormStrength) {
  const { time, plane } = game;
  const count = 110 + Math.floor(stormStrength * 160);
  ctx.fillStyle = "rgba(240,248,255,0.85)";
  for (let i = 0; i < count; i++) {
    const speed = 26 + hashNoise(i * 3.3) * 60 + stormStrength * 320;
    const drift = Math.sin(time * 1.7 + i) * 18 + plane.crosswind * 6;
    const x = ((hashNoise(i * 7.1) * width + time * drift + width) % width);
    const y = ((hashNoise(i * 5.9) * height + time * speed) % height);
    const r = 0.8 + hashNoise(i * 9.4) * (1.6 + stormStrength * 1.6);
    ctx.globalAlpha = 0.35 + hashNoise(i * 4.2) * 0.55;
    ctx.beginPath();
    if (stormStrength > 0.25) {
      ctx.ellipse(x, y, r * 3.4, r * 0.7, 0.35, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Exposed for the hangar backdrop: a calm fjord vista behind the panels.
export function fjordBackdropPoint(y) {
  return fjordCentreX(y);
}
