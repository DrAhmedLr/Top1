import { TRPCError } from '@trpc/server';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { ratingToRank, type RankingSex } from '@top1/shared';
import { withTransaction, type AppDatabase } from '../db/index.js';
import {
  exerciseRanks,
  exercises,
  presets,
  rankHistory,
  users,
  workoutPosts,
} from '../db/schema.js';
import { safeJsonParse } from '../lib/accessControl.js';
import { generateId } from '../lib/auth.js';
import { syncUserTop1Standings, type UserRow } from '../lib/top1Context.js';
import {
  computeNextStreak,
  localDayKey,
  normalizeTimeZone,
} from './calendarService.js';
import { syncWorkoutToLedgerAndBenchmarks } from './workoutBenchmarkSync.js';
import {
  advanceGoalsForWorkout,
  deleteWorkoutSession,
  persistWorkoutSessionRows,
} from './workoutPersistence.js';
import {
  evaluateWorkoutExercises,
  isConfirmedSet,
  isConfirmedWorkingSet,
  recalculateUserWorkoutStats,
  type CreateWorkoutInput,
  type CreateWorkoutResult,
  type WorkoutExerciseLogInput,
  type WorkoutSetInput,
} from './workoutRanking.js';

export type {
  CreateWorkoutInput,
  CreateWorkoutResult,
  WorkoutExerciseLogInput,
  WorkoutSetInput,
};
export { deleteWorkoutSession, recalculateUserWorkoutStats };

