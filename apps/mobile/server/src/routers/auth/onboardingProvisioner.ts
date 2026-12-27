import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  avatarConfigSchema,
  calculateExerciseRank,
  ratingToRank,
  signUpInputSchema,
} from '@top1/shared';
import { COMPETITIVE_CHALLENGE_METRICS, metrics } from '@top1/engine';
import type { AppDatabase } from '../../db/index.js';
import {
  exerciseRanks,
  exercises,
  goals,
  metricObservations,
  personalWorkspaces,
  presetExercises,
  presets,
  sessions,
  users,
} from '../../db/schema.js';
import {
  generateId,
  generateOpaqueToken,
  getRefreshExpiryIso,
  hashToken,
  signAccessToken,
} from '../../lib/auth.js';
import { nextObservationSequence, syncUserTop1Standings } from '../../lib/top1Context.js';

export type SignUpInput = z.infer<typeof signUpInputSchema>;

export interface ComputedBenchmark {
  exerciseId: string;
  e1rm: number;
  rating: number;
  tier: string;
  division: number;
}

export function mapSelectedEquipmentToWorkspaceOptions(
  selected: string[]
): Array<'none' | 'dumbbells' | 'barbell' | 'machines' | 'pullup_bar' | 'outdoor'> {
  const out = new Set<'none' | 'dumbbells' | 'barbell' | 'machines' | 'pullup_bar' | 'outdoor'>();
  for (const raw of selected) {
    const k = raw.toLowerCase();
    if (k.includes('barbell') || k.includes('ez bar') || k.includes('trap bar')) out.add('barbell');
    else if (k.includes('dumbbell') || k.includes('kettlebell')) out.add('dumbbells');
    else if (k.includes('machine') || k.includes('cable') || k.includes('smith')) out.add('machines');
    else if (k.includes('pull') || k.includes('calisthenics') || k.includes('bodyweight')) out.add('pullup_bar');
    else if (k.includes('outdoor')) out.add('outdoor');
  }
  return out.size > 0 ? Array.from(out) : ['none'];
}

export async function computeOnboardingBenchmarks(
  db: AppDatabase,
  input: SignUpInput,
  benchmarkConfirmed: boolean
): Promise<{
  peakAverageRating: number;
  peakAverageRank: string;
  computedBenchmarks: ComputedBenchmark[];
}> {
  let peakAverageRating = 0;
  let peakAverageRank = 'Unranked';
  const computedBenchmarks: ComputedBenchmark[] = [];

  if (!benchmarkConfirmed || !input.onboardingBenchmarks || input.onboardingBenchmarks.length === 0) {
    return { peakAverageRating, peakAverageRank, computedBenchmarks };
  }

  for (const b of input.onboardingBenchmarks) {
    const [ex] = await db
      .select()
      .from(exercises)
      .where(eq(exercises.id, b.exerciseId))
      .limit(1);

    const rank = calculateExerciseRank({
      weightKg: b.weightKg,
      reps: b.reps,
      bodyweightKg: input.bodyweightKg,
      sex: input.rankingSex,
      standard: ex
        ? {
            maleBaseFactor: ex.maleBaseFactor,
            femaleBaseFactor: ex.femaleBaseFactor,
            includesBodyweight: ex.includesBodyweight,
          }
        : undefined,
    });

    computedBenchmarks.push({
      exerciseId: b.exerciseId,
      e1rm: rank.estimatedOneRmKg,
      rating: rank.rating,
      tier: rank.tier,
      division: rank.division,
    });
  }

  if (computedBenchmarks.length > 0) {
    const avg = Math.round(
      computedBenchmarks.reduce((acc, r) => acc + r.rating, 0) / computedBenchmarks.length
    );
    peakAverageRating = avg;
    peakAverageRank = ratingToRank(avg).label;
  }

  return { peakAverageRating, peakAverageRank, computedBenchmarks };
}

