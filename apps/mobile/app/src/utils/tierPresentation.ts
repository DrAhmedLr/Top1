/**
 * Single unified progress language for TOP1.Fit.
 * Replaces competing SR / XP / Level / Credits / 0-100 Model Score labels
 * with one human-readable ladder: Result -> Tier -> Exact Next Milestone.
 */

export const PUBLISHED_COHORT_METRICS = new Set(['vo2_max', 'grip_strength', 'cmj']);

export type LocalePick = (en: string, fr: string, ar: string) => string;

export interface NextMilestoneLike {
  next?: {
    tier: number | string;
    value: number;
    delta: number;
  } | null;
}

export function isPublishedCohortMetric(metricId: string, age?: number | null): boolean {
  if (!PUBLISHED_COHORT_METRICS.has(metricId)) return false;
  if (typeof age === 'number' && age < 18) return false;
  return true;
}

export function formatTopPercent(percent: number | null | undefined): string {
  if (typeof percent !== 'number' || !Number.isFinite(percent)) return 'Unranked';
  const clamped = Math.max(0.01, Math.min(100, percent));
  return clamped < 1 ? `Top ${clamped.toFixed(2)}%` : `Top ${clamped.toFixed(1)}%`;
}

export function formatStandingHeadline(
  topPercent: number | null | undefined,
  coverageCount: number,
  l: LocalePick
): string {
  if (typeof topPercent !== 'number' || !Number.isFinite(topPercent)) {
    return l('Not yet ranked', 'Pas encore classé', 'غير مصنّف بعد');
  }
  const topLabel = formatTopPercent(topPercent);
  const clampedCov = Math.max(0, Math.min(4, coverageCount));
  if (clampedCov < 4) {
    return l(
      `${topLabel} · ${clampedCov}/4 axes`,
      `${topLabel} · ${clampedCov}/4 axes`,
      `${topLabel} · ${clampedCov}/4 محاور`
    );
  }
  return topLabel;
}

export function formatNextMilestoneDelta(
  prog: NextMilestoneLike | null | undefined,
  unit: string,
  mode: 'reps' | 'seconds' | 'weight_reps' | 'minutes' | 'value',
  l: LocalePick
): string | null {
  const next = prog?.next;
  if (!next) return null;
  const absDelta = Math.abs(next.delta);
  const formatted = Number.isInteger(absDelta) ? String(absDelta) : absDelta.toFixed(2).replace(/\.?0+$/, '');
  const tierLabel = typeof next.tier === 'number' ? `Top ${next.tier}%` : `Top ${next.tier}`;

  if (mode === 'minutes') {
    return l(
      `-${formatted} ${unit} faster to reach ${tierLabel}`,
      `-${formatted} ${unit} pour atteindre ${tierLabel}`,
      `أسرع بـ ${formatted} ${unit} للوصول إلى ${tierLabel}`
    );
  }

  return l(
    `+${formatted} ${unit} to reach ${tierLabel}`,
    `+${formatted} ${unit} pour atteindre ${tierLabel}`,
    `+${formatted} ${unit} للوصول إلى ${tierLabel}`
  );
}

/**
 * Maps workspace equipment slugs (used by backend generator) to clean UI chips.
 */
export const WORKSPACE_EQUIPMENT_OPTIONS = [
  'none',
  'pullup_bar',
  'dumbbells',
  'barbell',
  'machines',
  'outdoor',
] as const;

export type WorkspaceEquipment = (typeof WORKSPACE_EQUIPMENT_OPTIONS)[number];

export function equipmentTierToWorkspace(
  tier: 'bodyweight' | 'dumbbells' | 'gym'
): WorkspaceEquipment[] {
  if (tier === 'bodyweight') return ['none', 'pullup_bar'];
  if (tier === 'dumbbells') return ['none', 'pullup_bar', 'dumbbells'];
  return ['barbell', 'dumbbells', 'pullup_bar', 'machines', 'outdoor'];
}

