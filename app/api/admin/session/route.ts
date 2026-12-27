import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sessions, users } from '@/apps/mobile/server/src/db/schema';
import {
  generateId,
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  verifyAccessToken,
  verifyPasswordAsync,
} from '@/apps/mobile/server/src/lib/auth';
import { enforceRateLimit } from '@/apps/mobile/server/src/lib/rateLimit';
import { getMobileDb } from '@/lib/mobileDb';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  buildAdminSessionCookie,
  isOperatorUser,
} from '@/lib/operatorAuth';

export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(200),
});

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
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
    return NextResponse.json({ error: 'Please enter a valid email and password.' }, { status: 400 });
  }

  try {
    const db = await getMobileDb();
    await enforceRateLimit(db, {
      scope: 'admin.login.ip',
      identifier: getClientIp(request),
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    const emailLower = parsed.data.email.toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, emailLower))
      .limit(1);

    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const passwordValid = await verifyPasswordAsync(parsed.data.password, user.passwordHash);
    if (!passwordValid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (!isOperatorUser({ role: user.role, email: user.email })) {
      return NextResponse.json(
        { error: 'This account does not have operator access.' },
        { status: 403 }
      );
    }

    const now = new Date();
    const sessionId = generateId('ses');
    const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TTL_SECONDS * 1000).toISOString();
    await db.insert(sessions).values({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(generateOpaqueToken(32)),
      expiresAt,
      createdAt: now.toISOString(),
    });

    const { accessToken } = signAccessToken(user.id, sessionId, ADMIN_SESSION_TTL_SECONDS);
    const isSecure =
      process.env.NODE_ENV === 'production' ||
      process.env.VERCEL === '1' ||
      request.url.startsWith('https://');

    const response = NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
    response.headers.append('Set-Cookie', buildAdminSessionCookie(accessToken, isSecure));
    return response;
  } catch (err) {
    if (err instanceof TRPCError && err.code === 'TOO_MANY_REQUESTS') {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    console.error('[admin/session] login failed', err);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (token) {
      const verified = verifyAccessToken(token);
      if (verified.ok) {
        const db = await getMobileDb();
        await db
          .update(sessions)
          .set({ revokedAt: new Date().toISOString() })
          .where(eq(sessions.id, verified.payload.sid));
      }
    }
  } catch {
    // Still clear cookie even if session lookup fails
  }

  const isSecure =
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL === '1' ||
    request.url.startsWith('https://');

  const response = NextResponse.json(
    { ok: true },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
  response.headers.append('Set-Cookie', buildAdminSessionCookie(null, isSecure));
  return response;
}
