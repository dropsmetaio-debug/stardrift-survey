'use strict';
/* ============================================================================
   STARDRIFT SURVEY — config.js
   Every tunable number, the small shared helpers, and the catalogue of the
   twelve survey sites: names, places, palettes and the discovery lines
   HOSHI reads out when a survey completes. Loaded first; the other scripts
   read CFG, the helpers and SITE_DATA from here.
   ========================================================================== */
const TAU = Math.PI * 2;

/* ------------------------------ helpers --------------------------------- */
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/* Mission clock stamp: one Sol is CFG.solSeconds of flight time, and the
   clock face is plain elapsed minutes:seconds. Used by the HUD and by every
   Survey Log entry, so the whole panel tells time the same way. */
function fmtStamp(t) {
  const sol = Math.floor(t / CFG.solSeconds) + 1;
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  return 'Sol ' + sol + ' · ' + mm + ':' + ss;
}

/* ------------------------------ tunables -------------------------------- */
const CFG = {
  worldW: 2000, worldH: 1400,        // the sector, in pixels
  viewW: 920, viewH: 620,            // the canvas viewport
  fuelMax: 100, hullMax: 100,
  shipRadius: 11,
  scorePerCore: 10,                  // final score per Data Core banked
  solSeconds: 150,
  thrustAccel: 250,                  // px / s^2 while a thruster burns
  drag: 0.85,                        // exponential velocity damping, / s
  fuelBurn: 3.0,                     // fuel per second of thrust
  surveyTime: 2.5,                   // seconds of held E for one survey
  surveyRangePad: 34,                // survey reach beyond a site's radius
  surveySpeedMax: 50,                // survey only while drifting slower
  dockPad: 58,                       // docking reach beyond the Relay's hull
  dockSpeedMax: 60,                  // docking only while slower than this
  tradeCores: 3, tradeFuel: 40,      // the Relay's standing offer (F)
  repairRate: 7,                     // hull per second while docked
  emergencyFuel: 12,                 // the Relay trickle-charges a dry ship
  emergencyRate: 2.5,                // ...at this rate, up to that reserve
  hitDamage: 9,                      // hull lost per asteroid impact
  hitInvulnTime: 0.9,                // grace seconds after an impact
  radiationDps: 5,                   // hull per second inside the aurora zone
  radiationSurveyDps: 9,             // ...and faster while surveying in it
  strandedGrace: 4                   // seconds dry and still before 'adrift'
};

/* --------------------------- the twelve sites ---------------------------- */
/* kind picks the portrait render.js paints; c1/c2 are the portrait's two
   key colours; cores is the Data Core payout; radR exists only on Kirameki
   Aurora, whose survey ground is a radiation zone. lines are HOSHI's three
   discovery comments per site — one is chosen at random per survey. */
