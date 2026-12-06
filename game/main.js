'use strict';
/* ============================================================================
   STARDRIFT SURVEY — main.js
   Screens and simulation: the boot, the gesture routing, the flight model
   (inertial thrust, drag, world bounds), asteroid impacts with knockback,
   Kirameki's radiation drain, docking / repair / trade at the Relay, the
   hold-E survey, the two defeats and the win — and the frame loop that
   ties update, camera, HUD and render together.
   ========================================================================== */
const canvas = el('gameCanvas');
const ctx = canvas.getContext('2d');
let ambientT = 0;      // clock for hazards that also drift on the title screen
let titleT = 0;        // title camera drift clock
let lastFrame = 0;
let lastStatusKey = '';

/* ============================ camera ==================================== */
/* Also called by state.js (resetGame) with dt = 1, which snaps. */
function updateCamera(dt) {
  const tx = clamp(G.ship.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW);
  const ty = clamp(G.ship.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH);
  const k = Math.min(1, dt * 5.5);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
}

function turnToward(ship, target, rate, dt) {
  let d = target - ship.angle;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  ship.angle += clamp(d, -rate * dt, rate * dt);
}

/* ============================ screens =================================== */
function hideOverlays() {
  el('titleScreen').classList.add('hidden');
  el('pauseScreen').classList.add('hidden');
  el('endScreen').classList.add('hidden');
}

function setHoshiFace(kind) {
  const mouth = el('hoshiMouth');
  if (!mouth) return;
  const paths = {
    smile: 'M92 128 C96 133 104 133 108 128',
    joy: 'M89 125 C95 136 105 136 111 125',
    worried: 'M92 133 C96 128 104 128 108 133',
    sad: 'M93 134 C97 130 103 130 107 134'
  };
  mouth.setAttribute('d', paths[kind] || paths.smile);
}

function launchMission() {
  AudioSys.ensure();
  AudioSys.click();
  resetGame();
  clearLog();
  G.mode = 'playing';
  G.started = true;
  hideOverlays();
  setHoshiFace('smile');
  logEvent('Launched from Meridian Relay — twelve sites on the chart.', 'good');
  setHoshi('Away we go! Twelve worlds waiting, captain — I have the chart, you have the wheel.');
  setStatus('Survey a world: fly close, drift slow, hold E.', 'good');
  lastStatusKey = 'launch';
  refreshHUD();
}

function setPaused(on) {
  if (on && G.mode === 'playing') {
    G.mode = 'paused';
    el('pauseScreen').classList.remove('hidden');
  } else if (!on && G.mode === 'paused') {
    G.mode = 'playing';
    el('pauseScreen').classList.add('hidden');
  }
}

function endMission(wonGame, reason) {
  G.mode = wonGame ? 'won' : 'lost';
  G.endReason = reason || '';
  G.finalScore = liveScore();
  G.surveyTarget = null;
  G.surveyProgress = 0;
  G.thrusting = false;
  const title = el('endTitle'), text = el('endText'), hoshi = el('endHoshi');
  if (wonGame) {
    title.textContent = 'SECTOR SURVEYED';
    text.textContent = 'All twelve worlds are on the chart. Final score: ' +
      G.coresEarned + ' cores × ' + CFG.scorePerCore + ' + ' + Math.round(G.fuel) +
      ' fuel + ' + Math.round(G.hull) + ' hull = ' + G.finalScore + '.';
    hoshi.textContent = 'HOSHI: “Twelve for twelve! I am framing this chart. Captain, you fly like you mean it.”';
    logEvent('Sector chart complete — final score ' + G.finalScore + '.', 'good');
    setHoshi('Twelve for twelve! I am framing this chart, captain.');
    setHoshiFace('joy');
    AudioSys.win();
  } else if (reason === 'stranded') {
    title.textContent = 'ADRIFT';
    text.textContent = 'Out of fuel and out of drift, short of the Relay. Final score ' +
      G.finalScore + ' — the chart keeps the ' + G.surveyedCount + ' worlds you found.';
    hoshi.textContent = 'HOSHI: “Drifting, but not forgotten — the Relay has our last position and a very stubborn rescue tug.”';
    logEvent('Stranded: tanks dry, drift spent. Mission over.', 'bad');
    setHoshi('Rescue tug dispatched. Hold on, captain.');
    setHoshiFace('sad');
    AudioSys.lose();
  } else {
    title.textContent = 'SHIP LOST';
    text.textContent = 'The hull gave out in the deep. Final score ' + G.finalScore +
      ' — the chart keeps the ' + G.surveyedCount + ' worlds you found.';
    hoshi.textContent = 'HOSHI: “…Signal fading. The Relay will keep her beacon lit for us. She always does.”';
    logEvent('Hull breached — the ship is lost.', 'bad');
    setHoshi('…Signal fading. The Relay will keep her beacon lit.');
    setHoshiFace('sad');
    AudioSys.lose();
  }
  el('endScreen').classList.remove('hidden');
  refreshHUD();
}

