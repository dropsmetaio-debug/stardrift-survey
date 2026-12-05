'use strict';
/* ============================================================================
   STARDRIFT SURVEY — world.js
   World generation: the starbase, the nine survey sites (fresh copies of the
   catalogue in config.js, so a restart never inherits `surveyed` flags),
   the asteroid belt, and the parallax starfield + nebulae.
   ========================================================================== */
const STARBASE = { name: 'Meridian Relay', x: 1010, y: 660, r: 40 };

function buildSites() {
  return SITE_DATA.map(s => ({ ...s, lines: [...s.lines] }));
}

/* The asteroid belt: a diagonal band across the sector. Rocks wobble around
   fixed anchors so the belt is learnable and fair, and every rock is drawn
   as its own irregular polygon (points pre-generated per rock). */
function buildAsteroids() {
  const rocks = [];
  const ax = 150, ay = 1180, bx = 1850, by = 330;   // belt axis endpoints
  for (let i = 0; i < 46; i++) {
    const t = Math.random();
    const spread = rand(-105, 105);
    const px = lerp(ax, bx, t) + spread * 0.6;
    const py = lerp(ay, by, t) + spread;
    const pts = [];
    const n = 8 + Math.floor(Math.random() * 4);
    for (let j = 0; j < n; j++) pts.push({ a: (j / n) * TAU, k: rand(0.68, 1.12) });
    rocks.push({ x: px, y: py, r: rand(11, 26), pts, rot: rand(0, TAU), vr: rand(-0.25, 0.25),
                 wob: rand(4, 11), wobSpd: rand(0.25, 0.6), wobPh: rand(0, TAU), cx: px, cy: py });
  }
  return rocks;
}

/* Three parallax star layers + soft nebula blobs, all pre-generated. */
function buildSky() {
  const layers = [
    { f: 0.25, stars: [] }, { f: 0.5, stars: [] }, { f: 0.78, stars: [] }
  ];
  const counts = [150, 110, 75];
  layers.forEach((L, li) => {
    for (let i = 0; i < counts[li]; i++) {
      L.stars.push({ x: Math.random() * CFG.viewW, y: Math.random() * CFG.viewH,
                     r: rand(0.5, li === 2 ? 1.9 : 1.3), tw: rand(0, TAU), hue: pick([210, 220, 45, 190, 0]) });
    }
  });
  const nebulae = [];
  const nebCols = ['64,110,255', '150,64,255', '255,90,140', '40,200,220', '255,150,60'];
  for (let i = 0; i < 6; i++) {
    nebulae.push({ x: rand(0, CFG.worldW), y: rand(0, CFG.worldH), r: rand(260, 480),
                   col: nebCols[i % nebCols.length], a: rand(0.05, 0.1) });
  }
  return { layers, nebulae };
}
