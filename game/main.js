'use strict';
/* ============================================================================
   STARDRIFT SURVEY — main.js
   The helm: screen flow (title, pause, the two endings), the per-frame
   simulation (flight, docking, surveying, hazards, running dry), HOSHI's
   mood, and the loop that ties canvas, HUD and log together.
   ========================================================================== */

const canvasEl = el('gameCanvas');
const ctx2d = canvasEl.getContext('2d');
const miniCtx = el('minimap').getContext('2d');

const overlays = { title: el('titleScreen'), pause: el('pauseScreen'), end: el('endScreen') };

/* Show exactly one overlay (or none, mid-flight). */
function showOverlay(which) {
  for (const key of Object.keys(overlays)) {
    overlays[key].hidden = key !== which;
  }
}

/* ---------------------------------------------------------------------------
   Camera: a soft chase that settles on the ship. state.js calls this with
   dt = 1 after a reset, which lands the factor at ~1 — a clean snap.
   ------------------------------------------------------------------------- */
function updateCamera(dt) {
  if (!G.ship) return;
  const wantX = clamp(G.ship.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW);
  const wantY = clamp(G.ship.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH);
  const k = 1 - Math.exp(-7 * dt);
  G.cam.x += (wantX - G.cam.x) * k;
  G.cam.y += (wantY - G.cam.y) * k;
}

/* On the title screen the camera tours the sector on its own. */
function titlePan(nowMs) {
  const t = nowMs / 1000;
  G.cam.x = (Math.sin(t * 0.045) * 0.5 + 0.5) * (CFG.worldW - CFG.viewW);
  G.cam.y = (Math.cos(t * 0.032) * 0.5 + 0.5) * (CFG.worldH - CFG.viewH);
}

/* ---------------------------------------------------------------------------
   HOSHI's voice. Event lines (launch, discovery, impact) speak at once and
   hold the bubble for a few seconds; standing moods are keyed through
   state.js's setHoshi so a held state never rewrites the DOM per frame.
   ------------------------------------------------------------------------- */
let hoshiHoldUntil = 0;

function hoshiEvent(text, holdSeconds = 4) {
  setHoshi(text);
  hoshiHoldUntil = G.elapsed + holdSeconds;
}

const cruiseLines = [
  "Blank charts in every direction. My favourite kind of map, honestly.",
  "Nine sites out there, Captain. The sector is not going to survey itself.",
  "Fuel check, hull check, snack check. Two of those are your job.",
  "I have named three stars already. The paperwork can catch up later.",
  "Quiet out here. The good kind of quiet — the exploring kind."
];

function hoshiMood() {
  if (G.elapsed < hoshiHoldUntil) return;
  const ship = G.ship;
  const aurora = G.sites.find(s => s.rad);
  if (G.insideRadiation) {
    setHoshi("Radiation is chewing on the hull, Captain — grab the data and let's not linger.", 'rad');
  } else if (G.surveyTarget) {
    setHoshi('Steady… steady… keep us slow and close, the scan is drinking it in.', 'survey:' + G.surveyTarget.name);
  } else if (G.docked) {
    setHoshi("Docked and safe. Hull patches are free, fuel is three cores a tank-top — press F whenever you're ready.", 'dock');
  } else if (G.hull < 30) {
    setHoshi("The hull has seen better days, Captain. The Relay patches us for free — please point us home.", 'lowhull');
  } else if (G.fuel < 25) {
    setHoshi("Fuel is getting whisper-thin. Meridian Relay trades three cores for forty fuel — worth the trip.", 'lowfuel');
  } else if (G.nearSite) {
    setHoshi(G.nearSite.name + ' is right there, Captain — slow down over it and hold E to survey.', 'near:' + G.nearSite.name);
  } else if (aurora && !aurora.surveyed && Math.hypot(ship.x - aurora.x, ship.y - aurora.y) < aurora.rad + 130) {
    setHoshi("That's Kirameki's radiation ring ahead. Rich data, rude neighbourhood. In and out, Captain.", 'radnear');
  } else {
    const idx = Math.floor(G.elapsed / 16) % cruiseLines.length;
    setHoshi(cruiseLines[idx], 'cruise' + idx);
  }
}