export function workspaceEquipmentToGeneratorList(
  saved: readonly string[] | undefined
): string[] {
  if (!saved || saved.length === 0) return ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight'];
  const out = new Set<string>();
  for (const item of saved) {
    const k = item.toLowerCase();
    if (k === 'barbell') out.add('Barbell');
    else if (k === 'dumbbells' || k === 'dumbbell') out.add('Dumbbell');
    else if (k === 'machines' || k === 'machine') {
      out.add('Machine');
      out.add('Cable');
    } else if (k === 'pullup_bar' || k === 'none' || k === 'outdoor' || k === 'bodyweight') {
      out.add('Bodyweight');
    }
  }
  return out.size > 0 ? Array.from(out) : ['Bodyweight'];
}

export function recoveryBandLabel(
  band: string | null | undefined,
  l: LocalePick
): string {
  switch (band) {
    case 'fresh':
      return l('Fresh', 'Frais', 'جاهز تماماً');
    case 'ready':
      return l('Ready', 'Prêt', 'جاهز');
    case 'recovering':
      return l('Recovering', 'En récupération', 'يتعافى');
    case 'fatigued':
      return l('Sore / Tired', 'Fatigué', 'مُرهق');
    default:
      return l('Untracked', 'Non suivi', 'غير مسجل');
  }
}

