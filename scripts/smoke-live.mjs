const base = process.env.TOP1_SMOKE_URL || 'https://top1.fit';
const checks = [
  ['/', 200],
  ['/login', 200],
  ['/home', 307],
  ['/workouts', 307],
  ['/ranks', 307],
  ['/classic', 200],
  ['/about', 200],
  ['/privacy', 200],
  ['/robots.txt', 200],
  ['/sitemap.xml', 200],
  ['/api/waitlist', 200],
  ['/api/trpc/health.healthCheck', 200],
  ['/api/og', 200],
  ['/api/admin/expo-funnel', 401],
  ['/api/admin/waitlist', 401],
  ['/api/cron/self-optimize', 401],
];

let failed = false;
for (const [path, status] of checks) {
  try {
    const response = await fetch(new URL(path, base), {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status !== status) {
      throw new Error(`Expected ${status}, got ${response.status}`);
    }
    if ((path === '/' || path === '/login' || path === '/classic') && !response.headers.has('Content-Security-Policy')) {
      throw new Error('CSP absent');
    }
    if (path === '/') {
      for (const h of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) {
        if (!response.headers.has(h)) throw new Error(`Missing security header: ${h}`);
      }
    }
    console.log(`${path}: ${response.status}`);
  } catch (error) {
    failed = true;
    console.error(`${path}: ${error.message}`);
  }
}
if (failed) process.exitCode = 1;