/* ---------------------------------------------------------------------------
   Status line: one helpful sentence at a time, rewritten only on change.
   ------------------------------------------------------------------------- */
let lastStatusText = '';
function statusNow() {
  const ship = G.ship;
  if (G.docked) return ['Docked at Meridian Relay — F trades ' + CFG.tradeCores + ' Data Cores → ' + CFG.tradeFuel + ' fuel. Hull repairs run free.', 'good'];
  if (G.surveyTarget) return ['Surveying ' + G.surveyTarget.name + ' — hold E and keep her slow…', ''];
  if (G.nearSite) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > CFG.surveyTopSpeed) return ['In range of ' + G.nearSite.name + ', but too fast to survey — bleed off speed first.', 'warn'];
    return ['In range of ' + G.nearSite.name + ' — hold E to survey.', ''];
  }
  if (G.insideRadiation) return ['☢ Inside the radiation zone — hull is draining. Faster while surveying.', 'bad'];
  if (G.fuel <= 0) return ['Fuel empty. If we stop moving out here, we are stranded.', 'bad'];
  if (G.marker) {
    const d = Math.round(Math.hypot(G.marker.x - ship.x, G.marker.y - ship.y));
    return ['Nav marker ' + d + ' m out. Survey all 9 sites to finish the chart.', ''];
  }
  return ['Survey all 9 sites. Mind the belt, the aurora, and the fuel gauge.', ''];
}
function pushStatus() {
  const [text, kind] = statusNow();
  if (text !== lastStatusText) {
    lastStatusText = text;
    setStatus(text, kind);
  }
}

/* ---------------------------------------------------------------------------
   Mission flow.
   ------------------------------------------------------------------------- */
function launchMission() {
  AudioSys.ensure();
  resetGame();
  clearLog();
  G.mode = 'playing';
  G.started = true;
  G.hitInvuln = 1.5;               // a breath of grace off the dock
  hoshiHoldUntil = 0;
  lastStatusText = '';
  showOverlay(null);
  logEvent('Undocked from Meridian Relay. The sector is ours, Captain.', 'sys');
  logEvent('Chart all 9 sites. Cores trade for fuel back at the Relay — dock slow and close.', 'sys');
  hoshiEvent("And away we go! Nine blank charts, one brave little ship, and the best navigator in the sector. (It's me. I'm the navigator.)", 5);
  AudioSys.click();
  refreshHUD();
}

function finishMission(won, reason) {
  if (G.mode === 'won' || G.mode === 'lost') return;
  G.mode = won ? 'won' : 'lost';
  G.endReason = reason;
  G.finalScore = liveScore();
  const title = el('endTitle'), text = el('endText'), hoshi = el('endHoshiText'), box = el('endScore');
  if (won) {
    title.textContent = '🌟 Sector Charted!';
    hoshi.textContent = '"We did it! Nine worlds, nine stories, one extremely smug navigator. Saving the chart under \'best day ever\'."';
    text.textContent = 'Every site in the sector is surveyed and the Meridian Relay has its chart. The data cores are already singing in the archive.';
    logEvent('All 9 sites surveyed — the sector is charted. Mission complete!', 'good');
    AudioSys.win();
  } else if (reason === 'stranded') {
    title.textContent = 'Adrift';
    hoshi.textContent = '"No fuel, no thrust, no worries — I\'ve lit the beacon and put the kettle on. The Relay tow drones owe me a favour…"';
    text.textContent = 'Tanks dry and drifting, the ship settles into the long quiet. The Relay logs the mission as lost — and starts planning the rescue.';
    logEvent('Fuel exhausted and adrift. The mission is lost.', 'bad');
    AudioSys.lose();
  } else {
    title.textContent = 'Hull Breach';
    hoshi.textContent = '"Hull\'s gone, but the escape pod has excellent snacks and a full log of everything we found. Priorities, Captain."';
    text.textContent = 'The hull gives way under the accumulated damage. The pod carries the Survey Log home — the discoveries survive, even if the ship does not.';
    logEvent('Hull integrity lost. The mission ends in the escape pod.', 'bad');
    AudioSys.lose();
  }
  box.innerHTML =
    '<div>Data Cores earned <span>' + G.coresEarned + ' × ' + CFG.scorePerCore + ' = ' + (G.coresEarned * CFG.scorePerCore) + '</span></div>' +
    '<div>Fuel remaining <span>' + Math.round(G.fuel) + '</span></div>' +
    '<div>Hull remaining <span>' + Math.round(Math.max(0, G.hull)) + '</span></div>' +
    '<div class="total">Final score <span>' + G.finalScore + '</span></div>';
  showOverlay('end');
  refreshHUD();
}

