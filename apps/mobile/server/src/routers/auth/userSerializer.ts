import { eq } from 'drizzle-orm';
import { avatarConfigSchema, xpToLevel } from '@top1/shared';
import { users } from '../../db/schema.js';
import { safeJsonParse } from '../../lib/accessControl.js';

export function serializeUser(row: typeof users.$inferSelect) {
  const levelInfo = xpToLevel(row.experiencePoints);
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.displayName,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    avatarConfig: avatarConfigSchema.parse(safeJsonParse<Record<string, unknown>>(row.avatarConfigJson, {})),
    rankingSex: row.rankingSex as 'Male' | 'Female',
    age: row.age,
    heightCm: row.heightCm,
    bodyweightKg: row.bodyweightKg,
    unitWeight: row.unitWeight as 'lbs' | 'kg',
    unitMeasure: row.unitMeasure as 'in' | 'cm',
    themeId: row.themeId,
    language: row.language,
    fitnessGoal: row.fitnessGoal,
    experienceLevel: row.experienceLevel,
    experiencePoints: row.experiencePoints,
    level: levelInfo.level,
    levelProgress: levelInfo.progress,
    credits: row.credits,
    streaks: row.streaks,
    longestStreak: row.longestStreak,
    weeklyWorkoutGoal: row.weeklyWorkoutGoal,
    lastWorkoutAt: row.lastWorkoutAt,
    peakAverageRank: row.peakAverageRank,
    peakAverageRating: row.peakAverageRating,
    overallTopPercent: row.overallTopPercent ?? null,
    overallTierLabel: row.overallTierLabel || 'Unranked',
    scientificModelScore: row.scientificModelScore ?? null,
    timeZone: row.timeZone || 'UTC',
    isPublicLeaderboard: Boolean(row.isPublicLeaderboard),
    publicProfileEnabled: Boolean(row.publicProfileEnabled),
    publicProfileToken: row.publicProfileToken ?? null,
    publicProfileFields: safeJsonParse(row.publicProfileFieldsJson, {
      showStanding: true,
      showCoverage: true,
      showStreak: false,
    }),
    onboardingVariant: row.onboardingVariant || 'challenge_first_v1',
    focusMuscles: safeJsonParse<string[]>(row.focusMusclesJson, []),
    analyticsConsent: Boolean(row.analyticsConsent),
    totalWorkouts: row.totalWorkouts,
    totalVolumeKg: row.totalVolumeKg,
    equippedTitleId: row.equippedTitleId,
    equippedBorderId: row.equippedBorderId,
    equippedBannerId: row.equippedBannerId,
    equippedMedalIds: safeJsonParse<string[]>(row.equippedMedalIdsJson, ['', '', '']),
    referralCode: row.referralCode,
    isProDemo: row.isProDemo,
    onboardingCompleted: row.onboardingCompleted,
    createdAt: row.createdAt,
  };
}

export async function generateUniqueUsername(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  displayName: string
): Promise<string> {
  const base =
    displayName
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 14) || 'athlete';
  const padded = base.length < 3 ? `${base}_fit` : base;

  for (let attempt = 0; attempt < 8; attempt++) {
    const suffix =
      attempt === 0
        ? String(Math.floor(100 + Math.random() * 900))
        : String(Math.floor(1000 + Math.random() * 90000));
    const candidate = `${padded.slice(0, 23 - suffix.length)}_${suffix}`;
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, candidate))
      .limit(1);
    if (!taken) return candidate;
  }
  return `athlete_${Date.now().toString(36).slice(-8)}`;
}
