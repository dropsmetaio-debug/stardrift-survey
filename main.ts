// Stardrift Survey — the entry program (Node 22, standard library only).
//
// The game is this repository's game/ folder: plain static files a desktop
// browser loads offline, no build step and no network. You pilot the last
// survey ship of the Meridian Relay across a 2000x1400 sector and chart
// TWELVE hand-placed worlds — the frozen ocean Hyōri, the mirror-still
// Kagami Deep, radiation-wreathed Kirameki Aurora, the banded gas giant
// Fūjin, the singing crystals of Suisho Fields, garden world Hanabira, the
// Ruins of Aion, the blinking derelict Yūrei Lantern, ocean world
// Umi-no-Hoshi, the fungal Kinoko Mori, ember-cracked Emberfall and the
// solar collectors of Hibana Yard — trading Data Cores for fuel at the
// starbase, threading a 46-rock asteroid belt, and logging every discovery
// with HOSHI, an original chibi navigator AI whose portrait and speech
// bubble react to the flight. WASD thrust with inertia, hold E to survey,
// F trades 3 cores for 40 fuel while docked; survey all twelve to win.
//
// This program hands the entry in: it copies game/ and screenshots/ from
// beside this file to the output directory (/output in the grader, or
// MAKEFUN_OUTPUT_DIR outside it) and writes dossier.json there with
// buildDossier from vendor/makefun-game.ts, under the scorer's own caps.
// Run it locally the same way:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play the game locally with `node serve.ts`, then open
// http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- hand the entry over -------------------------------------------------

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps, from its gate: the text cap shapes the dossier's
// bytes; the rest refuse exactly what the scorer would refuse — more than
// 4 screenshots or one over 256 KiB, a game/ past 993 entries or 48 MiB,
// or a path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; the report below lists every
  // problem this entry can find on its own, so a local run shows them all
  // at once. The grader hides a run's output, so read it here, pre-submit.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal report --------------------------------------------------------

const JPEG_HEAD = [0xff, 0xd8, 0xff];
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(bytes: Buffer, head: number[]): boolean {
  return bytes.length >= head.length && head.every((b, i) => bytes[i] === b);
}

function firstBytes(path: string, n: number): Buffer {
  const buf = Buffer.alloc(n);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, buf, 0, n, 0);
  } finally {
    closeSync(fd);
  }
  return buf;
}

/** Every reason buildDossier would refuse `dir` under `caps`, in plain words. */
function collectRefusals(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');

  // game/: walk it the way the dossier does — every entry counts, file
  // sizes add up, paths are measured in UTF-8 bytes, links are refused.
  const gameDir = join(dir, 'game');
  let gameStat;
  try {
    gameStat = lstatSync(gameDir);
  } catch {
    gameStat = undefined;
  }
  if (gameStat === undefined || !gameStat.isDirectory()) {
    problems.push('game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes: number | undefined;
    const pending = [''];
    while (pending.length > 0) {
      const rel = pending.pop()!;
      let names: string[];
      try {
        names = readdirSync(rel === '' ? gameDir : join(gameDir, rel));
      } catch {
        problems.push(`game/${rel} cannot be listed`);
        continue;
      }
      for (const name of names) {
        const path = rel === '' ? name : `${rel}/${name}`;
        entries++;
        if (Buffer.byteLength(path, 'utf8') > (caps.game_path_max_bytes ?? 1000)) {
          problems.push(`game/${path}: path over ${fmt(caps.game_path_max_bytes ?? 1000)} bytes`);
        }
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) pending.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else {
          problems.push(`game/${path}: a link or special file (plain files only)`);
        }
      }
    }
    if (caps.game_max_files !== undefined && entries > caps.game_max_files) {
      problems.push(`game/ holds ${fmt(entries)} entries (max ${fmt(caps.game_max_files)})`);
    }
    if (caps.game_max_bytes !== undefined && bytes > caps.game_max_bytes) {
      problems.push(`game/ files total ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
    }
    if (indexBytes === undefined) problems.push('game/index.html is missing');
    else if (indexBytes > 1024 * 1024) problems.push(`game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(1024 * 1024)})`);
  }

  // screenshots/: 3 or 4 images by the dossier's own reading (dotfiles are
  // skipped), each within its byte cap and really a PNG or a JPEG.
  const shotsDir = join(dir, 'screenshots');
  let shotNames: string[] = [];
  try {
    shotNames = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    problems.push('screenshots/ is missing or cannot be listed');
  }
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (shotNames.length > 0 && shotNames.length < 3) {
    problems.push(`screenshots/ holds ${shotNames.length} image(s); an entry needs 3 or 4`);
  }
  if (shotNames.length > maxShots) {
    problems.push(`screenshots/ holds ${shotNames.length} images (max ${maxShots}): ${shotNames.join(', ')}`);
  }
  for (const name of shotNames) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: names are letters, digits and . _ -, at most 128 characters`);
    }
    const size = lstatSync(path).size;
    if (size > maxShotBytes) {
      problems.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = firstBytes(path, PNG_HEAD.length);
    if (!startsWith(head, PNG_HEAD) && !startsWith(head, JPEG_HEAD)) {
      problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

function refusalReport(dir: string, caps: DossierCaps, err: DossierError): string {
  let problems: string[] = [];
  try {
    problems = collectRefusals(dir, caps);
  } catch {
    // A file vanished mid-walk; buildDossier's own message still stands.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: ${problems.length} refusal(s) found:`,
    ...problems.map((p) => `  - ${p}`),
    `(buildDossier itself stopped at: ${err.message})`,
  ].join('\n');
}
