'use strict';
/* ============================================================================
   STARDRIFT SURVEY — main.js
   Screens & loop: title / pause / victory / game over, the simulation
   update (physics, surveying, docking, hazards, win/lose), and boot.
   Loaded last; all other game scripts must load before this one.
   ========================================================================== */
const screenEl = el('screen'), screenTitle = el('screenTitle'),
      screenText = el('screenText'), screenExtra = el('screenExtra'),
      screenButton = el('screenButton'), screenHint = el('screenHint'),
      screenHoshi = el('screenHoshi'), screenHoshiText = el('screenHoshiText');

const SCREEN_COPY = {
  title: {
    title: 'STARDRIFT SURVEY', cls: '',
    text: 'Chart all nine sites of an unmapped sector for the Meridian Relay.\n' +
          'Mind your fuel, dodge the asteroid belt, and do not linger in the aurora\'s radiation.\n' +
          'Your navigator HOSHI rides along — listen for her calls in the side panel.',
    extra: 'WASD / Arrows — thrust · Click — set nav marker · Hold E — survey\n' +
           'F at the Relay — 3 Data Cores → 40 fuel · Hull repairs free while docked',
    button: 'Launch Mission', hint: 'Click or press Enter to launch'
  },
  paused: {
    title: 'PAUSED', cls: '',
    text: 'The sector waits. It is patient. Mostly.',
    extra: '', button: 'Resume', hint: 'P / Esc to resume'
  },
  won: {
    title: 'SECTOR CHARTED', cls: 'win',
    text: '', extra: '', button: 'Fly Again (R)', hint: 'Every site surveyed — the Relay archives your log with pride'
  },
  lost: {
    title: 'MISSION LOST', cls: 'lose',
    text: '', extra: '', button: 'Try Again (R)', hint: 'The Relay will send another ship. It always does'
  }
};

function showScreen(name) {
  const c = SCREEN_COPY[name];
  screenTitle.textContent = c.title;
  screenTitle.className = c.cls;
  screenButton.textContent = c.button;
  screenHint.textContent = c.hint;
  if (name === 'won') {
    screenText.textContent = G.endReason;
    screenExtra.innerHTML =
      '<div class="score-line">Final score: <b>' + G.finalScore + '</b></div>' +
      'Data Cores earned: ' + G.coresEarned + ' × ' + CFG.scorePerCore + ' = ' + (G.coresEarned * CFG.scorePerCore) + '<br>' +
      'Fuel bonus: ' + Math.round(G.fuel) + ' · Hull bonus: ' + Math.round(G.hull) + '<br>' +
      'Mission time: ' + fmtClock(G.elapsed) + ' (' + (Math.floor(G.elapsed / CFG.solLength) + 1) + ' Sols)';
    screenHoshiText.textContent = '“We did it, Captain! All nine sites charted — best survey team in the whole sector! ☆”';
    screenHoshi.classList.remove('hidden');
  } else if (name === 'lost') {
    screenText.textContent = G.endReason;
    screenExtra.innerHTML =
      'Sites surveyed: ' + G.surveyedCount + ' of ' + G.sites.length + ' · Data Cores banked: ' + G.coresEarned + '<br>' +
      'Mission time: ' + fmtClock(G.elapsed);
    screenHoshiText.textContent = '“Oh no… the mission is over. But hey — we\'ll fly again, right? Right?!”';
    screenHoshi.classList.remove('hidden');
  } else {
    screenText.textContent = c.text;
    screenExtra.textContent = c.extra;
    screenHoshi.classList.add('hidden');
  }
  screenEl.classList.remove('hidden');
}
function hideScreen() { screenEl.classList.add('hidden'); }

function startMission() {
  AudioSys.ensure();
  resetGame();
  clearLog();
  G.mode = 'playing';
  G.started = true;
  hideScreen();
  setHoshi('Launching, Captain! Nine sites out there, and I\'m ready to chart every single one! ☆');
  logEvent('Mission start. Launched from Meridian Relay with a full tank and a blank chart. HOSHI: "Ready when you are, Captain!"', 'system');
  logEvent('Objective: survey all 9 sites. Fuel is life — the Relay trades 3 Data Cores for 40 fuel. HOSHI: "I\'ll keep the log, you keep us flying!"', 'system');
  setStatus('Surveying the sector — 0 of 9 sites charted.', '');
  refreshHUD();
}