/* ============================ gestures ================================== */
function onGesture(code, wx, wy) {
  AudioSys.ensure();
  if (code === 'KeyM') {
    AudioSys.muted = !AudioSys.muted;
    setStatus(AudioSys.muted ? 'Sound muted.' : 'Sound on.', '');
    return;
  }
  if (G.mode === 'title') {
    if (code === 'Enter' || code === 'Space' || code === 'MouseClick') launchMission();
    return;
  }
  if (G.mode === 'playing') {
    if (code === 'MouseClick') { G.marker = { x: wx, y: wy }; return; }
    if (code === 'KeyP' || code === 'Escape') { setPaused(true); return; }
    if (code === 'KeyF') { tryTrade(); return; }
    return;
  }
  if (G.mode === 'paused') {
    if (code === 'KeyP' || code === 'Escape' || code === 'Enter') setPaused(false);
    return;
  }
  if (code === 'KeyR' || code === 'Enter') launchMission();
}

function tryTrade() {
  if (!G.docked) {
    setStatus('Dock at Meridian Relay to trade — slow, close, inside the dashed ring.', 'warn');
    AudioSys.denied();
    return;
  }
  if (G.cores < CFG.tradeCores) {
    setStatus('The Relay wants ' + CFG.tradeCores + ' Data Cores for ' + CFG.tradeFuel + ' fuel — you have ' + G.cores + '.', 'warn');
    AudioSys.denied();
    return;
  }
  if (G.fuel >= CFG.fuelMax - 0.5) {
    setStatus('Tanks are already full, captain.', 'warn');
    AudioSys.denied();
    return;
  }
  G.cores -= CFG.tradeCores;
  G.fuel = Math.min(CFG.fuelMax, G.fuel + CFG.tradeFuel);
  AudioSys.refuel();
  logEvent('Traded ' + CFG.tradeCores + ' Data Cores → ' + CFG.tradeFuel + ' fuel at Meridian Relay.', 'good');
  setHoshi('Fuel maths complete! The Relay sends its regards and one (1) complimentary biscuit.');
  setStatus('Trade complete: +' + CFG.tradeFuel + ' fuel.', 'good');
  lastStatusKey = 'trade';
}

/* =========================== simulation ================================= */
function updateAsteroids(dt) {
  for (const rock of G.asteroids) {
    rock.rot += rock.vr * dt;
    rock.x = rock.cx + Math.cos(ambientT * rock.wobSpd + rock.wobPh) * rock.wob;
    rock.y = rock.cy + Math.sin(ambientT * rock.wobSpd * 0.9 + rock.wobPh) * rock.wob * 0.7;
  }
}

function checkAsteroidHits() {
  const ship = G.ship;
  for (const rock of G.asteroids) {
    const rr = rock.r + ship.radius - 2;
    if (Math.abs(rock.x - ship.x) > rr || Math.abs(rock.y - ship.y) > rr) continue;
    if (dist(ship.x, ship.y, rock.x, rock.y) >= rr) continue;
    if (G.hitInvuln > 0) break;
    const d = Math.max(1, dist(ship.x, ship.y, rock.x, rock.y));
    const nx = (ship.x - rock.x) / d, ny = (ship.y - rock.y) / d;
    ship.x = rock.x + nx * (rr + 1);
    ship.y = rock.y + ny * (rr + 1);
    const vn = ship.vx * nx + ship.vy * ny;
    ship.vx = ship.vx - 2 * vn * nx + nx * 130;
    ship.vy = ship.vy - 2 * vn * ny + ny * 130;
    G.hull -= CFG.hitDamage;
    G.hitInvuln = CFG.hitInvulnTime;
    FX.flash = 0.85;
    FX.shake = 0.55;
    AudioSys.hit();
    logEvent('Asteroid impact — hull -' + CFG.hitDamage + '.', 'bad');
    setHoshi(pick([
      'Ow! Noted: that rock was load-bearing.',
      'Hull says ouch. The rocks are winning on points, captain.',
      'Impact logged. I am moving that asteroid to the rude list.'
    ]));
    setStatus('Impact! Hull at ' + Math.ceil(G.hull) + '.', 'bad');
    lastStatusKey = 'impact';
    if (G.hull <= 0) { G.hull = 0; endMission(false, 'hull'); }
    break;
  }
}

