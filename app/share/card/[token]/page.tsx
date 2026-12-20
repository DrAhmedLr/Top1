import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { queryPublicAthleteCardByToken } from '@/apps/mobile/server/src/lib/webQueries';
import { getMobileDb } from '@/lib/mobileDb';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Props = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
  title: 'Athlete Card · TOP1%',
  robots: { index: false, follow: false },
};

export default async function PublicAthleteCardPage({ params }: Props) {
  const { token } = await params;
  if (!token || token.length < 8) notFound();

  const db = await getMobileDb();
  const data = await queryPublicAthleteCardByToken(db, token);
  if (!data) notFound();
  const { user, fields, overall, measuredAxes } = data;

  return (
    <main className="share-page">
      <div className="share-heading">
        <Link href="/" className="brand">TOP1%</Link>
        <span className="soft-tag">Revocable Athlete Card</span>
      </div>

      <section className="share-passport">
        <span className="eyebrow">SHARED BY CHOICE</span>
        <h1>{user.displayName}</h1>
        <p>@{user.username}</p>

        {fields.showStanding ? (
          <div className="share-rank">
            {overall.overall
              ? `${user.overallTierLabel || overall.overall.tier}`
              : user.peakAverageRank !== 'Unranked'
                ? user.peakAverageRank
                : 'Getting Started'}
          </div>
        ) : null}

        {fields.showCoverage ? (
          <p>
            Coverage: {measuredAxes.length} of 4 challenge axes measured
            {measuredAxes.length > 0 ? ` (${measuredAxes.join(', ')})` : ''}
            {measuredAxes.length < 4 ? ' · Provisional game standing' : ''}
          </p>
        ) : null}

        {fields.showStreak ? (
          <p>Current training streak: {user.streaks}d</p>
        ) : null}
      </section>

      <p className="share-disclosure">
        Private training notes, body weight, and raw logs are never included on shared cards.
        The owner can revoke this link at any time from Profile settings.
      </p>

      <Link href="/start/check" className="primary-button">
        Find Your Own Next Tier →
      </Link>
      <div className="share-privacy-link">
        <Link href="/privacy">Data &amp; privacy</Link>
      </div>
    </main>
  );
}
