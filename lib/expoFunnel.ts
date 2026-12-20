import { getMobileDb } from '@/lib/mobileDb';
import { queryExpoFunnelAndCron } from '@/apps/mobile/server/src/lib/webQueries';

const STEPS = [
  'landing_view',
  'first_result_shown',
  'signup_completed',
  'workout_started',
  'workout_completed',
  'second_workout_7d',
  'comparable_retest_14d',
] as const;

type StepName = (typeof STEPS)[number];

export interface ExpoFunnelSummary {
  days: number;
  sinceIso: string;
  totalEvents: number;
  uniqueVisitors: number;
  newVisitors: number;
  returningVisitors: number;
  stepCounts: Record<StepName, number>;
  stepUniqueAnon: Record<StepName, number>;
  rates: {
    resultRate: number | null;
    signupRate: number | null;
    resultToWorkout1Rate: number | null;
    d7SecondWorkoutRate: number | null;
    d14RetestRate: number | null;
  };
  recentCronRuns: Array<{
    id: string;
    jobName: string;
    status: string;
    summaryJson: string;
    ranAt: string;
  }>;
}

export async function loadExpoFunnelSummary(days: number): Promise<ExpoFunnelSummary> {
  const windowDays = days === 7 ? 7 : days === 90 ? 90 : 30;
  const sinceIso = new Date(Date.now() - windowDays * 86_400_000).toISOString();
  const db = await getMobileDb();
  const { events, cronRuns } = await queryExpoFunnelAndCron(db, sinceIso);

  const stepCounts = Object.fromEntries(STEPS.map((s) => [s, 0])) as Record<StepName, number>;
  const stepAnonSets = Object.fromEntries(STEPS.map((s) => [s, new Set<string>()])) as Record<
    StepName,
    Set<string>
  >;
  const allAnon = new Set<string>();
  const newAnon = new Set<string>();
  const returningAnon = new Set<string>();

  for (const ev of events) {
    allAnon.add(ev.anonId);
    if (ev.isReturning) returningAnon.add(ev.anonId);
    else newAnon.add(ev.anonId);
    if ((STEPS as readonly string[]).includes(ev.step)) {
      const key = ev.step as StepName;
      stepCounts[key] += 1;
      stepAnonSets[key].add(ev.anonId);
    }
  }

  const stepUniqueAnon = Object.fromEntries(
    STEPS.map((s) => [s, stepAnonSets[s].size])
  ) as Record<StepName, number>;

  const ratio = (num: number, den: number): number | null =>
    den > 0 ? Number(((num / den) * 100).toFixed(1)) : null;

  return {
    days: windowDays,
    sinceIso,
    totalEvents: events.length,
    uniqueVisitors: allAnon.size,
    newVisitors: newAnon.size,
    returningVisitors: returningAnon.size,
    stepCounts,
    stepUniqueAnon,
    rates: {
      resultRate: ratio(stepUniqueAnon.first_result_shown, stepUniqueAnon.landing_view),
      signupRate: ratio(stepUniqueAnon.signup_completed, stepUniqueAnon.first_result_shown),
      resultToWorkout1Rate: ratio(
        stepUniqueAnon.workout_completed,
        stepUniqueAnon.first_result_shown
      ),
      d7SecondWorkoutRate: ratio(
        stepUniqueAnon.second_workout_7d,
        stepUniqueAnon.workout_completed
      ),
      d14RetestRate: ratio(
        stepUniqueAnon.comparable_retest_14d,
        stepUniqueAnon.first_result_shown
      ),
    },
    recentCronRuns: cronRuns.map((r) => ({
      id: r.id,
      jobName: r.jobName,
      status: r.status,
      summaryJson: r.detailsJson,
      ranAt: r.ranAt,
    })),
  };
}