function updateRadiation(dt) {
  const ship = G.ship;
  const zone = G.sites.find(s => s.radR);
  G.insideRadiation = !!(zone && dist(ship.x, ship.y, zone.x, zone.y) < zone.radR);
  if (!G.insideRadiation || G.mode !== 'playing') return;
  const surveying = G.surveyTarget === zone && G.surveyProgress > 0;
  G.hull -= (surveying ? CFG.radiationSurveyDps : CFG.radiationDps) * dt;
  setHoshi('Radiation! Pretty curtains, ugly physics — survey fast or back out, captain.', 'radiation');
  if (G.hull <= 0) { G.hull = 0; endMission(false, 'hull'); }
}

function updateDocking(dt) {
  const ship = G.ship;
  const d = dist(ship.x, ship.y, STARBASE.x, STARBASE.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const canDock = d < STARBASE.r + CFG.dockPad && speed <= CFG.dockSpeedMax;
  if (canDock && !G.docked) {
    G.docked = true;
    logEvent('Docked at Meridian Relay — hull repairs under way.', 'good');
    setHoshi('Docked! Repairs are free, the coffee is terrible, and the Relay trades 3 cores for 40 fuel — press F.', 'docked');
    AudioSys.click();
  } else if (!canDock && G.docked) {
    G.docked = false;
    setStatus('Undocked. Fly safe, captain.', '');
    lastStatusKey = 'undocked';
  }
  if (G.docked) {
    if (G.hull < CFG.hullMax) G.hull = Math.min(CFG.hullMax, G.hull + CFG.repairRate * dt);
    if (G.fuel < CFG.emergencyFuel) G.fuel = Math.min(CFG.emergencyFuel, G.fuel + CFG.emergencyRate * dt);
  }
}

function completeSurvey(site) {
  site.surveyed = true;
  G.surveyedCount += 1;
  G.cores += site.cores;
  G.coresEarned += site.cores;
  G.surveyProgress = 0;
  G.surveyTarget = null;
  const line = pick(site.lines);
  logEvent('Surveyed ' + site.name + ' — +' + site.cores + ' Data Cores. HOSHI: “' + line + '”', 'good');
  setHoshi(line);
  setStatus(site.name + ' charted! ' + G.surveyedCount + ' of ' + G.sites.length + ' worlds.', 'good');
  lastStatusKey = 'surveyed';
  AudioSys.survey();
  AudioSys.chime();
  Particles.burst(site.x, site.y, '255,209,102');
  if (G.surveyedCount >= G.sites.length) endMission(true, '');
}

function updateSurvey(dt) {
  const ship = G.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  let candidate = null, best = Infinity;
  for (const s of G.sites) {
    if (s.surveyed) continue;
    const d = dist(ship.x, ship.y, s.x, s.y);
    if (d < s.r + CFG.surveyRangePad && d < best) { best = d; candidate = s; }
  }
  const active = candidate && speed <= CFG.surveySpeedMax && Input.surveying();
  if (active) {
    if (G.surveyTarget !== candidate) { G.surveyTarget = candidate; G.surveyProgress = 0; }
    G.surveyProgress += dt / CFG.surveyTime;
    Particles.sparkle(candidate.x, candidate.y, candidate.r);
    if (Math.random() < dt * 6) Particles.sparkle(candidate.x, candidate.y, candidate.r);
    setHoshi('Scanning ' + candidate.name + '… hold her steady…', 'surveying');
    if (G.surveyProgress >= 1) completeSurvey(candidate);
  } else if (G.surveyProgress > 0) {
    G.surveyProgress = Math.max(0, G.surveyProgress - dt * 1.6);
    if (G.surveyProgress === 0) G.surveyTarget = null;
  } else {
    G.surveyTarget = null;
  }
}

function updateStranded(dt) {
  const ship = G.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (G.fuel <= 0 && speed < 4 && !G.docked && !G.surveyTarget) {
    G.strandedTimer += dt;
    setStatus('Tanks dry and drift spent — rescue window closes in ' + Math.max(0, Math.ceil(CFG.strandedGrace - G.strandedTimer)) + 's…', 'bad');
    lastStatusKey = 'stranding';
    if (G.strandedTimer >= CFG.strandedGrace) endMission(false, 'stranded');
  } else {
    G.strandedTimer = 0;
  }
}

function setStatusKeyed(text, kind, key) {
  if (key === lastStatusKey) return;
  lastStatusKey = key;
  setStatus(text, kind);
}

function updateAmbientStatus() {
  const ship = G.ship;
  if (G.docked) {
    setStatusKeyed('Docked at Meridian Relay — repairs free · F trades 3 cores → 40 fuel.', 'good', 'docked');
  } else if (G.insideRadiation) {
    setStatusKeyed('Radiation zone — hull draining!', 'bad', 'rad');
  } else {
    let near = null;
    for (const s of G.sites) {
      if (!s.surveyed && dist(ship.x, ship.y, s.x, s.y) < s.r + CFG.surveyRangePad) { near = s; break; }
    }
    if (near) setStatusKeyed('In range of ' + near.name + ' — drift slow and hold E to survey.', '', 'near:' + near.name);
    else if (G.fuel < 25) setStatusKeyed('Fuel low — the Relay trades cores for fuel.', 'warn', 'lowfuel');
    else if (G.hull < 30) setStatusKeyed('Hull critical — dock at the Relay for free repairs.', 'warn', 'lowhull');
    else setStatusKeyed('Survey the twelve worlds. Cores trade for fuel at the Relay.', '', 'cruise');
  }
  if (!G.docked && G.mode === 'playing') {
    if (G.hull < 30) setHoshi('Hull is critical, captain. Please fly like the ship is made of cake — because it nearly is.', 'lowhull');
    else if (G.fuel < 25 && !G.insideRadiation) setHoshi('Fuel is getting thin. The Relay trades 3 cores for 40 fuel — worth the trip, captain.', 'lowfuel');
  }
}

function updatePlaying(dt) {
  G.elapsed += dt;
  ambientT += dt;
  const ship = G.ship;
  if (G.hitInvuln > 0) G.hitInvuln -= dt;

  const tv = Input.thrustVector();
  G.thrusting = false;
  if ((tv.x !== 0 || tv.y !== 0) && G.fuel > 0) {
    ship.vx += tv.x * CFG.thrustAccel * dt;
    ship.vy += tv.y * CFG.thrustAccel * dt;
    G.fuel = Math.max(0, G.fuel - CFG.fuelBurn * dt);
    G.thrusting = true;
    Particles.trail(ship);
    turnToward(ship, Math.atan2(tv.y, tv.x), 10, dt);
  }
  let dragF = Math.exp(-CFG.drag * dt);
  if (G.docked) dragF *= Math.exp(-2.4 * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.abs(ship.vx) * 0.45; }
  if (ship.x > CFG.worldW - ship.radius) { ship.x = CFG.worldW - ship.radius; ship.vx = -Math.abs(ship.vx) * 0.45; }
  if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.abs(ship.vy) * 0.45; }
  if (ship.y > CFG.worldH - ship.radius) { ship.y = CFG.worldH - ship.radius; ship.vy = -Math.abs(ship.vy) * 0.45; }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 14) turnToward(ship, Math.atan2(ship.vy, ship.vx), 6.5, dt);
  if (G.marker && dist(ship.x, ship.y, G.marker.x, G.marker.y) < 26) G.marker = null;

  updateAsteroids(dt);
  checkAsteroidHits();
  if (G.mode !== 'playing') return;
  updateRadiation(dt);
  if (G.mode !== 'playing') return;
  updateDocking(dt);
  updateSurvey(dt);
  if (G.mode !== 'playing') return;
  updateStranded(dt);
  if (G.mode !== 'playing') return;
  Particles.update(dt, G.cam);
  updateCamera(dt);
  updateAmbientStatus();
  refreshHUD();
}