export async function recordWorkoutSession(
  db: AppDatabase,
  user: UserRow,
  input: CreateWorkoutInput,
  nowDate = new Date()
): Promise<CreateWorkoutResult> {
  if (input.clientSessionId) {
    const [existing] = await db
      .select()
      .from(workoutPosts)
      .where(
        and(
          eq(workoutPosts.userId, user.id),
          eq(workoutPosts.clientSessionId, input.clientSessionId)
        )
      )
      .limit(1);
    if (existing) {
      if (existing.cachedResultJson) {
        const cached = safeJsonParse<CreateWorkoutResult | null>(existing.cachedResultJson, null);
        if (cached) return { ...cached, idempotentReplay: true };
      }
      return {
        postId: existing.id,
        idempotentReplay: true,
        totalVolumeKg: existing.totalVolumeKg,
        totalSets: existing.totalSets,
        workingSets: existing.totalSets,
        xpEarned: existing.xpEarned,
        creditsEarned: 0,
        prCount: 0,
        rankUps: [],
        newStreak: user.streaks,
        newOverallRating: user.peakAverageRating,
        newOverallRank: user.peakAverageRank,
        top1Impact: null,
      };
    }
  }

  let totalConfirmedSets = 0;
  let totalWorkingSets = 0;
  for (const exIn of input.exercises) {
    for (const s of exIn.sets) {
      if (isConfirmedSet(s)) totalConfirmedSets += 1;
      if (isConfirmedWorkingSet(s)) totalWorkingSets += 1;
    }
  }
  if (totalConfirmedSets === 0) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Complete at least one set before saving your workout.',
    });
  }

  if (input.presetId) {
    const [preset] = await db
      .select()
      .from(presets)
      .where(eq(presets.id, input.presetId))
      .limit(1);
    if (!preset || (preset.userId !== user.id && !preset.isPublic)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Referenced workout template not found.' });
    }
  }

  const uniqueExIds = Array.from(new Set(input.exercises.map((e) => e.exerciseId)));
  const exRows = await db.select().from(exercises).where(inArray(exercises.id, uniqueExIds));
  const exMap = new Map(exRows.map((e) => [e.id, e]));
  for (const id of uniqueExIds) {
    const meta = exMap.get(id);
    if (!meta || (meta.authorId !== null && meta.authorId !== user.id)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: `Invalid or inaccessible exercise: ${id}` });
    }
  }

  const now = nowDate.toISOString();
  const tz = normalizeTimeZone(user.timeZone);
  const todayLocal = localDayKey(nowDate, tz);
  const postId = generateId('pst');
  const sex = user.rankingSex as RankingSex;

  try {
    return await withTransaction(db, async (tx) => {
      const existingRanks = await tx
        .select()
        .from(exerciseRanks)
        .where(eq(exerciseRanks.userId, user.id));

      const { preparedLogs, rankMap, muscleHeatmap, rankUps, totalVolumeKg, prCount } =
        evaluateWorkoutExercises({
          exercisesInput: input.exercises,
          exMap,
          existingRanks,
          userId: user.id,
          postId,
          bodyweightKg: user.bodyweightKg,
          sex,
          now,
        });

      const dayStartIso = `${todayLocal}T00:00:00.000Z`;
      const lookbackIso = new Date(nowDate.getTime() - 36 * 3600000).toISOString();
      const recentPosts = await tx
        .select({ xpEarned: workoutPosts.xpEarned, completedAt: workoutPosts.completedAt })
        .from(workoutPosts)
        .where(
          and(
            eq(workoutPosts.userId, user.id),
            gte(workoutPosts.completedAt, lookbackIso < dayStartIso ? lookbackIso : dayStartIso)
          )
        );
      const todayXpSoFar = recentPosts
        .filter((p) => localDayKey(new Date(p.completedAt), tz) === todayLocal)
        .reduce((sum, p) => sum + p.xpEarned, 0);

      const isWarmupOnly = totalWorkingSets === 0;
      const rawXp = isWarmupOnly
        ? 40
        : 120 + totalWorkingSets * 10 + prCount * 40 + rankUps.length * 60;
      const xpEarned = Math.max(0, Math.min(rawXp, Math.max(0, 2500 - todayXpSoFar)));
      const rawCredits = isWarmupOnly ? 10 : 35 + prCount * 15 + rankUps.length * 25;
      const creditsEarned = xpEarned > 0 ? Math.min(rawCredits, 500) : 0;

      const totalSets = totalWorkingSets > 0 ? totalWorkingSets : totalConfirmedSets;

      await persistWorkoutSessionRows({
        tx,
        user,
        input,
        postId,
        totalVolumeKg,
        totalSets,
        muscleHeatmap,
        xpEarned,
        now,
        preparedLogs,
        rankMap,
      });

      const allUserRanks = await tx
        .select()
        .from(exerciseRanks)
        .where(eq(exerciseRanks.userId, user.id));
      const avgRating =
        allUserRanks.length > 0
          ? Math.round(allUserRanks.reduce((sum, r) => sum + r.peakRating, 0) / allUserRanks.length)
          : 0;
      const avgRankInfo = ratingToRank(avgRating);

      const [currentUser] = await tx.select().from(users).where(eq(users.id, user.id)).limit(1);
      const nextStreak = computeNextStreak({
        lastWorkoutAt: currentUser?.lastWorkoutAt ?? user.lastWorkoutAt,
        now: nowDate,
        timeZone: tz,
        currentStreak: currentUser?.streaks ?? user.streaks,
        graceHours: currentUser?.streaksGraceHours ?? user.streaksGraceHours ?? 48,
      });
      const nextLongest = Math.max(currentUser?.longestStreak ?? user.longestStreak, nextStreak);

      await tx
        .update(users)
        .set({
          experiencePoints: sql`${users.experiencePoints} + ${xpEarned}`,
          credits: sql`${users.credits} + ${creditsEarned}`,
          streaks: nextStreak,
          longestStreak: nextLongest,
          lastWorkoutAt: now,
          totalWorkouts: sql`${users.totalWorkouts} + 1`,
          totalVolumeKg: sql`ROUND(${users.totalVolumeKg} + ${Number(totalVolumeKg.toFixed(1))}, 1)`,
          peakAverageRating: avgRating,
          peakAverageRank: avgRankInfo.label,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await tx.insert(rankHistory).values({
        id: generateId('rh'),
        userId: user.id,
        exerciseId: null,
        rating: avgRating,
        rankTier: avgRankInfo.tier,
        rankDivision: avgRankInfo.division,
        recordedAt: now,
      });

      await advanceGoalsForWorkout({ tx, userId: user.id, preparedLogs, isWarmupOnly, now });

      const syncedBenchmarks = await syncWorkoutToLedgerAndBenchmarks({
        tx,
        user,
        input,
        exMap,
        postId,
        timeZone: tz,
        todayLocal,
        now,
        isWarmupOnly,
      });

      const [freshUser] = await tx.select().from(users).where(eq(users.id, user.id)).limit(1);
      const top1Standing = freshUser
        ? await syncUserTop1Standings(tx, freshUser, { fallbackRankLabel: avgRankInfo.label })
        : null;

      const result: CreateWorkoutResult = {
        postId,
        idempotentReplay: false,
        totalVolumeKg: Number(totalVolumeKg.toFixed(1)),
        totalSets,
        workingSets: totalWorkingSets,
        xpEarned,
        creditsEarned,
        prCount,
        rankUps,
        newStreak: nextStreak,
        newOverallRating: avgRating,
        newOverallRank:
          top1Standing?.overall.overall != null
            ? top1Standing.badge.topLabel
            : avgRankInfo.label,
        top1Impact: top1Standing
          ? {
              overallPercent: top1Standing.overall.overall?.percent ?? null,
              tierLabel: top1Standing.badge.topLabel,
              tierName: top1Standing.badge.tierName,
              coverageCount: top1Standing.coverageSummary.coverageCount,
              isProvisional: top1Standing.coverageSummary.isProvisional,
              scientificModelScore:
                !top1Standing.isYouthProfile && top1Standing.scientific.ready
                  ? Number(top1Standing.scientific.modelScore.toFixed(1))
                  : null,
              syncedBenchmarks,
            }
          : null,
      };

      await tx
        .update(workoutPosts)
        .set({ cachedResultJson: JSON.stringify(result) })
        .where(eq(workoutPosts.id, postId));

      return result;
    });
  } catch (err) {
    if (input.clientSessionId && err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
      const [existing] = await db
        .select()
        .from(workoutPosts)
        .where(
          and(
            eq(workoutPosts.userId, user.id),
            eq(workoutPosts.clientSessionId, input.clientSessionId)
          )
        )
        .limit(1);
      if (existing?.cachedResultJson) {
        const cached = safeJsonParse<CreateWorkoutResult | null>(existing.cachedResultJson, null);
        if (cached) return { ...cached, idempotentReplay: true };
      }
    }
    throw err;
  }
}
