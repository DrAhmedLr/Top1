import { eq, inArray } from 'drizzle-orm';
import {
  calculateExerciseRank,
  ratingToRank,
  type RankingSex,
} from '@top1/shared';
import {
  exerciseRanks,
  exercises,
  users,
  workoutExerciseLogs,
  workoutPosts,
} from '../db/schema.js';
import { safeJsonParse } from '../lib/accessControl.js';
import { generateId } from '../lib/auth.js';
import { syncUserTop1Standings } from '../lib/top1Context.js';
import { localDayKey, normalizeTimeZone } from './calendarService.js';

export interface WorkoutSetInput {
  setType: 'normal' | 'warmup' | 'drop' | 'failure';
  weightKg: number;
  reps: number;
  durationSeconds?: number | null;
  rpe?: number | null;
  rir?: number | null;
  isCompleted: boolean;
}

export interface WorkoutExerciseLogInput {
  exerciseId: string;
  supersetGroup?: string | null;
  notes: string;
  sets: WorkoutSetInput[];
}

export interface CreateWorkoutInput {
  clientSessionId?: string;
  title: string;
  caption: string;
  notes: string;
  presetId?: string | null;
  durationSeconds: number;
  visibility: 'public' | 'friends' | 'private';
  startedAt?: string;
  exercises: WorkoutExerciseLogInput[];
}

export interface CreateWorkoutResult {
  postId: string;
  idempotentReplay: boolean;
  totalVolumeKg: number;
  totalSets: number;
  workingSets: number;
  xpEarned: number;
  creditsEarned: number;
  prCount: number;
  rankUps: Array<{
    exerciseId: string;
    exerciseName: string;
    oldLabel: string;
    newLabel: string;
    newTier: string;
    newDivision: number;
    newRating: number;
  }>;
  newStreak: number;
  newOverallRating: number;
  newOverallRank: string;
  top1Impact: {
    overallPercent: number | null;
    tierLabel: string;
    tierName: string;
    coverageCount: number;
    isProvisional: boolean;
    scientificModelScore: number | null;
    syncedBenchmarks: Array<{ metricId: string; value: number; unit: string }>;
  } | null;
}

export interface PreparedExerciseLog {
  logId: string;
  input: WorkoutExerciseLogInput;
  sortOrder: number;
  bestE1rmKg: number;
  bestRating: number;
  bestRankTier: string;
  bestRankDivision: number;
  prFlags: boolean[];
  rankChanged: boolean;
}

export type ExerciseRow = typeof exercises.$inferSelect;
export type ExerciseRankRow = typeof exerciseRanks.$inferSelect;

export function isConfirmedSet(s: WorkoutSetInput): boolean {
  return s.isCompleted === true && (s.reps > 0 || (s.durationSeconds ?? 0) > 0);
}

export function isConfirmedWorkingSet(s: WorkoutSetInput): boolean {
  return isConfirmedSet(s) && s.setType !== 'warmup';
}

export function evaluateWorkoutExercises(params: {
  exercisesInput: WorkoutExerciseLogInput[];
  exMap: Map<string, ExerciseRow>;
  existingRanks: ExerciseRankRow[];
  userId: string;
  postId: string;
  bodyweightKg: number;
  sex: RankingSex;
  now: string;
}): {
  preparedLogs: PreparedExerciseLog[];
  rankMap: Map<string, ExerciseRankRow>;
  muscleHeatmap: Record<string, number>;
  rankUps: CreateWorkoutResult['rankUps'];
  totalVolumeKg: number;
  prCount: number;
} {
  const rankMap = new Map(params.existingRanks.map((r) => [r.exerciseId, { ...r }]));
  let totalVolumeKg = 0;
  const muscleHeatmap: Record<string, number> = {};
  const rankUps: CreateWorkoutResult['rankUps'] = [];
  let prCount = 0;
  const preparedLogs: PreparedExerciseLog[] = [];

  for (let i = 0; i < params.exercisesInput.length; i++) {
    const exIn = params.exercisesInput[i];
    const exMeta = params.exMap.get(exIn.exerciseId);
    const prevRank = rankMap.get(exIn.exerciseId);
    const prevPeakE1rm = prevRank?.peakE1rmKg ?? 0;

    let bestE1rm = 0;
    let bestRating = 0;
    let bestTier = 'Unranked';
    let bestDiv = 0;
    let bestSetIdx = -1;
    const prFlags = exIn.sets.map(() => false);

    for (let si = 0; si < exIn.sets.length; si++) {
      const s = exIn.sets[si];
      if (!isConfirmedSet(s) || s.setType === 'warmup') continue;

      if (s.reps > 0) {
        totalVolumeKg += s.weightKg * s.reps;
      }

      if (s.reps > 0 && exMeta?.inputType !== 'duration_seconds') {
        const res = calculateExerciseRank({
          weightKg: s.weightKg,
          reps: s.reps,
          bodyweightKg: params.bodyweightKg,
          sex: params.sex,
          standard: exMeta
            ? {
                maleBaseFactor: exMeta.maleBaseFactor,
                femaleBaseFactor: exMeta.femaleBaseFactor,
                includesBodyweight: exMeta.includesBodyweight,
              }
            : undefined,
        });
        if (res.estimatedOneRmKg > bestE1rm) {
          bestE1rm = res.estimatedOneRmKg;
          bestSetIdx = si;
        }
        if (res.rating > bestRating) {
          bestRating = res.rating;
          bestTier = res.tier;
          bestDiv = res.division;
        }
      }
    }

    if (bestSetIdx >= 0 && bestE1rm > prevPeakE1rm && bestE1rm > 0) {
      prFlags[bestSetIdx] = true;
      prCount += 1;
    }

    if (exMeta && bestRating > 0) {
      const primaries = safeJsonParse<string[]>(exMeta.primaryMusclesJson, []);
      for (const m of primaries) {
        muscleHeatmap[m] = Math.max(muscleHeatmap[m] ?? 0, bestRating);
      }
    }

    let rankChanged = false;
    if (bestRating > (prevRank?.peakRating ?? 0)) {
      rankChanged = true;
      const oldLabel = prevRank ? ratingToRank(prevRank.peakRating).label : 'Unranked';
      const newLabel = ratingToRank(bestRating).label;
      if (newLabel !== oldLabel) {
        rankUps.push({
          exerciseId: exIn.exerciseId,
          exerciseName: exMeta?.name ?? 'Exercise',
          oldLabel,
          newLabel,
          newTier: bestTier,
          newDivision: bestDiv,
          newRating: bestRating,
        });
      }
      rankMap.set(exIn.exerciseId, {
        id: prevRank?.id ?? generateId('rnk'),
        userId: params.userId,
        exerciseId: exIn.exerciseId,
        peakE1rmKg: bestE1rm,
        peakRating: bestRating,
        rankTier: bestTier,
        rankDivision: bestDiv,
        postId: params.postId,
        achievedAt: params.now,
        updatedAt: params.now,
      });
    }

    preparedLogs.push({
      logId: generateId('wel'),
      input: exIn,
      sortOrder: i,
      bestE1rmKg: bestE1rm,
      bestRating,
      bestRankTier: bestTier,
      bestRankDivision: bestDiv,
      prFlags,
      rankChanged,
    });
  }

  return { preparedLogs, rankMap, muscleHeatmap, rankUps, totalVolumeKg, prCount };
}

