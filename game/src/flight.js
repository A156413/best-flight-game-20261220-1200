// Flight model: bank-to-turn, energy, stall, fuel, hull and scoring.
import { COURSE, PLANE } from './config.js';
import { terrainHeight, riverCenterX, RUNWAY } from './world.js';
import { clamp, wrapAngle } from './random.js';

export function newPlane(difficulty) {
  return {
    x: riverCenterX(0), y: COURSE.startAltitude, z: -120,
    heading: 0, pitch: 0.04, bank: 0,
    speed: 52, throttle: PLANE.cruiseThrottle, boost: 0,
    fuel: difficulty.fuel, hull: 100, airborne: true,
    verticalSpeed: 0, stall: false, grounded: false,
  };
}

// controls: {pitch:-1..1, roll:-1..1, throttleDelta, boost, brake}
export function stepFlight(plane, controls, dt, wind, events) {
  const p = plane;
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  const targetBank = controls.roll * 1.05;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 3.2);
  const pitchAuthority = clamp(p.speed / 55, 0.35, 1.15);
  p.pitch = clamp(p.pitch + controls.pitch * dt * 0.85 * pitchAuthority
                  - p.pitch * dt * 0.55, -0.62, 0.55);

  // Energy: throttle and boost push, drag and climbing bleed speed.
  const thrust = p.throttle * 34 + (controls.boost && p.fuel > 0 ? 17 : 0);
  const drag = 0.0021 * p.speed * p.speed + (controls.brake ? 15 : 0);
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 26) * dt,
                  0, PLANE.maxSpeed);
  p.boost = controls.boost ? Math.min(1, p.boost + dt * 4) : Math.max(0, p.boost - dt * 3);

  p.stall = p.speed < PLANE.stallSpeed && p.airborne;
  const liftPitch = p.stall ? -0.34 : p.pitch;   // nose drops in a stall
  p.heading = wrapAngle(p.heading +
    Math.sin(p.bank) * PLANE.turnRate * dt * clamp(p.speed / 60, 0.4, 1.25));
  const forward = Math.cos(liftPitch) * p.speed;
  p.x += Math.sin(p.heading) * forward * dt + wind.x * dt;
  p.z += Math.cos(p.heading) * forward * dt + wind.z * dt;
  p.verticalSpeed = Math.sin(liftPitch) * p.speed - (p.stall ? 13 : 0);
  p.y += p.verticalSpeed * dt;
  p.y = Math.min(p.y, COURSE.ceiling);
  p.fuel = Math.max(0, p.fuel - dt * (0.32 + p.throttle * 0.85 +
                                      (controls.boost ? 1.5 : 0)));
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);

  // Ground contact: runway landing, rough landing, or a crash.
  const ground = terrainHeight(p.x, p.z);
  if (p.y <= ground + 2.2) {
    const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 6 &&
                     Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
    const gentle = p.verticalSpeed > -7 && Math.abs(p.bank) < 0.35;
    if (onRunway && gentle && p.speed < 78) {
      p.y = ground + 2.2; p.grounded = true; p.airborne = false;
      p.speed = Math.max(0, p.speed - dt * 22);
      if (p.speed < 4) events.push({ type: 'landed' });
    } else if (gentle && p.speed < 55 && ground < 30) {
      p.hull -= 18; p.y = ground + 2.2; p.speed *= 0.55; p.pitch = 0.12;
      events.push({ type: 'rough', hull: p.hull });
      if (p.hull <= 0) events.push({ type: 'crashed', why: 'hull' });
    } else {
      p.hull = 0; events.push({ type: 'crashed', why: onRunway ? 'hard landing' : 'terrain' });
    }
  } else if (p.y > ground + 6) {
    p.airborne = true; p.grounded = false;
  }
  return p;
}

// A gate counts when the plane crosses its plane inside the ring;
// dead-centre crossings earn the "sealed with a kiss" bonus.
export function checkGate(plane, gate, prevZ) {
  if (gate.passed || gate.missed) return null;
  const crossed = (prevZ - gate.z) * (plane.z - gate.z) <= 0 &&
                  Math.abs(plane.z - gate.z) < 90;
  if (!crossed || Math.abs(plane.z - gate.z) > 26) {
    if (plane.z > gate.z + 130) { gate.missed = true; return { type: 'missed', gate }; }
    return null;
  }
  const dx = plane.x - gate.x, dy = plane.y - gate.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= gate.radius) {
    gate.passed = true; gate.flash = 1;
    const centre = dist < gate.radius * 0.38;
    return { type: 'gate', gate, centre, dist };
  }
  if (plane.z > gate.z + 26) { gate.missed = true; return { type: 'missed', gate }; }
  return null;
}

export function gradeRun(score, gatesPassed, landed, hull) {
  if (!landed) return gatesPassed >= 8 ? 'C — mail scattered, pilot fine' : 'D — the fjord keeps the post';
  if (score >= 2600 && hull > 80) return 'S — Postmaster of the Aurora';
  if (score >= 2000) return 'A — First-class night mail';
  if (score >= 1400) return 'B — Delivered before dawn';
  return 'C — Delivered, eventually';
}
