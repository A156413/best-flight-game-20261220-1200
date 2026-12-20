// Renderer: a hand-rolled 3D projection over canvas 2D — aurora sky,
// polygon fjord terrain, glowing mail gates, towns, pines and the plane.
import { PALETTE } from './config.js';
import { terrainHeight, riverCenterX, RUNWAY, weatherAt } from './world.js';
import { clamp, lerp, hash2 } from './random.js';

export class Camera {
  constructor(plane, mode) {
    this.mode = mode;
    const back = mode === 'chase' ? 30 : 0;
    const up = mode === 'chase' ? 9.5 : 2.4;
    this.x = plane.x - Math.sin(plane.heading) * back;
    this.y = plane.y + up;
    this.z = plane.z - Math.cos(plane.heading) * back;
    this.heading = plane.heading;
    this.pitch = plane.pitch * (mode === 'chase' ? 0.72 : 1) - (mode === 'chase' ? 0.05 : 0);
    this.bank = plane.bank * (mode === 'chase' ? 0.62 : 1);
    this.f = 680;
  }
  // World point -> {x, y, depth, scale} in 1280x720 screen space, or null.
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const sinH = Math.sin(this.heading), cosH = Math.cos(this.heading);
    let vx = dx * cosH - dz * sinH;
    let vz0 = dx * sinH + dz * cosH;
    const sinP = Math.sin(this.pitch), cosP = Math.cos(this.pitch);
    let vy = dy * cosP - vz0 * sinP;
    let vz = dy * sinP + vz0 * cosP;
    if (vz < 4) return null;
    const sinB = Math.sin(this.bank), cosB = Math.cos(this.bank);
    const rx = vx * cosB - vy * sinB;
    const ry = vx * sinB + vy * cosB;
    return { x: 640 + (rx / vz) * this.f, y: 360 - (ry / vz) * this.f,
             depth: vz, scale: this.f / vz };
  }
}

function mixColor(a, b, t) {
  return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)),
          Math.round(lerp(a[2], b[2], t))];
}
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function drawSky(ctx, state, cam) {
  const w = weatherAt(state.progress);
  const dawn = w.dawn;
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, css(mixColor([4, 8, 26], [38, 44, 84], dawn)));
  grad.addColorStop(0.55, css(mixColor([10, 26, 54], [112, 84, 110], dawn)));
  grad.addColorStop(0.78, css(mixColor([18, 52, 78], [240, 150, 96], dawn)));
  grad.addColorStop(1, css(mixColor([8, 24, 44], [90, 70, 80], dawn)));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);

  // Stars fade as dawn comes up.
  ctx.save();
  for (const s of state.sky.stars) {
    let rel = s.az - cam.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.15) continue;
    const x = 640 + Math.tan(rel) * cam.f;
    const y = 360 - Math.tan(s.el - cam.pitch) * cam.f * 0.72;
    if (y < -10 || y > 520) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 2 + s.tw);
    ctx.fillStyle = `rgba(220,238,255,${(0.75 * tw * (1 - dawn * 0.8)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Moon with a soft halo, fixed to the north-east.
  let moonRel = 0.7 - cam.heading;
  while (moonRel > Math.PI) moonRel -= Math.PI * 2;
  while (moonRel < -Math.PI) moonRel += Math.PI * 2;
  if (Math.abs(moonRel) < 1.2) {
    const mx = 640 + Math.tan(moonRel) * cam.f;
    const my = 118 - cam.pitch * 300;
    const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    halo.addColorStop(0, 'rgba(230,242,255,.5)');
    halo.addColorStop(1, 'rgba(230,242,255,0)');
    ctx.fillStyle = halo; ctx.fillRect(mx - 95, my - 95, 190, 190);
    ctx.fillStyle = '#eef5ff';
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180,200,225,.55)';
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Aurora curtains: layered sine ribbons that breathe with time.
  if (w.aurora > 0.03) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band++) {
      const baseY = 62 + band * 46;
      const hue = band === 1 ? '154,123,255' : '64,255,190';
      for (let pass = 0; pass < 3; pass++) {
        ctx.beginPath();
        for (let x = -40; x <= 1320; x += 32) {
          const sway = Math.sin(x * 0.004 + state.time * 0.35 + band * 1.9) * 34
                     + Math.sin(x * 0.011 - state.time * 0.22 + band) * 15;
          const y = baseY + sway + pass * 13 - cam.pitch * 260;
          if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${hue},${(w.aurora * (0.16 - pass * 0.045)).toFixed(3)})`;
        ctx.lineWidth = 30 - pass * 8;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return w;
}

