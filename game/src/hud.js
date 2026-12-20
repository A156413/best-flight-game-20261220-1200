// Instruments and screens: speed/altitude tapes, compass ribbon,
// artificial horizon, fuel & hull gauges, fjord minimap, title/results.
import { PALETTE, COURSE, DIFFICULTIES } from './config.js';
import { riverCenterX, RUNWAY } from './world.js';
import { clamp } from './random.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 13, color = PALETTE.dim, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

// Vertical tape (airspeed left, altitude right) with a brass readout box.
function drawTape(ctx, x, value, step, unit, title, dangerBelow) {
  panel(ctx, x, 196, 86, 300, 14);
  label(ctx, title, x + 43, 222, 12, PALETTE.dim, 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, 232, 78, 240, 8); ctx.clip();
  const pxPerUnit = 240 / (step * 6);
  const first = Math.floor((value - step * 3) / step) * step;
  for (let v = first; v <= value + step * 3; v += step) {
    if (v < 0) continue;
    const y = 352 - (v - value) * pxPerUnit;
    const danger = dangerBelow !== null && v < dangerBelow;
    ctx.strokeStyle = danger ? 'rgba(255,110,130,.8)' : 'rgba(170,215,245,.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + 30, y); ctx.stroke();
    label(ctx, String(Math.round(v)), x + 74, y + 5, 14,
          danger ? PALETTE.rose : PALETTE.ink, 'right');
  }
  ctx.restore();
  ctx.fillStyle = '#0a1830';
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x + 6, 330, 74, 44, 8); ctx.fill(); ctx.stroke();
  label(ctx, String(Math.round(value)), x + 43, 356, 24, PALETTE.brass, 'center');
  label(ctx, unit, x + 43, 370, 10, PALETTE.dim, 'center');
}

