// Emberfall Vale — build script.
// Copies game/ and screenshots/ into the output directory, then writes
// dossier.json with buildDossier from the kit's dossier library.
// Node 22+, standard library only. Run: MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir: string = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Copy a directory tree in a stable order: sorted entries, and nothing
// but file contents recorded in the output (no timestamps anywhere).
function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  const entries: string[] = readdirSync(src).sort();
  for (const name of entries) {
    const from = join(src, name);
    const to = join(dest, name);
    const st = statSync(from);
    if (st.isDirectory()) {
      copyTree(from, to);
    } else if (st.isFile()) {
      cpSync(from, to);
    }
  }
}

function main(): void {
  mkdirSync(outDir, { recursive: true });

  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(gameSrc)) throw new Error('game/ directory missing in repo root');
  if (!existsSync(shotsSrc)) throw new Error('screenshots/ directory missing in repo root');

  copyTree(gameSrc, join(outDir, 'game'));
  copyTree(shotsSrc, join(outDir, 'screenshots'));

  const dossier: Uint8Array = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log('dossier.json written: ' + dossier.byteLength + ' bytes -> ' + join(outDir, 'dossier.json'));
}

main();
