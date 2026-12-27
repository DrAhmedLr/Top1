import {
  BENCHMARK_MUSCLE_WEIGHTS,
  RANKED_MUSCLE_GROUPS,
  topPercentToBadge,
  type BenchmarkMuscleMapping,
} from '@top1/shared/client';
import type { MuscleRankEntry } from '../components/rank/MuscleBodygraphSvg';
import { shortMetricName, type LocalePick } from './tierPresentation';

export { BENCHMARK_MUSCLE_WEIGHTS, type BenchmarkMuscleMapping };

export interface MuscleCheckInput {
  metricId: string;
  exerciseId?: string;
  topPercent: number;
}

export interface MuscleCallout {
  muscle: string;
  topPercent: number;
  exerciseName: string;
}

export interface CumulativeMuscleMapResult {
  muscles: Record<string, MuscleRankEntry>;
  bestMuscle: MuscleCallout | null;
  weakestMuscle: MuscleCallout | null;
  overallTopPercent: number | null;
  coveredCount: number;
}

/**
 * Computes a cumulative, persistent muscle map from ALL saved checks (+ optional active preview).
 * Every muscle retains its best earned % color even when switching to a different exercise.
 */
export function buildCumulativeMuscleMap(
  savedChecks: readonly MuscleCheckInput[],
  activePreview: MuscleCheckInput | null,
  l: LocalePick
): CumulativeMuscleMapResult {
  const bestByMuscle = new Map<
    string,
    { topPercent: number; metricId: string; exerciseId: string; count: number }
  >();

  const applyCheck = (chk: MuscleCheckInput) => {
    if (!Number.isFinite(chk.topPercent) || chk.topPercent <= 0) return;
    const mapping = BENCHMARK_MUSCLE_WEIGHTS[chk.metricId];
    if (!mapping) return;
    const allMuscles = [...mapping.primary, ...mapping.secondary];
    for (const m of allMuscles) {
      const prev = bestByMuscle.get(m);
      if (!prev) {
        bestByMuscle.set(m, {
          topPercent: chk.topPercent,
          metricId: chk.metricId,
          exerciseId: chk.exerciseId ?? chk.metricId,
          count: 1,
        });
      } else {
        bestByMuscle.set(m, {
          topPercent: Math.min(prev.topPercent, chk.topPercent),
          metricId: chk.topPercent < prev.topPercent ? chk.metricId : prev.metricId,
          exerciseId: chk.topPercent < prev.topPercent ? (chk.exerciseId ?? chk.metricId) : prev.exerciseId,
          count: prev.count + 1,
        });
      }
    }
  };

  for (const chk of savedChecks) {
    applyCheck(chk);
  }
  if (activePreview && !savedChecks.some((s) => s.metricId === activePreview.metricId)) {
    applyCheck(activePreview);
  }

  const muscles: Record<string, MuscleRankEntry> = {};
  let bestMuscle: MuscleCallout | null = null;
  let weakestMuscle: MuscleCallout | null = null;

  for (const m of RANKED_MUSCLE_GROUPS) {
    const entry = bestByMuscle.get(m);
    if (entry) {
      const badge = topPercentToBadge(entry.topPercent);
      const exName = shortMetricName(entry.metricId, entry.metricId, l);
      muscles[m] = {
        muscle: m,
        rating: Math.max(100, Math.round(1000 - Math.log10(Math.max(0.1, entry.topPercent)) * -200)),
        tier: badge.badgeTier,
        division: badge.division,
        label: badge.topLabel,
        topPercent: entry.topPercent,
        topExerciseName: exName,
        topExerciseId: entry.exerciseId,
        exerciseCount: entry.count,
      };
      if (!bestMuscle || entry.topPercent < bestMuscle.topPercent) {
        bestMuscle = { muscle: m, topPercent: entry.topPercent, exerciseName: exName };
      }
      if (!weakestMuscle || entry.topPercent > weakestMuscle.topPercent) {
        weakestMuscle = { muscle: m, topPercent: entry.topPercent, exerciseName: exName };
      }
    } else {
      muscles[m] = {
        muscle: m,
        rating: 0,
        tier: 'Unranked',
        division: 1,
        label: 'Unranked',
        topPercent: null,
        topExerciseName: null,
        topExerciseId: null,
        exerciseCount: 0,
      };
    }
  }

  const validPercents = savedChecks
    .filter((c) => Number.isFinite(c.topPercent) && c.topPercent > 0 && Boolean(BENCHMARK_MUSCLE_WEIGHTS[c.metricId]))
    .map((c) => c.topPercent);
  const overallTopPercent =
    validPercents.length > 0
      ? Number(
          (
            10 **
            (validPercents.reduce((sum, p) => sum + Math.log10(Math.max(0.01, Math.min(100, p))), 0) /
              validPercents.length)
          ).toFixed(2)
        )
      : null;

  return {
    muscles,
    bestMuscle,
    weakestMuscle:
      weakestMuscle && bestMuscle && weakestMuscle.muscle !== bestMuscle.muscle
        ? weakestMuscle
        : null,
    overallTopPercent,
    coveredCount: bestByMuscle.size,
  };
}
