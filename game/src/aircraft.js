// aircraft.js — the orange ski-plane: state factory and chase-view drawing.
import { PALETTE, clamp } from './config.js';

export function createAircraft(strip) {
  return {
    x: strip.x - Math.sin(strip.heading) * 1500,
    y: strip.y - Math.cos(strip.heading) * 1500,
    alt: strip.elev + 320, heading: strip.heading,
    pitch: 0.02, roll: 0, speed: 165, vs: 0,
    throttle: 0.66, fuel: 100, hull: 100,
    flaps: false, skis: true, brake: false, stall: false, grounded: false,
  };
}

// Rear three-quarter chase view: high wing, struts, skis, tail fin, lit nav lamps.
export function drawAircraft(ctx, cx, cy, scale, plane, t, crownLivery) {
  const s = scale, roll = plane.roll;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll * 0.85);
  const body = crownLivery ? '#ffb020' : PALETTE.orange;
  const dark = crownLivery ? '#a86a00' : PALETTE.orangeDark;

  // Propeller wash: a translucent disc ahead of the nose, above the fuselage.
  ctx.fillStyle = 'rgba(220,240,255,0.13)';
  ctx.beginPath(); ctx.ellipse(0, -34 * s, 52 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(220,240,255,0.35)'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.ellipse(0, -34 * s, 52 * s, 13 * s, 0, 0, Math.PI * 2); ctx.stroke();

  // Main wing (high-wing bush plane) with snow-dusted tips and aileron split lines.
  const wingGrad = ctx.createLinearGradient(-190 * s, 0, 190 * s, 0);
  wingGrad.addColorStop(0, dark); wingGrad.addColorStop(0.5, body); wingGrad.addColorStop(1, dark);
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-196 * s, -6 * s); ctx.lineTo(-58 * s, -26 * s); ctx.lineTo(58 * s, -26 * s);
  ctx.lineTo(196 * s, -6 * s); ctx.lineTo(188 * s, 8 * s); ctx.lineTo(-188 * s, 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-196 * s, -8 * s, 34 * s, 5 * s); ctx.fillRect(162 * s, -8 * s, 34 * s, 5 * s);
  ctx.strokeStyle = 'rgba(60,20,0,0.55)'; ctx.lineWidth = 2 * s;
  for (const wx of [-140, -92, 92, 140]) {
    ctx.beginPath(); ctx.moveTo(wx * s, -14 * s); ctx.lineTo(wx * s, 7 * s); ctx.stroke();
  }
  // Wing struts down to the fuselage.
  ctx.strokeStyle = '#5a2c08'; ctx.lineWidth = 5 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 118 * s, 2 * s); ctx.lineTo(side * 26 * s, 44 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 84 * s, 4 * s); ctx.lineTo(side * 24 * s, 44 * s); ctx.stroke();
  }

  // Fuselage: tapered body, cabin glass, rescue stripe, door outline.
  const fuseGrad = ctx.createLinearGradient(-46 * s, 0, 46 * s, 0);
  fuseGrad.addColorStop(0, dark); fuseGrad.addColorStop(0.5, body); fuseGrad.addColorStop(1, dark);
  ctx.fillStyle = fuseGrad;
  ctx.beginPath();
  ctx.moveTo(-30 * s, -30 * s); ctx.quadraticCurveTo(0, -44 * s, 30 * s, -30 * s);
  ctx.lineTo(42 * s, 34 * s); ctx.quadraticCurveTo(30 * s, 74 * s, 0, 78 * s);
  ctx.quadraticCurveTo(-30 * s, 74 * s, -42 * s, 34 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.moveTo(-24 * s, -28 * s); ctx.quadraticCurveTo(0, -38 * s, 24 * s, -28 * s);
  ctx.lineTo(28 * s, -4 * s); ctx.lineTo(-28 * s, -4 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(10,40,70,0.75)';
  ctx.fillRect(-3 * s, -34 * s, 6 * s, 30 * s);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-40 * s, 16 * s, 80 * s, 9 * s);
  ctx.fillStyle = PALETTE.danger; ctx.fillRect(-7 * s, 10 * s, 14 * s, 22 * s);
  ctx.fillRect(-14 * s, 17 * s, 28 * s, 8 * s); // rescue cross on the flank
  ctx.strokeStyle = 'rgba(60,20,0,0.6)'; ctx.lineWidth = 2 * s;
  ctx.strokeRect(-34 * s, 2 * s, 26 * s, 46 * s);

  // Tailplane and fin with the NL-II mark, closest to camera so drawn last-but-one.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-86 * s, 66 * s); ctx.lineTo(-16 * s, 54 * s); ctx.lineTo(16 * s, 54 * s);
  ctx.lineTo(86 * s, 66 * s); ctx.lineTo(80 * s, 78 * s); ctx.lineTo(-80 * s, 78 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-13 * s, 78 * s); ctx.lineTo(-6 * s, 6 * s); ctx.quadraticCurveTo(0, -4 * s, 7 * s, 6 * s);
  ctx.lineTo(13 * s, 78 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `bold ${17 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('NL-II', 0, 52 * s);

  // Ski gear: legs, cross-axle and long upturned skis.
  ctx.strokeStyle = '#333c44'; ctx.lineWidth = 6 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 26 * s, 52 * s); ctx.lineTo(side * 52 * s, 96 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 14 * s, 66 * s); ctx.lineTo(side * 52 * s, 96 * s); ctx.stroke();
  }
  ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(-52 * s, 96 * s); ctx.lineTo(52 * s, 96 * s); ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#20262c';
    ctx.beginPath();
    ctx.moveTo(side * 52 * s - 46 * s, 104 * s); ctx.lineTo(side * 52 * s + 40 * s, 104 * s);
    ctx.quadraticCurveTo(side * 52 * s + 58 * s, 100 * s, side * 52 * s + 60 * s, 90 * s);
    ctx.lineTo(side * 52 * s + 46 * s, 96 * s); ctx.lineTo(side * 52 * s - 40 * s, 96 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.gold; ctx.fillRect(side * 52 * s - 40 * s, 101 * s, 80 * s, 3 * s);
  }

  // Navigation lamps: red left, green right, white tail strobe; landing light pool.
  const blink = (t * 1.4) % 1 < 0.12;
  const lamp = (x, y, color, r) => {
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 18 * s;
    ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  };
  lamp(-194, 0, '#ff3040', 6); lamp(194, 0, '#2bff70', 6);
  if (blink) lamp(0, 80, '#ffffff', 7);
  ctx.fillStyle = 'rgba(255,240,190,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 128 * s, 120 * s, 16 * s, 0, 0, Math.PI * 2); ctx.fill();

  // Exhaust puffs scale with throttle.
  ctx.fillStyle = 'rgba(230,242,250,0.35)';
  for (let i = 0; i < 4; i++) {
    const ph = ((t * 2 + i * 0.25) % 1);
    ctx.beginPath();
    ctx.arc((34 + ph * 26) * s, (58 + ph * 30) * s, (4 + ph * 10 * clamp(plane.throttle, 0.2, 1)) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
