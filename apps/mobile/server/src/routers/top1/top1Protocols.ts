import { TRPCError } from '@trpc/server';
import {
  activeMetrics,
  addDays,
  buildProgram,
  calculationReport,
  challengeProgress,
  COMPETITIVE_CHALLENGE_METRICS,
  doseKey,
  evaluate,
  EVIDENCE_REGISTER,
  getPairwiseCorrelation,
  performanceGamePercent,
  recordedCoverage,
  scenarioResult,
  simulate,
  vo2CohortComparison,
  type AdaptiveConfig,
  type PersonalWorkspace,
} from '@top1/engine';
import { classifyMetricEvidence, topPercentToBadge } from '@top1/shared';
import type { AppDatabase } from '../../db/index.js';
import { personalWorkspaces } from '../../db/schema.js';
import { loadUserTop1Context, type UserRow } from '../../lib/top1Context.js';

export async function getScientificAudit(db: AppDatabase, user: UserRow) {
  const t1 = await loadUserTop1Context(db, user);
  const report = calculationReport({
    values: t1.values,
    demographics: t1.profile,
    measurementDetails: t1.details,
  });
  const vo2Cohort = vo2CohortComparison(t1.values, t1.profile, t1.details);
  const coveragePct = Number(recordedCoverage(report.coverage.recorded).toFixed(1));

  const correlationPairs: Array<[string, string, string]> = [
    ['apob', 'lpa', 'Atherogenic lipoprotein stack (ApoB × Lp(a))'],
    ['hrv', 'rhr', 'Autonomic recovery balance (HRV RMSSD × RHR)'],
    ['vo2_max', 'zone2_power', 'Aerobic engine ceiling vs metabolic base'],
    ['deadlift_1rm', 'squat_1rm', 'Lower-body posterior vs quad force balance'],
  ];
  const correlations = correlationPairs.map(([a, b, label]) => ({
    metricA: a,
    metricB: b,
    label,
    r: getPairwiseCorrelation(a, b),
    valueA: t1.values[a] ?? null,
    valueB: t1.values[b] ?? null,
  }));

  const priorityIds = ['vo2_max', 'apob', 'hba1c', 'grip_strength', 'cmj', 'run_5k', 'pullups', 'squat_1rm', 'hrv'];
  const recommendedNextTests = priorityIds
    .filter((id) => t1.values[id] === undefined)
    .slice(0, 4)
    .map((id) => {
      const m = activeMetrics.find((x) => x.id === id)!;
      return {
        id: m.id,
        name: m.name,
        pillar: m.pillar,
        unit: m.unit,
        evidence: classifyMetricEvidence(m),
        why: m.proofData.study,
      };
    });

  return {
    report,
    coveragePct,
    vo2Cohort,
    evidenceRegister: EVIDENCE_REGISTER,
    correlations,
    recommendedNextTests,
  };
}

export async function previewGoalProbability(
  db: AppDatabase,
  user: UserRow,
  input: {
    metricId: string;
    goalUnit: 'metric' | 'kg';
    baseline: number;
    target: number;
    weeks: number;
    daysPerWeek: number;
    minutesPerSession: number;
  }
) {
  const metric = activeMetrics.find((m) => m.id === input.metricId);
  if (!metric) {
    return { available: false as const, probability: null, low: null, high: null, sessions: 0, required: 0 };
  }
  const t1 = await loadUserTop1Context(db, user);
  const deadline = addDays(t1.today, input.weeks * 7);
  const defaultGain = input.goalUnit === 'kg' ? 2.5 : metric.unit === 's' || metric.unit === 'min' ? 4 : 2;
  const isSeconds = metric.unit === 's' || metric.unit === 'min';
  const safeDays = Math.min(3, Math.max(1, input.daysPerWeek)) as 1 | 2 | 3;
  const baseDose = {
    sets: 4,
    amount: isSeconds
      ? Math.max(15, Math.min(180, Math.round(input.baseline * 0.7)))
      : input.goalUnit === 'kg'
        ? 5
        : Math.max(5, Math.min(25, Math.round(input.baseline * 0.55))),
    mode: (isSeconds ? 'seconds' : 'reps') as 'reps' | 'seconds',
    loadKg: input.goalUnit === 'kg' ? Math.max(20, Math.round(input.baseline * 0.75)) : 0,
  };
  const cfg: AdaptiveConfig = {
    metric: metric.id,
    goalUnit: input.goalUnit,
    baseline: input.baseline,
    target: input.target,
    deadline,
    createdAt: new Date().toISOString(),
    days: safeDays,
    minutes: input.minutesPerSession,
    exercise: metric.name,
    dose: baseDose,
    routineId: `sim_${metric.id}`,
    guidedVersion: 1,
    scheduleStart: t1.today,
    exerciseLabels: [metric.name, metric.name, metric.name],
  };
  let prog;
  try {
    prog = buildProgram(cfg, 'UTC');
  } catch {
    return { available: false as const, probability: null, low: null, high: null, sessions: 0, required: 0 };
  }
  const fakePlan = {
    event: {
      id: 'sim',
      entityId: 'sim',
      sequence: 1,
      revision: 1,
      kind: 'program' as const,
      source: 'personal' as const,
      deleted: false,
      data: prog,
      recordedAt: new Date().toISOString(),
    },
    config: {
      ...cfg,
      scenario: {
        response: 70,
        attendance: 85,
        gain: defaultGain,
        dose: doseKey(cfg, baseDose),
      },
    },
    prescription: { ...baseDose, reason: 'progression' as const },
    sessions: [],
    calendarRevisions: [],
  };
  const sc = scenarioResult(fakePlan as unknown as Parameters<typeof scenarioResult>[0], input.baseline, t1.today);
  if (!sc) {
    return { available: false as const, probability: null, low: null, high: null, sessions: 0, required: 0 };
  }
  return {
    available: true as const,
    probability: sc.p,
    low: sc.low,
    high: sc.high,
    sessions: sc.sessions,
    required: sc.required,
    deadline,
  };
}

