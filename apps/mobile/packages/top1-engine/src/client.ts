// Lightweight client-only entrypoint for Expo web & native bundles.
// Intentionally excludes lib/i18n.ts and server-only coach/physiology engines.

export {
  challengeProgress,
  COMPETITIVE_CHALLENGE_METRICS,
  type ChallengeBasis,
  type ChallengeProgress,
  type ChallengeStanding,
} from '../../../../../lib/challengeProgress';

export { performanceTier } from '../../../../../lib/performanceTiers';

export type {
  MeasurementConfidence,
  MuscleTier,
  RecoveryBand,
  VolumeZone,
} from '../../../../../lib/musclePhysiology';
export type { PerformanceArea } from '../../../../../lib/overallPerformance';
export type { PillarId } from '../../../../../lib/registry';

export type Locale = 'en' | 'fr' | 'ar';

export function normalizeLocale(value: unknown): Locale {
  return value === 'fr' || value === 'ar' ? value : 'en';
}

export function localeDirection(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}
