import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { sessions } from '@/apps/mobile/server/src/db/schema';
import { hashToken } from '@/apps/mobile/server/src/lib/auth';
import { getMobileDb } from '@/lib/mobileDb';
import { appShellContentSecurityPolicy } from '@/lib/securityHeaders';

const PUBLIC_APP_SHELL_PATHS = new Set(['/new-password', '/forgot-password', '/ResetPassword']);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [rawKey, ...rest] = part.split('=');
    if (rawKey?.trim() === name) {
      return decodeURIComponent(rest.join('=').trim());
    }
  }
  return undefined;
}

function redirectToLogin(request: Request, nextPath: string): Response {
  const url = new URL('/login', request.url);
  if (nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')) {
    url.searchParams.set('next', nextPath);
  }
  const isSecure =
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL === '1' ||
    request.url.startsWith('https://');
  const secureFlag = isSecure ? '; Secure' : '';
  const headers = new Headers({
    Location: url.toString(),
    'Cache-Control': 'private, no-store',
  });
  headers.append('Set-Cookie', `top1_refresh=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`);
  headers.append('Set-Cookie', `top1_refresh=; HttpOnly; SameSite=Lax; Path=/api/trpc; Max-Age=0${secureFlag}`);
  return new Response(null, { status: 307, headers });
}

interface AppManifest {
  css: string;
  js: string;
  sourceHash?: string;
  syncedAt?: string;
}

let cachedManifest: AppManifest | null = null;

function loadAppManifest(): AppManifest {
  if (cachedManifest) return cachedManifest;
  const manifestPath = path.join(process.cwd(), 'public', 'app-manifest.json');
  cachedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as AppManifest;
  return cachedManifest;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://top1.fit').replace(/\/$/, '');

/**
 * Serves the unified TOP1% gamified performance OS at `/` and SPA deep links
 * with a server-generated per-request CSP nonce, full SEO/OpenGraph metadata,
 * and an instant branded loading shell.
 */
export async function GET(request: Request) {
  const originalPath = request.headers.get('x-top1-original-path') || '/home';
  if (!PUBLIC_APP_SHELL_PATHS.has(originalPath)) {
    const rawRefresh = readCookie(request, 'top1_refresh');
    if (!rawRefresh) {
      return redirectToLogin(request, originalPath);
    }
    try {
      const db = await getMobileDb();
      const [row] = await db
        .select({
          revokedAt: sessions.revokedAt,
          expiresAt: sessions.expiresAt,
        })
        .from(sessions)
        .where(eq(sessions.refreshTokenHash, hashToken(rawRefresh)))
        .limit(1);
      if (!row || row.revokedAt || Date.parse(row.expiresAt) <= Date.now()) {
        return redirectToLogin(request, originalPath);
      }
    } catch {
      return redirectToLogin(request, originalPath);
    }
  }

  // Always mint a fresh cryptographic nonce server-side; never trust incoming headers.
  const nonce = crypto.randomUUID();
  const { css, js } = loadAppManifest();
  const csp = appShellContentSecurityPolicy(nonce);
  const requestOrigin = (() => {
    try {
      return new URL(request.url).origin;
    } catch {
      return SITE_URL;
    }
  })();
  const activeSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || requestOrigin || SITE_URL).replace(/\/$/, '');

  const title = 'TOP1 · Upgrade Your Top %';
  const description =
    'Measure your exact Top %, map your muscles, and get your highest-probability upgrade protocol.';
  const ogImage = `${activeSiteUrl}/api/og`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="theme-color" content="#000000" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="TOP1" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
    <link rel="canonical" href="${activeSiteUrl}/" />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23000000'/%3E%3Ctext x='50%25' y='56%25' dominant-baseline='middle' text-anchor='middle' font-family='system-ui,sans-serif' font-weight='900' font-size='26' fill='%230A84FF'%3ET1%3C/text%3E%3C/svg%3E" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="TOP1%" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${activeSiteUrl}/" />
    <meta property="og:image" content="${ogImage}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${ogImage}" />
    <style id="expo-reset">
      html, body {
        height: 100%;
        height: 100dvh;
        min-height: -webkit-fill-available;
        margin: 0;
        padding: 0;
        background-color: #000000;
        color: #FFFFFF;
        overscroll-behavior: none;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        touch-action: manipulation;
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif;
      }
      body { overflow: hidden; }
      #root { display: flex; height: 100%; height: 100dvh; flex: 1; }
      @keyframes top1Breathe {
        0%, 100% { opacity: 0.72; transform: scale(0.98); }
        50% { opacity: 1; transform: scale(1.02); }
      }
      .top1-boot {
        display: flex;
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        background: radial-gradient(circle at 50% 42%, rgba(10, 132, 255, 0.14), #000000 58%);
      }
      .top1-boot-badge {
        font-size: 32px;
        font-weight: 900;
        letter-spacing: -0.5px;
        color: #FFFFFF;
        animation: top1Breathe 1.8s ease-in-out infinite;
      }
    </style>
    ${css ? `<link rel="preload" href="${css}" as="style" />\n    <link rel="stylesheet" href="${css}" />` : ''}
  </head>
  <body>
    <noscript>
      <main style="padding:32px;max-width:560px;margin:0 auto;color:#FAFAFA;">
        <h1>TOP1% · Scientific Gamified Fitness &amp; Adaptive Coach</h1>
        <p>${description}</p>
        <p>Enable JavaScript to launch the interactive TOP1% web app, or visit <a href="/about" style="color:#59B9F9;">About</a> and <a href="/privacy" style="color:#59B9F9;">Privacy</a>.</p>
      </main>
    </noscript>
    <div id="root">
      <div class="top1-boot" aria-busy="true">
        <div class="top1-boot-badge">TOP1</div>
      </div>
    </div>
    <script src="${js}" nonce="${nonce}" defer></script>
  </body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': csp,
      'Cache-Control': 'private, no-store',
    },
  });
}