export async function recalculateUserWorkoutStats(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any,
  userId: string
): Promise<void> {
  const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return;

  const remainingPosts: Array<typeof workoutPosts.$inferSelect> = await tx
    .select()
    .from(workoutPosts)
    .where(eq(workoutPosts.userId, userId));

  const totalWorkouts = remainingPosts.length;
  const totalVolumeKg = Number(
    remainingPosts.reduce((sum, p) => sum + (p.totalVolumeKg || 0), 0).toFixed(1)
  );
  const sortedPosts = [...remainingPosts].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );
  const lastWorkoutAt = sortedPosts[0]?.completedAt ?? null;

  await tx.delete(exerciseRanks).where(eq(exerciseRanks.userId, userId));

  let avgRating = 0;
  let avgRankLabel = 'Unranked';
  if (remainingPosts.length > 0) {
    const postIds = remainingPosts.map((p) => p.id);
    const logs: Array<typeof workoutExerciseLogs.$inferSelect> = await tx
      .select()
      .from(workoutExerciseLogs)
      .where(inArray(workoutExerciseLogs.postId, postIds));
    const postDateMap = new Map(remainingPosts.map((p) => [p.id, p.completedAt]));
    const bestByExercise = new Map<
      string,
      {
        e1rm: number;
        rating: number;
        tier: string;
        division: number;
        postId: string;
        achievedAt: string;
      }
    >();

    for (const l of logs) {
      if (l.bestRating <= 0) continue;
      const cur = bestByExercise.get(l.exerciseId);
      if (!cur || l.bestRating > cur.rating) {
        bestByExercise.set(l.exerciseId, {
          e1rm: l.bestE1rmKg,
          rating: l.bestRating,
          tier: l.bestRankTier,
          division: l.bestRankDivision,
          postId: l.postId,
          achievedAt: postDateMap.get(l.postId) ?? new Date().toISOString(),
        });
      }
    }

    const now = new Date().toISOString();
    const newRankRows = Array.from(bestByExercise.entries()).map(([exerciseId, best]) => ({
      id: generateId('rnk'),
      userId,
      exerciseId,
      peakE1rmKg: best.e1rm,
      peakRating: best.rating,
      rankTier: best.tier,
      rankDivision: best.division,
      postId: best.postId,
      achievedAt: best.achievedAt,
      updatedAt: now,
    }));
    if (newRankRows.length > 0) {
      await tx.insert(exerciseRanks).values(newRankRows);
      avgRating = Math.round(
        newRankRows.reduce((sum, r) => sum + r.peakRating, 0) / newRankRows.length
      );
      avgRankLabel = ratingToRank(avgRating).label;
    }
  }

  const tz = normalizeTimeZone(user.timeZone);
  const distinctDays = Array.from(
    new Set(remainingPosts.map((p) => localDayKey(new Date(p.completedAt), tz)))
  ).sort((a, b) => b.localeCompare(a));
  let streak = 0;
  if (distinctDays.length > 0) {
    const today = localDayKey(new Date(), tz);
    const msPerDay = 86400000;
    const diffFromToday = Math.round(
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${distinctDays[0]}T00:00:00Z`)) / msPerDay
    );
    if (diffFromToday <= 2) {
      streak = 1;
      for (let i = 1; i < distinctDays.length; i++) {
        const gap = Math.round(
          (Date.parse(`${distinctDays[i - 1]}T00:00:00Z`) -
            Date.parse(`${distinctDays[i]}T00:00:00Z`)) /
            msPerDay
        );
        if (gap <= 2) streak += 1;
        else break;
      }
    }
  }

  await tx
    .update(users)
    .set({
      totalWorkouts,
      totalVolumeKg,
      lastWorkoutAt,
      streaks: streak,
      peakAverageRating: avgRating,
      peakAverageRank: avgRankLabel,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, userId));

  const [refreshed] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
  if (refreshed) {
    await syncUserTop1Standings(tx, refreshed, { fallbackRankLabel: avgRankLabel });
  }
}
