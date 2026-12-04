import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryIntoOutput() {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

function writeDossier() {
  const dossierBytes = buildDossier(outputDir, caps);
  const head = new TextDecoder().decode(dossierBytes.slice(0, 9));
  if (head !== '{"cover":') {
    throw new Error(`dossier does not start with {"cover": (got ${head})`);
  }
  if (dossierBytes.length > 1572864) {
    throw new Error(`dossier too large: ${dossierBytes.length} bytes`);
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  return dossierBytes.length;
}

try {
  copyEntryIntoOutput();
  const size = writeDossier();
  console.log(`Wrote dossier.json (${size} bytes) to ${outputDir}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
