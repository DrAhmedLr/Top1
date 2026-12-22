/**
 * Single unified progress language for TOP1.Fit.
 * Zero league names, zero Roman numerals, zero × BW exposure in UI copy.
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

export interface DerivationLike {
  formula: string;
  inputs: number[];
  bodyWeightKg?: number;
  ageAtTest?: number;
}

export interface PercentageVisualSpec {
  progress: number; // 0..1 logarithmic fill toward Top 1%
  color: string;
  secondaryColor: string;
  compactLabel: string; // e.g. '12%', '4.5%', '0.8%', '—'
  fullLabel: string; // e.g. 'Top 12%', 'Top 0.8%', '—'
  tierBand: string;
}

export const SHORT_METRIC_NAMES: Record<string, [string, string, string]> = {
  pushups: ['Push-Ups', 'Pompes', 'ضغط'],
  pullups: ['Pull-Ups', 'Tractions', 'عقلة'],
  dips: ['Dips', 'Dips', 'غطس'],
  dead_hang: ['Dead Hang', 'Suspension', 'تعلق'],
  bench_1rm: ['Bench Press', 'Développé couché', 'ضغط صدر'],
  squat_1rm: ['Back Squat', 'Squat', 'سكوات'],
  deadlift_1rm: ['Deadlift', 'Soulevé de terre', 'رفعة ميتة'],
  pullup_1rm: ['Weighted Pull-Up', 'Traction lestée', 'عقلة بوزن'],
  run_5k: ['5K Run', '5 km', 'جري 5 كم'],
  sprint_400m: ['400m Sprint', '400 m', '400 م'],
  broad_jump: ['Broad Jump', 'Saut longueur', 'وثب طويل'],
  cmj: ['Vertical Jump', 'Saut vertical', 'قفز عمودي'],
  grip_strength: ['Grip', 'Poigne', 'قبضة'],
  vo2_max: ['VO₂ Max', 'VO₂ Max', 'VO₂ Max'],
};

const LIFT_METRIC_SET = new Set(['bench_1rm', 'squat_1rm', 'deadlift_1rm', 'pullup_1rm']);
const TIMED_METRIC_SET = new Set(['dead_hang', 'sprint_400m', 'run_5k']);
const REPS_METRIC_SET = new Set(['pushups', 'pullups', 'dips']);

export function isLiftMetric(metricId: string): boolean {
  return LIFT_METRIC_SET.has(metricId);
}

export function isTimedMetric(metricId: string): boolean {
  return TIMED_METRIC_SET.has(metricId);
}

export function isRepsMetric(metricId: string): boolean {
  return REPS_METRIC_SET.has(metricId);
}

export function shortMetricName(metricId: string, fallback: string, l: LocalePick): string {
  const entry = SHORT_METRIC_NAMES[metricId];
  return entry ? l(...entry) : fallback;
}

/**
 * Silent backend method inference so users never see or pick a METHOD field.
 */
export function inferSilentMethod(
  metricId: string,
  reps?: number
): 'direct_1rm' | 'epley_estimate' | 'direct_cpet' | 'dynamometer_single_hand' | 'manual' {
  if (LIFT_METRIC_SET.has(metricId)) {
    return reps === 1 ? 'direct_1rm' : 'epley_estimate';
  }
  if (metricId === 'vo2_max') return 'direct_cpet';
  if (metricId === 'grip_strength') return 'dynamometer_single_hand';
  return 'manual';
}

/**
 * Unified 6-band heat-to-apex color spectrum shared across Percentage Rings AND Bodygraph SVG.
 * Lower topPercent is stronger (e.g. Top 1% = electric cyan apex, Top 50%+ = neutral slate).
 */
export type PercentBodygraphBand = '50plus' | '50' | '25' | '10' | '3' | '1';

export const PERCENT_BAND_GRADIENTS: Record<PercentBodygraphBand, [string, string]> = {
  '50plus': ['#5B6472', '#8E99A8'],
  '50': ['#0A84FF', '#5AC8FA'],
  '25': ['#28CD41', '#63E6BE'],
  '10': ['#FF9F0A', '#FFD60A'],
  '3': ['#FF453A', '#FF6961'],
  '1': ['#00D4FF', '#A8F6FF'],
};

