'use strict';
/* ============================================================================
   STARDRIFT SURVEY — config.js
   Every tunable number, the shared math/format helpers, and the site
   catalogue (names, positions, discovery lines) in one place.
   Loaded first; every other game script reads these globals.
   ========================================================================== */

/* ============================ CONFIG ===================================== */
const CFG = {
  viewW: 960, viewH: 600,          // canvas size (px)
  worldW: 2000, worldH: 1400,      // full sector size (px); camera scrolls
  solLength: 90,                   // seconds of mission time per Sol
  shipRadius: 12,
  thrustAccel: 165,                // px/s^2 while a thrust key is held
  damping: 0.65,                   // velocity damping coefficient (per second)
  fuelBurn: 6.5,                   // fuel per second of thrust
  fuelMax: 100, hullMax: 100,
  surveyTime: 2.5,                 // seconds of holding E/Space to survey
  surveyRangePad: 36,              // extra px beyond a site's radius to survey
  surveyMaxSpeed: 32,              // must be slower than this to survey (px/s)
  dockRange: 78,                   // distance to starbase centre that can dock
  dockMaxSpeed: 34,
  refuelCost: 3,                   // Data Cores per refuel trade
  refuelAmount: 40,                // fuel gained per trade
  dockRepairRate: 6,               // hull per second repaired free while docked
  asteroidDamage: 9,               // hull lost per asteroid hit
  hitInvulnTime: 0.9,              // seconds of grace after a hit
  radiationDps: 2.4,               // hull per second inside a radiation zone
  strandedSpeed: 3,                // below this speed with 0 fuel = stranded
  strandedGrace: 1.4,              // seconds before the stranded verdict
  scorePerCore: 10                 // score = cores*10 + fuel + hull at victory
};

/* ============================ UTILITIES ================================== */
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
const dist = (x1, y1, x2, y2) => Math.sqrt(dist2(x1, y1, x2, y2));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function fmtClock(totalSeconds) {
  const s = Math.floor(totalSeconds);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function fmtStamp(elapsed) { return 'Sol ' + (Math.floor(elapsed / CFG.solLength) + 1) + ' · ' + fmtClock(elapsed); }

/* ========================= SITE CATALOGUE ================================ */
/* Hand-placed so routes, hazards and the starbase form a fair loop.
   `lines` are the discovery entries written into the Survey Log — each one
   is a comment from HOSHI, the navigator AI; one is chosen at random when
   the site is surveyed. All names and lines are original to this entry.
   `radiation` (px) marks a site whose surroundings drain the hull. */
const SITE_DATA = [
  { id: 'yukihana', name: 'Yukihana', type: 'ice', x: 250, y: 240, r: 34, cores: 4,
    lines: [
      'HOSHI: "Subsurface ocean confirmed under 9 km of ice! I can hear the sonar choir singing in chords down there!"',
      'HOSHI: "Ice cores hold bubbles of an atmosphere older than the Relay itself. Archived as Core Sample K-1!"',
      'HOSHI: "A frozen geyser field, mid-eruption for a thousand years. Beautiful — and faintly rude about it!"'] },
  { id: 'umihoshi', name: 'Umihoshi', type: 'ocean', x: 620, y: 130, r: 36, cores: 5,
    lines: [
      'HOSHI: "A world with no land at all! Bioluminescent currents are spelling slow spirals a kilometre wide!"',
      'HOSHI: "Thermal vents on the abyssal plain are venting pure hydrogen. The Relay will want these coordinates!"',
      'HOSHI: "Something enormous surfaced, looked at the drone, and decided we were boring. Mutual, honestly!"'] },
  { id: 'suisho', name: 'Suisho Fields', type: 'crystal', x: 1030, y: 300, r: 30, cores: 6,
    lines: [
      'HOSHI: "Crystal shards the size of towers, all humming at 432 Hz. The whole field is one instrument!"',
      'HOSHI: "Light takes a wrong turn inside the big shard and comes out three seconds late. Physics is reviewing!"',
      'HOSHI: "Resonance mapping found a hollow chord at the centre — a chamber the crystals grew around!"'] },
  { id: 'aka', name: 'Forgotten Shrine of Aka', type: 'ruins', x: 1560, y: 210, r: 32, cores: 7,
    lines: [
      'HOSHI: "Ruins, pre-human by a wide margin. The doorways are built for something with more knees!"',
      'HOSHI: "A star chart carved in basalt matches this sector — except it shows one extra star. Noted. Twice!"',
      'HOSHI: "The shrine archive is mostly weather poetry. The last entry just says: \\"It is coming back.\\" Cheerful!"'] },
  { id: 'hibana', name: 'Hibana Pyre', type: 'ember', x: 1810, y: 560, r: 35, cores: 5,
    lines: [
      'HOSHI: "Lava lakes with metallic tides! The crust rearranges itself nightly, like it is restless!"',
      'HOSHI: "Obsidian glass harvested from the shore craters — sharp enough to argue with. Logged and sealed!"',
      'HOSHI: "Heat shimmer hides a caldera shaped almost exactly like a Relay docking cradle. Coincidence, probably!"'] },
  { id: 'kagerou', name: 'Kagerou Bloom', type: 'fungal', x: 380, y: 700, r: 36, cores: 5,
    lines: [
      'HOSHI: "One fungus, one continent, one very slow opinion about everything. Spore samples secured!"',
      'HOSHI: "The mycelial network pulses in patterns that repeat every 61 seconds. It might be counting!"',
      'HOSHI: "Edibility report: absolutely not. The spores spelled that out themselves, which was considerate!"'] },
  { id: 'sorairo', name: 'Sorairo Giant', type: 'gas', x: 880, y: 880, r: 52, cores: 6,
    lines: [
      'HOSHI: "A gas giant wearing its rings like a held breath. The storm cell below has lasted four centuries!"',
      'HOSHI: "Skimming the upper cloud deck: helium-3 traces well above survey estimates. The Relay is pleased!"',
      'HOSHI: "The Great Pale Spot is an eye-shaped storm. It tracked the ship for a full orbit. We waved!"'] },
  { id: 'yurei', name: 'Yūrei Lantern', type: 'derelict', x: 1330, y: 1080, r: 28, cores: 7,
    lines: [
      'HOSHI: "A derelict station, dark for decades — except one blinking light that spells S-O-S in no known code!"',
      'HOSHI: "Salvage manifest recovered: half a library, three tonnes of tea, and one very apologetic robot!"',
      'HOSHI: "The Lantern\'s log ends mid-sentence, the way these logs always do. Its data core was worth it!"'] },
  { id: 'kirameki', name: 'Kirameki Aurora', type: 'aurora', x: 1740, y: 1180, r: 34, cores: 8, radiation: 165,
    lines: [
      'HOSHI: "Aurora curtains driven by a naked magnetosphere. Gorgeous — and the hull still feels it!"',
      'HOSHI: "Radiation-forged isotopes in the polar ice — rare, valuable, and exactly as spicy as advertised!"',
      'HOSHI: "The aurora answered our survey ping in kind. Pattern archived under \\"please explain later\\"!"'] }
];