export async function simulateTop1Scenario(
  db: AppDatabase,
  user: UserRow,
  input: {
    targetScore: number;
    strategy: 'Easiest first' | 'Cardio focus' | 'Strength focus' | 'Balanced';
  }
) {
  const t1 = await loadUserTop1Context(db, user);
  const current = evaluate(t1.values, t1.profile, t1.details);
  const sim = simulate(
    t1.values,
    t1.profile,
    input.targetScore,
    input.strategy,
    t1.details,
    { allowPartial: true }
  );
  return {
    currentScore: Number(current.modelScore.toFixed(1)),
    targetScore: input.targetScore,
    strategy: input.strategy,
    steps: sim.steps,
    ceiling: sim.ceiling !== null ? Number(sim.ceiling.toFixed(1)) : null,
    reason: sim.reason,
    points: sim.points.map((p) => ({
      step: p.step,
      modelScore: Number(p.modelScore.toFixed(1)),
      target: p.target,
    })),
    metricTargets: sim.selected.map((s) => ({
      metricId: s.metric.id,
      name: s.metric.name,
      unit: s.metric.unit,
      currentValue: s.value,
      targetValue: Number((sim.targets[s.metric.id] ?? s.value).toFixed(2)),
    })),
  };
}

export function exploreTop1Rank(input: {
  metricId: string;
  value: number;
  age: number;
  sex: 'male' | 'female';
  weightKg: number;
}) {
  const metric = activeMetrics.find((m) => m.id === input.metricId);
  if (!metric || !COMPETITIVE_CHALLENGE_METRICS.has(input.metricId)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Not a competitive TOP1% metric' });
  }
  const profile = { age: input.age, sex: input.sex, weight: input.weightKg };
  const percent = performanceGamePercent(input.metricId, input.value, profile);
  const prog = challengeProgress(input.metricId, input.value, profile);
  const badge = topPercentToBadge(percent);
  return {
    metricId: metric.id,
    metricName: metric.name,
    unit: metric.unit,
    value: input.value,
    percent: percent !== null ? Number(percent.toFixed(2)) : null,
    tier: prog?.tier ?? 'Unranked',
    next: prog?.next ?? null,
    badge,
  };
}

export async function updateTop1Workspace(
  db: AppDatabase,
  user: UserRow,
  input: {
    experience?: 'new' | 'under_year' | 'one_to_three' | 'over_three';
    days?: number;
    minutes?: number;
    equipment?: Array<'none' | 'pullup_bar' | 'dumbbells' | 'barbell' | 'machines' | 'outdoor'>;
    limitations?: string;
    style?: 'direct' | 'supportive' | 'minimal';
    pinnedMetrics?: string[];
  }
) {
  const t1 = await loadUserTop1Context(db, user);
  const nextWs: PersonalWorkspace = {
    ...t1.workspace,
    context: {
      ...t1.workspace.context,
      experience: input.experience ?? t1.workspace.context.experience,
      days: input.days ?? t1.workspace.context.days,
      minutes: input.minutes ?? t1.workspace.context.minutes,
      equipment: input.equipment ?? t1.workspace.context.equipment,
      limitations: input.limitations ?? t1.workspace.context.limitations,
      pinnedMetrics: input.pinnedMetrics ?? t1.workspace.context.pinnedMetrics,
      preferences: {
        ...t1.workspace.context.preferences,
        style: input.style ?? t1.workspace.context.preferences?.style,
      },
    },
  };

  const now = new Date().toISOString();
  await db
    .insert(personalWorkspaces)
    .values({
      userId: user.id,
      workspaceJson: JSON.stringify(nextWs),
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: personalWorkspaces.userId,
      set: { workspaceJson: JSON.stringify(nextWs), updatedAt: now },
    });

  return nextWs;
}
