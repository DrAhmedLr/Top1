import {
  performanceTier,
  type MeasurementConfidence,
  type MuscleTier,
  type PerformanceArea,
  type PillarId,
  type RecoveryBand,
  type VolumeZone,
} from '@top1/engine/client';
import type { RankedMuscleGroup, RankTier } from '../constants';

/**
 * Lightweight client-safe TOP1% badge, color, anatomy & benchmark visual constants.
 * Contains ZERO server-only engine or i18n catalog imports.
 */
export interface Top1BadgeVisual {
  badgeTier: RankTier;
  division: 0 | 1 | 2 | 3;
  tierName: string;
  topLabel: string;
  muscleTier: MuscleTier;
  accentColor: string;
}

export const TOP1_MUSCLE_TIER_DISPLAY: Record<
  MuscleTier,
  { badgeTier: RankTier; label: string; color: string }
> = {
  unmeasured: { badgeTier: 'Unranked', label: 'Unmeasured', color: '#7EA1CA' },
  foundation: { badgeTier: 'Rookie', label: 'Foundation', color: '#D88A3D' },
  bronze: { badgeTier: 'Novice', label: 'Bronze', color: '#E08E55' },
  silver: { badgeTier: 'Enthusiast', label: 'Silver', color: '#C2CFD2' },
  gold: { badgeTier: 'Intermediate', label: 'Gold', color: '#F2BC1B' },
  platinum: { badgeTier: 'Veteran', label: 'Platinum', color: '#54DED6' },
  diamond: { badgeTier: 'Elite', label: 'Diamond', color: '#7D7DFF' },
  top1: { badgeTier: 'Olympian', label: 'TOP 1%', color: '#00BEFF' },
};

export const TOP1_RECOVERY_COLORS: Record<RecoveryBand, [string, string]> = {
  fresh: ['#16A34A', '#4ADE80'],
  ready: ['#0284C7', '#38BDF8'],
  recovering: ['#D97706', '#FBBF24'],
  fatigued: ['#DC2626', '#F87171'],
};

export const TOP1_VOLUME_COLORS: Record<VolumeZone, [string, string]> = {
  under_mev: ['#475569', '#94A3B8'],
  optimal_mav: ['#15803D', '#34D399'],
  near_mrv: ['#CA8A04', '#FACC15'],
  over_mrv: ['#B91C1C', '#F87171'],
};

export const PERFORMANCE_AREA_META: Record<
  PerformanceArea,
  { label: [string, string, string]; color: string; icon: string }
> = {
  push: { label: ['Push', 'Poussée', 'الدفع'], color: '#F97316', icon: 'barbell-outline' },
  pull: { label: ['Pull', 'Tirage', 'السحب'], color: '#38BDF8', icon: 'fitness-outline' },
  lower: { label: ['Lower', 'Bas du corps', 'الجزء السفلي'], color: '#A855F7', icon: 'walk-outline' },
  running: { label: ['Running', 'Course', 'الجري'], color: '#22C55E', icon: 'flash-outline' },
};

export const PILLAR_META: Record<
  PillarId,
  { label: [string, string, string]; color: string; icon: string }
> = {
  bodymarkers: {
    label: ['BodyMarkers', 'Marqueurs corporels', 'مؤشرات الجسم'],
    color: '#60A5FA',
    icon: 'pulse-outline',
  },
  strength: {
    label: ['Strength & Fitness', 'Force & condition', 'القوة واللياقة'],
    color: '#EF4444',
    icon: 'barbell-outline',
  },
  recovery: {
    label: ['Recovery', 'Récupération', 'التعافي'],
    color: '#34D399',
    icon: 'moon-outline',
  },
};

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

export function muscleTierToRankTier(tier: MuscleTier): RankTier {
  return TOP1_MUSCLE_TIER_DISPLAY[tier]?.badgeTier ?? 'Unranked';
}

export function muscleTierToDisplayName(tier: MuscleTier): string {
  return TOP1_MUSCLE_TIER_DISPLAY[tier]?.label ?? 'Unmeasured';
}