export const PERCENT_COLOR_LEGEND: ReadonlyArray<{
  band: PercentBodygraphBand;
  label: string;
  color: string;
}> = [
  { band: '50', label: '50%', color: '#0A84FF' },
  { band: '25', label: '25%', color: '#28CD41' },
  { band: '10', label: '10%', color: '#FF9F0A' },
  { band: '3', label: '3%', color: '#FF453A' },
  { band: '1', label: '1%', color: '#00D4FF' },
];

export function percentToBodygraphBand(
  topPercent: number | null | undefined
): PercentBodygraphBand | null {
  if (typeof topPercent !== 'number' || !Number.isFinite(topPercent) || topPercent <= 0) {
    return null;
  }
  if (topPercent <= 1) return '1';
  if (topPercent <= 3) return '3';
  if (topPercent <= 10) return '10';
  if (topPercent <= 25) return '25';
  if (topPercent <= 50) return '50';
  return '50plus';
}

export function percentToVisualSpec(
  topPercent: number | null | undefined
): PercentageVisualSpec {
  if (typeof topPercent !== 'number' || !Number.isFinite(topPercent) || topPercent <= 0) {
    return {
      progress: 0,
      color: '#636366',
      secondaryColor: '#48484A',
      compactLabel: '—',
      fullLabel: '—',
      tierBand: 'unranked',
    };
  }

  const clamped = Math.max(0.01, Math.min(100, topPercent));
  // Smooth log scale: 100% -> 0.08, 50% -> 0.28, 25% -> 0.45, 10% -> 0.65, 5% -> 0.78, 1% -> 0.94, <=0.1% -> 1.0
  const logRatio = Math.log10(100 / clamped) / 2.2;
  const progress = Math.max(0.08, Math.min(1, logRatio));

  const compactLabel =
    clamped < 1
      ? `${clamped.toFixed(1)}%`
      : clamped < 10
        ? `${Number(clamped.toFixed(1))}%`
        : `${Math.round(clamped)}%`;
  const fullLabel = `Top ${compactLabel}`;

  const band = percentToBodygraphBand(clamped) ?? '50plus';
  const [c1, c2] = PERCENT_BAND_GRADIENTS[band];
  return {
    progress: clamped <= 0.1 ? 1 : progress,
    color: c1,
    secondaryColor: c2,
    compactLabel,
    fullLabel,
    tierBand: band === '50plus' ? '50+' : band,
  };
}

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatMinutesAsMmSs(decimalMinutes: number): string {
  return formatMmSs(Math.max(0, decimalMinutes) * 60);
}

export function parseMmSsToMinutes(min: number, sec: number): number {
  const totalSec = Math.max(0, Math.round(min) * 60 + Math.round(sec));
  return Number((totalSec / 60).toFixed(4));
}

export function formatHumanBenchmarkValue(params: {
  metricId: string;
  value: number;
  unit: string;
  unitWeight: 'kg' | 'lbs';
  bodyWeightKg: number;
  derivation?: DerivationLike | null;
}): string {
  const { metricId, value, unit, unitWeight, bodyWeightKg, derivation } = params;
  const bw = bodyWeightKg > 25 ? bodyWeightKg : 75;
  const toDisplayWeight = (kg: number) =>
    unitWeight === 'lbs'
      ? `${Math.round(kg * 2.2046226218)} lbs`
      : `${Number(kg.toFixed(kg % 1 === 0 ? 0 : 1))} kg`;

  if (isLiftMetric(metricId)) {
    const isAdded = metricId === 'pullup_1rm';
    if (
      derivation &&
      Array.isArray(derivation.inputs) &&
      derivation.inputs.length >= 2 &&
      Number.isFinite(derivation.inputs[0]) &&
      Number.isFinite(derivation.inputs[1])
    ) {
      const loadKg = derivation.inputs[0];
      const reps = Math.round(derivation.inputs[1]);
      const prefix = isAdded ? '+' : '';
      return reps === 1
        ? `${prefix}${toDisplayWeight(loadKg)}`
        : `${prefix}${toDisplayWeight(loadKg)} × ${reps}`;
    }
    const derivedKg = value * bw;
    return `${isAdded ? '+' : ''}${toDisplayWeight(derivedKg)}`;
  }

  if (metricId === 'run_5k') {
    return formatMinutesAsMmSs(value);
  }
  if (metricId === 'dead_hang' || metricId === 'sprint_400m') {
    return value >= 60 ? formatMmSs(value) : `${Math.round(value)}s`;
  }
  if (REPS_METRIC_SET.has(metricId)) {
    return `${Math.round(value)} reps`;
  }
  const cleanNum = Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
  return `${cleanNum} ${unit}`;
}