export function buildGuestDay1Preset(
  tier: 'bodyweight' | 'dumbbells' | 'gym',
  l: LocalePick
) {
  if (tier === 'bodyweight') {
    return {
      name: l('Day 1 · Bodyweight', 'Jour 1 · Poids du corps', 'اليوم 1 · وزن الجسم'),
      exercises: [
        {
          exerciseId: 'ex_push_ups',
          exerciseName: l('Push-Ups', 'Pompes', 'ضغط'),
          equipment: 'Bodyweight',
          primaryMuscles: ['Upper Chest', 'Lower Chest', 'Triceps'],
          trackingMode: 'reps_only' as const,
          restSeconds: 75,
          targetSets: [
            { weightKg: 0, reps: 12, setType: 'normal' as const },
            { weightKg: 0, reps: 10, setType: 'normal' as const },
            { weightKg: 0, reps: 10, setType: 'normal' as const },
          ],
        },
        {
          exerciseId: 'ex_pull_ups',
          exerciseName: l('Pull-Ups', 'Tractions', 'عقلة'),
          equipment: 'Bodyweight',
          primaryMuscles: ['Lats', 'Upper Back', 'Biceps'],
          trackingMode: 'reps_only' as const,
          restSeconds: 90,
          targetSets: [
            { weightKg: 0, reps: 6, setType: 'normal' as const },
            { weightKg: 0, reps: 6, setType: 'normal' as const },
            { weightKg: 0, reps: 5, setType: 'normal' as const },
          ],
        },
        {
          exerciseId: 'ex_dips',
          exerciseName: l('Chest Dips', 'Dips', 'غطس'),
          equipment: 'Bodyweight',
          primaryMuscles: ['Lower Chest', 'Triceps'],
          trackingMode: 'reps_only' as const,
          restSeconds: 75,
          targetSets: [
            { weightKg: 0, reps: 8, setType: 'normal' as const },
            { weightKg: 0, reps: 8, setType: 'normal' as const },
          ],
        },
        {
          exerciseId: 'ex_hanging_leg_raise',
          exerciseName: l('Hanging Leg Raise', 'Relevé de jambes', 'رفع الساقين'),
          equipment: 'Bodyweight',
          primaryMuscles: ['Abdominals'],
          trackingMode: 'reps_only' as const,
          restSeconds: 60,
          targetSets: [
            { weightKg: 0, reps: 10, setType: 'normal' as const },
            { weightKg: 0, reps: 10, setType: 'normal' as const },
          ],
        },
      ],
    };
  }
  if (tier === 'dumbbells') {
    return {
      name: l('Day 1 · Dumbbells', 'Jour 1 · Haltères', 'اليوم 1 · دمبل'),
      exercises: [
        {
          exerciseId: 'ex_db_bench_press',
          exerciseName: l('Dumbbell Bench Press', 'Développé haltères', 'ضغط صدر بالدمبل'),
          equipment: 'Dumbbell',
          primaryMuscles: ['Upper Chest', 'Lower Chest', 'Triceps'],
          restSeconds: 90,
          targetSets: [
            { weightKg: 20, reps: 10, setType: 'normal' as const },
            { weightKg: 20, reps: 10, setType: 'normal' as const },
            { weightKg: 20, reps: 8, setType: 'normal' as const },
          ],
        },
        {
          exerciseId: 'ex_db_row',
          exerciseName: l('Single-Arm Dumbbell Row', 'Rowing haltère', 'سحب دمبل'),
          equipment: 'Dumbbell',
          primaryMuscles: ['Lats', 'Upper Back', 'Biceps'],
          restSeconds: 75,
          targetSets: [
            { weightKg: 20, reps: 10, setType: 'normal' as const },
            { weightKg: 20, reps: 10, setType: 'normal' as const },
            { weightKg: 20, reps: 10, setType: 'normal' as const },
          ],
        },
        {
          exerciseId: 'ex_bulgarian_split_squat',
          exerciseName: l('Bulgarian Split Squat', 'Squat bulgare', 'سكوات بلغاري'),
          equipment: 'Dumbbell',
          primaryMuscles: ['Quadriceps', 'Glutes'],
          restSeconds: 90,
          targetSets: [
            { weightKg: 12, reps: 10, setType: 'normal' as const },
            { weightKg: 12, reps: 10, setType: 'normal' as const },
          ],
        },
        {
          exerciseId: 'ex_db_shoulder_press',
          exerciseName: l('Dumbbell Shoulder Press', 'Développé épaules', 'ضغط أكتاف'),
          equipment: 'Dumbbell',
          primaryMuscles: ['Front Delt', 'Triceps'],
          restSeconds: 75,
          targetSets: [
            { weightKg: 14, reps: 10, setType: 'normal' as const },
            { weightKg: 14, reps: 10, setType: 'normal' as const },
          ],
        },
      ],
    };
  }
  return {
    name: l('Day 1 · Full Gym', 'Jour 1 · Salle complète', 'اليوم 1 · نادي كامل'),
    exercises: [
      {
        exerciseId: 'ex_bench_press',
        exerciseName: l('Barbell Bench Press', 'Développé couché', 'ضغط صدر بالبار'),
        equipment: 'Barbell',
        primaryMuscles: ['Upper Chest', 'Lower Chest', 'Triceps'],
        restSeconds: 120,
        targetSets: [
          { weightKg: 60, reps: 8, setType: 'normal' as const },
          { weightKg: 60, reps: 8, setType: 'normal' as const },
          { weightKg: 60, reps: 8, setType: 'normal' as const },
        ],
      },
      {
        exerciseId: 'ex_barbell_row',
        exerciseName: l('Bent-Over Barbell Row', 'Rowing barre', 'سحب بار'),
        equipment: 'Barbell',
        primaryMuscles: ['Upper Back', 'Lats', 'Biceps'],
        restSeconds: 90,
        targetSets: [
          { weightKg: 50, reps: 8, setType: 'normal' as const },
          { weightKg: 50, reps: 8, setType: 'normal' as const },
          { weightKg: 50, reps: 8, setType: 'normal' as const },
        ],
      },
      {
        exerciseId: 'ex_squat',
        exerciseName: l('Barbell Back Squat', 'Squat arrière', 'سكوات خلفي'),
        equipment: 'Barbell',
        primaryMuscles: ['Quadriceps', 'Glutes'],
        restSeconds: 120,
        targetSets: [
          { weightKg: 70, reps: 6, setType: 'normal' as const },
          { weightKg: 70, reps: 6, setType: 'normal' as const },
          { weightKg: 70, reps: 6, setType: 'normal' as const },
        ],
      },
      {
        exerciseId: 'ex_overhead_press',
        exerciseName: l('Barbell Overhead Press', 'Développé militaire', 'ضغط علوي'),
        equipment: 'Barbell',
        primaryMuscles: ['Front Delt', 'Triceps'],
        restSeconds: 90,
        targetSets: [
          { weightKg: 40, reps: 8, setType: 'normal' as const },
          { weightKg: 40, reps: 8, setType: 'normal' as const },
        ],
      },
    ],
  };
}