function updateTitle(dt) {
  ambientT += dt;
  titleT += dt;
  const tx = clamp(CFG.worldW / 2 - CFG.viewW / 2 + Math.sin(titleT * 0.07) * 330, 0, CFG.worldW - CFG.viewW);
  const ty = clamp(CFG.worldH / 2 - CFG.viewH / 2 + Math.cos(titleT * 0.053) * 200, 0, CFG.worldH - CFG.viewH);
  const k = Math.min(1, dt * 1.5);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
  updateAsteroids(dt);
  Particles.update(dt, G.cam);
}

/* ============================== loop ==================================== */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastFrame ? (now - lastFrame) / 1000 : 0.016);
  lastFrame = now;
  if (G.mode === 'playing') updatePlaying(dt);
  else if (G.mode === 'title') updateTitle(dt);
  else if (G.mode === 'won' || G.mode === 'lost') {
    ambientT += dt;
    updateAsteroids(dt);
    Particles.update(dt, G.cam);
  }
  drawGame(ctx);
  if (G.mode !== 'paused') refreshHUD();
}

/* ============================== boot ==================================== */
resetGame();
G.mode = 'title';
Input.init(canvas, G.cam, onGesture);
el('launchBtn').addEventListener('click', launchMission);
el('resumeBtn').addEventListener('click', () => { AudioSys.ensure(); setPaused(false); });
el('pauseRestartBtn').addEventListener('click', launchMission);
el('againBtn').addEventListener('click', launchMission);
logEvent('Stardrift Survey standing by at Meridian Relay.', '');
refreshHUD();
requestAnimationFrame(frame);