function togglePause() {
  if (G.mode === 'playing') { G.mode = 'paused'; showScreen('paused'); }
  else if (G.mode === 'paused') { G.mode = 'playing'; hideScreen(); }
}

/* Central gesture handler: starts the mission from the title screen, routes
   clicks to the nav marker while playing, and handles one-shot keys. */
function handleGesture(code, wx, wy) {
  if (code === 'KeyM') { AudioSys.muted = !AudioSys.muted; setStatus(AudioSys.muted ? 'Sound muted.' : 'Sound on.', 'info'); return; }
  if (G.mode === 'title') {
    if (code === 'Enter' || code === 'MouseClick') startMission();
    return;
  }
  if (G.mode === 'won' || G.mode === 'lost') {
    if (code === 'KeyR' || code === 'Enter') startMission();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') { togglePause(); return; }
  if (G.mode !== 'playing') return;
  if (code === 'MouseClick') { G.marker = { x: clamp(wx, 24, CFG.worldW - 24), y: clamp(wy, 24, CFG.worldH - 24) }; AudioSys.click(); }
  if (code === 'KeyF') tryRefuel();
}

screenButton.addEventListener('click', () => {
  AudioSys.ensure();
  if (G.mode === 'title' || G.mode === 'won' || G.mode === 'lost') startMission();
  else if (G.mode === 'paused') togglePause();
});
screenEl.addEventListener('mousedown', e => {
  if (G.mode === 'title' && e.target === screenEl) startMission();
});

/* ============================ UPDATE ===================================== */
function updateCamera(dt) {
  const s = G.ship;
  G.cam.x = clamp(s.x - CFG.viewW / 2, 0, CFG.worldW - CFG.viewW);
  G.cam.y = clamp(s.y - CFG.viewH / 2, 0, CFG.worldH - CFG.viewH);
}

function nearestSite(maxPad) {
  let best = null, bestD = Infinity;
  for (const site of G.sites) {
    if (site.surveyed) continue;
    const d = dist(G.ship.x, G.ship.y, site.x, site.y) - site.r;
    if (d < bestD) { bestD = d; best = site; }
  }
  return bestD <= maxPad ? best : null;
}

function tryRefuel() {
  if (!G.docked) return;
  if (G.fuel >= CFG.fuelMax - 0.5) { setStatus('Fuel tanks already full.', 'info'); AudioSys.denied(); return; }
  if (G.cores < CFG.refuelCost) {
    setStatus('Refuel needs ' + CFG.refuelCost + ' Data Cores — you have ' + G.cores + '.', 'warn');
    AudioSys.denied(); return;
  }
  G.cores -= CFG.refuelCost;
  G.fuel = Math.min(CFG.fuelMax, G.fuel + CFG.refuelAmount);
  AudioSys.refuel();
  logEvent('Traded ' + CFG.refuelCost + ' Data Cores for ' + CFG.refuelAmount + ' fuel at Meridian Relay. HOSHI: "Fuel topped up — the quartermaster likes us!"', 'good');
  setHoshi('Fuel topped up! The quartermaster says we\'re his favourite crew. ☆');
  setStatus('Refuelled. The Relay quartermaster nods approvingly.', '');
}

function completeSurvey(site) {
  site.surveyed = true;
  G.surveyedCount++;
  G.cores += site.cores;
  G.coresEarned += site.cores;
  G.surveyTarget = null; G.surveyProgress = 0;
  AudioSys.survey(); AudioSys.discovery(); AudioSys.chime();
  logEvent('Surveyed ' + site.name + ' (+' + site.cores + ' Data Cores). ' + pick(site.lines), 'discovery');
  setHoshi('Survey complete! ' + site.name + ' is charted — +' + site.cores + ' Data Cores, Captain! ☆');
  if (G.surveyedCount >= G.sites.length) endGame(true, 'All nine sites surveyed. The sector is ours — charted, at least.');
  else setStatus(site.name + ' surveyed. ' + (G.sites.length - G.surveyedCount) + ' to go.', '');
}

function endGame(won, reason) {
  G.mode = won ? 'won' : 'lost';
  G.endReason = reason;
  G.finalScore = liveScore();
  if (won) {
    AudioSys.win();
    logEvent('MISSION COMPLETE — ' + reason + ' Final score: ' + G.finalScore + '. HOSHI: "All nine sites charted! Best crew in the sector!"', 'good');
    setHoshi('We did it, Captain! All nine sites charted! Best survey team in the whole sector! ☆');
  } else {
    AudioSys.lose();
    logEvent('MISSION FAILED — ' + reason + ' HOSHI: "We\'ll fly again, Captain. I promise."', 'bad');
    setHoshi('Oh no… the mission is over. But hey — we\'ll fly again, right? Right?!');
  }
  showScreen(won ? 'won' : 'lost');
}

function update(dt) {
  const s = G.ship;
  G.elapsed += dt;
  if (G.hitInvuln > 0) G.hitInvuln -= dt;

  /* --- thrust & inertia --- */
  const tv = Input.thrustVector();
  G.thrusting = (tv.x !== 0 || tv.y !== 0) && G.fuel > 0;
  if (G.thrusting) {
    s.vx += tv.x * CFG.thrustAccel * dt;
    s.vy += tv.y * CFG.thrustAccel * dt;
    G.fuel = Math.max(0, G.fuel - CFG.fuelBurn * dt);
  }
  const dampK = Math.exp(-CFG.damping * dt);
  s.vx *= dampK; s.vy *= dampK;
  s.x = clamp(s.x + s.vx * dt, 20, CFG.worldW - 20);
  s.y = clamp(s.y + s.vy * dt, 20, CFG.worldH - 20);
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > 6) s.angle = Math.atan2(s.vy, s.vx);

  /* --- navigation marker --- */
  if (G.marker && dist(s.x, s.y, G.marker.x, G.marker.y) < 36) { G.marker = null; AudioSys.click(); }

  /* --- docking at Meridian Relay --- */
  const dBase = dist(s.x, s.y, STARBASE.x, STARBASE.y);
  const wasDocked = G.docked;
  G.docked = dBase < CFG.dockRange && speed < CFG.dockMaxSpeed;
  if (G.docked && !wasDocked) {
    logEvent('Docked at Meridian Relay. Hull repairs running; press F to trade cores for fuel. HOSHI: "Safe and sound! Repairs underway."', 'system');
    AudioSys.click();
  }
  if (G.docked) G.hull = Math.min(CFG.hullMax, G.hull + CFG.dockRepairRate * dt);

  /* --- surveying --- */
  const target = nearestSite(CFG.surveyRangePad);
  if (Input.surveying() && target && speed < CFG.surveyMaxSpeed && !G.docked) {
    if (G.surveyTarget !== target) { G.surveyTarget = target; G.surveyProgress = 0; }
    G.surveyProgress += dt / CFG.surveyTime;
    if (G.surveyProgress >= 1) completeSurvey(target);
  } else {
    G.surveyTarget = null;
    G.surveyProgress = Math.max(0, G.surveyProgress - dt * 1.5);
  }

  /* --- asteroids: drift + collision --- */
  for (const rock of G.asteroids) {
    rock.rot += rock.vr * dt;
    rock.cx = rock.x + Math.cos(G.elapsed * rock.wobSpd + rock.wobPh) * rock.wob;
    rock.cy = rock.y + Math.sin(G.elapsed * rock.wobSpd * 0.8 + rock.wobPh) * rock.wob;
    if (G.hitInvuln <= 0 && dist(s.x, s.y, rock.cx, rock.cy) < rock.r + s.radius - 2) {
      const nx = (s.x - rock.cx), ny = (s.y - rock.cy);
      const nl = Math.hypot(nx, ny) || 1;
      const push = rock.r + s.radius + 2;
      s.x = rock.cx + (nx / nl) * push; s.y = rock.cy + (ny / nl) * push;
      const dot = s.vx * (nx / nl) + s.vy * (ny / nl);
      s.vx = (s.vx - 2 * dot * (nx / nl)) * 0.62;
      s.vy = (s.vy - 2 * dot * (ny / nl)) * 0.62;
      G.hull -= CFG.asteroidDamage;
      G.hitInvuln = CFG.hitInvulnTime;
      AudioSys.hit();
      logEvent('Asteroid impact! Hull −' + CFG.asteroidDamage + '. HOSHI: "Oof — that one rattled my circuits!"', 'bad');
      setHoshi('Ouch! That asteroid came out of nowhere — hull took a knock!');
      if (G.hull <= 0) { G.hull = 0; endGame(false, 'Hull integrity failed in the asteroid belt. The survey ends in drifting wreckage.'); return; }
    }
  }

  /* --- radiation zone (Kirameki Aurora) --- */
  const aurora = G.sites.find(si => si.radiation);
  let inRad = false;
  if (aurora) inRad = dist(s.x, s.y, aurora.x, aurora.y) < aurora.radiation;
  if (inRad && !G.insideRadiation) {
    logEvent('Radiation warning: Kirameki Aurora\'s magnetosphere is chewing on the hull. HOSHI: "My sensors are screaming, Captain!"', 'bad');
    setHoshi('Radiation spike! My sensors are tingling — let\'s not stay here too long!');
  }
  G.insideRadiation = inRad;
  if (inRad) {
    G.hull -= CFG.radiationDps * dt * (G.surveyTarget === aurora ? 1.6 : 1);
    if (G.hull <= 0) { G.hull = 0; endGame(false, 'Radiation overwhelmed the hull at Kirameki Aurora. Beautiful to the end.'); return; }
  }

  /* --- stranded check: no fuel, no momentum, no dock --- */
  if (G.fuel <= 0 && speed < CFG.strandedSpeed && !G.docked) {
    G.strandedTimer += dt;
    if (G.strandedTimer > CFG.strandedGrace) {
      endGame(false, 'Out of fuel and adrift, beyond reach of Meridian Relay. The stars keep the ship.');
      return;
    }
  } else G.strandedTimer = 0;

  /* --- status line (+ HOSHI's running commentary, keyed so it only
         changes when the situation changes) --- */
  if (G.docked) {
    setStatus('Docked at Meridian Relay — hull repairing. F: trade ' + CFG.refuelCost + '◆ → ' + CFG.refuelAmount + ' fuel.', '');
    setHoshi('Docked safe and sound! Hull repairs are running — take a breath, Captain.', 'docked');
  }
  else if (inRad) {
    setStatus('⚠ RADIATION — hull draining. Survey fast or fall back.', 'warn');
    setHoshi('Radiation spike! My sensors are tingling — let\'s not linger here!', 'radiation');
  }
  else if (G.surveyTarget) {
    setStatus('Surveying ' + G.surveyTarget.name + '… ' + Math.round(G.surveyProgress * 100) + '%', 'info');
    setHoshi('Surveying ' + G.surveyTarget.name + '… almost there! Keep holding steady!', 'survey:' + G.surveyTarget.id);
  }
  else if (target && speed >= CFG.surveyMaxSpeed) setStatus(target.name + ' in range — slow down to survey (hold E).', 'info');
  else if (target) setStatus(target.name + ' in survey range — hold E / Space.', 'info');
  else if (G.fuel <= 0) {
    setStatus('Fuel empty! Drift to Meridian Relay on momentum, or be stranded.', 'warn');
    setHoshi('Fuel is empty… we\'re drifting on momentum now. Hold on tight!', 'emptyfuel');
  }
  else if (G.fuel < 20) {
    setStatus('Fuel low. Meridian Relay trades 3◆ for 40 fuel.', 'warn');
    setHoshi('Fuel is getting low, Captain! The Relay trades 3 Data Cores for 40 fuel — let\'s head home soon!', 'lowfuel');
  }
  else setStatus('Surveying the sector — ' + G.surveyedCount + ' of ' + G.sites.length + ' sites charted.', '');

  updateCamera(dt);
  refreshHUD();
}

/* ============================ MAIN LOOP ================================== */
/* Main loop: fixed camera/render every frame; simulation only while playing. */
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
  lastTs = ts;
  if (G.mode === 'playing') update(dt);
  render(ts / 1000);
}

/* Boot: build a world behind the title screen so it looks alive. */
resetGame();
refreshHUD();
setStatus('Awaiting launch…', 'info');
setHoshi('Ready when you are, Captain! Press Launch and let\'s chart the sector! ☆');
showScreen('title');
Input.init(canvas, G.cam, handleGesture);
requestAnimationFrame(frame);