export function formatHumanNextDelta(params: {
  metricId: string;
  progress: NextMilestoneLike | null | undefined;
  unit: string;
  unitWeight: 'kg' | 'lbs';
  bodyWeightKg: number;
  currentLoadKg?: number;
  currentReps?: number;
  l: LocalePick;
}): string | null {
  const { metricId, progress, unit, unitWeight, bodyWeightKg, currentLoadKg, currentReps, l } = params;
  const next = progress?.next;
  if (!next) return null;
  const tierStr = typeof next.tier === 'number' ? `Top ${next.tier}%` : `Top ${next.tier}`;
  const bw = bodyWeightKg > 25 ? bodyWeightKg : 75;

  if (isLiftMetric(metricId)) {
    const reps = Math.max(1, Math.min(10, Math.round(currentReps ?? 1)));
    const isAdded = metricId === 'pullup_1rm';
    const targetTotalE1rmKg = isAdded ? bw + next.value * bw : next.value * bw;
    const targetLoadKg =
      reps === 1
        ? targetTotalE1rmKg - (isAdded ? bw : 0)
        : targetTotalE1rmKg / (1 + reps / 30) - (isAdded ? bw : 0);
    const curKg =
      typeof currentLoadKg === 'number' && currentLoadKg >= 0
        ? currentLoadKg
        : Math.max(0, targetLoadKg - next.delta * bw);
    const diffKg = Math.max(0.5, targetLoadKg - curKg);
    const diffDisplay =
      unitWeight === 'lbs'
        ? Math.max(1, Math.round(diffKg * 2.2046226218))
        : Number(diffKg.toFixed(diffKg < 5 ? 1 : 0));
    return `+${diffDisplay} ${unitWeight} → ${tierStr}`;
  }

  if (metricId === 'run_5k') {
    const diffSec = Math.max(1, Math.round(Math.abs(next.delta) * 60));
    return `-${formatMmSs(diffSec)} → ${tierStr}`;
  }

  if (metricId === 'dead_hang') {
    const diffSec = Math.max(1, Math.round(Math.abs(next.delta)));
    return `+${diffSec}s → ${tierStr}`;
  }

  if (metricId === 'sprint_400m') {
    const diffSec = Math.max(0.1, Math.abs(next.delta));
    return `-${diffSec.toFixed(diffSec < 1 ? 1 : 0)}s → ${tierStr}`;
  }

  if (REPS_METRIC_SET.has(metricId)) {
    const diff = Math.max(1, Math.round(Math.abs(next.delta)));
    return `+${diff} ${l('reps', 'rép.', 'تكرار')} → ${tierStr}`;
  }

  const absDelta = Math.abs(next.delta);
  const formatted = Number.isInteger(absDelta) ? String(absDelta) : absDelta.toFixed(1).replace(/\.0$/, '');
  return `+${formatted} ${unit} → ${tierStr}`;
}

export function formatCalendarDateLabel(
  isoDate: string | null | undefined,
  todayIso: string,
  l: LocalePick
): string {
  if (!isoDate) return l('Today', 'Aujourd’hui', 'اليوم');
  const clean = isoDate.slice(0, 10);
  if (clean === todayIso) return l('Today', 'Aujourd’hui', 'اليوم');
  const [y, m, d] = clean.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return clean;
  const dateObj = new Date(y, m - 1, d);
  try {
    return dateObj.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: y === parseInt(todayIso.slice(0, 4), 10) ? undefined : 'numeric',
    });
  } catch {
    return clean;
  }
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
      return l('Sore', 'Fatigué', 'مُرهق');
    default:
      return l('—', '—', '—');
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
