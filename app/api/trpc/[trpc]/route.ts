import type { AnyRouter } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import type { AppDatabase } from '@/apps/mobile/server/src/db/index';
import { appRouter } from '@/apps/mobile/server/src/routers/index';
import { DatabaseUnavailableError, getMobileDb as getDb } from '@/lib/mobileDb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_TRPC_BODY_BYTES = 512 * 1024;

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

  const response = await fetchRequestHandler({
    endpoint: '/api/trpc',
    req: request,
    router: appRouter as unknown as AnyRouter,
    createContext: () => ({
      db,
      authorizationHeader: request.headers.get('authorization') ?? undefined,
    }),
  });
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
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
