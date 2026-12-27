import { NextResponse } from 'next/server';
import { TRPCError } from '@trpc/server';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { waitlistEntries } from '@/apps/mobile/server/src/db/schema';
import { generateId } from '@/apps/mobile/server/src/lib/auth';
import { enforceRateLimit } from '@/apps/mobile/server/src/lib/rateLimit';
import { EVENT_CONFIG } from '@/lib/eventConfig';
import { scoreOutdoorApplication } from '@/lib/eventScoring';
import { getMobileDb } from '@/lib/mobileDb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const optionalMetric = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().finite().positive().max(2000).optional(),
);

const applySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(32),
  city: z.string().trim().min(2).max(80).default('Casablanca'),
  instagram: z.string().trim().max(80).optional().default(''),
  discipline: z.enum(['calisthenics', 'lifter', 'runner', 'hybrid']).default('hybrid'),
  experienceLevel: z
    .enum(['beginner', 'intermediate', 'advanced', 'competitive'])
    .default('intermediate'),
  sex: z.enum(['male', 'female']).default('male'),
  age: z.coerce.number().int().min(18).max(120),
  bodyweightKg: z.coerce.number().finite().min(30).max(250),
  benchmarks: z
    .object({
      pushups: optionalMetric,
      pullups: optionalMetric,
      dips: optionalMetric,
      dead_hang: optionalMetric,
      broad_jump: optionalMetric,
      sprint_400m: optionalMetric,
      run_5k: optionalMetric,
    })
    .optional()
    .default({}),
  canAttendSunday: z.literal(true),
  filmingConsent: z.literal(true),
  notes: z.string().trim().max(500).optional().default(''),
});

function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function GET() {
  try {
    const db = await getMobileDb();
    const [row] = await db
      .select({
        applicantCount: sql<number>`count(*)`,
        acceptedCount: sql<number>`sum(case when ${waitlistEntries.status} = 'accepted' then 1 else 0 end)`,
      })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.eventSlug, EVENT_CONFIG.slug));

    return NextResponse.json(
      {
        eventSlug: EVENT_CONFIG.slug,
        cap: EVENT_CONFIG.cap,
        applicantCount: Number(row?.applicantCount ?? 0),
        acceptedCount: Number(row?.acceptedCount ?? 0),
      },
      { headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60' } },
    );
  } catch (err) {
    console.error('[api/waitlist GET]', err);
    return NextResponse.json(
      { eventSlug: EVENT_CONFIG.slug, cap: EVENT_CONFIG.cap, applicantCount: 0, acceptedCount: 0 },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = applySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please review your application fields and confirm attendance and filming consent.' },
      { status: 400 },
    );
  }

  try {
    const db = await getMobileDb();
    await enforceRateLimit(db, {
      scope: 'waitlist.apply.ip',
      identifier: getClientIp(request),
      limit: 6,
      windowMs: 60 * 60 * 1000,
    });

    const emailLower = parsed.data.email.toLowerCase();
    const [existing] = await db
      .select({ id: waitlistEntries.id })
      .from(waitlistEntries)
      .where(
        and(
          eq(waitlistEntries.eventSlug, EVENT_CONFIG.slug),
          eq(waitlistEntries.email, emailLower),
        ),
      )
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { code: 'ALREADY_APPLIED', error: 'This email is already on the Edition 01 waitlist.' },
        { status: 409 },
      );
    }

    const score = scoreOutdoorApplication({
      sex: parsed.data.sex,
      age: parsed.data.age,
      bodyweightKg: parsed.data.bodyweightKg,
      benchmarks: parsed.data.benchmarks,
    });

    const now = new Date().toISOString();
    const id = generateId('wl');
    const cleanIg = parsed.data.instagram.replace(/^@+/, '').slice(0, 60);

    await db.insert(waitlistEntries).values({
      id,
      eventSlug: EVENT_CONFIG.slug,
      fullName: parsed.data.fullName,
      email: emailLower,
      phone: parsed.data.phone,
      city: parsed.data.city,
      instagram: cleanIg,
      discipline: parsed.data.discipline,
      experienceLevel: parsed.data.experienceLevel,
      sex: parsed.data.sex,
      age: parsed.data.age,
      bodyweightKg: Number(parsed.data.bodyweightKg.toFixed(1)),
      benchmarksJson: JSON.stringify(score.sanitizedBenchmarks),
      estimatedTopPercent: score.estimatedTopPercent,
      estimatedTier: score.estimatedTier,
      filmingConsent: parsed.data.filmingConsent,
      canAttendSunday: parsed.data.canAttendSunday,
      notes: parsed.data.notes,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });

    const [countRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.eventSlug, EVENT_CONFIG.slug));

    return NextResponse.json(
      {
        ok: true,
        id,
        applicantNumber: Number(countRow?.count ?? 1),
        estimatedTopPercent: score.estimatedTopPercent,
        estimatedTier: score.estimatedTier,
        stationsScored: score.stationsScored,
        status: 'pending',
      },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    if (err instanceof TRPCError && err.code === 'TOO_MANY_REQUESTS') {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    const msg = err instanceof Error ? err.message : '';
    if (/UNIQUE constraint/i.test(msg)) {
      return NextResponse.json(
        { code: 'ALREADY_APPLIED', error: 'This email is already on the Edition 01 waitlist.' },
        { status: 409 },
      );
    }
    console.error('[api/waitlist POST]', err);
    return NextResponse.json({ error: 'Unable to save your application right now.' }, { status: 500 });
  }
}
