import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { queryPublicDuelByCode } from '@/apps/mobile/server/src/lib/webQueries';
import { getMobileDb } from '@/lib/mobileDb';
import { metrics } from '@/lib/registry';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = {
  title: 'Private Improvement Duel · TOP1%',
  robots: { index: false, follow: false },
};

export default async function PrivateDuelPage({ params }: Props) {
  const { code } = await params;
  if (!code || code.length < 4) notFound();

  const db = await getMobileDb();
  const data = await queryPublicDuelByCode(db, code);
  if (!data) notFound();
  const { duel, shared, creatorName } = data;
  const metric = metrics.find((m) => m.id === duel.metricId);
  const delta = Number((duel.creatorCurrentValue - duel.creatorBaselineValue).toFixed(2));
  const sign = delta > 0 ? '+' : '';
  const hasChallenger = Boolean(duel.challengerUserId);
  const challengerHasDelta =
    duel.challengerBaselineValue !== null && duel.challengerCurrentValue !== null;
  const challengerDelta = challengerHasDelta
    ? Number((duel.challengerCurrentValue! - duel.challengerBaselineValue!).toFixed(2))
    : 0;
  const challengerSign = challengerDelta > 0 ? '+' : '';

  return (
    <main className="share-page">
      <div className="share-heading">
        <Link href="/" className="brand">TOP1%</Link>
        <span className="soft-tag">Private Duel · {duel.code}</span>
      </div>

      <section className="share-passport">
        <span className="eyebrow">IMPROVEMENT OVER YOUR OWN START</span>
        <h1>{duel.title}</h1>
        <p>Challenge: {metric?.name ?? duel.metricId}</p>
        <p>
          Invited by: {shared.showName ? creatorName ?? 'TOP1% Athlete' : 'Private Challenger'}
        </p>

        {shared.showBaseline ? (
          <div className="share-rank">
            Start: {duel.creatorBaselineValue} {duel.unit}
          </div>
        ) : null}

        {shared.showDelta ? (
          <p>
            Current progress: {sign}
            {delta} {duel.unit} since baseline
          </p>
        ) : null}

        {hasChallenger ? (
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.12)' }}>
            <p>
              Challenger: {shared.showName ? duel.challengerDisplayName ?? 'Challenger' : 'Challenger'}
            </p>
            {shared.showBaseline && duel.challengerBaselineValue !== null ? (
              <div className="share-rank">
                Start: {duel.challengerBaselineValue} {duel.unit}
              </div>
            ) : null}
            {shared.showDelta && challengerHasDelta ? (
              <p>
                Current progress: {challengerSign}
                {challengerDelta} {duel.unit} since baseline
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <p className="share-disclosure">
        This private duel link shows only what the creator chose to share and never exposes
        training notes, bodyweight, or private workout logs. The creator can revoke it anytime.
      </p>

      <Link href={`/start/check?duel=${encodeURIComponent(duel.code)}`} className="primary-button">
        Test Your Baseline &amp; Join →
      </Link>
      <div className="share-privacy-link">
        <Link href="/privacy">Data &amp; privacy</Link>
      </div>
    </main>
  );
}