function setPaused(on) {
  if (on && G.mode === 'playing') {
    G.mode = 'paused';
    showOverlay('pause');
    AudioSys.click();
  } else if (!on && G.mode === 'paused') {
    G.mode = 'playing';
    showOverlay(null);
    AudioSys.click();
  }
}

/* The F-key trade at the Relay counter. */
function tryTrade() {
  if (!G.docked) {
    setStatus('The fuel trade only runs while docked at Meridian Relay.', 'warn');
    lastStatusText = 'The fuel trade only runs while docked at Meridian Relay.';
    AudioSys.denied();
    return;
  }
  if (G.cores < CFG.tradeCores) {
    hoshiEvent('We need ' + CFG.tradeCores + ' Data Cores for a fuel trade, Captain — one more survey should do it.');
    AudioSys.denied();
    return;
  }
  if (G.fuel > CFG.fuelMax - 1) {
    hoshiEvent('Tanks are already brim-full, Captain. Even I cannot pour fuel into a full sky.');
    AudioSys.denied();
    return;
  }
  G.cores -= CFG.tradeCores;
  G.fuel = Math.min(CFG.fuelMax, G.fuel + CFG.tradeFuel);
  AudioSys.refuel();
  logEvent('Traded ' + CFG.tradeCores + ' Data Cores → +' + CFG.tradeFuel + ' fuel at the Relay counter.', 'good');
  hoshiEvent('Fuel traded and tanks singing. The Relay quartermaster sends her regards, as always.');
  refreshHUD();
}

/* ---------------------------------------------------------------------------
   Input: input.js reports every key press and canvas click here.
   ------------------------------------------------------------------------- */
function onGesture(code, wx, wy) {
  AudioSys.ensure();
  if (code === 'KeyM') {
    AudioSys.muted = !AudioSys.muted;
    setHoshi(AudioSys.muted ? 'Sound off. Just you, me, and the void, Captain.' : 'Sound back on! The void missed our soundtrack.');
    return;
  }
  if (G.mode === 'title') {
    if (code === 'Enter' || code === 'Space' || code === 'MouseClick') launchMission();
    return;
  }
  if (G.mode === 'won' || G.mode === 'lost') {
    if (code === 'KeyR' || code === 'Enter') launchMission();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    setPaused(G.mode === 'playing');
    return;
  }
  if (G.mode !== 'playing') return;
  if (code === 'MouseClick') {
    G.marker = { x: wx, y: wy };
    AudioSys.click();
  } else if (code === 'KeyF') {
    tryTrade();
  }
}

/* ---------------------------------------------------------------------------
   The simulation, one slice per frame.
   ------------------------------------------------------------------------- */
function shipSpeed() { return Math.hypot(G.ship.vx, G.ship.vy); }

/* Turn the nose toward a heading by at most maxStep radians. */
function turnToward(current, target, maxStep) {
  let d = (target - current) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return current + clamp(d, -maxStep, maxStep);
}

