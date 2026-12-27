import { nativeOrigin, nativeCorsHeaders } from './lib/nativeApi';
import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy } from './lib/securityHeaders';

const SPA_EXACT_ROUTES = new Set([
  '/today',
  '/train',
  '/progress',
  '/settings',
  '/home',
  '/workouts',
  '/ranks',
  '/profile',
  '/exercises',
  '/generator',
  '/new-password',
  '/forgot-password',
  '/coach',
  // Legacy PascalCase SPA aliases (never 404 on reload or bookmarks)
  '/Landing',
  '/SignIn',
  '/ResetPassword',
  '/OnboardingQuestionnaire',
  '/OnboardingRankDemo',
  '/OnboardingPlanAndGoal',
  '/OnboardingAvatar',
  '/OnboardingCredentials',
  '/BenchmarkLab',
  '/CoachHub',
]);

const PUBLIC_SPA_ROUTES = new Set(['/new-password', '/forgot-password', '/ResetPassword']);

const SPA_PREFIX_ROUTES = [
  '/start/',
  '/exercise/',
  '/exercises/',
  '/preset/',
  '/rank/',
  '/ranks/',
  '/progress/',
  '/settings/',
  '/workout/',
];

function isUnifiedAppShellPath(pathname: string): boolean {
  if (SPA_EXACT_ROUTES.has(pathname)) return true;
  return SPA_PREFIX_ROUTES.some((prefix) => pathname.startsWith(prefix));
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Never let middleware stamp a competing CSP nonce on the internal app-shell rewrite target.
  if (pathname === '/api/app-shell') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/') && nativeOrigin(request.headers.get('origin'))) {
    const cors = nativeCorsHeaders(request.headers.get('origin'))!;
    if (request.method === 'OPTIONS') return new NextResponse(null, { status: 204, headers: cors });
    const reqHeaders = new Headers(request.headers);
    reqHeaders.delete('x-nonce');
    const response = NextResponse.next({ request: { headers: reqHeaders } });
    Object.entries(cors).forEach(([key, value]) => response.headers.set(key, value));
    return response;
  }

  const headers = new Headers(request.headers);
  headers.delete('x-nonce');

  const isAppShell = isUnifiedAppShellPath(pathname);
  const nonce = crypto.randomUUID();
  headers.set('x-nonce', nonce);

  if (isAppShell) {
    if (!PUBLIC_SPA_ROUTES.has(pathname) && !request.cookies.get('top1_refresh')?.value) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl, 307);
    }
    headers.set('x-top1-original-path', pathname);
    const url = request.nextUrl.clone();
    url.pathname = '/api/app-shell';
    return NextResponse.rewrite(url, { request: { headers } });
  }

  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === 'development');
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|_expo|assets|media|icons|images|manifest\\.webmanifest|sw\\.js|offline\\.html|api/app-shell|\\.well-known|favicon.ico|robots.txt|sitemap.xml).*)'],
};
