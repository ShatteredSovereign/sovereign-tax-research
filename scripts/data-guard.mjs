/**
 * Verifies no personal/client research vaults or secrets are committed in the repository.
 * Also rejects committed packs that are not redistributable.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const forbidden = ['.sovereign-tax-research/corpus.json', '.sovereign-tax-research/bookmarks.json', '.env'];
for (const f of forbidden) {
  if (existsSync(f)) {
    console.error(`Data guard failed: forbidden file present: ${f}`);
    process.exit(1);
  }
}

function walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path);
    else if (name === 'pack.manifest.json') checkManifest(path);
  }
}

function checkManifest(path) {
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  if (parsed.redistributable === false || parsed.license === 'LicenseRef-UserProvided') {
    console.error(`Data guard failed: non-redistributable pack committed: ${path}`);
    process.exit(1);
  }
}

walk('packs');
console.log('data-guard: clean');
