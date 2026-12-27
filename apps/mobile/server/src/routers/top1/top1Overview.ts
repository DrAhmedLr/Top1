import { TRPCError } from '@trpc/server';
import {
  accessibilityTiers,
  activeMetrics,
  bloodMetricIds,
  buildBodyPhysiologyReport,
  challengeProgress,
  COMPETITIVE_CHALLENGE_METRICS,
  currentAdaptivePlans,
  datedProgram,
  evaluate,
  evaluateWearableReadiness,
  metricCalibration,
  metrics,
  overallPerformance,
  performanceAreas,
  pillars,
  scoringEligibility,
  selectNextSessionDecision,
  type MeasurementDetails,
  type PerformanceArea,
} from '@top1/engine';
import {
  buildSvgMuscleMapFromPhysiology,
  classifyMetricEvidence,
  evaluateBiomarkerZone,
  PERFORMANCE_AREA_META,
  PILLAR_META,
  topPercentToBadge,
} from '@top1/shared';
import type { AppDatabase } from '../../db/index.js';
import { metricObservations } from '../../db/schema.js';
import { generateId } from '../../lib/auth.js';
import {
  loadUserTop1Context,
  nextObservationSequence,
  syncUserTop1Standings,
  type UserRow,
} from '../../lib/top1Context.js';