function flyShip(dt) {
  const ship = G.ship;
  const tv = Input.thrustVector();
  G.thrusting = false;
  if ((tv.x !== 0 || tv.y !== 0) && G.fuel > 0) {
    ship.vx += tv.x * CFG.thrustPower * dt;
    ship.vy += tv.y * CFG.thrustPower * dt;
    G.fuel = Math.max(0, G.fuel - CFG.burnRate * dt);
    G.thrusting = true;
  }
  const drag = Math.exp(-CFG.dragRate * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const sp = shipSpeed();
  if (sp > CFG.topSpeed) {
    ship.vx *= CFG.topSpeed / sp;
    ship.vy *= CFG.topSpeed / sp;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  /* The sector edge is a wall, not a suggestion. */
  if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.max(0, ship.vx); }
  if (ship.x > CFG.worldW - ship.radius) { ship.x = CFG.worldW - ship.radius; ship.vx = Math.min(0, ship.vx); }
  if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.max(0, ship.vy); }
  if (ship.y > CFG.worldH - ship.radius) { ship.y = CFG.worldH - ship.radius; ship.vy = Math.min(0, ship.vy); }
  if (sp > 12) ship.angle = turnToward(ship.angle, Math.atan2(ship.vy, ship.vx), 10 * dt);
}

function driftAsteroids(dt) {
  for (const rock of G.asteroids) {
    rock.x = rock.cx + Math.cos(G.elapsed * rock.wobSpd + rock.wobPh) * rock.wob;
    rock.y = rock.cy + Math.sin(G.elapsed * rock.wobSpd + rock.wobPh) * rock.wob;
    rock.rot += rock.vr * dt;
  }
}

function checkDock(dt) {
  const ship = G.ship;
  const d = Math.hypot(ship.x - STARBASE.x, ship.y - STARBASE.y);
  const wasDocked = G.docked;
  G.docked = d < STARBASE.r + CFG.dockReach && shipSpeed() < CFG.dockTopSpeed;
  if (!G.docked) return;
  G.hull = Math.min(CFG.hullMax, G.hull + CFG.repairPerSec * dt);
  const hold = Math.exp(-3 * dt);
  ship.vx *= hold;
  ship.vy *= hold;
  if (!wasDocked) {
    logEvent('Docked at Meridian Relay. Hull patches free; F trades ' + CFG.tradeCores + ' cores → ' + CFG.tradeFuel + ' fuel.', 'sys');
    hoshiEvent("Docked and safe. Smell that? That's the smell of free hull patches and reasonably priced fuel.");
    AudioSys.click();
  }
}

function completeSurvey(site) {
  site.surveyed = true;
  G.surveyedCount += 1;
  G.cores += site.cores;
  G.coresEarned += site.cores;
  G.surveyTarget = null;
  G.surveyProgress = 0;
  logEvent('[' + site.name + '] ' + pick(site.lines), 'good');
  AudioSys.discovery();
  AudioSys.chime();
  hoshiEvent('Survey complete — ' + site.name + ' gives up ' + site.cores + ' Data Cores! That is ' + G.surveyedCount + ' of 9 charted, Captain.');
  if (G.surveyedCount >= G.sites.length) finishMission(true, '');
}

function runSurvey(dt) {
  const ship = G.ship;
  let candidate = null;
  for (const site of G.sites) {
    if (site.surveyed) continue;
    if (Math.hypot(ship.x - site.x, ship.y - site.y) < site.r + CFG.surveyReach) { candidate = site; break; }
  }
  G.nearSite = candidate;
  if (candidate && Input.surveying() && shipSpeed() <= CFG.surveyTopSpeed) {
    if (G.surveyTarget !== candidate) {
      G.surveyTarget = candidate;
      G.surveyProgress = 0;
      AudioSys.survey();
    }
    G.surveyProgress += dt / CFG.surveySeconds;
    if (G.surveyProgress >= 1) completeSurvey(candidate);
  } else {
    G.surveyTarget = null;
    G.surveyProgress = Math.max(0, G.surveyProgress - dt * 1.6);
  }
}

