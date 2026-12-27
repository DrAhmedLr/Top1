import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { waitlistEntries } from '@/apps/mobile/server/src/db/schema';
import { generateOpaqueToken, hashToken } from '@/apps/mobile/server/src/lib/auth';
import {
  buildInviteUrl,
  isEmailDeliveryConfigured,
  sendWaitlistInviteEmail,
} from '@/apps/mobile/server/src/lib/email';
import { EVENT_CONFIG } from '@/lib/eventConfig';
import { normalizePhoneForWhatsApp } from '@/lib/eventScoring';
import { getMobileDb } from '@/lib/mobileDb';
import { getOperatorSession } from '@/lib/operatorAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  id: z.string().min(1).max(64),
  action: z.enum(['accept', 'waitlist', 'decline', 'regenerate_invite']),
});

function buildWhatsAppInviteUrl(phone: string, fullName: string, inviteUrl: string): string {
  const digits = normalizePhoneForWhatsApp(phone);
  if (!digits) return '';
  const firstName = fullName.trim().split(/\s+/)[0] || fullName.trim();
  const message =
    `Salam ${firstName}! You’re selected for TOP1 Challenge Edition 01 (Sunday, Jan 3 at 08:00, Ain Diab, Casablanca). ` +
    `Activate your athlete account and unlock the TOP1.Fit app with your personal single-use link: ${inviteUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export async function GET(request: Request) {
  const session = await getOperatorSession();
  if (session.state !== 'ready') {
    const status = session.state === 'denied' ? 403 : 401;
    return NextResponse.json({ error: 'Operator access required.' }, { status });
  }

  try {
    const db = await getMobileDb();
    const url = new URL(request.url);
    const filter = url.searchParams.get('status');
    const allRows = await db
      .select({
        id: waitlistEntries.id,
        fullName: waitlistEntries.fullName,
        email: waitlistEntries.email,
        phone: waitlistEntries.phone,
        city: waitlistEntries.city,
        instagram: waitlistEntries.instagram,
        discipline: waitlistEntries.discipline,
        experienceLevel: waitlistEntries.experienceLevel,
        sex: waitlistEntries.sex,
        age: waitlistEntries.age,
        bodyweightKg: waitlistEntries.bodyweightKg,
        benchmarksJson: waitlistEntries.benchmarksJson,
        estimatedTopPercent: waitlistEntries.estimatedTopPercent,
        estimatedTier: waitlistEntries.estimatedTier,
        filmingConsent: waitlistEntries.filmingConsent,
        canAttendSunday: waitlistEntries.canAttendSunday,
        notes: waitlistEntries.notes,
        status: waitlistEntries.status,
        inviteExpiresAt: waitlistEntries.inviteExpiresAt,
        inviteUsedAt: waitlistEntries.inviteUsedAt,
        acceptedAt: waitlistEntries.acceptedAt,
        createdAt: waitlistEntries.createdAt,
      })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.eventSlug, EVENT_CONFIG.slug))
      .orderBy(desc(waitlistEntries.createdAt));

    const counts = {
      total: allRows.length,
      pending: 0,
      accepted: 0,
      waitlisted: 0,
      declined: 0,
      redeemed: 0,
    };
    for (const row of allRows) {
      if (row.status === 'pending') counts.pending += 1;
      else if (row.status === 'accepted') counts.accepted += 1;
      else if (row.status === 'waitlisted') counts.waitlisted += 1;
      else if (row.status === 'declined') counts.declined += 1;
      if (row.inviteUsedAt) counts.redeemed += 1;
    }

    const filtered =
      filter && ['pending', 'accepted', 'waitlisted', 'declined'].includes(filter)
        ? allRows.filter((row) => row.status === filter)
        : allRows;

    return NextResponse.json(
      { cap: EVENT_CONFIG.cap, counts, entries: filtered },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    console.error('[api/admin/waitlist GET]', err);
    return NextResponse.json({ error: 'Unable to load waitlist.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getOperatorSession();
  if (session.state !== 'ready') {
    const status = session.state === 'denied' ? 403 : 401;
    return NextResponse.json({ error: 'Operator access required.' }, { status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid waitlist update payload.' }, { status: 400 });
  }

  try {
    const db = await getMobileDb();
    const [entry] = await db
      .select()
      .from(waitlistEntries)
      .where(
        and(
          eq(waitlistEntries.id, parsed.data.id),
          eq(waitlistEntries.eventSlug, EVENT_CONFIG.slug),
        ),
      )
      .limit(1);

    if (!entry) {
      return NextResponse.json({ error: 'Waitlist entry not found.' }, { status: 404 });
    }

    const now = new Date();
    const nowIso = now.toISOString();

    if (parsed.data.action === 'accept' || parsed.data.action === 'regenerate_invite') {
      if (entry.inviteUsedAt) {
        return NextResponse.json(
          { error: 'This athlete has already redeemed their invite.' },
          { status: 409 },
        );
      }

      const rawToken = generateOpaqueToken(32);
      const expiresAt = new Date(
        now.getTime() + EVENT_CONFIG.inviteExpiryDays * 24 * 60 * 60 * 1000,
      ).toISOString();

      await db
        .update(waitlistEntries)
        .set({
          status: 'accepted',
          inviteTokenHash: hashToken(rawToken),
          inviteExpiresAt: expiresAt,
          invitedByUserId: session.user.id,
          acceptedAt: entry.acceptedAt ?? nowIso,
          updatedAt: nowIso,
        })
        .where(eq(waitlistEntries.id, entry.id));

      const inviteUrl = buildInviteUrl(rawToken);
      const whatsappUrl = buildWhatsAppInviteUrl(entry.phone, entry.fullName, inviteUrl);
      let emailSent = false;

      if (isEmailDeliveryConfigured()) {
        try {
          await sendWaitlistInviteEmail({
            to: entry.email,
            fullName: entry.fullName,
            inviteUrl,
          });
          emailSent = true;
        } catch (emailErr) {
          console.error('[api/admin/waitlist] invite email failed', emailErr);
        }
      }

      return NextResponse.json(
        { ok: true, status: 'accepted', inviteUrl, whatsappUrl, emailSent },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }

    const nextStatus = parsed.data.action === 'waitlist' ? 'waitlisted' : 'declined';
    await db
      .update(waitlistEntries)
      .set({
        status: nextStatus,
        ...(entry.inviteUsedAt ? {} : { inviteTokenHash: null, inviteExpiresAt: null }),
        updatedAt: nowIso,
      })
      .where(eq(waitlistEntries.id, entry.id));

    return NextResponse.json(
      { ok: true, status: nextStatus },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    console.error('[api/admin/waitlist PATCH]', err);
    return NextResponse.json({ error: 'Unable to update waitlist entry.' }, { status: 500 });
  }
}
