import { NextResponse } from 'next/server';
import { TRPCError } from '@trpc/server';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { sessions, users } from '@/apps/mobile/server/src/db/schema';
import {
  generateId,
  generateOpaqueToken,
  getRefreshExpiryIso,
  hashToken,
  verifyPasswordAsync,
} from '@/apps/mobile/server/src/lib/auth';
import { enforceRateLimit } from '@/apps/mobile/server/src/lib/rateLimit';
import { serializeUser } from '@/apps/mobile/server/src/routers/auth/userSerializer';
import { getMobileDb } from '@/lib/mobileDb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REFRESH_COOKIE_NAME = 'top1_refresh';
const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(160),
  password: z.string().min(1).max(200),
});

function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter your email or username and password.' },
      { status: 400 },
    );
  }

  try {
    const db = await getMobileDb();
    const idLower = parsed.data.identifier.toLowerCase();
    const clientIp = getClientIp(request);

    await enforceRateLimit(db, {
      scope: 'auth.webLogin.ip',
      identifier: clientIp,
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    await enforceRateLimit(db, {
      scope: 'auth.webLogin.id',
      identifier: `${clientIp}:${idLower}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    const [user] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, idLower), eq(users.username, idLower)))
      .limit(1);

    if (!user || !(await verifyPasswordAsync(parsed.data.password, user.passwordHash))) {
      return NextResponse.json(
        { error: 'Invalid email/username or password.' },
        { status: 401 },
      );
    }

    const now = new Date().toISOString();
    const sessionId = generateId('ses');
    const refreshToken = generateOpaqueToken(32);

    await db.insert(sessions).values({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      deviceLabel: 'web',
      expiresAt: getRefreshExpiryIso(),
      createdAt: now,
    });

    const isSecure =
      process.env.NODE_ENV === 'production' ||
      process.env.VERCEL === '1' ||
      request.url.startsWith('https://');
    const secureFlag = isSecure ? '; Secure' : '';

    const response = NextResponse.json(
      { ok: true, user: serializeUser(user) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
    response.headers.append(
      'Set-Cookie',
      `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${REFRESH_COOKIE_MAX_AGE}${secureFlag}`,
    );
    return response;
  } catch (err) {
    if (err instanceof TRPCError && err.code === 'TOO_MANY_REQUESTS') {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    console.error('[api/auth/login POST]', err);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