function drawCompass(ctx, plane) {
  panel(ctx, 440, 16, 400, 52, 14);
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(448, 20, 384, 44, 10); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((headingDeg + d) / 5) * 5;
    const norm = ((deg % 360) + 360) % 360;
    const x = 640 + (deg - headingDeg) * 3.1;
    if (norm % 45 === 0) {
      label(ctx, names[norm], x, 44, 17, norm === 0 ? PALETTE.rose : PALETTE.ink, 'center');
    } else if (norm % 30 === 0) {
      label(ctx, String(norm / 10), x, 44, 12, PALETTE.dim, 'center');
    } else {
      ctx.strokeStyle = 'rgba(170,215,245,.5)';
      ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, 60); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.moveTo(640, 66); ctx.lineTo(632, 54); ctx.lineTo(648, 54);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(headingDeg)).padStart(3, '0')}°`, 640, 88, 15,
        PALETTE.brass, 'center');
}

function drawHorizon(ctx, plane) {
  const cx = 150, cy = 606, r = 58;
  panel(ctx, cx - 74, cy - 74, 148, 148, 16);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  ctx.translate(0, plane.pitch * 90);
  ctx.fillStyle = '#1d4e79'; ctx.fillRect(-r - 20, -r - 90, (r + 20) * 2, r + 90);
  ctx.fillStyle = '#4a3520'; ctx.fillRect(-r - 20, 0, (r + 20) * 2, r + 90);
  ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r - 20, 0); ctx.lineTo(r + 20, 0); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const dy of [-36, -18, 18, 36]) {
    ctx.beginPath(); ctx.moveTo(-20, dy); ctx.lineTo(20, dy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 34, cy);
  ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + 72, 10, PALETTE.dim, 'center');
}

function drawGauge(ctx, x, y, w, title, frac, color, text, danger = true) {
  label(ctx, title, x, y - 6, 11, PALETTE.dim);
  ctx.fillStyle = 'rgba(10,24,48,.85)';
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = danger && frac < 0.22 ? PALETTE.rose : color;
  if (frac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(8, (w - 4) * clamp(frac, 0, 1)), 12, 5);
    ctx.fill();
  }
  label(ctx, text, x + w + 10, y + 13, 13, PALETTE.ink);
}

function drawMinimap(ctx, state) {
  const x = 966, y = 92, w = 192, h = 330;
  panel(ctx, x, y, w, h, 14);
  label(ctx, 'FJORD CHART', x + w / 2, y + 24, 12, PALETTE.dim, 'center');
  const zMax = COURSE.runwayZ + 500;
  const mapX = (wx, wz) => x + w / 2 + (wx - riverCenterX(wz)) * 0.055;
  const mapY = (wz) => y + h - 26 - (wz / zMax) * (h - 62);
  // River ribbon.
  ctx.strokeStyle = 'rgba(64,180,220,.75)';
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let z = 0; z <= zMax; z += 160) {
    const px = mapX(riverCenterX(z), z), py = mapY(z);
    if (z === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Gates.
  for (const gate of state.gates) {
    ctx.fillStyle = gate.passed ? PALETTE.mint : gate.missed ? PALETTE.rose : PALETTE.brass;
    ctx.beginPath();
    ctx.arc(mapX(gate.x, gate.z), mapY(gate.z), gate.passed || gate.missed ? 3.4 : 4.6,
            0, Math.PI * 2);
    ctx.fill();
  }
  // Runway + home.
  ctx.fillStyle = '#eaf6ff';
  ctx.fillRect(mapX(RUNWAY.x, RUNWAY.z) - 3, mapY(RUNWAY.z) - 9, 6, 18);
  label(ctx, 'DAWN', mapX(RUNWAY.x, RUNWAY.z) + 10, mapY(RUNWAY.z) + 4, 10, PALETTE.ink);
  // Plane arrow.
  const px = mapX(state.plane.x, state.plane.z), py = mapY(state.plane.z);
  ctx.save();
  ctx.translate(px, py); ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, state) {
  const p = state.plane;
  const knots = p.speed * 1.944;
  const feet = p.y * 3.281;
  drawTape(ctx, 18, knots, 20, 'KNOTS', 'AIRSPEED', 66);
  drawTape(ctx, 1176, feet, 200, 'FEET', 'ALTITUDE', null);
  drawCompass(ctx, p);
  drawHorizon(ctx, p);
  drawMinimap(ctx, state);

  // Mission card, top-left.
  panel(ctx, 18, 16, 330, 118, 14);
  label(ctx, '✉ AURORA POST', 36, 44, 19, PALETTE.brass);
  const passed = state.gates.filter((g) => g.passed).length;
  label(ctx, `Mail gates  ${passed} / ${COURSE.gateCount}`, 36, 70, 15, PALETTE.ink);
  label(ctx, `Score  ${state.score}`, 36, 94, 15, PALETTE.ink);
  label(ctx, state.weather.name, 36, 118, 13, PALETTE.mint);
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  label(ctx, `${mins}:${String(secs).padStart(2, '0')}`, 330, 44, 16, PALETTE.ink, 'right');

  // Fuel / hull / throttle, bottom-centre-left.
  panel(ctx, 244, 588, 330, 116, 14);
  drawGauge(ctx, 264, 622, 210, 'FUEL', p.fuel / state.difficulty.fuel,
            PALETTE.brass, `${Math.round(p.fuel)}`);
  drawGauge(ctx, 264, 656, 210, 'HULL', p.hull / 100, PALETTE.mint, `${Math.round(p.hull)}%`);
  drawGauge(ctx, 264, 690, 210, 'THROTTLE', p.throttle, PALETTE.violet,
            `${Math.round(p.throttle * 100)}%`, false);

  // Vertical speed + wind readout, bottom-right.
  panel(ctx, 930, 612, 330, 92, 14);
  const vs = Math.round(p.verticalSpeed * 196.85);
  label(ctx, `Vertical speed  ${vs >= 0 ? '+' : ''}${vs} ft/min`, 950, 644, 15, PALETTE.ink);
  const windKt = Math.round(Math.hypot(state.wind.x, state.wind.z) * 1.944);
  label(ctx, `Wind  ${windKt} kt   ·   ${DIFFICULTIES[state.difficultyKey].label}`,
        950, 672, 15, PALETTE.ink);
  label(ctx, state.cameraMode === 'chase' ? 'Camera: chase (C)' : 'Camera: cockpit (C)',
        950, 696, 13, PALETTE.dim);

  // Centre reticle + next-gate direction arrow.
  ctx.strokeStyle = 'rgba(234,246,255,.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(640, 350, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(640, 322); ctx.lineTo(640, 336);
  ctx.moveTo(612, 350); ctx.lineTo(626, 350);
  ctx.moveTo(654, 350); ctx.lineTo(668, 350);
  ctx.stroke();
  const next = state.gates.find((g) => !g.passed && !g.missed);
  if (next) {
    const bearing = Math.atan2(next.x - p.x, next.z - p.z);
    let rel = bearing - p.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    ctx.save();
    ctx.translate(640, 268); ctx.rotate(rel);
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(9, 9); ctx.lineTo(0, 3); ctx.lineTo(-9, 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (!state.finished) {
    label(ctx, '▼ LAND AT THE DAWN STRIP ▼', 640, 262, 17, PALETTE.mint, 'center');
  }

  // Warnings.
  const warnings = [];
  if (p.stall) warnings.push(['STALL — nose down, add power', PALETTE.rose]);
  if (p.fuel < 14 && p.fuel > 0) warnings.push(['LOW FUEL', PALETTE.brass]);
  if (p.fuel <= 0) warnings.push(['ENGINE STARVED — glide!', PALETTE.rose]);
  if (p.hull < 45) warnings.push(['HULL DAMAGED', PALETTE.rose]);
  warnings.forEach(([text, color], i) => {
    const blink = Math.sin(state.time * 7) > -0.4;
    if (blink) label(ctx, `⚠ ${text}`, 640, 196 + i * 28, 20, color, 'center');
  });

  // Transient banner (gate scored, missed, rough landing...).
  if (state.banner && state.time < state.bannerUntil) {
    const alpha = clamp((state.bannerUntil - state.time) / 0.5, 0, 1);
    ctx.save(); ctx.globalAlpha = alpha;
    panel(ctx, 390, 104, 500, 58, 16);
    label(ctx, state.banner, 640, 141, 24, PALETTE.brass, 'center');
    ctx.restore();
  }
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,10,24,.45)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 92, 700, 520, 24);
  label(ctx, '✉  A U R O R A   P O S T  ✉', 640, 168, 44, PALETTE.brass, 'center');
  label(ctx, 'Night mail over the neon fjord', 640, 204, 21, PALETTE.ink, 'center');
  const lines = [
    'Fly twelve glowing mail gates up the river canyon,',
    'through snow squall and aurora peak, then land',
    'on the dawn strip before the fuel — or the hull — runs out.',
  ];
  lines.forEach((line, i) => label(ctx, line, 640, 248 + i * 28, 17, PALETTE.dim, 'center'));
  // Difficulty select.
  label(ctx, 'CHOOSE YOUR NIGHT  (1 · 2 · 3)', 640, 364, 14, PALETTE.dim, 'center');
  Object.entries(DIFFICULTIES).forEach(([key, diff], i) => {
    const x = 356 + i * 196;
    const chosen = state.difficultyKey === key;
    ctx.fillStyle = chosen ? 'rgba(242,193,78,.22)' : 'rgba(10,24,48,.7)';
    ctx.strokeStyle = chosen ? PALETTE.brass : PALETTE.panelEdge;
    ctx.lineWidth = chosen ? 2.6 : 1.4;
    ctx.beginPath(); ctx.roundRect(x, 382, 176, 74, 14); ctx.fill(); ctx.stroke();
    label(ctx, `${i + 1}  ${diff.label}`, x + 88, 414, 17,
          chosen ? PALETTE.brass : PALETTE.ink, 'center');
    label(ctx, `wind ×${diff.wind} · score ×${diff.scoreMul}`, x + 88, 440, 12,
          PALETTE.dim, 'center');
  });
  const controls = [
    'W/S or ↑/↓ pitch · A/D or ←/→ bank · mouse drag = yoke',
    'Shift/Ctrl throttle · Space boost · B brake · C camera',
    'P pause · M mute · R restart after the flight',
  ];
  controls.forEach((line, i) => label(ctx, line, 640, 496 + i * 26, 15, PALETTE.ink, 'center'));
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.4);
  ctx.save(); ctx.globalAlpha = pulse;
  label(ctx, 'PRESS  ENTER  TO  TAKE  OFF', 640, 588, 24, PALETTE.mint, 'center');
  ctx.restore();
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,10,24,.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 430, 250, 420, 210, 20);
  label(ctx, 'PAUSED', 640, 322, 38, PALETTE.brass, 'center');
  label(ctx, 'The mail waits for no one — except now.', 640, 360, 16, PALETTE.dim, 'center');
  label(ctx, 'P resume · R restart · M mute', 640, 404, 16, PALETTE.ink, 'center');
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(4,10,24,.5)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 110, 600, 500, 24);
  label(ctx, state.landed ? '✉  MAIL DELIVERED  ✉' : '✉  SORTIE OVER  ✉',
        640, 182, 36, PALETTE.brass, 'center');
  label(ctx, state.grade, 640, 226, 21, PALETTE.mint, 'center');
  const passed = state.gates.filter((g) => g.passed).length;
  const centre = state.centreHits;
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  const rows = [
    ['Mail gates flown', `${passed} / ${COURSE.gateCount}`],
    ['Dead-centre seals', `${centre}`],
    ['Flight time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Fuel remaining', `${Math.round(state.plane.fuel)}`],
    ['Hull remaining', `${Math.round(state.plane.hull)}%`],
    ['Landing', state.landed ? 'On the dawn strip' : state.endReason],
    ['FINAL SCORE', `${state.score}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 282 + i * 40;
    const last = i === rows.length - 1;
    label(ctx, k, 420, y, last ? 20 : 17, last ? PALETTE.brass : PALETTE.dim);
    label(ctx, v, 860, y, last ? 24 : 17, last ? PALETTE.brass : PALETTE.ink, 'right');
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.4);
  ctx.save(); ctx.globalAlpha = pulse;
  label(ctx, 'PRESS  R  TO  FLY  AGAIN', 640, 582, 22, PALETTE.mint, 'center');
  ctx.restore();
}
