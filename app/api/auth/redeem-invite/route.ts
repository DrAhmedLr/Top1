import { NextResponse } from 'next/server';
import { TRPCError } from '@trpc/server';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { withTransaction } from '@/apps/mobile/server/src/db/index';
import {
  metricObservations,
  personalWorkspaces,
  sessions,
  users,
  waitlistEntries,
} from '@/apps/mobile/server/src/db/schema';
import {
  generateId,
  generateOpaqueToken,
  getRefreshExpiryIso,
  hashPasswordAsync,
  hashToken,
} from '@/apps/mobile/server/src/lib/auth';
import { enforceRateLimit } from '@/apps/mobile/server/src/lib/rateLimit';
import {
  generateUniqueUsername,
  serializeUser,
} from '@/apps/mobile/server/src/routers/auth/userSerializer';
import { OUTDOOR_STATION_MAP, type OutdoorMetricId } from '@/lib/eventConfig';
import { getMobileDb } from '@/lib/mobileDb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REFRESH_COOKIE_NAME = 'top1_refresh';
const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const redeemSchema = z.object({
  token: z.string().trim().min(20).max(200),
  password: z.string().min(8).max(200),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{3,30}$/)
    .optional(),
});

function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isInviteUsable(entry: typeof waitlistEntries.$inferSelect | undefined): boolean {
  if (!entry) return false;
  if (entry.status !== 'accepted') return false;
  if (entry.inviteUsedAt) return false;
  if (!entry.inviteExpiresAt || Date.parse(entry.inviteExpiresAt) <= Date.now()) return false;
  return true;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawToken = url.searchParams.get('token')?.trim() ?? '';
  if (!rawToken || rawToken.length < 20) {
    return NextResponse.json({ valid: false, error: 'Invalid invite link.' }, { status: 404 });
  }

  try {
    const db = await getMobileDb();
    const [entry] = await db
      .select()
      .from(waitlistEntries)
      .where(eq(waitlistEntries.inviteTokenHash, hashToken(rawToken)))
      .limit(1);

    if (!isInviteUsable(entry)) {
      return NextResponse.json(
        { valid: false, error: 'This invite link is invalid, already used, or expired.' },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        valid: true,
        fullName: entry.fullName,
        email: entry.email,
        city: entry.city,
        sex: entry.sex,
        age: entry.age,
        bodyweightKg: entry.bodyweightKg,
        estimatedTier: entry.estimatedTier,
        estimatedTopPercent: entry.estimatedTopPercent,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    console.error('[api/auth/redeem-invite GET]', err);
    return NextResponse.json({ valid: false, error: 'Unable to check invite right now.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = redeemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid password (at least 8 characters) and username.' },
      { status: 400 },
    );
  }

  try {
    const db = await getMobileDb();
    await enforceRateLimit(db, {
      scope: 'auth.redeemInvite.ip',
      identifier: getClientIp(request),
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    const tokenHash = hashToken(parsed.data.token);
    const [entry] = await db
      .select()
      .from(waitlistEntries)
      .where(eq(waitlistEntries.inviteTokenHash, tokenHash))
      .limit(1);

    if (!isInviteUsable(entry)) {
      return NextResponse.json(
        { error: 'This invite link is invalid, already used, or expired.' },
        { status: 400 },
      );
    }

    const emailLower = entry.email.toLowerCase();
    const desiredUsername = parsed.data.username
      ? parsed.data.username.toLowerCase()
      : await generateUniqueUsername(db, entry.fullName);

    const existing = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(or(eq(users.email, emailLower), eq(users.username, desiredUsername)))
      .limit(1);

    if (existing.length > 0) {
      const msg =
        existing[0].email === emailLower
          ? 'An account with this email already exists. Sign in at /login instead.'
          : 'That username is already taken. Choose another one.';
      return NextResponse.json({ error: msg }, { status: 409 });
    }

    const passwordHash = await hashPasswordAsync(parsed.data.password);
    const now = new Date().toISOString();
    const localDate = now.slice(0, 10);
    const userId = generateId('usr');
    const sessionId = generateId('ses');
    const refreshToken = generateOpaqueToken(32);
    const referralCode = `${desiredUsername.slice(0, 6).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;

    const parsedBenchmarks = (() => {
      try {
        return JSON.parse(entry.benchmarksJson || '{}') as Partial<Record<OutdoorMetricId, number>>;
      } catch {
        return {};
      }
    })();

    const createdUser = await withTransaction(db, async (tx) => {
      const [freshEntry] = await tx
        .select()
        .from(waitlistEntries)
        .where(eq(waitlistEntries.id, entry.id))
        .limit(1);

      if (!isInviteUsable(freshEntry)) {
        throw new Error('INVITE_ALREADY_USED');
      }

      const [userRow] = await tx
        .insert(users)
        .values({
          id: userId,
          email: emailLower,
          passwordHash,
          role: 'user',
          username: desiredUsername,
          displayName: entry.fullName,
          rankingSex: entry.sex === 'female' ? 'Female' : 'Male',
          age: entry.age,
          bodyweightKg: entry.bodyweightKg,
          unitWeight: 'kg',
          unitMeasure: 'cm',
          timeZone: 'Africa/Casablanca',
          overallTopPercent: entry.estimatedTopPercent,
          overallTierLabel: entry.estimatedTier || 'Unranked',
          referralCode,
          onboardingCompleted: true,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(personalWorkspaces).values({
        userId,
        workspaceJson: JSON.stringify({ eventEdition: entry.eventSlug }),
        updatedAt: now,
      });

      let seq = 1;
      for (const [metricId, value] of Object.entries(parsedBenchmarks)) {
        const station = OUTDOOR_STATION_MAP.get(metricId as OutdoorMetricId);
        if (!station || typeof value !== 'number' || !Number.isFinite(value)) continue;
        await tx.insert(metricObservations).values({
          id: generateId('obs'),
          userId,
          metricId: station.id,
          value,
          unit: station.unit,
          measuredAt: now,
          recordedAt: now,
          sequence: seq++,
          method: 'manual',
          ageAtMeasurement: entry.age,
          bodyWeightKg: entry.bodyweightKg,
          cleared: false,
          localDate,
          entryKind: 'test',
          source: 'waitlist_preseed',
        });
      }

      await tx
        .update(waitlistEntries)
        .set({ inviteUsedAt: now, updatedAt: now })
        .where(eq(waitlistEntries.id, entry.id));

      await tx.insert(sessions).values({
        id: sessionId,
        userId,
        refreshTokenHash: hashToken(refreshToken),
        deviceLabel: 'web',
        expiresAt: getRefreshExpiryIso(),
        createdAt: now,
      });

      return userRow;
    });

    const isSecure =
      process.env.NODE_ENV === 'production' ||
      process.env.VERCEL === '1' ||
      request.url.startsWith('https://');
    const secureFlag = isSecure ? '; Secure' : '';

    const response = NextResponse.json(
      { ok: true, user: serializeUser(createdUser) },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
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
    if (err instanceof Error && err.message === 'INVITE_ALREADY_USED') {
      return NextResponse.json(
        { error: 'This invite link has already been redeemed.' },
        { status: 409 },
      );
    }
    console.error('[api/auth/redeem-invite POST]', err);
    return NextResponse.json({ error: 'Unable to activate account right now.' }, { status: 500 });
  }
}
