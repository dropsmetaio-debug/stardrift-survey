'use strict';
/* ============================================================================
   STARDRIFT SURVEY — config.js
   Everything the other scripts agree on lives here: the sector's size, the
   ship's handling numbers, the economy (what a survey pays, what fuel
   costs), and the catalogue of the nine worlds waiting to be charted.
   Each catalogue entry carries its own palette and the discovery lines
   HOSHI will read into the Survey Log when its survey completes.
   ========================================================================== */

/* A full turn, because space has no use for half measures. */
const TAU = Math.PI * 2;

/* Pin a number between two bounds, inclusive. */
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/* Straight-line blend: a at t=0, b at t=1. */
function lerp(a, b, t) { return a + (b - a) * t; }

/* Uniform random in [lo, hi). */
function rand(lo, hi) { return lo + Math.random() * (hi - lo); }

/* One element of a list, chosen blind. */
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

/* Mission clock reading for the log and HUD: ninety ship-seconds make a
   watch, four watches make a Sol — the stamp shows the Sol and the clock
   inside the current watch, e.g. "Sol 2 · 01:35". */
function fmtStamp(totalSeconds) {
  const whole = Math.floor(totalSeconds);
  const sol = Math.floor(whole / 360) + 1;
  const inWatch = whole % 120;
  const mm = String(Math.floor(inWatch / 60)).padStart(2, '0');
  const ss = String(inWatch % 60).padStart(2, '0');
  return 'Sol ' + sol + ' · ' + mm + ':' + ss;
}

/* ---------------------------------------------------------------------------
   CFG — the numbers every system plays by.
   ------------------------------------------------------------------------- */
const CFG = {
  /* The charted sector and the canvas window onto it. */
  worldW: 2000, worldH: 1400,
  viewW: 960, viewH: 690,

  /* Ship and stores. */
  shipRadius: 11,
  fuelMax: 100, hullMax: 100,
  scorePerCore: 10,

  /* Flight: a firm push, a gentle drift, a modest top speed. Burning the
     drive costs fuel only while a thrust key is actually held. */
  thrustPower: 172,          // px/s^2 while a thrust key is held
  dragRate: 0.92,            // exponential velocity decay per second
  topSpeed: 218,             // px/s, hard cap
  burnRate: 4.4,             // fuel per second of thrust

  /* Surveying: be close, be slow, hold the key for the full scan. */
  surveySeconds: 2.5,
  surveyReach: 54,           // extra px beyond a site's own radius
  surveyTopSpeed: 62,        // px/s — faster than this and the scan slips

  /* Meridian Relay: docking envelope and the standing trade. */
  dockReach: 42,             // extra px beyond the base's own radius
  dockTopSpeed: 68,          // px/s — arrive faster and you just wave as you pass
  repairPerSec: 7,           // hull restored per second while docked
  tradeCores: 3,             // Data Cores handed over per trade
  tradeFuel: 40,             // fuel received per trade

  /* Hazards. */
  rockDamage: 9,             // hull lost per asteroid impact
  graceAfterHit: 1.3,        // seconds of mercy blinking after an impact
  radDps: 2.1,               // hull per second inside the aurora's radiation
  radSurveyDps: 5.2,         // ... and faster while holding a survey there

  /* Running dry: slow, empty and unable to trade means adrift. */
  strandSpeed: 10,           // px/s — below this you are barely drifting
  strandSeconds: 2.5         // seconds of drift before the mission is lost
};

/* ---------------------------------------------------------------------------
   SITE_DATA — the nine worlds. world.js clones these into live sites, so
   nothing here is ever mutated by a run. `rad` is the radiation radius and
   only the aurora world has one. `lines` are HOSHI's discovery entries:
   one is picked at random each time the site's survey completes.
   ------------------------------------------------------------------------- */