const SITE_DATA = [
  {
    name: 'Hyōri', sub: 'the frozen ocean', kind: 'ice',
    x: 240, y: 220, r: 34, cores: 3, c1: '#bfe9ff', c2: '#3d7dc2',
    lines: [
      'Hyōri\u2019s crust is singing under the ice \u2014 low notes, like a whale dreaming in winter.',
      'Core samples say this ocean froze mid-wave. The whole world is a photograph of a storm.',
      'Thermal vents below the ice! Something down there is warm, patient, and in no hurry at all.'
    ]
  },
  {
    name: 'Suisho Fields', sub: 'the singing crystals', kind: 'crystal',
    x: 770, y: 160, r: 30, cores: 3, c1: '#e7c8ff', c2: '#7a4fd0',
    lines: [
      'The crystals ring when our beam touches them \u2014 Suisho is basically a chandelier with gravity.',
      'Every shard points at the same star. Nobody aimed them. I checked twice.',
      'Resonance map complete! The whole field hums in one chord \u2014 I am calling it the Suisho major.'
    ]
  },
  {
    name: 'Fūjin', sub: 'the braided giant', kind: 'gasgiant',
    x: 1560, y: 250, r: 54, cores: 4, c1: '#ffd9a0', c2: '#c96f3b',
    lines: [
      'Fūjin\u2019s bands braid and unbraid like ribbons in a parade that never ends.',
      'Wind shear at the equator could peel paint \u2014 good thing we survey from a polite distance.',
      'There is a storm down there older than the Relay itself. It waved. I waved back.'
    ]
  },
  {
    name: 'Hanabira', sub: 'the garden world', kind: 'garden',
    x: 290, y: 590, r: 32, cores: 2, c1: '#ffc7e3', c2: '#4fae62',
    lines: [
      'Petals the size of sails, drifting on a warm updraft. Hanabira is showing off again.',
      'Pollen readings are off the chart \u2014 somewhere below us, a forest is celebrating.',
      'The blooms turn to track our ship as we pass. I choose to find that friendly.'
    ]
  },
  {
    name: 'Kinoko Mori', sub: 'the lantern forest', kind: 'fungal',
    x: 1090, y: 360, r: 30, cores: 3, c1: '#b8ffd9', c2: '#2e8f6e',
    lines: [
      'Spore lanterns everywhere \u2014 the Mori glows so its own night can find the way home.',
      'The great caps pulse in sequence, like a slow heartbeat the size of a continent.',
      'Samples secured! Half fungus, half architecture \u2014 the Mori builds with itself.'
    ]
  },
  {
    name: 'Umi-no-Hoshi', sub: 'star of the sea', kind: 'ocean',
    x: 590, y: 760, r: 36, cores: 3, c1: '#8fd8ff', c2: '#1d5fae',
    lines: [
      'Umi-no-Hoshi means \u201Cstar of the sea\u201D, and the whole world is one bright ocean living up to it.',
      'Something huge moved under the swell just now. It ignored us completely. Fair.',
      'Wave-pattern data is gorgeous \u2014 the tides here keep time like a metronome.'
    ]
  },
  {
    name: 'Hibana Yard', sub: 'the solar collectors', kind: 'solar',
    x: 170, y: 950, r: 30, cores: 3, c1: '#fff3b0', c2: '#e08a2e',
    lines: [
      'Hibana\u2019s collector sails drink the whole spectrum \u2014 the Yard never sleeps.',
      'Spark flares keep kissing the panels. The Yard calls that quality control.',
      'Whoever built these arrays loved geometry more than safety margins. Logged!'
    ]
  },
  {
    name: 'Kagami Deep', sub: 'the mirror ocean', kind: 'mirror',
    x: 560, y: 1260, r: 36, cores: 3, c1: '#dfe9f5', c2: '#54677f',
    lines: [
      'Kagami\u2019s surface reflects us perfectly. Hello, other ship. You look well.',
      'Beneath the mirror-glass: a black, still ocean with no bottom on our charts.',
      'Reflection locked and logged. The Deep kept our picture; we kept its silence.'
    ]
  },
  {
    name: 'Ruins of Aion', sub: 'the listening towers', kind: 'ruins',
    x: 1210, y: 1100, r: 34, cores: 4, c1: '#e8dcc0', c2: '#8a6f4d',
    lines: [
      'Aion\u2019s towers lean like they are listening for a voice that stopped long ago.',
      'Every doorway is exactly our height plus a hand. Coincidence, probably. Probably.',
      'Glyph survey complete \u2014 twelve dead alphabets, one shared word: \u201Cwelcome\u201D. Or \u201Cbeware\u201D.'
    ]
  },
  {
    name: 'Emberfall', sub: 'the breathing cinder', kind: 'ember',
    x: 1520, y: 900, r: 34, cores: 3, c1: '#ffb37a', c2: '#93350f',
    lines: [
      'Emberfall\u2019s cracks glow brighter as we pass \u2014 the planet breathes through them.',
      'Lava rivers braid into the ash plains and cool into black glass roads.',
      'Heat shimmer bends our sensors into ribbons. Data secured before anything melted.'
    ]
  },
  {
    name: 'Yūrei Lantern', sub: 'the patient derelict', kind: 'derelict',
    x: 1840, y: 600, r: 24, cores: 2, c1: '#cfd8e6', c2: '#5b6b82',
    lines: [
      'The Lantern still blinks its old beacon code: three short, one long, three short.',
      'Yūrei\u2019s crew left in a hurry, mid-meal, mid-shift. Their lights never got the news.',
      'Salvage scan done. She kept her logbooks neat to the very last page. Respect.'
    ]
  },
  {
    name: 'Kirameki Aurora', sub: 'the radiant curtains', kind: 'aurora',
    x: 1700, y: 1200, r: 38, cores: 4, c1: '#a8ffd8', c2: '#3f6fd8', radR: 175,
    lines: [
      'Kirameki\u2019s curtains are dancing \u2014 beautiful, and quietly terrible for our hull.',
      'The aurora sings in static. Our instruments are applauding through the interference.',
      'Radiation peak mapped! We got the sparkle data and kept most of our paint.'
    ]
  }
];