export async function getTop1Overview(db: AppDatabase, user: UserRow) {
  const t1 = await loadUserTop1Context(db, user);
  const overall = overallPerformance(t1.values, t1.details, t1.profile);
  const scientific = evaluate(t1.values, t1.profile, t1.details);
  const physiology = buildBodyPhysiologyReport({
    dossier: t1.dossier,
    trainingEvents: t1.trainingEvents,
    upcomingGoalMetricsWithin36h: t1.upcomingGoalMetricsWithin36h,
    wearableHistory: t1.wearableHistory,
    customExercises: t1.customExercises,
  });
  const wearable = evaluateWearableReadiness(t1.wearableHistory, t1.today);
  const plans = currentAdaptivePlans(t1.trainingEvents);
  const activePlan = plans[0] ?? null;
  const cal = activePlan?.config.guidedVersion === 1 ? datedProgram(activePlan) : undefined;
  const nextSession = cal?.weeks
    .flatMap((w) => w.sessions)
    .find((s) => s.date >= t1.today);
  const coachDecision = activePlan
    ? selectNextSessionDecision(t1.dossier, {
        plan: activePlan,
        targetDay: nextSession?.date ?? t1.today,
        calendar: cal,
        allPlans: plans,
      })
    : null;

  const badge = topPercentToBadge(overall.overall?.percent ?? null);
  const svgMuscles = buildSvgMuscleMapFromPhysiology(physiology.muscles);
  const activeDuelsCount = 0;

  const candidateMetricIds = Array.from(
    new Set([
      ...(activePlan ? [activePlan.config.metric] : []),
      ...(t1.workspace.context.pinnedMetrics ?? []),
      ...Object.keys(t1.values).filter((id) => COMPETITIVE_CHALLENGE_METRICS.has(id)),
    ])
  );
  let retestPrompt: {
    metricId: string;
    metricName: string;
    unit: string;
    lastValue: number;
    lastDate: string;
    daysSince: number;
    protocol: string;
    due: boolean;
    derivation: MeasurementDetails['derivation'] | null;
    bodyWeightKg: number;
  } | null = null;
  for (const metricId of candidateMetricIds) {
    const mDef = metrics.find((m) => m.id === metricId);
    const val = t1.values[metricId];
    if (!mDef || typeof val !== 'number') continue;
    const obsList = t1.observations
      .filter((o) => o.metricId === metricId && !o.cleared && o.value !== null)
      .sort((a, b) => (b.measuredAt || '').localeCompare(a.measuredAt || ''));
    const latestObs = obsList[0];
    const lastDate = latestObs?.measuredAt?.slice(0, 10) || t1.today;
    const diffMs = Date.parse(`${t1.today}T12:00:00Z`) - Date.parse(`${lastDate}T12:00:00Z`);
    const daysSince = Number.isFinite(diffMs) ? Math.max(0, Math.round(diffMs / 86400000)) : 0;
    const cand = {
      metricId: mDef.id,
      metricName: mDef.name,
      unit: mDef.unit,
      lastValue: val,
      lastDate,
      daysSince,
      protocol: mDef.protocol || 'Repeat under the same form, bodyweight, and rest conditions.',
      due: daysSince >= 14,
      derivation: t1.details[metricId]?.derivation ?? null,
      bodyWeightKg: t1.details[metricId]?.derivation?.bodyWeightKg ?? t1.profile.weight ?? user.bodyweightKg,
    };
    if (!retestPrompt || (cand.due && !retestPrompt.due) || (cand.due === retestPrompt.due && cand.daysSince > retestPrompt.daysSince)) {
      retestPrompt = cand;
    }
  }

  return {
    today: t1.today,
    isYouthProfile: t1.isYouthProfile,
    cohortEligibilityNote: t1.cohortEligibilityNote,
    savedEquipment: t1.workspace.context.equipment ?? ['barbell', 'dumbbells', 'pullup_bar', 'machines', 'outdoor'],
    activeDuelsCount,
    retestPrompt,
    coverageSummary: {
      measuredAxes: overall.areas.filter((a) => a.tests.length > 0).map((a) => a.area),
      coverageCount: overall.coverage,
      totalAxes: 4,
      isProvisional: overall.coverage < 4,
    },
    badge,
    overall,
    areas: overall.areas.map((a) => ({
      ...a,
      meta: PERFORMANCE_AREA_META[a.area],
      badge: topPercentToBadge(a.points !== null ? 100 * 10 ** -a.points : null),
    })),
    scientific: {
      ready: scientific.ready,
      readinessReason: scientific.readinessReason,
      modelScore: Number(scientific.modelScore.toFixed(1)),
      completeness: Number(scientific.completeness.toFixed(1)),
      coverageTier: scientific.coverageTier,
      scoredCount: scientific.scoredCount,
      pillars: pillars.map((p) => {
        const zVal = scientific.domains[p.id];
        return {
          id: p.id,
          name: p.name,
          weight: p.weight,
          meta: PILLAR_META[p.id],
          score: zVal !== undefined ? Number((50 + 15 * zVal).toFixed(1)) : null,
        };
      }),
      bottlenecks: scientific.bottlenecks.slice(0, 3).map((b) => ({
        metricId: b.metric.id,
        name: b.metric.name,
        modelScore: Number(b.modelScore.toFixed(1)),
        defect: Number(b.defect.toFixed(2)),
      })),
      strengths: scientific.strengths.map((s) => ({
        metricId: s.metric.id,
        name: s.metric.name,
        modelScore: Number(s.modelScore.toFixed(1)),
      })),
    },
    physiology: {
      systemicReadiness: physiology.systemicReadiness,
      overallBodyTier: physiology.overallBodyTier,
      recommendedTargets: physiology.recommendedTargets,
      protectedMuscles: physiology.protectedMuscles,
      structuralBalance: physiology.structuralBalance,
      svgMuscles,
    },
    wearable,
    coachDecision,
    activePlanCount: plans.length,
  };
}

