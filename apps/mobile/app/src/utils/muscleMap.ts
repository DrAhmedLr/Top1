import { RANKED_MUSCLE_GROUPS, topPercentToBadge } from '@apexlift/shared';
import type { MuscleRankEntry } from '../components/rank/MuscleBodygraphSvg';
import { shortMetricName, type LocalePick } from './tierPresentation';

export interface BenchmarkMuscleMapping {
  primary: readonly string[];
  secondary: readonly string[];
  side: 'front' | 'back';
}

export const BENCHMARK_MUSCLE_WEIGHTS: Record<string, BenchmarkMuscleMapping> = {
  pushups: {
    primary: ['Upper Chest', 'Lower Chest', 'Triceps', 'Front Delt'],
    secondary: ['Abdominals'],
    side: 'front',
  },
  pullups: {
    primary: ['Lats', 'Upper Back', 'Biceps', 'Forearms'],
    secondary: ['Rear Delt'],
    side: 'back',
  },
  dips: {
    primary: ['Lower Chest', 'Triceps', 'Front Delt'],
    secondary: ['Upper Chest'],
    side: 'front',
  },
  bench_1rm: {
    primary: ['Upper Chest', 'Lower Chest', 'Triceps', 'Front Delt'],
    secondary: [],
    side: 'front',
  },
  squat_1rm: {
    primary: ['Quadriceps', 'Glutes', 'Hamstrings', 'Lower Back'],
    secondary: ['Calves', 'Abdominals'],
    side: 'front',
  },
  deadlift_1rm: {
    primary: ['Hamstrings', 'Glutes', 'Lower Back', 'Upper Back'],
    secondary: ['Forearms', 'Quadriceps'],
    side: 'back',
  },
  pullup_1rm: {
    primary: ['Lats', 'Upper Back', 'Biceps', 'Forearms'],
    secondary: ['Rear Delt'],
    side: 'back',
  },
  dead_hang: {
    primary: ['Forearms', 'Lats'],
    secondary: ['Upper Back'],
    side: 'back',
  },
  run_5k: {
    primary: ['Quadriceps', 'Hamstrings', 'Calves'],
    secondary: ['Glutes'],
    side: 'front',
  },
  sprint_400m: {
    primary: ['Quadriceps', 'Hamstrings', 'Glutes', 'Calves'],
    secondary: ['Abdominals'],
    side: 'front',
  },
};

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
    .map((c) => c.topPercent)
    .filter((p) => Number.isFinite(p) && p > 0);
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
