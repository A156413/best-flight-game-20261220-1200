// Aurora Post — game loop, states, autopilot demo and scoring.
// Fly the night mail: twelve gates up a neon fjord, land at dawn.
import { COURSE, DIFFICULTIES } from './config.js';
import { buildGates, buildTowns, buildPines, buildSky, weatherAt, RUNWAY, riverCenterX } from './world.js';
import { newPlane, stepFlight, checkGate, gradeRun } from './flight.js';
import { Camera, drawSky, drawTerrain, drawRunway, drawGates, drawScenery,
         drawPlane, drawCockpit, drawSnow } from './render.js';
import { drawHud, drawTitle, drawPause, drawResults } from './hud.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { clamp, wrapAngle } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundEngine();
const params = new URLSearchParams(location.search);
const demo = params.get('demo') === '1';
const scene = params.get('scene') || 'gate';

function freshState(difficultyKey) {
  const difficulty = DIFFICULTIES[difficultyKey];
  return {
    mode: 'title',               // title | flying | paused | results
    difficultyKey, difficulty,
    plane: newPlane(difficulty),
    gates: buildGates(difficulty.gateRadius),
    towns: buildTowns(), pines: buildPines(), sky: buildSky(),
    cameraMode: params.get('cam') === 'cockpit' ? 'cockpit' : 'chase',
    time: 0, elapsed: 0, score: 0, centreHits: 0,
    banner: '', bannerUntil: -1,
    wind: { x: 0, z: 0 }, weather: weatherAt(0), progress: 0,
    finished: false, landed: false, endReason: '', grade: '',
    demo,
  };
}
let state = freshState('mail');

// Demo / screenshot staging: drop the plane mid-course, autopilot on.
function stageDemo() {
  state.mode = 'flying';
  const p = state.plane;
  if (scene === 'title') {
    state.mode = 'title';
    p.z = 430; p.x = riverCenterX(430); p.y = 118; p.speed = 64;
  } else if (scene === 'squall') {
    p.z = 3600; p.x = riverCenterX(3600); p.y = 120; p.speed = 70;
    state.gates.forEach((g, i) => { if (i < 5) g.passed = true; });
    state.score = 975; state.elapsed = 96;
  } else if (scene === 'dawn') {
    p.z = COURSE.runwayZ - 1500; p.x = riverCenterX(p.z); p.y = 105; p.speed = 62;
    state.gates.forEach((g, i) => { g.passed = i < 11; });
    state.score = 2475; state.elapsed = 238;
  } else if (scene === 'results') {
    p.z = COURSE.runwayZ - 700; p.x = riverCenterX(p.z); p.y = 80; p.speed = 58;
    state.gates.forEach((g, i) => { g.passed = i < 11; });
    state.score = 2835; state.centreHits = 5; state.elapsed = 264;
    state.mode = 'results'; state.finished = true; state.landed = true;
    state.grade = gradeRun(state.score, 11, true, 92);
    state.plane.hull = 92; state.plane.fuel = 31;
  } else {  // gate: the cover shot, first rings ahead under the aurora
    p.z = 430; p.x = riverCenterX(430); p.y = 108; p.speed = 68;
    state.score = 0; state.elapsed = 18;
  }
  p.heading = Math.atan2(riverCenterX(p.z + 300) - p.x, 300);
  state.progress = clamp(p.z / COURSE.runwayZ, 0, 1);
}
if (demo) stageDemo();

function banner(text, seconds = 2.4) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

function startFlight() {
  const keepCam = state.cameraMode;
  state = freshState(state.difficultyKey);
  state.cameraMode = keepCam;
  state.mode = 'flying';
  banner('✉ Mail aboard — gate 1 ahead!', 3);
  sound.ensure();
}

// Autopilot: steer for the next gate (or the runway), hold a tidy speed.
// Powers the title backdrop and the demo/screenshot mode.
function autopilotControls() {
  const p = state.plane;
  const next = state.gates.find((g) => !g.passed && !g.missed);
  const target = next
    ? { x: next.x, y: next.y, z: next.z }
    : { x: RUNWAY.x, y: 26, z: RUNWAY.z - 120 };
  const desiredHeading = Math.atan2(target.x - p.x, target.z - p.z);
  const rel = wrapAngle(desiredHeading - p.heading);
  const dist = Math.max(60, Math.hypot(target.x - p.x, target.z - p.z));
  const desiredPitch = clamp(Math.atan2(target.y - p.y, dist), -0.3, 0.3);
  return {
    roll: clamp(rel * 1.7, -1, 1),
    pitch: clamp((desiredPitch - p.pitch) * 2.6, -1, 1),
    throttleDelta: p.speed < 66 ? 1 : p.speed > 76 ? -1 : 0,
    boost: false, brake: !next && p.speed > 62,
  };
}

