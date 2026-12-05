'use strict';
/* ============================================================================
   STARDRIFT SURVEY — state.js
   The single mutable game state object + reset, the Survey Log & HUD, and
   HOSHI's speech bubble (the navigator AI's running commentary).
   ========================================================================== */
const G = {
  mode: 'title',            // title | playing | paused | won | lost
  elapsed: 0,               // mission clock (seconds)
  ship: null, sites: [], asteroids: [], sky: null,
  cam: { x: 0, y: 0 },
  fuel: CFG.fuelMax, hull: CFG.hullMax, cores: 0, coresEarned: 0,
  surveyedCount: 0,
  surveyTarget: null, surveyProgress: 0,
  docked: false, marker: null,
  hitInvuln: 0, insideRadiation: false, strandedTimer: 0,
  thrusting: false, endReason: '', finalScore: 0,
  hoshiKey: '',             // last keyed HOSHI bubble state ('' = free to set)
  started: false
};

function resetGame() {
  G.elapsed = 0;
  G.fuel = CFG.fuelMax; G.hull = CFG.hullMax;
  G.cores = 0; G.coresEarned = 0; G.surveyedCount = 0;
  G.surveyTarget = null; G.surveyProgress = 0;
  G.docked = false; G.marker = null;
  G.hitInvuln = 0; G.insideRadiation = false; G.strandedTimer = 0;
  G.thrusting = false; G.endReason = ''; G.finalScore = 0;
  G.hoshiKey = '';
  G.ship = { x: STARBASE.x + 95, y: STARBASE.y + 70, vx: 0, vy: 0, angle: -Math.PI / 2, radius: CFG.shipRadius };
  G.sites = buildSites();
  G.asteroids = buildAsteroids();
  G.sky = buildSky();
  updateCamera(1);
}

/* ====================== SURVEY LOG & HUD ================================= */
const el = id => document.getElementById(id);
const logList = el('surveyLog');

function stamp() { return fmtStamp(G.elapsed); }

function logEvent(text, cls = '') {
  const li = document.createElement('li');
  if (cls) li.className = cls;
  const s = document.createElement('span');
  s.className = 'stamp'; s.textContent = stamp();
  li.appendChild(s);
  li.appendChild(document.createTextNode(text));
  logList.appendChild(li);
  while (logList.children.length > 60) logList.removeChild(logList.firstChild);
  logList.scrollTop = logList.scrollHeight;
}
function clearLog() { logList.innerHTML = ''; }

function setStatus(text, kind = '') {
  const s = el('statusLine');
  s.textContent = text;
  s.className = kind;
}

function refreshHUD() {
  el('fuelBar').style.width = clamp(G.fuel, 0, 100) + '%';
  el('hullBar').style.width = clamp(G.hull, 0, 100) + '%';
  el('fuelBar').classList.toggle('low', G.fuel < 25);
  el('hullBar').classList.toggle('low', G.hull < 30);
  el('fuelValue').textContent = Math.ceil(G.fuel);
  el('hullValue').textContent = Math.ceil(G.hull);
  el('coresValue').textContent = G.cores;
  el('sitesValue').textContent = G.surveyedCount + ' / ' + G.sites.length;
  el('clockValue').textContent = stamp();
  el('scoreValue').textContent = 'Score ' + liveScore();
}
function liveScore() { return Math.round(G.coresEarned * CFG.scorePerCore + G.fuel + G.hull); }

/* ====================== HOSHI'S SPEECH BUBBLE ============================ */
/* setHoshi(text) always updates the bubble. With a `key`, the bubble only
   changes when the key changes — for states re-evaluated every frame
   (docked, low fuel, radiation, surveying) so the DOM is not rewritten
   60 times a second. Calling without a key clears the stored key. */
function setHoshi(text, key) {
  if (key !== undefined) {
    if (G.hoshiKey === key) return;
    G.hoshiKey = key;
  } else {
    G.hoshiKey = '';
  }
  const bubble = el('hoshiBubbleText');
  if (bubble) bubble.textContent = text;
}