let lastRadWarnAt = -10;
function applyHazards(dt) {
  const ship = G.ship;
  if (G.hitInvuln > 0) G.hitInvuln -= dt;

  /* Asteroid impacts: a firm bounce, a dented hull, a short mercy blink. */
  for (const rock of G.asteroids) {
    const dx = ship.x - rock.x, dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const touch = rock.r + ship.radius - 2;
    if (d >= touch || d === 0 || G.hitInvuln > 0) continue;
    const nx = dx / d, ny = dy / d;
    ship.x = rock.x + nx * (touch + 2);
    ship.y = rock.y + ny * (touch + 2);
    const dot = ship.vx * nx + ship.vy * ny;
    ship.vx = (ship.vx - 2 * dot * nx) * 0.7 + nx * 55;
    ship.vy = (ship.vy - 2 * dot * ny) * 0.7 + ny * 55;
    G.hull -= CFG.rockDamage;
    G.hitInvuln = CFG.graceAfterHit;
    AudioSys.hit();
    logEvent('Impact! A belt rock dents the hull (-' + CFG.rockDamage + '). HOSHI files a formal complaint with the asteroid.', 'bad');
    hoshiEvent('Ow — noted, logged, and only slightly taken personally. Hull at ' + Math.max(0, Math.ceil(G.hull)) + ', Captain.');
    if (G.hull <= 0) { finishMission(false, 'hull'); return; }
  }

  /* The aurora's radiation: steady drain, worse while holding a survey. */
  const aurora = G.sites.find(s => s.rad);
  G.insideRadiation = !!aurora && Math.hypot(ship.x - aurora.x, ship.y - aurora.y) < aurora.rad;
  if (G.insideRadiation) {
    const rate = G.surveyTarget ? CFG.radSurveyDps : CFG.radDps;
    G.hull -= rate * dt;
    if (G.elapsed - lastRadWarnAt > 4) {
      lastRadWarnAt = G.elapsed;
      logEvent('Radiation is eating the hull (' + rate.toFixed(1) + '/s). The aurora does not care that we are guests.', 'warn');
    }
    if (G.hull <= 0) { finishMission(false, 'hull'); return; }
  }

  /* Running dry: empty, slow and unable to trade is the definition of adrift. */
  const canTradeOut = G.docked && G.cores >= CFG.tradeCores;
  if (G.fuel <= 0 && shipSpeed() < CFG.strandSpeed && !canTradeOut) {
    G.strandedTimer += dt;
    if (G.strandedTimer >= CFG.strandSeconds) finishMission(false, 'stranded');
  } else {
    G.strandedTimer = 0;
  }
}

function simulate(dt) {
  driftAsteroids(dt);
  flyShip(dt);
  checkDock(dt);
  runSurvey(dt);
  applyHazards(dt);
  hoshiMood();
  pushStatus();
}

/* ---------------------------------------------------------------------------
   The loop and the boot.
   ------------------------------------------------------------------------- */
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = Math.min(0.05, lastTs ? now - lastTs : 0.016);
  lastTs = now;
  if (G.mode === 'playing') {
    G.elapsed += dt;
    simulate(dt);
    updateCamera(dt);
  } else if (G.mode === 'title') {
    titlePan(ts);
  }
  paintScene(ctx2d);
  paintMinimap(miniCtx);
  refreshHUD();
}

resetGame();
clearLog();
logEvent('Stardrift Survey, ready at the Relay dock. Press Launch when you are, Captain.', 'sys');
setHoshi('Charts blank, tanks full, crew adorable. Ready when you are, Captain.');
Input.init(canvasEl, G.cam, onGesture);
el('launchBtn').addEventListener('click', () => { if (G.mode === 'title') launchMission(); });
el('restartBtn').addEventListener('click', () => { if (G.mode === 'won' || G.mode === 'lost') launchMission(); });
el('resumeBtn').addEventListener('click', () => setPaused(false));
showOverlay('title');
refreshHUD();
requestAnimationFrame(frame);
