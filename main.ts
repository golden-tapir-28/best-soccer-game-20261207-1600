// main.ts — the hand-in program for the Garuda Cup soccer game.
//
// It copies the game and its screenshots into the output directory and
// writes the dossier buildDossier produces from them, so the sealed scorer
// can check the entry without ever running the game. Node 22 standard
// library only; nothing is installed and nothing is fetched.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Never clear a directory that is not clearly an output directory: a stray
// MAKEFUN_OUTPUT_DIR must not wipe the repository, the home directory or /.
const outResolved = resolve(outDir);
for (const forbidden of [resolve('/'), resolve(here), resolve(homedir())]) {
  if (outResolved === forbidden) {
    throw new Error(`main.ts: refusing to use ${outDir} as the output directory`);
  }
}

const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

if (!existsSync(gameDir)) throw new Error('main.ts: game/ is missing from the repository');
if (!existsSync(shotsDir)) throw new Error('main.ts: screenshots/ is missing from the repository');

// Start from an empty output directory so a second run writes the same bytes.
// Never remove outDir itself: on the grader /output is a mount point owned
// by root that the program (uid 65534) may not delete, rename, recreate or
// chmod. Only its contents are cleared.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

// A short human-readable note on what was handed in.
const indexHtml = readFileSync(join(outDir, 'game', 'index.html'), 'utf8');
const title = /<title>([^<]*)<\/title>/.exec(indexHtml)?.[1] ?? 'Garuda Cup';
console.log(`Garuda Cup handed in: ${title} — dossier ${dossier.length} bytes.`);
