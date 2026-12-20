import type { ExpoFunnelSummary } from '@/lib/expoFunnel';
import s from './page.module.css';

const STEP_LABELS: Array<{ key: keyof ExpoFunnelSummary['stepUniqueAnon']; label: string }> = [
  { key: 'landing_view', label: 'Landing view' },
  { key: 'first_result_shown', label: 'First challenge result shown' },
  { key: 'signup_completed', label: 'Signup completed' },
  { key: 'workout_started', label: 'Workout started' },
  { key: 'workout_completed', label: 'Workout completed' },
  { key: 'second_workout_7d', label: '2nd workout (D7 retention)' },
  { key: 'comparable_retest_14d', label: 'Comparable retest (D14)' },
];

function fmtPct(v: number | null): string {
  return v === null ? '—' : `${v.toFixed(1)}%`;
}

export default function ExpoFunnelPanel({ summary }: { summary: ExpoFunnelSummary | null }) {
  if (!summary) {
    return (
      <section className={s.panel} role="alert">
        <h2>Expo funnel unavailable</h2>
        <p>Could not read the main Expo app libSQL database for funnel and cron records.</p>
      </section>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <section className={s.panel}>
        <p style={{ fontSize: '0.82rem', opacity: 0.78, marginBottom: '0.75rem' }}>
          Data source: <strong>Main Expo App (libSQL)</strong> — strictly separated from legacy{' '}
          <code>/classic</code> Supabase reports. Includes only consenting anonymous sessions.
        </p>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div style={{ padding: '0.9rem', borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
            <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>D7 2-workout retention</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {fmtPct(summary.rates.d7SecondWorkoutRate)}
            </div>
          </div>
          <div style={{ padding: '0.9rem', borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
            <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>Result → Workout 1</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {fmtPct(summary.rates.resultToWorkout1Rate)}
            </div>
          </div>
          <div style={{ padding: '0.9rem', borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
            <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>D14 comparable retest</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {fmtPct(summary.rates.d14RetestRate)}
            </div>
          </div>
          <div style={{ padding: '0.9rem', borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
            <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>New / Returning anon IDs</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>
              {summary.newVisitors} / {summary.returningVisitors}
            </div>
          </div>
        </div>
      </section>

      <section className={s.panel}>
        <h2 style={{ marginBottom: '0.75rem' }}>
          Funnel steps (last {summary.days} days · {summary.uniqueVisitors} consenting anon IDs)
        </h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
                <th style={{ padding: '0.5rem 0.4rem' }}>Step</th>
                <th style={{ padding: '0.5rem 0.4rem' }}>Unique anon IDs</th>
                <th style={{ padding: '0.5rem 0.4rem' }}>Total events</th>
              </tr>
            </thead>
            <tbody>
              {STEP_LABELS.map((step) => (
                <tr key={step.key} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <td style={{ padding: '0.55rem 0.4rem' }}>{step.label}</td>
                  <td style={{ padding: '0.55rem 0.4rem', fontWeight: 700 }}>
                    {summary.stepUniqueAnon[step.key]}
                  </td>
                  <td style={{ padding: '0.55rem 0.4rem', opacity: 0.8 }}>
                    {summary.stepCounts[step.key]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={s.panel}>
        <h2 style={{ marginBottom: '0.75rem' }}>Recent cron job runs</h2>
        {summary.recentCronRuns.length === 0 ? (
          <p style={{ opacity: 0.75 }}>No cron runs logged in libSQL yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
                  <th style={{ padding: '0.45rem 0.4rem' }}>Ran at</th>
                  <th style={{ padding: '0.45rem 0.4rem' }}>Job</th>
                  <th style={{ padding: '0.45rem 0.4rem' }}>Status</th>
                  <th style={{ padding: '0.45rem 0.4rem' }}>Summary</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentCronRuns.map((run) => (
                  <tr key={run.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <td style={{ padding: '0.45rem 0.4rem', whiteSpace: 'nowrap' }}>
                      {run.ranAt.slice(0, 19).replace('T', ' ')}Z
                    </td>
                    <td style={{ padding: '0.45rem 0.4rem' }}>{run.jobName}</td>
                    <td style={{ padding: '0.45rem 0.4rem', fontWeight: 700 }}>{run.status}</td>
                    <td style={{ padding: '0.45rem 0.4rem', opacity: 0.8, maxWidth: 360 }}>
                      <code>{run.summaryJson.slice(0, 140)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