export function topPercentToBadge(percent: number | null | undefined): Top1BadgeVisual {
  if (percent == null || !Number.isFinite(percent) || percent <= 0) {
    return {
      badgeTier: 'Unranked',
      division: 0,
      tierName: 'Unmeasured',
      topLabel: 'Unranked',
      muscleTier: 'unmeasured',
      accentColor: '#7EA1CA',
    };
  }

  const clamped = Math.max(0.01, Math.min(100, percent));
  const tierStr = performanceTier(clamped);
  const topLabel = clamped > 65 ? 'Top 65%+' : `Top ${tierStr}`;

  if (clamped <= 0.1) {
    return {
      badgeTier: 'Olympian',
      division: 1,
      tierName: 'TOP 0.1% APEX',
      topLabel,
      muscleTier: 'top1',
      accentColor: '#00BEFF',
    };
  }
  if (clamped <= 0.5) {
    return {
      badgeTier: 'Titan',
      division: clamped <= 0.25 ? 3 : 1,
      tierName: 'TOP 0.5% TITAN',
      topLabel,
      muscleTier: 'top1',
      accentColor: '#FF3B30',
    };
  }
  if (clamped <= 1.0) {
    return {
      badgeTier: 'Champion',
      division: clamped <= 0.75 ? 3 : 1,
      tierName: 'TOP 1%',
      topLabel,
      muscleTier: 'top1',
      accentColor: '#D075E8',
    };
  }
  if (clamped <= 2.5) {
    return {
      badgeTier: 'Elite',
      division: clamped <= 1.5 ? 3 : clamped <= 2 ? 2 : 1,
      tierName: 'Diamond',
      topLabel,
      muscleTier: 'diamond',
      accentColor: '#7D7DFF',
    };
  }
  if (clamped <= 5.0) {
    return {
      badgeTier: 'Veteran',
      division: clamped <= 3.2 ? 3 : clamped <= 4.1 ? 2 : 1,
      tierName: 'Platinum',
      topLabel,
      muscleTier: 'platinum',
      accentColor: '#54DED6',
    };
  }
  if (clamped <= 10.0) {
    return {
      badgeTier: 'Intermediate',
      division: clamped <= 6.5 ? 3 : clamped <= 8.2 ? 2 : 1,
      tierName: 'Gold',
      topLabel,
      muscleTier: 'gold',
      accentColor: '#F2BC1B',
    };
  }
  if (clamped <= 25.0) {
    return {
      badgeTier: 'Enthusiast',
      division: clamped <= 15 ? 3 : clamped <= 20 ? 2 : 1,
      tierName: 'Silver',
      topLabel,
      muscleTier: 'silver',
      accentColor: '#C2CFD2',
    };
  }
  if (clamped <= 50.0) {
    return {
      badgeTier: 'Novice',
      division: clamped <= 32 ? 3 : clamped <= 41 ? 2 : 1,
      tierName: 'Bronze',
      topLabel,
      muscleTier: 'bronze',
      accentColor: '#E08E55',
    };
  }
  return {
    badgeTier: 'Rookie',
    division: clamped <= 60 ? 3 : clamped <= 75 ? 2 : 1,
    tierName: 'Foundation',
    topLabel,
    muscleTier: 'foundation',
    accentColor: '#D88A3D',
  };
}

export function topPercentToRating(percent: number | null | undefined): number {
  if (percent == null || !Number.isFinite(percent) || percent <= 0) return 0;
  const clamped = Math.max(0.01, Math.min(100, percent));
  const logPts = Math.log10(100 / clamped);
  return Math.round(Math.min(1200, Math.max(50, 120 + logPts * 390)));
}

export interface UnifiedSvgMuscleState {
  muscle: RankedMuscleGroup;
  muscleIds: string[];
  tier: RankTier;
  division: 0 | 1 | 2 | 3;
  muscleTier: MuscleTier;
  label: string;
  rating: number;
  capabilityScore: number | null;
  confidence: MeasurementConfidence;
  sourceExercise: string | null;
  topExerciseName: string | null;
  topExerciseId: string | null;
  exerciseCount: number;
  recoveryPercent: number;
  recoveryBand: RecoveryBand;
  hoursUntilReady: number;
  acuteSets72h: number;
  weeklyEffectiveSets: number;
  mev: number;
  mav: number;
  mrv: number;
  volumeZone: VolumeZone;
  protectedForUpcomingGoal: boolean;
  nextTargetPriority: number;
}
