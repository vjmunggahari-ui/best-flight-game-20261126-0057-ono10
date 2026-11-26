// Canyon Run — the hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file to the output
// directory and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// The grader runs this in a fresh container with a read-only repository and
// a writable /output, twice, and the two runs must write identical bytes.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

const out = process.env.MAKEFUN_OUTPUT_DIR;
if (!out) {
  throw new Error('MAKEFUN_OUTPUT_DIR is not set (the grader sets it to /output)');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
// all, or a path under game/ over 1000 bytes).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

// Self-check: read the hand-in back and refuse to pass silently if the
// dossier is missing, unparseable, or the copies did not land.
const dossierPath = join(out, 'dossier.json');
const dossier = JSON.parse(readFileSync(dossierPath, 'utf8'));
if (typeof dossier !== 'object' || dossier === null) {
  throw new Error('dossier.json did not parse to an object');
}
const gameFiles = readdirSync(join(out, 'game'));
if (gameFiles.length === 0) throw new Error('game/ did not copy to the output');
const shots = readdirSync(join(out, 'screenshots')).filter((f) => /\.jpe?g$/i.test(f));
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`expected 3-4 screenshots in the output, found ${shots.length}`);
}
for (const shot of shots) {
  const size = statSync(join(out, 'screenshots', shot)).size;
  if (size > 262144) throw new Error(`screenshot ${shot} is ${size} bytes, over the 256 KiB cap`);
}
// Extended read-back check (revision): every shot named in shots.json must
// be in the output byte-for-byte identical to the repo copy, and the
// dossier's source outline must actually contain the game's own entry file.
const shotManifest = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
for (const entry of shotManifest) {
  const repoShot = readFileSync(join(here, 'screenshots', entry.name));
  const outShot = readFileSync(join(out, 'screenshots', entry.name));
  if (!repoShot.equals(outShot)) {
    throw new Error(`screenshot ${entry.name} in the output differs from the repo copy`);
  }
}
const dossierText = readFileSync(dossierPath, 'utf8');
if (!dossierText.includes('game/src/main.js')) {
  throw new Error('dossier text does not contain game/src/main.js');
}
console.log(`Canyon Run handed in: ${shots.length} screenshots, dossier ${statSync(dossierPath).size} bytes`);