export async function listTop1Metrics(
  db: AppDatabase,
  user: UserRow,
  input?: {
    pillar: 'all' | 'blood' | 'bodymarkers' | 'strength' | 'recovery';
    area: 'all' | 'push' | 'pull' | 'lower' | 'running';
    tier: 'all' | 'tier1_everyday' | 'tier2_standard' | 'tier3_precision';
    includeArchived: boolean;
    query?: string;
  }
) {
  const t1 = await loadUserTop1Context(db, user);
  const q = input?.query?.trim().toLowerCase() ?? '';
  const bloodSet = new Set<string>(bloodMetricIds);
  const areaSet =
    input?.area && input.area !== 'all'
      ? new Set<string>(performanceAreas[input.area as PerformanceArea])
      : null;
  const pool = input?.includeArchived ? metrics : activeMetrics;

  const items = pool
    .filter((m) => {
      if (areaSet && !areaSet.has(m.id)) return false;
      if (input?.pillar === 'blood') {
        if (!bloodSet.has(m.id)) return false;
      } else if (input?.pillar && input.pillar !== 'all' && m.pillar !== input.pillar) {
        return false;
      }
      if (input?.tier && input.tier !== 'all' && m.tier !== input.tier) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .map((m) => {
      const currentValue = t1.values[m.id];
      const detail = t1.details[m.id];
      const elig = scoringEligibility(m, t1.profile, t1.details);
      const prog = COMPETITIVE_CHALLENGE_METRICS.has(m.id)
        ? challengeProgress(m.id, currentValue, t1.profile)
        : null;
      const historyCount = t1.observations.filter(
        (o) => o.metricId === m.id && !o.cleared && o.value !== null
      ).length;

      return {
        id: m.id,
        name: m.name,
        pillar: m.pillar,
        tier: m.tier,
        unit: m.unit,
        target: m.target,
        polarity: m.polarity,
        min: m.min,
        max: m.max,
        archived: Boolean(m.archived),
        isBlood: bloodSet.has(m.id),
        isCompetitive: COMPETITIVE_CHALLENGE_METRICS.has(m.id),
        currentValue: currentValue ?? null,
        measuredAt: detail?.measuredAt ?? null,
        method: detail?.method ?? null,
        exerciseMode: detail?.exerciseMode ?? null,
        derivation: detail?.derivation ?? null,
        bodyWeightKg: t1.profile.weight ?? user.bodyweightKg,
        eligibility: elig,
        progress: prog,
        badge: topPercentToBadge(prog?.modelTopPercent ?? null),
        evidence: classifyMetricEvidence(m),
        clinicalZone: evaluateBiomarkerZone(m.id, currentValue),
        calibration: metricCalibration(m),
        historyCount,
        proofData: m.proofData,
        protocol: m.protocol,
      };
    });

  return {
    pillars,
    accessibilityTiers,
    totalActive: activeMetrics.length,
    totalArchived: metrics.length - activeMetrics.length,
    totalBlood: bloodSet.size,
    items,
  };
}

export async function getTop1MetricHistory(db: AppDatabase, user: UserRow, metricId: string) {
  const t1 = await loadUserTop1Context(db, user);
  const metric = metrics.find((m) => m.id === metricId);
  if (!metric) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Metric not found' });
  }
  const rows = t1.observations
    .filter((o) => o.metricId === metricId && !o.cleared && o.value !== null)
    .reverse()
    .map((o) => ({
      ...o,
      derivation: o.derivation ?? null,
      bodyWeightKg: o.derivation?.bodyWeightKg ?? t1.profile.weight ?? user.bodyweightKg,
    }));
  return { metric, history: rows };
}

export async function clearTop1Observation(db: AppDatabase, user: UserRow, metricId: string) {
  const metric = metrics.find((m) => m.id === metricId);
  if (!metric) throw new TRPCError({ code: 'NOT_FOUND', message: 'Metric not found' });
  const seq = await nextObservationSequence(db, user.id);
  const now = new Date().toISOString();
  await db.insert(metricObservations).values({
    id: generateId('obs'),
    userId: user.id,
    metricId: metric.id,
    value: null,
    unit: metric.unit,
    measuredAt: now,
    recordedAt: now,
    sequence: seq,
    method: 'manual',
    cleared: true,
    source: 'mobile',
  });
  await syncUserTop1Standings(db, user);
  return { cleared: true, metricId: metric.id };
}
