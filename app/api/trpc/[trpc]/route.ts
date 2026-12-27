import type { AnyRouter } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import type { AppDatabase } from '@/apps/mobile/server/src/db/index';
import { appRouter } from '@/apps/mobile/server/src/routers/index';
import { DatabaseUnavailableError, getMobileDb as getDb } from '@/lib/mobileDb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_TRPC_BODY_BYTES = 512 * 1024;
const REFRESH_COOKIE_NAME = 'top1_refresh';
const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function extractClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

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

function buildRefreshSetCookies(token: string | null, isHttps: boolean): string[] {
  const secure =
    isHttps || process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
      ? '; Secure'
      : '';
  if (!token) {
    return [
      `${REFRESH_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
      `${REFRESH_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/api/trpc; Max-Age=0${secure}`,
    ];
  }
  return [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${REFRESH_COOKIE_MAX_AGE}${secure}`,
  ];
}

async function handle(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_TRPC_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Payload too large.' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
    });
  }

  let db: AppDatabase;
  try {
    db = await getDb();
  } catch (err) {
    const message =
      err instanceof DatabaseUnavailableError ? err.message : 'Database temporarily unavailable.';
    return new Response(JSON.stringify({ error: message }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
    });
  }

  const pendingCookies: string[] = [];
  const isHttps =
    request.url.startsWith('https://') || request.headers.get('x-forwarded-proto') === 'https';

  const response = await fetchRequestHandler({
    endpoint: '/api/trpc',
    req: request,
    router: appRouter as unknown as AnyRouter,
    createContext: () => ({
      db,
      authorizationHeader: request.headers.get('authorization') ?? undefined,
      clientIp: extractClientIp(request),
      refreshCookie: readCookie(request, REFRESH_COOKIE_NAME),
      setRefreshCookie: (token: string | null) => {
        pendingCookies.push(...buildRefreshSetCookies(token, isHttps));
      },
    }),
  });
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  for (const cookie of pendingCookies) {
    headers.append('Set-Cookie', cookie);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}
