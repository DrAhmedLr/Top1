import { eq, sql } from 'drizzle-orm';
import { waitlistEntries } from '@/apps/mobile/server/src/db/schema';
import EventPageClient from '@/components/event/EventPageClient';
import { EVENT_CONFIG } from '@/lib/eventConfig';
import { getMobileDb } from '@/lib/mobileDb';

export const dynamic = 'force-dynamic';

async function loadPublicCounts(): Promise<{ applicantCount: number; acceptedCount: number }> {
  try {
    const db = await getMobileDb();
    const [row] = await db
      .select({
        applicantCount: sql<number>`count(*)`,
        acceptedCount: sql<number>`sum(case when ${waitlistEntries.status} = 'accepted' then 1 else 0 end)`,
      })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.eventSlug, EVENT_CONFIG.slug));
    return {
      applicantCount: Number(row?.applicantCount ?? 0),
      acceptedCount: Number(row?.acceptedCount ?? 0),
    };
  } catch {
    return { applicantCount: 0, acceptedCount: 0 };
  }
}

export default async function Home() {
  const counts = await loadPublicCounts();
  return (
    <EventPageClient
      initialApplicantCount={counts.applicantCount}
      initialAcceptedCount={counts.acceptedCount}
    />
  );
}
