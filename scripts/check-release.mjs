import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { computeMobileSourceHash } from './sync-mobile-web.mjs';

const root = process.cwd();

// Verify public/app-manifest.json points to existing built static assets & matches current sourceHash
const manifestPath = path.join(root, 'public', 'app-manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('Missing public/app-manifest.json — run npm run sync:app first.');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
for (const key of ['css', 'js']) {
  const rel = typeof manifest[key] === 'string' ? manifest[key].replace(/^\/+/, '') : '';
  const target = path.join(root, 'public', rel);
  if (!rel || !fs.existsSync(target)) {
    console.error(`public/app-manifest.json ${key} asset missing: ${target}`);
    process.exit(1);
  }
}

const currentHash = computeMobileSourceHash(root);
if (!manifest.sourceHash || manifest.sourceHash !== currentHash) {
  console.error(
    `Stale Expo web bundle! manifest.sourceHash=${manifest.sourceHash ?? 'missing'} expected=${currentHash}. Run npm run sync:app first.`
  );
  process.exit(1);
}

// Verify store deep-link metadata files exist and parse as valid JSON
for (const wk of ['apple-app-site-association', 'assetlinks.json']) {
  const wkPath = path.join(root, 'public', '.well-known', wk);
  if (!fs.existsSync(wkPath)) {
    console.error(`Missing public/.well-known/${wk}`);
    process.exit(1);
  }
  JSON.parse(fs.readFileSync(wkPath, 'utf8'));
}

// One reproducible gate; no production credentials or database writes needed.
const hasPnpm = spawnSync('pnpm', ['--version'], { stdio: 'ignore' }).status === 0;
const runner = hasPnpm ? 'pnpm' : 'npm';

for (const task of [
  'test',
  'test:backup',
  'test:libsql-backup',
  'test:database',
  'test:mobile',
  'typecheck',
  'build',
]) {
  const args = hasPnpm ? [task] : ['run', task];
  const result = spawnSync(runner, args, { stdio: 'inherit' });
  if (result.error) {
    console.error(`Release check ${task} could not start.`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('All release checks passed.');
