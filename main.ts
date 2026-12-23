// Neon Nectar GP — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// and writes dossier.json with the vendored make.fun library, so the judge
// reads exactly what the scorer rebuilds. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is a pseudo-3D kart championship: 6 themed tracks,
// 13 racers (you + 12 named rivals with distinct AI behaviour), 8 items,
// 6 garage karts, 6 track hazards, drift + mini-turbo, a glowing boost
// shortcut on every circuit, and championship points across all 6 rounds.
// Those numbers are counted from game/src/content.js and baked into the
// cover screenshot's content strip, so the dossier and the game agree.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Never throw on environment shape: a missing output dir is created, a
// missing screenshots dir is tolerated, and the dossier caps below refuse
// locally exactly what the scorer would refuse at grading time.
try {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
} catch (err) {
  console.error(`main.ts: could not stage game files: ${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
}

// The gate's caps: text_max_bytes shapes the dossier bytes; the rest refuse
// an entry the scorer would refuse, so a local run fails where grading would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
  console.log('entry: Neon Nectar GP — 6 tracks, 13 racers, 8 items, drift + mini-turbo');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Fix the named file or cap, then run again before submitting.');
  process.exitCode = 1;
}