export async function provisionSignedUpUserInTx(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any;
  userId: string;
  emailLower: string;
  usernameLower: string;
  passwordHash: string;
  input: SignUpInput;
  timeZone: string;
  localDate: string;
  now: string;
  language: string;
  selectedEquipment: string[];
  focusMuscles: string[];
  onboardingVariant: string;
  benchmarkConfirmed: boolean;
  referralCode: string;
  avatarConfig: ReturnType<typeof avatarConfigSchema.parse>;
  peakAverageRating: number;
  peakAverageRank: string;
  computedBenchmarks: ComputedBenchmark[];
}) {
  const {
    tx,
    userId,
    emailLower,
    usernameLower,
    passwordHash,
    input,
    timeZone,
    localDate,
    now,
    language,
    selectedEquipment,
    focusMuscles,
    onboardingVariant,
    benchmarkConfirmed,
    referralCode,
    avatarConfig,
    peakAverageRating,
    peakAverageRank,
    computedBenchmarks,
  } = params;

  await tx.insert(users).values({
    id: userId,
    email: emailLower,
    passwordHash,
    username: usernameLower,
    displayName: input.displayName,
    bio: '',
    avatarUrl: '',
    avatarConfigJson: JSON.stringify(avatarConfig),
    rankingSex: input.rankingSex,
    age: input.age,
    heightCm: input.heightCm,
    bodyweightKg: input.bodyweightKg,
    unitWeight: input.unitWeight,
    unitMeasure: input.unitMeasure,
    themeId: 'theme_dark',
    language,
    timeZone,
    fitnessGoal: input.fitnessGoal,
    experienceLevel: input.experienceLevel,
    experiencePoints: 150,
    credits: 300,
    streaks: 0,
    longestStreak: 0,
    weeklyWorkoutGoal: input.weeklyWorkoutGoal,
    peakAverageRank,
    peakAverageRating,
    onboardingVariant,
    focusMusclesJson: JSON.stringify(focusMuscles),
    isPublicLeaderboard: false,
    publicProfileEnabled: false,
    analyticsConsent: false,
    referralCode,
    onboardingCompleted: true,
    createdAt: now,
    updatedAt: now,
  });

  const mappedEq = mapSelectedEquipmentToWorkspaceOptions(selectedEquipment);
  const expMap: Record<string, string> = {
    beginner: 'under_year',
    intermediate: 'one_to_three',
    advanced: 'over_three',
  };
  await tx.insert(personalWorkspaces).values({
    userId,
    workspaceJson: JSON.stringify({
      version: 1,
      goal: null,
      context: {
        experience: expMap[input.experienceLevel] ?? 'one_to_three',
        days: Math.max(1, Math.min(7, input.weeklyWorkoutGoal)),
        minutes: 45,
        equipment: mappedEq,
        timezone: timeZone,
        pinnedMetrics:
          input.starterChallengeMetricId &&
          COMPETITIVE_CHALLENGE_METRICS.has(input.starterChallengeMetricId)
            ? [input.starterChallengeMetricId]
            : [],
        preferences: { style: 'direct' },
        delegation: {
          exercises: true,
          schedule: true,
          target: false,
          deadline: false,
          priority: false,
          commitment: false,
          maxSessionShiftDays: 3,
        },
        dayOverrides: [],
        coachDecisions: [],
      },
    }),
    updatedAt: now,
  });

  for (const bench of computedBenchmarks) {
    await tx.insert(exerciseRanks).values({
      id: generateId('rnk'),
      userId,
      exerciseId: bench.exerciseId,
      peakE1rmKg: bench.e1rm,
      peakRating: bench.rating,
      rankTier: bench.tier,
      rankDivision: bench.division,
      achievedAt: now,
      updatedAt: now,
    });
  }

  const starterList: Array<{ metricId: string; value: number; loadKg?: number; reps?: number }> = [];
  if (benchmarkConfirmed) {
    if (input.starterChallenges && input.starterChallenges.length > 0) {
      const seen = new Set<string>();
      for (const item of input.starterChallenges) {
        if (seen.has(item.metricId)) continue;
        if (!COMPETITIVE_CHALLENGE_METRICS.has(item.metricId)) continue;
        seen.add(item.metricId);
        starterList.push(item);
      }
    } else if (
      input.starterChallengeMetricId &&
      input.starterChallengeValue !== undefined &&
      COMPETITIVE_CHALLENGE_METRICS.has(input.starterChallengeMetricId)
    ) {
      starterList.push({
        metricId: input.starterChallengeMetricId,
        value: input.starterChallengeValue,
      });
    }
  }

  if (starterList.length > 0) {
    let obsSeq = await nextObservationSequence(tx, userId);
    const liftIds = new Set(['bench_1rm', 'squat_1rm', 'deadlift_1rm', 'pullup_1rm']);
    let lastSavedMetricId: string | null = null;

    for (const item of starterList) {
      const mDef = metrics.find((m) => m.id === item.metricId);
      if (!mDef) continue;
      const isLift = liftIds.has(mDef.id) && item.loadKg !== undefined && item.reps !== undefined;
      const method = isLift ? (item.reps === 1 ? 'direct_1rm' : 'epley_estimate') : 'manual';
      const derivationJson = isLift
        ? JSON.stringify({
            formula: mDef.id === 'pullup_1rm' ? 'pullup_ratio_v1' : 'epley_ratio_v1',
            inputs: [item.loadKg!, item.reps!],
            bodyWeightKg: input.bodyweightKg,
          })
        : null;

      await tx.insert(metricObservations).values({
        id: generateId('obs'),
        userId,
        metricId: mDef.id,
        value: Number(item.value.toFixed(3)),
        unit: mDef.unit,
        measuredAt: now,
        localDate,
        recordedAt: now,
        sequence: obsSeq,
        method,
        derivationJson,
        ageAtMeasurement: input.age >= 18 ? input.age : null,
        bodyWeightKg: input.bodyweightKg,
        cleared: false,
        entryKind: 'test',
        source: 'onboarding',
      });
      obsSeq += 1;
      lastSavedMetricId = mDef.id;
    }

    if (lastSavedMetricId) {
      const [createdRow] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      if (createdRow) {
        await syncUserTop1Standings(tx, createdRow, { fallbackRankLabel: peakAverageRank });
      }
    }
  }

  await tx.insert(goals).values({
    id: generateId('gol'),
    userId,
    goalType: 'consistency',
    title: `Complete ${input.weeklyWorkoutGoal} Sessions This Week`,
    exerciseId: null,
    startingValue: 0,
    currentValue: 0,
    targetValue: input.weeklyWorkoutGoal,
    unit: 'sessions',
    targetDate: null,
    completedAt: null,
    createdAt: now,
  });

  const eqLower = selectedEquipment.map((e) => e.toLowerCase());
  const hasBarbell = eqLower.some((e) => e.includes('barbell'));
  const hasDumbbell = eqLower.some((e) => e.includes('dumbbell') || e.includes('kettlebell'));
  const hasCableOrMachine = eqLower.some((e) => e.includes('cable') || e.includes('machine'));

  const starterPresetId = generateId('prs');
  let starterTitle: string;
  let starterIds: string[];

  if (!hasBarbell && !hasDumbbell && !hasCableOrMachine) {
    starterTitle =
      language === 'fr'
        ? 'Jour 1 · Fondation poids du corps'
        : language === 'ar'
          ? 'اليوم 1 · أساس وزن الجسم'
          : 'Day 1 · Bodyweight Foundation';
    starterIds = ['ex_push_ups', 'ex_pull_ups', 'ex_dips', 'ex_bodyweight_squat', 'ex_plank'];
  } else if (!hasBarbell && hasDumbbell) {
    starterTitle =
      language === 'fr'
        ? 'Jour 1 · Haltères & poids du corps'
        : language === 'ar'
          ? 'اليوم 1 · دمبل ووزن الجسم'
          : 'Day 1 · Dumbbell Foundation';
    starterIds = ['ex_db_bench_press', 'ex_db_row', 'ex_goblet_squat', 'ex_push_ups'];
  } else {
    starterTitle =
      input.fitnessGoal === 'get_stronger'
        ? language === 'fr'
          ? 'Jour 1 · Force complète'
          : language === 'ar'
            ? 'اليوم 1 · قوة كاملة'
            : 'Day 1 · Full-Body Strength'
        : input.fitnessGoal === 'lose_fat'
          ? language === 'fr'
            ? 'Jour 1 · Conditionnement athlétique'
            : language === 'ar'
              ? 'اليوم 1 · لياقة رياضية'
              : 'Day 1 · Athletic Conditioning'
          : language === 'fr'
            ? 'Jour 1 · Fondation Haut / Bas'
            : language === 'ar'
              ? 'اليوم 1 · أساس علوي وسفلي'
              : 'Day 1 · Upper / Lower Foundation';
    starterIds =
      input.fitnessGoal === 'get_stronger'
        ? ['ex_squat', 'ex_bench_press', 'ex_barbell_row', 'ex_pull_ups']
        : input.fitnessGoal === 'lose_fat'
          ? ['ex_push_ups', 'ex_squat', 'ex_pull_ups', 'ex_cable_crunch']
          : ['ex_bench_press', 'ex_barbell_row', 'ex_overhead_press', 'ex_squat'];
  }

  const challengeToEx: Record<string, string> = {
    pushups: 'ex_push_ups',
    pullups: 'ex_pull_ups',
    dips: 'ex_dips',
    dead_hang: 'ex_dead_hang',
    bench_1rm: 'ex_bench_press',
    squat_1rm: 'ex_squat',
    deadlift_1rm: 'ex_deadlift',
  };
  const leadExId = input.starterChallengeMetricId
    ? challengeToEx[input.starterChallengeMetricId]
    : undefined;
  if (leadExId) {
    starterIds = [leadExId, ...starterIds.filter((id) => id !== leadExId)].slice(0, 4);
  }

  const availableEx: Array<{ id: string; includesBodyweight: boolean }> = await tx
    .select({ id: exercises.id, includesBodyweight: exercises.includesBodyweight })
    .from(exercises)
    .where(inArray(exercises.id, starterIds));
  const validIds = new Set(availableEx.map((e) => e.id));
  const bwMap = new Map(availableEx.map((e) => [e.id, e.includesBodyweight]));
  const chosen = starterIds.filter((id) => validIds.has(id));

  if (chosen.length > 0) {
    const desc =
      language === 'fr'
        ? `Séance Jour 1 adaptée (${input.weeklyWorkoutGoal}x/semaine).`
        : language === 'ar'
          ? `جلسة اليوم الأول المخصصة (${input.weeklyWorkoutGoal} مرات/أسبوع).`
          : `Personalized Day-1 starter routine (${input.weeklyWorkoutGoal}x/week plan).`;

    await tx.insert(presets).values({
      id: starterPresetId,
      userId,
      folderId: null,
      name: starterTitle,
      description: desc,
      isPublic: false,
      downloadsCount: 0,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    });
    for (let idx = 0; idx < chosen.length; idx++) {
      const exId = chosen[idx];
      const isBw = bwMap.get(exId) ?? false;
      const load = isBw ? 0 : Math.round(Math.max(20, input.bodyweightKg * 0.5) / 2.5) * 2.5;
      await tx.insert(presetExercises).values({
        id: generateId('pe'),
        presetId: starterPresetId,
        exerciseId: exId,
        sortOrder: idx,
        restSeconds: 120,
        notes: '',
        targetSetsJson: JSON.stringify([
          { weightKg: load, reps: 8, setType: 'normal' },
          { weightKg: load, reps: 8, setType: 'normal' },
          { weightKg: load, reps: 8, setType: 'normal' },
        ]),
      });
    }
  }

  const sessionId = generateId('ses');
  const refreshTok = generateOpaqueToken(32);
  await tx.insert(sessions).values({
    id: sessionId,
    userId,
    refreshTokenHash: hashToken(refreshTok),
    expiresAt: getRefreshExpiryIso(),
    createdAt: now,
  });

  const signed = signAccessToken(userId, sessionId);
  const [finalUser] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
  return {
    createdUser: finalUser,
    refreshToken: refreshTok,
    accessToken: signed.accessToken,
    accessTokenExpiresAt: signed.accessTokenExpiresAt,
  };
}