function terrainColor(h, slope, depth, dawn, x, z, time) {
  let c;
  if (h < 7 && Math.abs(x - riverCenterX(z)) < 118) {  // river water, aurora shimmer
    const shimmer = hash2(Math.floor(x / 26), Math.floor(z / 26) + Math.floor(time * 1.5));
    c = mixColor([14, 74, 104], [38, 168, 178], shimmer * 0.7);
  } else if (h < 42) c = mixColor([24, 66, 56], [44, 104, 78], h / 42);       // pine benches
  else if (h < 150) c = mixColor([54, 72, 92], [102, 120, 140], (h - 42) / 108); // rock
  else c = mixColor([120, 140, 168], [228, 240, 252], clamp((h - 150) / 260, 0, 1)); // snow
  const shade = clamp(1 - slope * 0.55, 0.55, 1.12);
  c = c.map((v) => clamp(Math.round(v * shade), 0, 255));
  const fog = clamp(depth / 3000, 0, 0.72);
  const fogColor = mixColor([16, 40, 68], [196, 128, 104], dawn);
  return css(mixColor(c, fogColor, fog));
}

export function drawTerrain(ctx, state, cam, weather) {
  const plane = state.plane;
  const sinH = Math.sin(plane.heading), cosH = Math.cos(plane.heading);
  // Rows of increasing depth, columns across; vertices in world space so
  // the fjord stays put while the camera moves through it.
  const rows = [];
  let depth = -60;
  for (let r = 0; r < 30; r++) {
    rows.push(depth);
    depth += 34 + r * r * 3.4;
  }
  const cols = [];
  for (let c = -17; c <= 17; c++) cols.push(c * 92);
  const grid = rows.map((d) => cols.map((across) => {
    const wx = plane.x + sinH * d + cosH * across;
    const wz = plane.z + cosH * d - sinH * across;
    const wy = terrainHeight(wx, wz);
    return { wx, wy, wz, p: cam.project(wx, wy, wz) };
  }));
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1];
      const d2 = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d2.p || !e.p) continue;
      const h = (a.wy + b.wy + d2.wy + e.wy) / 4;
      const slope = Math.abs(b.wy - a.wy) / 92 + Math.abs(e.wy - a.wy) / 120;
      ctx.fillStyle = terrainColor(h, slope, rows[r + 1], weather.dawn,
                                   a.wx, a.wz, state.time);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d2.p.x, d2.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawRunway(ctx, state, cam) {
  const { x, z, length, width } = RUNWAY;
  const corners = [
    [x - width / 2, z - length / 2], [x + width / 2, z - length / 2],
    [x + width / 2, z + length / 2], [x - width / 2, z + length / 2],
  ].map(([wx, wz]) => cam.project(wx, RUNWAY.elevation + 0.4, wz));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#1c2432';
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Centreline dashes and edge lights.
  for (let i = 0; i < 12; i++) {
    const zz = z - length / 2 + 24 + i * (length - 48) / 11;
    const p = cam.project(x, RUNWAY.elevation + 0.6, zz);
    if (!p) continue;
    ctx.fillStyle = 'rgba(240,246,255,.9)';
    const s = clamp(p.scale * 7, 1, 26);
    ctx.fillRect(p.x - s * 0.14, p.y - s * 0.5, s * 0.28, s);
  }
  for (let i = 0; i <= 10; i++) {
    const zz = z - length / 2 + i * length / 10;
    for (const side of [-1, 1]) {
      const p = cam.project(x + side * (width / 2 + 3), RUNWAY.elevation + 1, zz);
      if (!p) continue;
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 4 - i);
      ctx.fillStyle = `rgba(255,196,86,${pulse.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.6, 1.2, 7), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Approach strobes leading in from the river.
  for (let i = 1; i <= 5; i++) {
    const zz = z - length / 2 - i * 90;
    const p = cam.project(riverCenterX(zz), 6, zz);
    if (!p) continue;
    const on = (state.time * 2 + i * 0.35) % 1 < 0.4;
    ctx.fillStyle = on ? 'rgba(255,255,255,.95)' : 'rgba(160,190,220,.35)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2, 1.4, 8), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawGates(ctx, state, cam) {
  const next = state.gates.find((g) => !g.passed && !g.missed);
  const sorted = [...state.gates].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const gate of sorted) {
    const centre = cam.project(gate.x, gate.y, gate.z);
    if (!centre || centre.depth > 3400) continue;
    const isNext = gate === next;
    const color = gate.passed ? '87,255,210' : gate.missed ? '255,110,130'
      : isNext ? '242,193,78' : '120,200,255';
    // Ring points in the plane facing the river's heading.
    const heading = Math.atan2(riverCenterX(gate.z + 40) - riverCenterX(gate.z - 40), 80);
    const rx = Math.cos(heading), rz = -Math.sin(heading);
    ctx.save();
    if (isNext) { ctx.shadowColor = `rgba(${color},.9)`; ctx.shadowBlur = 22; }
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const px = gate.x + rx * Math.cos(a) * gate.radius;
      const py = gate.y + Math.sin(a) * gate.radius;
      const pz = gate.z + rz * Math.cos(a) * gate.radius;
      const p = cam.project(px, py, pz);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    const pulse = isNext ? 0.82 + 0.18 * Math.sin(state.time * 5) : 0.6;
    ctx.strokeStyle = `rgba(${color},${(gate.passed || gate.missed ? 0.4 : pulse).toFixed(2)})`;
    ctx.lineWidth = clamp(centre.scale * 2.6, 1.6, 13);
    ctx.stroke();
    ctx.restore();
    // Corner lanterns + a light column on the next gate.
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const p = cam.project(gate.x + rx * Math.cos(a) * gate.radius,
                            gate.y + Math.sin(a) * gate.radius,
                            gate.z + rz * Math.cos(a) * gate.radius);
      if (!p) continue;
      ctx.fillStyle = `rgba(${color},.95)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.2, 1.6, 8), 0, Math.PI * 2); ctx.fill();
    }
    if (isNext) {
      const top = cam.project(gate.x, gate.y + 260, gate.z);
      const bottom = cam.project(gate.x, 0, gate.z);
      if (top && bottom) {
        const grad = ctx.createLinearGradient(0, top.y, 0, bottom.y);
        grad.addColorStop(0, 'rgba(242,193,78,0)');
        grad.addColorStop(0.5, 'rgba(242,193,78,.20)');
        grad.addColorStop(1, 'rgba(242,193,78,0)');
        ctx.fillStyle = grad;
        const wdt = clamp(centre.scale * 9, 3, 46);
        ctx.fillRect(centre.x - wdt / 2, top.y, wdt, bottom.y - top.y);
      }
      ctx.fillStyle = PALETTE.brass;
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      const dist = Math.round(Math.hypot(gate.x - state.plane.x, gate.z - state.plane.z));
      ctx.fillText(`MAIL GATE ${gate.index + 1} · ${dist} m`, centre.x, centre.y - gate.radius * centre.scale - 16);
    }
    if (gate.flash > 0) {
      ctx.strokeStyle = `rgba(87,255,210,${(gate.flash * 0.8).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, gate.radius * centre.scale * (1.6 - gate.flash * 0.6), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawScenery(ctx, state, cam) {
  // Harbour town windows.
  for (const town of state.towns) {
    if (Math.hypot(town.x - cam.x, town.z - cam.z) > 2600) continue;
    for (const house of town.houses) {
      const p = cam.project(house.x, house.y + 4, house.z);
      if (!p || p.depth > 2400) continue;
      const warm = house.warm > 0.35;
      ctx.fillStyle = warm ? 'rgba(255,196,110,.92)' : 'rgba(190,225,255,.85)';
      const s = clamp(p.scale * 3.2, 1, 9);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.8);
    }
  }
  // Pines as dark triangles, nearest last.
  const visible = [];
  for (const pine of state.pines) {
    const d = Math.hypot(pine.x - cam.x, pine.z - cam.z);
    if (d < 1500) visible.push([d, pine]);
  }
  visible.sort((a, b) => b[0] - a[0]);
  for (const [, pine] of visible) {
    const base = cam.project(pine.x, pine.y, pine.z);
    const tip = cam.project(pine.x, pine.y + pine.s, pine.z);
    if (!base || !tip) continue;
    const wdt = clamp(base.scale * pine.s * 0.42, 1, 30);
    ctx.fillStyle = 'rgba(10,34,30,.92)';
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(base.x - wdt / 2, base.y);
    ctx.lineTo(base.x + wdt / 2, base.y);
    ctx.closePath(); ctx.fill();
    if (base.scale > 0.55) {   // snow cap on near pines
      ctx.fillStyle = 'rgba(225,240,252,.8)';
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - wdt * 0.16, tip.y + (base.y - tip.y) * 0.34);
      ctx.lineTo(tip.x + wdt * 0.16, tip.y + (base.y - tip.y) * 0.34);
      ctx.closePath(); ctx.fill();
    }
  }
}

// The mail plane, drawn as a built little aircraft: high wing, twin
// floats, brass trim, mail sacks and blinking navigation lights.
export function drawPlane(ctx, state) {
  const p = state.plane;
  const cx = 640, cy = 478 + Math.sin(state.time * 2.1) * 3 - p.pitch * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.72);
  const s = 1.34;
  ctx.scale(s, s);
  // Propeller blur disc ahead of the nose.
  ctx.fillStyle = 'rgba(200,225,255,.14)';
  ctx.beginPath(); ctx.ellipse(0, -34, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Wings with slight dihedral and brass tips.
  const wingGrad = ctx.createLinearGradient(-118, 0, 118, 0);
  wingGrad.addColorStop(0, '#274b73'); wingGrad.addColorStop(0.5, '#3d6ea3');
  wingGrad.addColorStop(1, '#274b73');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-118, -6); ctx.lineTo(-16, -18); ctx.lineTo(16, -18); ctx.lineTo(118, -6);
  ctx.lineTo(112, 4); ctx.lineTo(16, -4); ctx.lineTo(-16, -4); ctx.lineTo(-112, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(-118, -7, 13, 9); ctx.fillRect(105, -7, 13, 9);
  // Fuselage, tapering to the tail.
  const bodyGrad = ctx.createLinearGradient(0, -40, 0, 66);
  bodyGrad.addColorStop(0, '#dcecf8'); bodyGrad.addColorStop(0.45, '#7fa8c9');
  bodyGrad.addColorStop(1, '#33587e');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.bezierCurveTo(15, -34, 17, -8, 13, 22);
  ctx.bezierCurveTo(10, 44, 6, 58, 0, 66);
  ctx.bezierCurveTo(-6, 58, -10, 44, -13, 22);
  ctx.bezierCurveTo(-17, -8, -15, -34, 0, -42);
  ctx.closePath(); ctx.fill();
  // Canopy glass with aurora reflection.
  const glass = ctx.createLinearGradient(-10, -30, 10, -2);
  glass.addColorStop(0, '#b8ffe9'); glass.addColorStop(0.5, '#2c6e8f');
  glass.addColorStop(1, '#123a56');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -16, 9.5, 15, 0, 0, Math.PI * 2); ctx.fill();
  // Tailplane and fin with the post horn roundel.
  ctx.fillStyle = '#2c557f';
  ctx.beginPath();
  ctx.moveTo(-44, 56); ctx.lineTo(0, 48); ctx.lineTo(44, 56);
  ctx.lineTo(40, 64); ctx.lineTo(-40, 64); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(0, 54, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17324f';
  ctx.font = 'bold 8px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 57.5);
  // Twin floats on struts.
  ctx.strokeStyle = 'rgba(20,40,64,.9)'; ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 10, 6); ctx.lineTo(side * 27, 30);
    ctx.moveTo(side * 10, 26); ctx.lineTo(side * 27, 34);
    ctx.stroke();
    ctx.fillStyle = '#46698c';
    ctx.beginPath(); ctx.ellipse(side * 28, 36, 7, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath(); ctx.ellipse(side * 28, 14, 6.4, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Mail sacks strapped behind the canopy.
  ctx.fillStyle = '#8a6b42';
  ctx.beginPath(); ctx.ellipse(-8, 16, 7, 10, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, 18, 7, 10, -0.3, 0, Math.PI * 2); ctx.fill();
  // Navigation lights: red port, green starboard, white tail strobe.
  const blink = (state.time * 1.4) % 1 < 0.12;
  ctx.fillStyle = '#ff5468';
  ctx.beginPath(); ctx.arc(-116, -2, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3dff8e';
  ctx.beginPath(); ctx.arc(116, -2, 3.4, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.beginPath(); ctx.arc(0, 66, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  // Boost flame.
  if (p.boost > 0.05) {
    const flame = ctx.createLinearGradient(0, 60, 0, 60 + 60 * p.boost);
    flame.addColorStop(0, 'rgba(255,220,140,.9)');
    flame.addColorStop(0.5, 'rgba(255,140,70,.55)');
    flame.addColorStop(1, 'rgba(255,80,60,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 60); ctx.lineTo(0, 62 + 62 * p.boost); ctx.lineTo(6, 60);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Cockpit frame: pillars, glareshield and a brass gunsight ring.
export function drawCockpit(ctx, state) {
  ctx.save();
  ctx.fillStyle = '#0d1a2c';
  ctx.beginPath();
  ctx.moveTo(0, 720); ctx.lineTo(0, 470); ctx.lineTo(210, 610);
  ctx.lineTo(1070, 610); ctx.lineTo(1280, 470); ctx.lineTo(1280, 720);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#13273f';
  ctx.fillRect(180, 596, 920, 16);
  ctx.strokeStyle = 'rgba(140,220,255,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(180, 596); ctx.lineTo(1100, 596); ctx.stroke();
  // Side pillars.
  ctx.fillStyle = '#0a1626';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(86, 0); ctx.lineTo(210, 610); ctx.lineTo(0, 500);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 0); ctx.lineTo(1194, 0); ctx.lineTo(1070, 610); ctx.lineTo(1280, 500);
  ctx.closePath(); ctx.fill();
  // Gunsight ring + centre dot.
  ctx.strokeStyle = 'rgba(242,193,78,.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(640, 350, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(640, 306); ctx.lineTo(640, 330);
  ctx.moveTo(640, 370); ctx.lineTo(640, 394);
  ctx.moveTo(596, 350); ctx.lineTo(620, 350);
  ctx.moveTo(660, 350); ctx.lineTo(684, 350);
  ctx.stroke();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(640, 350, 3, 0, Math.PI * 2); ctx.fill();
  // Yoke that mirrors bank and pitch.
  ctx.save();
  ctx.translate(640, 690);
  ctx.rotate(state.plane.bank * 0.8);
  ctx.translate(0, -state.plane.pitch * 26);
  ctx.strokeStyle = '#050d18'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-74, -18); ctx.quadraticCurveTo(0, 16, 74, -18); ctx.stroke();
  ctx.fillStyle = '#1d3552';
  ctx.beginPath(); ctx.arc(0, 2, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 7);
  ctx.restore();
  ctx.restore();
}

// Snow streaks rushing past, denser inside the squall.
export function drawSnow(ctx, state) {
  const density = state.weather.snow;
  if (density < 0.03) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(235,246,255,.75)';
  ctx.lineWidth = 1.6;
  const count = Math.floor(240 * density);
  for (let i = 0; i < count; i++) {
    const speed = 260 + hash2(i, 31) * 420 + state.plane.speed * 2.4;
    const x = (hash2(i, 32) * 1400 + state.time * (60 + state.wind.x * 14)) % 1400 - 60;
    const y = (hash2(i, 33) * 800 + state.time * speed) % 800 - 40;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - state.wind.x * 1.6 - 4, y + 9 + state.plane.speed * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}
