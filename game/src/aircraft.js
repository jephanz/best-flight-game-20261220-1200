// The hero ski-plane: a big red-orange bush plane seen from chase view —
// broad wings, spinning prop, glass cockpit, skis, and lit nav lights.
import { PALETTE, clamp } from "./config.js";

// Draws the aircraft centred at (cx, cy). scale ~1 at 1280x720.
// bank/pitch tilt the whole airframe; throttle drives prop blur + exhaust.
export function drawAircraft(ctx, plane, cx, cy, scale, time) {
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  ctx.translate(0, -plane.pitch * 46 * s);

  const wingSpan = 330 * s;
  const wingChord = 52 * s;
  const bodyW = 54 * s;
  const bodyL = 215 * s;
  const noseY = -bodyL * 0.52;
  const tailY = bodyL * 0.52;

  // Soft shadow blob is drawn by render.js on the ground; here: exhaust puffs.
  if (plane.throttle > 0.08) {
    for (let i = 0; i < 5; i++) {
      const phase = (time * (2 + plane.throttle * 5) + i / 5) % 1;
      const px = (i % 2 === 0 ? -1 : 1) * bodyW * 0.42 + Math.sin(time * 9 + i) * 3 * s;
      const py = noseY + 34 * s + phase * 130 * s;
      const r = (5 + phase * 17) * s;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(210,225,245,${0.16 * (1 - phase) * plane.throttle})`;
      ctx.fill();
    }
  }

  // --- main wing (slight dihedral, cream tips, red centre) -----------------
  const dihedral = 14 * s;
  const wingY = -bodyL * 0.12;
  wingHalf(ctx, -1, wingSpan / 2, wingY, wingChord, dihedral, s);
  wingHalf(ctx, 1, wingSpan / 2, wingY, wingChord, dihedral, s);
  // Wing struts down to the fuselage.
  ctx.strokeStyle = "#7a2c14";
  ctx.lineWidth = 4.5 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * wingSpan * 0.3, wingY + wingChord * 0.32 - dihedral * 0.55);
    ctx.lineTo(side * bodyW * 0.42, wingY + 52 * s);
    ctx.stroke();
  }
  // Flaps: trailing-edge panels that visibly droop when deployed.
  if (plane.flaps) {
    ctx.fillStyle = "#c93a17";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      const x0 = side * bodyW * 0.7;
      const x1 = side * wingSpan * 0.34;
      ctx.moveTo(x0, wingY + wingChord * 0.5);
      ctx.lineTo(x1, wingY + wingChord * 0.5 - dihedral * 0.6);
      ctx.lineTo(x1, wingY + wingChord * 0.5 - dihedral * 0.6 + 20 * s);
      ctx.lineTo(x0, wingY + wingChord * 0.5 + 22 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  // --- tailplane + fin -------------------------------------------------------
  const tailSpan = 128 * s;
  ctx.fillStyle = PALETTE.planeOrange;
  ctx.beginPath();
  ctx.moveTo(-tailSpan / 2, tailY - 6 * s);
  ctx.lineTo(tailSpan / 2, tailY - 6 * s);
  ctx.lineTo(tailSpan / 2 - 10 * s, tailY + 20 * s);
  ctx.lineTo(-tailSpan / 2 + 10 * s, tailY + 20 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.fillRect(-tailSpan / 2, tailY - 6 * s, 16 * s, 26 * s);
  ctx.fillRect(tailSpan / 2 - 16 * s, tailY - 6 * s, 16 * s, 26 * s);
  // Vertical fin rising toward the camera.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.moveTo(0, tailY - 58 * s);
  ctx.quadraticCurveTo(10 * s, tailY - 18 * s, 7 * s, tailY + 16 * s);
  ctx.lineTo(-7 * s, tailY + 16 * s);
  ctx.quadraticCurveTo(-10 * s, tailY - 18 * s, 0, tailY - 58 * s);
  ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.arc(0, tailY - 34 * s, 6.5 * s, 0, Math.PI * 2);
  ctx.fill();

  // --- fuselage: tapered, glossy red-orange with a cream cheatline ---------
  const bodyGrad = ctx.createLinearGradient(-bodyW / 2, 0, bodyW / 2, 0);
  bodyGrad.addColorStop(0, "#a52c10");
  bodyGrad.addColorStop(0.32, PALETTE.planeRed);
  bodyGrad.addColorStop(0.52, "#ff8a3d");
  bodyGrad.addColorStop(0.75, PALETTE.planeOrange);
  bodyGrad.addColorStop(1, "#9c2a10");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, noseY);
  ctx.bezierCurveTo(bodyW * 0.55, noseY + 26 * s, bodyW * 0.52, wingY + 30 * s, bodyW * 0.3, tailY - 30 * s);
  ctx.quadraticCurveTo(bodyW * 0.16, tailY + 8 * s, 0, tailY + 14 * s);
  ctx.quadraticCurveTo(-bodyW * 0.16, tailY + 8 * s, -bodyW * 0.3, tailY - 30 * s);
  ctx.bezierCurveTo(-bodyW * 0.52, wingY + 30 * s, -bodyW * 0.55, noseY + 26 * s, 0, noseY);
  ctx.fill();
  // Cream cheatline stripes along the cabin.
  ctx.fillStyle = PALETTE.planeCream;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * bodyW * 0.3, noseY + 58 * s);
    ctx.lineTo(side * bodyW * 0.46, wingY + 34 * s);
    ctx.lineTo(side * bodyW * 0.34, wingY + 48 * s);
    ctx.lineTo(side * bodyW * 0.2, noseY + 70 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Engine cowling ring + intake.
  ctx.fillStyle = "#5e1c0a";
  ctx.beginPath();
  ctx.ellipse(0, noseY + 12 * s, bodyW * 0.4, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b2f38";
  ctx.beginPath();
  ctx.ellipse(0, noseY + 12 * s, bodyW * 0.26, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- glass cockpit canopy with pilot silhouette ----------------------------
  const canopyY = noseY + 74 * s;
  const glassGrad = ctx.createLinearGradient(0, canopyY - 34 * s, 0, canopyY + 40 * s);
  glassGrad.addColorStop(0, "#d8f2ff");
  glassGrad.addColorStop(0.45, PALETTE.cockpitGlass);
  glassGrad.addColorStop(1, "#3d7ab8");
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.ellipse(0, canopyY, bodyW * 0.36, 42 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pilot head + headset.
  ctx.fillStyle = "#26324a";
  ctx.beginPath();
  ctx.arc(0, canopyY + 8 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#141a28";
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.arc(0, canopyY + 6 * s, 12.5 * s, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  // Canopy frame + glint.
  ctx.strokeStyle = "rgba(20,30,50,0.65)";
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.ellipse(0, canopyY, bodyW * 0.36, 42 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.36, canopyY - 6 * s);
  ctx.lineTo(bodyW * 0.36, canopyY - 6 * s);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(-bodyW * 0.16, canopyY - 20 * s, 6 * s, 13 * s, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Cabin windows behind the canopy.
  ctx.fillStyle = "#bfe4ff";
  for (const side of [-1, 1]) {
    roundRect(ctx, side * bodyW * 0.24 - 7 * s, canopyY + 44 * s, 14 * s, 18 * s, 4 * s);
    ctx.fill();
  }

  // --- skis on struts (tuck up slightly when raised) -------------------------
  const skiDrop = plane.skisDown ? 44 * s : 20 * s;
  ctx.strokeStyle = "#3a3f4a";
  ctx.lineWidth = 5 * s;
  for (const side of [-1, 1]) {
    const sx = side * bodyW * 0.78;
    ctx.beginPath();
    ctx.moveTo(side * bodyW * 0.3, wingY + 44 * s);
    ctx.lineTo(sx, wingY + skiDrop);
    ctx.moveTo(side * bodyW * 0.3, wingY + 78 * s);
    ctx.lineTo(sx, wingY + skiDrop + 26 * s);
    ctx.stroke();
    // Ski blade with upturned tip.
    ctx.fillStyle = "#22262f";
    ctx.beginPath();
    ctx.moveTo(sx - 7 * s, wingY + skiDrop - 34 * s);
    ctx.quadraticCurveTo(sx - 8 * s, wingY + skiDrop - 52 * s, sx + 2 * s, wingY + skiDrop - 56 * s);
    ctx.lineTo(sx + 7 * s, wingY + skiDrop + 58 * s);
    ctx.quadraticCurveTo(sx, wingY + skiDrop + 66 * s, sx - 7 * s, wingY + skiDrop + 58 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.planeOrange;
    ctx.fillRect(sx - 7 * s, wingY + skiDrop + 8 * s, 14 * s, 7 * s);
  }

  // --- propeller: blurred disc + two blades + spinner ------------------------
  const propR = 74 * s;
  const blurAlpha = clamp(plane.throttle * 0.34 + plane.speed * 0.002, 0.05, 0.42);
  ctx.beginPath();
  ctx.ellipse(0, noseY + 6 * s, propR, propR * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(200,215,235,${blurAlpha})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(230,240,255,${blurAlpha + 0.18})`;
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.ellipse(0, noseY + 6 * s, propR, propR * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let b = 0; b < 2; b++) {
    const a = plane.propAngle + b * Math.PI;
    const bx = Math.cos(a) * propR * 0.94;
    const by = Math.sin(a) * propR * 0.28;
    ctx.strokeStyle = "rgba(24,26,34,0.9)";
    ctx.lineWidth = 8 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-bx * 0.12, noseY + 6 * s - by * 0.12);
    ctx.lineTo(bx, noseY + 6 * s + by);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.planeCream;
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.moveTo(bx * 0.82, noseY + 6 * s + by * 0.82);
    ctx.lineTo(bx, noseY + 6 * s + by);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.ellipse(0, noseY + 6 * s, 9 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- navigation lights: red left, green right, white tail strobe ----------
  navLight(ctx, -wingSpan / 2 + 4 * s, wingY - dihedral + wingChord * 0.2, "#ff3b30", s, 1);
  navLight(ctx, wingSpan / 2 - 4 * s, wingY - dihedral + wingChord * 0.2, "#35ff7a", s, 1);
  const strobe = (time * 1.4) % 1 < 0.07 ? 1 : 0.25;
  navLight(ctx, 0, tailY + 12 * s, "#ffffff", s, strobe);
  // Landing lamp beam glow from the nose when low.
  if (plane.alt < 260) {
    const beam = ctx.createRadialGradient(0, noseY, 4 * s, 0, noseY - 90 * s, 120 * s);
    beam.addColorStop(0, "rgba(255,240,190,0.34)");
    beam.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.ellipse(0, noseY - 52 * s, 66 * s, 92 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function wingHalf(ctx, side, halfSpan, wingY, chord, dihedral, s) {
  const grad = ctx.createLinearGradient(0, wingY - chord / 2, 0, wingY + chord / 2);
  grad.addColorStop(0, "#ff8a3d");
  grad.addColorStop(0.55, PALETTE.planeOrange);
  grad.addColorStop(1, "#c93a17");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 16 * s, wingY - chord * 0.5);
  ctx.lineTo(side * halfSpan, wingY - chord * 0.34 - dihedral);
  ctx.quadraticCurveTo(side * (halfSpan + 8 * s), wingY - dihedral, side * halfSpan, wingY + chord * 0.3 - dihedral);
  ctx.lineTo(side * 16 * s, wingY + chord * 0.5);
  ctx.closePath();
  ctx.fill();
  // Cream wingtip + dark walkway stripe.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(side * halfSpan * 0.82, wingY - chord * 0.4 - dihedral * 0.82);
  ctx.lineTo(side * halfSpan, wingY - chord * 0.34 - dihedral);
  ctx.quadraticCurveTo(side * (halfSpan + 8 * s), wingY - dihedral, side * halfSpan, wingY + chord * 0.3 - dihedral);
  ctx.lineTo(side * halfSpan * 0.82, wingY + chord * 0.36 - dihedral * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(60,20,8,0.55)";
  ctx.fillRect(side > 0 ? 18 * s : -58 * s, wingY - chord * 0.18, 40 * s, chord * 0.36);
}

function navLight(ctx, x, y, colour, s, intensity) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 26 * s);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = 0.55 * intensity;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, 4.2 * s, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
