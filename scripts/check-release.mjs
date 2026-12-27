import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { computeMobileSourceHash } from './sync-mobile-web.mjs';

const root = process.cwd();

// Verify env-driven .well-known route handlers exist and no static PLACEHOLDER files remain
for (const wk of ['apple-app-site-association', 'assetlinks.json']) {
  const routePath = path.join(root, 'app', '.well-known', wk, 'route.ts');
  if (!fs.existsSync(routePath)) {
    console.error(`Missing route handler: ${routePath}`);
    process.exit(1);
  }
  const staticPath = path.join(root, 'public', '.well-known', wk);
  if (fs.existsSync(staticPath)) {
    const content = fs.readFileSync(staticPath, 'utf8');
    if (content.includes('PLACEHOLDER')) {
      console.error(`Static placeholder file must be removed: ${staticPath}`);
      process.exit(1);
    }
  }
}

// One reproducible gate using the unified root npm workspace; `build` runs sync:app once.
for (const task of [
  'test',
  'test:libsql-backup',
  'test:mobile',
  'typecheck',
  'build',
]) {
  const result = spawnSync('npm', ['run', task], { stdio: 'inherit' });
  if (result.error) {
    console.error(`Release check ${task} could not start.`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Verify generated app-manifest.json points to existing built assets & matches current sourceHash
const manifestPath = path.join(root, 'public', 'app-manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('Missing public/app-manifest.json after build.');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
for (const key of ['css', 'js']) {
  const raw = typeof manifest[key] === 'string' ? manifest[key] : '';
  if (key === 'css' && !raw) continue;
  const rel = raw.replace(/^\/+/, '');
  const target = path.join(root, 'public', rel);
  if (!rel || !fs.existsSync(target)) {
    console.error(`public/app-manifest.json ${key} asset missing: ${target}`);
    process.exit(1);
  }
}

const currentHash = computeMobileSourceHash(root);
if (!manifest.sourceHash || manifest.sourceHash !== currentHash) {
  console.error(
    `Stale Expo web bundle! manifest.sourceHash=${manifest.sourceHash ?? 'missing'} expected=${currentHash}.`
  );
  process.exit(1);
}

const swPath = path.join(root, 'public', 'sw.js');
if (!fs.existsSync(swPath)) {
  console.error('Missing public/sw.js after build.');
  process.exit(1);
}

console.log('All release checks passed.');