const SITE_DATA = [
  {
    name: 'Yukihana', kind: 'ice', x: 238, y: 196, r: 30, cores: 3,
    ink: '#bfe3ff', ink2: '#5f9fd8',
    lines: [
      "Yukihana's glaciers ring at forty hertz — the whole moon is one slow bell, and we just tapped it. Three cores of ice-core data, chiming nicely.",
      "Snowfields unbroken for nine thousand years, and our little ping is the first sound they have ever answered. I feel oddly honoured.",
      "Found meltwater lakes hiding under the crust, warm as bathwater. If the Relay ever grants shore leave, Captain, I am voting for this moon."
    ]
  },
  {
    name: 'Yūrei Lantern', kind: 'derelict', x: 905, y: 168, r: 25, cores: 3,
    ink: '#c8cfdd', ink2: '#77839c',
    lines: [
      "The Lantern still blinks its docking light after two hundred and twelve years. Somebody loved this station. Manifest recovered — three cores.",
      "The crew logs end mid-sentence, but the garden deck is still growing tomatoes. Space is haunted, Captain — politely, but haunted.",
      "Salvaged her nav core: it was charting a route to a star that is not there anymore. I am uploading the mystery along with the data."
    ]
  },
  {
    name: 'Hibana Pyre', kind: 'ember', x: 1748, y: 214, r: 32, cores: 4,
    ink: '#ffb347', ink2: '#c33d12',
    lines: [
      "Hibana Pyre's crust cracks and reseals every hour — the planet is literally holding its breath. Magma samples sealed: four cores, zero singed eyebrows.",
      "The lava tubes glow in perfect spirals. Either geology is showing off, or something down there appreciates geometry.",
      "Heat-bloom readings just walked off every chart I own, and I own a great many charts. Sealing the samples before they melt the rack."
    ]
  },
  {
    name: 'Kirameki Aurora', kind: 'aurora', x: 252, y: 566, r: 30, rad: 178, cores: 5,
    ink: '#a5ffd6', ink2: '#7a5fd0',
    lines: [
      "The aurora here is not weather, it is the planet thinking out loud. The radiation is vicious — but this data? Five cores of bottled lightning.",
      "Charged particles are painting our hull with green fire. Beautiful. Dangerous. Extremely on-brand for this crew, Captain.",
      "Kirameki's magnetic field hums a chord my sensors cannot name. I logged it anyway. Some data is for the heart, not the ledger."
    ]
  },
  {
    name: 'Suisho Fields', kind: 'crystal', x: 1566, y: 706, r: 37, cores: 4,
    ink: '#8be9e9', ink2: '#ff9ecb',
    lines: [
      "Suisho's crystals grow toward music — our survey ping made an entire field lean in to listen. Four cores of harmonic data, still resonating.",
      "Every shard rings a different note. I may have tuned the samples into a chord on the way back. I am not even slightly sorry.",
      "The crystal density here breaks my growth models in the prettiest possible way. Whatever seeded this field understood resonance better than I do."
    ]
  },
  {
    name: 'Shimeji Hollow', kind: 'fungal', x: 1176, y: 1086, r: 33, cores: 3,
    ink: '#c9a7ff', ink2: '#4d9e6b',
    lines: [
      "The whole forest is a single organism, and it just tried to shake our sensor's hand. Spore census complete — three cores, one new friend.",
      "Bioluminescent caps are pulsing in waves, shore to shore. It is either breathing or applauding. I have decided it is applauding.",
      "Found spores that metabolise starlight. Starlight, Captain. The Relay's botanists are going to lose their minds, politely and at length."
    ]
  },
  {
    name: 'Umihoshi', kind: 'ocean', x: 398, y: 1152, r: 35, cores: 3,
    ink: '#6fc3ff', ink2: '#144a8a',
    lines: [
      "Umihoshi is ocean from horizon to horizon — and something down there is singing back at our sonar. Three cores of deep-blue data.",
      "The currents draw perfect spirals across the surface. This planet doodles, Captain. I respect a world that doodles.",
      "Thermal vents host an entire glowing reef. No land anywhere, no problem at all — this world holds its parties underwater."
    ]
  },
  {
    name: 'Hoshizuna Ruins', kind: 'ruins', x: 724, y: 1236, r: 31, cores: 4,
    ink: '#e6cf9e', ink2: '#8a7648',
    lines: [
      "Star-sand and standing stones: somebody built a calendar out of a beach. Alignment data recovered — four cores, and one very old sunrise.",
      "All nine gates face the old star-rise. Whoever built this place loved mornings even more than I love telemetry, and that is saying something.",
      "The charts carved in the stone match this sector perfectly — minus one star. Logging that under 'questions for later', in the big file."
    ]
  },
  {
    name: 'Sorairo Giant', kind: 'giant', x: 1702, y: 1176, r: 55, cores: 5,
    ink: '#cfd8ff', ink2: '#7f95d9',
    lines: [
      "Sorairo's bands turn once a day, and the Great Pale Spot has been watching the weather for a thousand years. Storm data: five cores.",
      "We skimmed the cloud tops and the whole ship came back smelling of ozone and vanilla. Giant planets are just drama, scaled up.",
      "Rings of powdered ice sang against the hull like rain on a tent. Charted the shepherd moons while we listened. Lovely surveying, Captain."
    ]
  }
];
