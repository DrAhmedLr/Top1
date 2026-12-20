import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Classic View Retired · TOP1.Fit',
  description: 'TOP1.Fit has unified into a single streamlined app at /.',
  robots: { index: false, follow: false },
};

export default function ClassicSunsetPage() {
  return (
    <main className="privacy-page">
      <Link href="/" className="brand">TOP1%</Link>
      <span className="eyebrow">UNIFIED EXPERIENCE</span>
      <h1>Classic view has been retired.</h1>
      <section className="card">
        <h2>One streamlined loop: Test → Train → Retest → Advance</h2>
        <p>
          TOP1.Fit now lives in one focused app at <strong>/</strong> with three tabs —
          <strong> Today</strong>, <strong>Train</strong>, and <strong>Progress</strong> —
          plus settings. Historical <code>/share/&lt;username&gt;</code> snapshots remain
          separate and are never auto-merged by username.
        </p>
      </section>
      <Link href="/" className="primary-button">Open TOP1.Fit →</Link>
      <div className="share-privacy-link">
        <Link href="/privacy">Data &amp; privacy</Link>
      </div>
    </main>
  );
}
