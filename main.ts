// Emberfall Vale — build script.
//
// Copies game/ and screenshots/ into the output directory, then writes
// dossier.json with buildDossier from the kit's dossier library.
// Node 22+, standard library only. Run: MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir: string = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Copy a directory tree in a stable order: entries sorted by name, and
// nothing but file contents recorded in the output (no timestamps).
function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (entry.isFile()) cpSync(from, to);
  }
}

function main(): void {
  mkdirSync(outDir, { recursive: true });

  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  for (const dir of [gameSrc, shotsSrc]) {
    if (!existsSync(dir)) throw new Error(dir + ' directory missing in repo root');
  }

  // Drop any stale trees from an earlier build, so a file deleted from
  // the repo can never linger in the output and end up in the dossier.
  rmSync(join(outDir, 'game'), { recursive: true, force: true });
  rmSync(join(outDir, 'screenshots'), { recursive: true, force: true });
  copyTree(gameSrc, join(outDir, 'game'));
  copyTree(shotsSrc, join(outDir, 'screenshots'));

  const dossier: Uint8Array = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log('dossier.json written: ' + dossier.byteLength + ' bytes -> ' + dossierPath);
}

main();
