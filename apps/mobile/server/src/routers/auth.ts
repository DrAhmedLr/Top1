import { TRPCError } from '@trpc/server';
import { and, eq, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import {
  avatarConfigSchema,
  calculateExerciseRank,
  confirmResetPasswordSchema,
  ratingToRank,
  resetPasswordRequestSchema,
  signInInputSchema,
  signUpInputSchema,
  xpToLevel,
} from '@apexlift/shared';
import { COMPETITIVE_CHALLENGE_METRICS, metrics } from '@top1/engine';
import { withTransaction } from '../db/index.js';
import {
  exerciseRanks,
  exercises,
  foods,
  goals,
  macroGoals,
  metricObservations,
  notifications,
  notificationSettings,
  passwordResetTokens,
  personalWorkspaces,
  presetExercises,
  presets,
  publicDuels,
  sessions,
  users,
} from '../db/schema.js';
import { safeJsonParse } from '../lib/accessControl.js';
import {
  generateId,
  generateOpaqueToken,
  getRefreshExpiryIso,
  hashPasswordAsync,
  hashToken,
  signAccessToken,
  verifyPasswordAsync,
} from '../lib/auth.js';
import {
  buildPasswordResetUrl,
  isEmailDeliveryConfigured,
  sendPasswordResetEmail,
} from '../lib/email.js';
import { nextObservationSequence, syncUserTop1Standings } from '../lib/top1Context.js';
import { localDayKey, normalizeTimeZone } from '../services/calendarService.js';
import { protectedProcedure, publicProcedure, router } from '../trpc.js';

function mapSelectedEquipmentToWorkspaceOptions(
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

async function generateUniqueUsername(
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
    const suffix = attempt === 0 ? String(Math.floor(100 + Math.random() * 900)) : String(Math.floor(1000 + Math.random() * 90000));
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

export const authRouter = router({
  signUp: publicProcedure.input(signUpInputSchema).mutation(async ({ ctx, input }) => {
    const emailLower = input.email.toLowerCase();
    const usernameLower = input.username
      ? input.username.toLowerCase()
      : await generateUniqueUsername(ctx.db, input.displayName);

    const existing = await ctx.db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(or(eq(users.email, emailLower), eq(users.username, usernameLower)))
      .limit(1);

    if (existing.length > 0) {
      const conflictField = existing[0].email === emailLower ? 'email' : 'username';
      throw new TRPCError({
        code: 'CONFLICT',
        message: `That ${conflictField} is already registered.`,
      });
    }

    const nowDate = new Date();
    const now = nowDate.toISOString();
    const userId = generateId('usr');
    const timeZone = normalizeTimeZone(input.timeZone);
    const localDate = localDayKey(nowDate, timeZone);
    const language = input.language ?? 'en';
    const selectedEquipment = input.selectedEquipment ?? ['Barbell', 'Dumbbell', 'Bodyweight'];
    const focusMuscles = input.focusMuscles ?? [];
    const onboardingVariant = input.onboardingVariant ?? 'challenge_first_v1';
    const benchmarkConfirmed =
      input.benchmarkConfirmedByUser === false
        ? false
        : Boolean(
            input.benchmarkConfirmedByUser ||
              (input.onboardingBenchmarks && input.onboardingBenchmarks.length > 0)
          );
    const referralCode = `${usernameLower.slice(0, 6).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
    const avatarConfig = avatarConfigSchema.parse(input.avatarConfig ?? {});

    // Only record initial ranks/benchmarks when the athlete EXPLICITLY confirmed them as real!
    let peakAverageRating = 0;
    let peakAverageRank = 'Unranked';
    const computedBenchmarks: Array<{
      exerciseId: string;
      e1rm: number;
      rating: number;
      tier: string;
      division: number;
    }> = [];

    if (benchmarkConfirmed && input.onboardingBenchmarks && input.onboardingBenchmarks.length > 0) {
      for (const b of input.onboardingBenchmarks) {
        const [ex] = await ctx.db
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
    }

    const passwordHash = await hashPasswordAsync(input.password);
    await ctx.db.insert(users).values({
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
      experiencePoints: 150, // starter onboarding XP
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

    // Seed default macro goals, notification preference & equipment-aware workspace
    const calGoal =
      input.fitnessGoal === 'lose_fat'
        ? 2000
        : input.fitnessGoal === 'build_muscle'
          ? 2750
          : 2400;
    const proteinGoal = Math.round(input.bodyweightKg * 2.1);
    const fatGoal = Math.round((calGoal * 0.25) / 9);
    const carbsGoal = Math.max(80, Math.round((calGoal - proteinGoal * 4 - fatGoal * 9) / 4));

    await ctx.db.insert(macroGoals).values({
      userId,
      dailyCaloriesGoal: calGoal,
      dailyProteinGoal: proteinGoal,
      dailyCarbsGoal: carbsGoal,
      dailyFatGoal: fatGoal,
      updatedAt: now,
    });

    await ctx.db.insert(notificationSettings).values({
      userId,
      reminder: input.notificationsEnabled ?? true,
      updatedAt: now,
    });

    const mappedEq = mapSelectedEquipmentToWorkspaceOptions(selectedEquipment);
    const expMap: Record<string, string> = {
      beginner: 'under_year',
      intermediate: 'one_to_three',
      advanced: 'over_three',
    };
    await ctx.db.insert(personalWorkspaces).values({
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
            input.starterChallengeMetricId && COMPETITIVE_CHALLENGE_METRICS.has(input.starterChallengeMetricId)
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
      await ctx.db.insert(exerciseRanks).values({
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

    // If athlete confirmed one or more starter competitive challenge baselines, save them all honestly
    const starterList: Array<{
      metricId: string;
      value: number;
      loadKg?: number;
      reps?: number;
    }> = [];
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
      let obsSeq = await nextObservationSequence(ctx.db, userId);
      const liftIds = new Set(['bench_1rm', 'squat_1rm', 'deadlift_1rm', 'pullup_1rm']);
      let lastSavedMetricId: string | null = null;
      let lastSavedValue = 0;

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

        await ctx.db.insert(metricObservations).values({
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
        lastSavedValue = Number(item.value.toFixed(3));
      }

      if (lastSavedMetricId) {
        const [createdUser] = await ctx.db.select().from(users).where(eq(users.id, userId)).limit(1);
        if (createdUser) {
          await syncUserTop1Standings(ctx.db, createdUser, { fallbackRankLabel: peakAverageRank });
        }

        // Auto-join pending private duel when the new athlete confirmed a matching baseline
        if (input.pendingDuelCode) {
          const [duel] = await ctx.db
            .select()
            .from(publicDuels)
            .where(
              and(
                eq(publicDuels.code, input.pendingDuelCode.toUpperCase()),
                isNull(publicDuels.revokedAt)
              )
            )
            .limit(1);
          const matchedStarter = duel ? starterList.find((s) => s.metricId === duel.metricId) : undefined;
          if (duel && duel.creatorUserId !== userId && duel.challengerUserId === null && matchedStarter) {
            const baselineNum = Number(matchedStarter.value.toFixed(3));
            await ctx.db
              .update(publicDuels)
              .set({
                challengerUserId: userId,
                challengerDisplayName: input.displayName,
                challengerBaselineValue: baselineNum,
                challengerCurrentValue: baselineNum,
                updatedAt: now,
              })
              .where(eq(publicDuels.id, duel.id));
          } else if (!matchedStarter && lastSavedValue > 0) {
            // No matching metric for duel; skip silently
          }
        }
      }
    }

    // Seed a real starter goal matching onboarding promise
    await ctx.db.insert(goals).values({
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

    // Seed an equipment-aware Day-1 Starter Preset in the athlete's language
    try {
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
        starterIds = ['ex_push_ups', 'ex_pull_ups', 'ex_dips', 'apk_bodyweight_squat', 'ex_plank'];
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

      // Put the athlete's chosen starter challenge first if compatible
      const challengeToEx: Record<string, string> = {
        pushups: 'ex_push_ups',
        pullups: 'ex_pull_ups',
        dips: 'ex_dips',
        dead_hang: 'apk_dead_hang',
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

      const availableEx = await ctx.db
        .select({ id: exercises.id, includesBodyweight: exercises.includesBodyweight })
        .from(exercises);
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

        await ctx.db.insert(presets).values({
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
          await ctx.db.insert(presetExercises).values({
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
    } catch {
      // Non-fatal if exercises table is empty in minimal tests
    }

    const sessionId = generateId('ses');
    const refreshToken = generateOpaqueToken(32);
    await ctx.db.insert(sessions).values({
      id: sessionId,
      userId,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiryIso(),
      createdAt: now,
    });

    const { accessToken, accessTokenExpiresAt } = signAccessToken(userId, sessionId);
    const [createdUser] = await ctx.db.select().from(users).where(eq(users.id, userId)).limit(1);

    return {
      accessToken,
      accessTokenExpiresAt,
      refreshToken,
      user: serializeUser(createdUser),
    };
  }),

  signIn: publicProcedure.input(signInInputSchema).mutation(async ({ ctx, input }) => {
    const idLower = input.identifier.toLowerCase();
    const [user] = await ctx.db
      .select()
      .from(users)
      .where(or(eq(users.email, idLower), eq(users.username, idLower)))
      .limit(1);

    if (!user || !(await verifyPasswordAsync(input.password, user.passwordHash))) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Invalid email/username or password.',
      });
    }

    const now = new Date().toISOString();
    const sessionId = generateId('ses');
    const refreshToken = generateOpaqueToken(32);
    await ctx.db.insert(sessions).values({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiryIso(),
      createdAt: now,
    });

    const { accessToken, accessTokenExpiresAt } = signAccessToken(user.id, sessionId);

    return {
      accessToken,
      accessTokenExpiresAt,
      refreshToken,
      user: serializeUser(user),
    };
  }),

  refreshToken: publicProcedure
    .input(z.object({ refreshToken: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const tokenHash = hashToken(input.refreshToken);
      const [session] = await ctx.db
        .select()
        .from(sessions)
        .where(eq(sessions.refreshTokenHash, tokenHash))
        .limit(1);

      if (!session || session.revokedAt) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Session not found' });
      }
      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Refresh token expired' });
      }

      const [user] = await ctx.db
        .select()
        .from(users)
        .where(eq(users.id, session.userId))
        .limit(1);

      if (!user) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'User not found' });
      }

      const { accessToken, accessTokenExpiresAt } = signAccessToken(user.id, session.id);
      return {
        accessToken,
        accessTokenExpiresAt,
      };
    }),

  removeSession: publicProcedure
    .input(z.object({ refreshToken: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const tokenHash = hashToken(input.refreshToken);
      await ctx.db
        .update(sessions)
        .set({ revokedAt: new Date().toISOString() })
        .where(eq(sessions.refreshTokenHash, tokenHash));
      return { ok: true };
    }),

  requestPasswordReset: publicProcedure
    .input(resetPasswordRequestSchema)
    .mutation(async ({ ctx, input }) => {
      const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
      const emailConfigured = isEmailDeliveryConfigured();

      if (isProd && !emailConfigured) {
        console.error('[auth] RESEND_API_KEY is not configured; cannot send password reset email.');
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Password reset email delivery is currently unavailable. Please contact support.',
        });
      }

      const emailLower = input.email.toLowerCase();
      const [user] = await ctx.db
        .select({ id: users.id, email: users.email, displayName: users.displayName })
        .from(users)
        .where(eq(users.email, emailLower))
        .limit(1);

      if (!user) {
        // Return generic success to avoid email enumeration; devResetToken null
        return { ok: true, devResetToken: null as string | null };
      }

      const token = generateOpaqueToken(16);
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      await ctx.db.insert(passwordResetTokens).values({
        id: generateId('prt'),
        userId: user.id,
        token: hashToken(token),
        expiresAt,
        createdAt: now,
      });

      if (emailConfigured) {
        try {
          await sendPasswordResetEmail({
            to: user.email,
            displayName: user.displayName,
            token,
            resetUrl: buildPasswordResetUrl(token),
          });
        } catch (err) {
          console.error('[auth] Failed to send password reset email:', err);
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Unable to send password reset email right now. Please try again shortly.',
          });
        }
        return { ok: true, devResetToken: null as string | null };
      }

      // Only expose the raw token in local dev/tests when no email provider is configured.
      return { ok: true, devResetToken: token as string | null };
    }),

  resetPassword: publicProcedure
    .input(confirmResetPasswordSchema)
    .mutation(async ({ ctx, input }) => {
      const hashedToken = hashToken(input.token);
      const [record] = await ctx.db
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.token, hashedToken))
        .limit(1);

      if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Reset link is invalid or has expired.',
        });
      }

      const now = new Date().toISOString();
      const nextHash = await hashPasswordAsync(input.newPassword);
      await ctx.db
        .update(users)
        .set({ passwordHash: nextHash, updatedAt: now })
        .where(eq(users.id, record.userId));

      await ctx.db
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(eq(passwordResetTokens.id, record.id));

      // Revoke all existing sessions for this user after a password reset.
      await ctx.db
        .update(sessions)
        .set({ revokedAt: now })
        .where(eq(sessions.userId, record.userId));

      return { ok: true };
    }),

  deleteAccount: protectedProcedure
    .input(z.object({ password: z.string().min(1, 'Please confirm your password.') }))
    .mutation(async ({ ctx, input }) => {
      const ok = await verifyPasswordAsync(input.password, ctx.user.passwordHash);
      if (!ok) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Password confirmation did not match.' });
      }
      const uid = ctx.user.id;
      await withTransaction(ctx.db, async (tx) => {
        await tx.delete(exercises).where(eq(exercises.authorId, uid));
        await tx.delete(foods).where(eq(foods.authorId, uid));
        await tx.delete(notifications).where(eq(notifications.actorId, uid));
        await tx.delete(publicDuels).where(eq(publicDuels.creatorUserId, uid));
        await tx.delete(users).where(eq(users.id, uid));
      });
      return { ok: true };
    }),
});
