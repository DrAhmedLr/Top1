#!/usr/bin/env node
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function computeMobileSourceHash(root = process.cwd()) {
  const hash = crypto.createHash('sha256');
  const targets = [
    path.join(root, 'apps', 'mobile', 'app', 'package.json'),
    path.join(root, 'apps', 'mobile', 'app', 'src'),
    path.join(root, 'apps', 'mobile', 'packages', 'shared', 'src'),
    path.join(root, 'apps', 'mobile', 'packages', 'top1-engine', 'src'),
  ];

  const files = [];
  const walk = (p) => {
    if (!fs.existsSync(p)) return;
    const st = fs.statSync(p);
    if (st.isFile()) {
      files.push(p);
      return;
    }
    for (const entry of fs.readdirSync(p).sort()) {
      if (entry.endsWith('.test.ts') || entry.endsWith('.test.tsx')) continue;
      walk(path.join(p, entry));
    }
  };
  for (const t of targets) walk(t);
  files.sort();
  for (const file of files) {
    hash.update(path.relative(root, file));
    hash.update('\0');
    hash.update(fs.readFileSync(file));
    hash.update('\0');
  }
  return hash.digest('hex');
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

function findDirsBySuffix(baseDir, suffix) {
  const matches = [];
  if (!fs.existsSync(baseDir)) return matches;
  const walk = (dir) => {
    const posix = dir.split(path.sep).join('/');
    if (posix.endsWith(suffix)) {
      matches.push(dir);
      return;
    }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
    }
  };
  walk(baseDir);
  return matches;
}

if (isCli) {
  const root = process.cwd();
  const mobileDir = path.join(root, 'apps', 'mobile');
  const distDir = path.join(mobileDir, 'app', 'dist');
  const publicDir = path.join(root, 'public');

  console.log('[sync:app] Exporting Expo web bundle...');
  execSync('npm --workspace=@top1/app run export:web', { cwd: root, stdio: 'inherit' });

  const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const cssMatch = html.match(/href="(\/_expo\/static\/css\/[^"]+\.css)"/);
  const jsMatch = html.match(/src="(\/_expo\/static\/js\/web\/[^"]+\.js)"/);
  if (!jsMatch) {
    throw new Error('Could not locate exported JS bundle path in dist/index.html');
  }
  const cssPath = cssMatch ? cssMatch[1] : '';
  const jsPath = jsMatch[1];

  for (const folder of ['_expo', 'assets', 'media']) {
    const src = path.join(distDir, folder);
    const dst = path.join(publicDir, folder);
    fs.rmSync(dst, { recursive: true, force: true });
    if (fs.existsSync(src)) {
      fs.cpSync(src, dst, { recursive: true });
    }
  }

  // Prune unused @expo/vector-icons font families (~3.5 MB saved; only Ionicons is used)
  const assetsRoot = path.join(publicDir, 'assets');
  for (const vectorFontsDir of findDirsBySuffix(assetsRoot, 'react-native-vector-icons/Fonts')) {
    let prunedCount = 0;
    let prunedBytes = 0;
    for (const file of fs.readdirSync(vectorFontsDir)) {
      if (!file.startsWith('Ionicons')) {
        const full = path.join(vectorFontsDir, file);
        prunedBytes += fs.statSync(full).size;
        fs.rmSync(full, { force: true });
        prunedCount++;
      }
    }
    if (prunedCount > 0) {
      console.log(
        `[sync:app] Pruned ${prunedCount} unused icon font files (${(prunedBytes / 1024 / 1024).toFixed(2)} MB saved).`
      );
    }
  }

  // Prune unused Figtree weights (keep only 400-900 upright loaded by App.tsx)
  for (const figtreeDir of findDirsBySuffix(assetsRoot, '@expo-google-fonts/figtree')) {
    const keepPrefixes = [
      'Figtree_400Regular.',
      'Figtree_500Medium.',
      'Figtree_600SemiBold.',
      'Figtree_700Bold.',
      'Figtree_800ExtraBold.',
      'Figtree_900Black.',
    ];
    let prunedFonts = 0;
    let prunedFontBytes = 0;
    for (const file of fs.readdirSync(figtreeDir)) {
      if (!file.endsWith('.ttf')) continue;
      if (!keepPrefixes.some((prefix) => file.startsWith(prefix))) {
        const full = path.join(figtreeDir, file);
        prunedFontBytes += fs.statSync(full).size;
        fs.rmSync(full, { force: true });
        prunedFonts++;
      }
    }
    if (prunedFonts > 0) {
      console.log(
        `[sync:app] Pruned ${prunedFonts} unused Figtree font files (${(prunedFontBytes / 1024).toFixed(0)} KB saved).`
      );
    }
  }

  const sourceHash = computeMobileSourceHash(root);
  const shortHash = sourceHash.slice(0, 12);
  const precacheUrls = [
    '/offline.html',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    jsPath,
    ...(cssPath ? [cssPath] : []),
  ];

  // Stamp build-versioned service worker so stale JS bundles are purged on activate
  const swSource = `/* TOP1 PWA Service Worker — build-versioned static shell caching (never caches /api/ or auth). */
const CACHE_NAME = 'top1-static-${shortHash}';
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Only handle same-origin non-API traffic
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;

  const isStaticAsset =
    url.pathname.startsWith('/_expo/static/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/offline.html';

  if (isStaticAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              void cache.put(req, res.clone());
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('/offline.html')) || Response.error();
      })
    );
  }
});
`;
  fs.writeFileSync(path.join(publicDir, 'sw.js'), swSource);

  const manifest = {
    css: cssPath,
    js: jsPath,
    sourceHash,
    syncedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(publicDir, 'app-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('[sync:app] Synced manifest:', manifest);
}
