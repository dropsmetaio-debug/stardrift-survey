[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dropsmetaio-debug/stardrift-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dropsmetaio-debug/stardrift-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Stardrift Survey

**Stardrift Survey** is a complete, original 2D space exploration game that runs in any desktop browser with zero dependencies — just open `game/index.html`. You pilot the last survey ship of the Meridian Relay across an unmapped 2000×1400 sector: chart twelve wildly different worlds, from the singing crystal fields of Suisho Fields to the blinking derelict Yūrei Lantern, trade your findings for fuel at the starbase, thread a drifting asteroid belt, and brave the radiation of Kirameki Aurora — because the best data is always in the worst neighbourhood. Riding along in the side panel is **HOSHI**, an original chibi AI navigator: her portrait and speech bubble react to every launch, discovery, asteroid bump and low-fuel scare, and she narrates every Survey Log entry in her own voice.

## How to play

1. Open `game/index.html` in a desktop browser (double-click works — no server, no build step).
2. Click **Launch Mission** (or press Enter).
3. Fly to a site, slow down, and **hold E** to survey it. Surveyed sites pay out Data Cores and write a discovery into your Survey Log.
4. Watch fuel: thrust burns it. Dock at **Meridian Relay** (arrive slow and close) to trade **3 Data Cores → 40 fuel** with **F**; your hull also repairs free while docked.
5. Survey all **12 sites** to win. Lose your hull, or drift empty and stranded, and the mission ends.

## Controls

| Input | Action |
|---|---|
| `W A S D` / Arrow keys | Thrust (gentle inertia, burns fuel) |
| Mouse click | Set a navigation marker (dashed heading line) |
| Hold `E` / `Space` | Survey a nearby site while slow (~2.5 s, progress ring) |
| `F` | Refuel trade while docked at Meridian Relay |
| `P` / `Esc` | Pause |
| `M` | Mute / unmute sound |
| `R` | Restart from the victory / game-over screens |

## Features

- **Twelve hand-placed, hand-written sites** — ice, ocean, ember and fungal worlds, crystal shards, ancient ruins, a banded gas giant, a derelict station, a radiation-wreathed aurora world, a mirror-still black ocean, a blooming garden world and a sun-scoured glass desert — each drawn with its own vector art and palette, and each with 3 original discovery log entries chosen at random.
- **Real flight model**: thrust with inertia and damping, a scrolling camera, three-layer parallax starfield and nebulae, and a live minimap.
- **Resource management**: Fuel, Hull and Data Cores in a permanent HUD, plus a mission clock in Sols — and a starbase economy (cores → fuel, free docked repairs) that makes routing a real decision.
- **Fair, visible hazards**: a 46-rock drifting asteroid belt (impacts cost hull and bounce you clear) and Kirameki Aurora's dashed radiation zone, which drains hull — faster while you survey inside it.
- **HOSHI, your navigator AI** — an original chibi mascot drawn as inline SVG: her portrait and "HOSHI says" bubble in the side panel react to launches, discoveries, impacts, low fuel, docking and wins/losses; every Survey Log discovery is written as her comment (facts and resource numbers intact), and a sweet two-note chime plays when a survey completes. She reappears on the victory and game-over screens with a reaction of her own.
- **A prominent Survey Log**: every launch, discovery, trade, docking, impact, warning, victory and defeat is timestamped (Sol + clock) in the side panel.
- **Full game structure**: title screen, pause, victory screen with a broken-down final score (cores × 10 + remaining fuel + hull), two distinct defeats (hull loss, stranded), and instant restart.
- **Synthesized sound**: all effects (survey chime, discovery, HOSHI's two-note chime, impact, refuel, win/lose stingers) are generated with WebAudio oscillators in code — no audio files.
- **Zero dependencies**: one HTML file, one stylesheet, seven vanilla-JS classic scripts (~950 lines, organised by responsibility: Config, Audio, Input, World generation, State/Log/HUD, Render, Screens & loop). No modules, no fetch, no network — it works from `file://`.

## Entry layout

```
main.ts            Node 22 verifier: checks the game files, prints a JSON entry summary
LICENSE            MIT, © Muza
game/index.html    The game page
game/style.css     Deep-space UI theme with pastel pink/cyan anime accents, HUD + Survey Log panel
game/config.js     Tunables, helpers, site catalogue (names + HOSHI discovery lines)
game/audio.js      Synthesized WebAudio SFX (incl. HOSHI's discovery chime)
game/input.js      Keyboard + mouse state
game/world.js      Starbase, site/asteroid/starfield generation
game/state.js      Game state, Survey Log & HUD, HOSHI's speech bubble
game/render.js     Canvas drawing: background, sites, ship, minimap
game/main.js       Screens, simulation update, main loop, boot
screenshots/       Screenshots for the entry dossier
```

Run the verifier with:

```sh
node main.ts
```

## How the judging criteria are met

- **It is a real, complete game** — a full loop (explore → survey → trade → survive → win/lose) with scoring, escalating routing decisions and replay value from randomised discovery entries and a drifting hazard belt; not a demo or a toy scene.
- **Originality** — name, sector, sites, writing, art and code are all original to this entry; every visual is drawn in code (canvas vector shapes and gradients), with no copied assets, sprites or text.
- **Exploration first** — the whole design serves the brief: twelve distinct places worth reaching, a log that rewards you for reaching them, and a map/minimap/marker system built for wandering.
- **Polish** — parallax starfield, nebulae, engine glow, per-site palettes, synthesized SFX, animated log, HOSHI's portrait and reactions, and finished title/pause/end screens.
- **Craft** — clean, commented, sectioned code; a Node verifier (`main.ts`) that proves the entry is intact; MIT-licensed.