function finishRun(landed, reason) {
  if (state.finished) return;
  state.finished = true;
  state.landed = landed;
  state.endReason = reason;
  const passed = state.gates.filter((g) => g.passed).length;
  if (landed) {
    const bonus = Math.round((300 + state.plane.fuel * 4 + state.plane.hull * 3)
                             * state.difficulty.scoreMul);
    state.score += bonus;
    banner(`Touchdown! Landing bonus +${bonus}`, 4);
    sound.thump(false);
  } else {
    sound.thump(true);
  }
  state.grade = gradeRun(state.score, passed, landed, state.plane.hull);
  state.mode = 'results';
}

function update(dt) {
  state.time += dt;
  const p = state.plane;
  state.progress = clamp(p.z / COURSE.runwayZ, 0, 1);
  state.weather = weatherAt(state.progress);
  // Gusting crosswind, strongest inside the squall.
  const gust = state.difficulty.wind * (0.5 + state.weather.snow);
  state.wind.x = Math.sin(state.time * 0.7) * 4.2 * gust
               + Math.sin(state.time * 2.3) * 1.8 * gust;
  state.wind.z = Math.cos(state.time * 0.43) * 2.0 * gust;
  for (const gate of state.gates) gate.flash = Math.max(0, gate.flash - dt * 0.8);

  if (state.mode === 'title') {
    if (!demo) { /* parked backdrop: gentle autopilot circuit */ }
    const events = [];
    stepFlight(p, autopilotControls(), dt, state.wind, events);
    if (p.z > 5200) { p.z = 300; p.x = riverCenterX(300); p.y = 120; }
    const keys = ['calm', 'mail', 'storm'];
    keys.forEach((key, i) => {
      if (input.justPressed(String(i + 1))) {
        const cam = state.cameraMode;
        state = freshState(key);
        state.cameraMode = cam;
        p.z = 430; // keep backdrop lively after a difficulty change
        Object.assign(state.plane, { z: 430, x: riverCenterX(430), y: 108, speed: 66 });
      }
    });
    if (input.justPressed('enter')) startFlight();
    return;
  }
  if (state.mode === 'paused') {
    if (input.justPressed('p', 'escape')) state.mode = 'flying';
    if (input.justPressed('r')) startFlight();
    return;
  }
  if (state.mode === 'results') {
    if (input.justPressed('r', 'enter')) {
      if (demo) { state = freshState('mail'); stageDemo(); }
      else { state.mode = 'title'; state = freshState(state.difficultyKey); }
    }
    return;
  }

  // Flying.
  state.elapsed += dt;
  if (input.justPressed('p', 'escape')) { state.mode = 'paused'; return; }
  if (input.justPressed('c')) {
    state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
  }
  if (input.justPressed('m')) banner(sound.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  const controls = demo ? autopilotControls() : input.controls();
  const prevZ = p.z;
  const events = [];
  stepFlight(p, controls, dt, state.wind, events);

  const next = state.gates.find((g) => !g.passed && !g.missed);
  if (next) {
    const result = checkGate(p, next, prevZ);
    if (result?.type === 'gate') {
      const points = Math.round((150 + (result.centre ? 100 : 0))
                                * state.difficulty.scoreMul);
      state.score += points;
      if (result.centre) state.centreHits++;
      banner(result.centre
        ? `✉ Sealed with a kiss! +${points}`
        : `✉ Gate ${next.index + 1} delivered +${points}`);
      sound.chime(result.centre);
    } else if (result?.type === 'missed') {
      banner(`Gate ${next.index + 1} missed — the mail must go on`, 2.8);
    }
  }
  for (const event of events) {
    if (event.type === 'landed') finishRun(true, 'On the dawn strip');
    else if (event.type === 'crashed') finishRun(false, `Down: ${event.why}`);
    else if (event.type === 'rough') {
      banner(`Rough touchdown — hull ${Math.round(event.hull)}%`, 2.8);
      sound.thump(true);
    }
  }
  if (p.z > COURSE.runwayZ + 1600 && !state.finished) {
    finishRun(false, 'Flew past the dawn strip');
  }
  sound.update(p.throttle, p.speed, true);
}

function render() {
  const cam = new Camera(state.plane, state.cameraMode);
  const weather = drawSky(ctx, state, cam);
  state.weather = weather;
  drawTerrain(ctx, state, cam, weather);
  drawRunway(ctx, state, cam);
  drawScenery(ctx, state, cam);
  drawGates(ctx, state, cam);
  if (state.cameraMode === 'chase') drawPlane(ctx, state);
  else drawCockpit(ctx, state);
  drawSnow(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.mode === 'paused') drawPause(ctx);
    if (state.mode === 'results') drawResults(ctx, state);
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for headless checks (not used by gameplay).
window.__auroraPost = { get state() { return state; } };
