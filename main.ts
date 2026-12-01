// Sunpatch Garden — hand-in program (Node 22, standard library only).
//
// The entry is the game/ folder beside this file: a cozy 2D canvas
// gardening game (plain static files, no build step, no network) plus
// four screenshots of it under screenshots/. This program copies both
// folders to /output and writes /output/dossier.json with buildDossier
// from the vendored make.fun library, so the dossier the judge reads
// is byte for byte the one the scorer rebuilds.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Sunpatch Garden in one breath: hoe beds, plant four original crops
// (Sunberry, Cloud Lettuce, Ember Pepper, Moonmelon), water them with
// a can you refill at the well, and sell the harvest across a
// four-season calendar where rain, soil moisture, and each crop's
// favourite season decide what pays.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty, mirrored here so a local run refuses
// exactly what the scorer refuses: only the text cap shapes the dossier's
// bytes, while the rest guard the screenshot count and size and keep the
// game/ tree inside the platform's output budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of localRefusals(outDir)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Plain-language reasons buildDossier may have refused, gathered from
 * directory listings alone: buildDossier stops at its first refusal,
 * while a local run is where every problem is worth naming at once.
 */
function localRefusals(dir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing (it holds 3 or 4 PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) found.push('screenshots/ holds no image');
    if (shots.length > 4) found.push(`screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) found.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`screenshots/${name}: names are letters, digits and . _ -`);
    }
  }
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    found.push('game/index.html is missing (the page a browser opens, at the root of game/)');
  }
  return found;
}
