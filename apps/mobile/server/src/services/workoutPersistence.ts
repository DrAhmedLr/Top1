import { TRPCError } from '@trpc/server';
import { and, eq } from 'drizzle-orm';
import { withTransaction, type AppDatabase } from '../db/index.js';
import {
  exerciseRanks,
  goals,
  metricObservations,
  trainingLedgerEvents,
  workoutExerciseLogs,
  workoutPosts,
  workoutSets,
} from '../db/schema.js';
import { generateId } from '../lib/auth.js';
import type { UserRow } from '../lib/top1Context.js';
import {
  recalculateUserWorkoutStats,
  type CreateWorkoutInput,
  type ExerciseRankRow,
  type PreparedExerciseLog,
} from './workoutRanking.js';

export async function persistWorkoutSessionRows(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any;
  user: UserRow;
  input: CreateWorkoutInput;
  postId: string;
  totalVolumeKg: number;
  totalSets: number;
  muscleHeatmap: Record<string, number>;
  xpEarned: number;
  now: string;
  preparedLogs: PreparedExerciseLog[];
  rankMap: Map<string, ExerciseRankRow>;
}): Promise<void> {
  const { tx, user, input, postId, totalVolumeKg, totalSets, muscleHeatmap, xpEarned, now, preparedLogs, rankMap } = params;

  await tx.insert(workoutPosts).values({
    id: postId,
    userId: user.id,
    presetId: input.presetId ?? null,
    title: input.title,
    caption: input.caption,
    notes: input.notes,
    durationSeconds: input.durationSeconds,
    totalVolumeKg: Number(totalVolumeKg.toFixed(1)),
    totalSets,
    visibility: input.visibility,
    clientSessionId: input.clientSessionId ?? null,
    cachedResultJson: null,
    mediaUrlsJson: '[]',
    muscleHeatmapJson: JSON.stringify(muscleHeatmap),
    xpEarned,
    startedAt: input.startedAt ?? now,
    completedAt: now,
    createdAt: now,
  });

  for (const pl of preparedLogs) {
    await tx.insert(workoutExerciseLogs).values({
      id: pl.logId,
      postId,
      exerciseId: pl.input.exerciseId,
      sortOrder: pl.sortOrder,
      supersetGroup: pl.input.supersetGroup ?? null,
      notes: pl.input.notes,
      bestE1rmKg: pl.bestE1rmKg,
      bestRating: pl.bestRating,
      bestRankTier: pl.bestRankTier,
      bestRankDivision: pl.bestRankDivision,
    });

    const setRows = pl.input.sets.map((s, si) => ({
      id: generateId('ws'),
      exerciseLogId: pl.logId,
      setIndex: si,
      setType: s.setType,
      weightKg: s.weightKg,
      reps: s.reps,
      durationSeconds: s.durationSeconds ?? null,
      rpe: s.rpe ?? null,
      rir: s.rir ?? null,
      isCompleted: s.isCompleted,
      isPr: pl.prFlags[si] ?? false,
    }));
    if (setRows.length > 0) {
      await tx.insert(workoutSets).values(setRows);
    }
  }

  for (const pl of preparedLogs) {
    if (!pl.rankChanged) continue;
    const latest = rankMap.get(pl.input.exerciseId);
    if (!latest) continue;
    await tx
      .insert(exerciseRanks)
      .values({
        id: latest.id,
        userId: user.id,
        exerciseId: pl.input.exerciseId,
        peakE1rmKg: latest.peakE1rmKg,
        peakRating: latest.peakRating,
        rankTier: latest.rankTier,
        rankDivision: latest.rankDivision,
        postId,
        achievedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [exerciseRanks.userId, exerciseRanks.exerciseId],
        set: {
          peakE1rmKg: latest.peakE1rmKg,
          peakRating: latest.peakRating,
          rankTier: latest.rankTier,
          rankDivision: latest.rankDivision,
          postId,
          achievedAt: now,
          updatedAt: now,
        },
      });
  }
}

export async function advanceGoalsForWorkout(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any;
  userId: string;
  preparedLogs: PreparedExerciseLog[];
  isWarmupOnly: boolean;
  now: string;
}): Promise<void> {
  const { tx, userId, preparedLogs, isWarmupOnly, now } = params;
  const userGoals: Array<typeof goals.$inferSelect> = await tx
    .select()
    .from(goals)
    .where(eq(goals.userId, userId));
  for (const g of userGoals) {
    if (g.completedAt) continue;
    if (g.goalType === 'strength' && g.exerciseId) {
      const matching = preparedLogs.find((pl) => pl.input.exerciseId === g.exerciseId);
      if (matching && matching.bestE1rmKg > g.currentValue) {
        await tx
          .update(goals)
          .set({
            currentValue: matching.bestE1rmKg,
            completedAt: matching.bestE1rmKg >= g.targetValue ? now : null,
          })
          .where(eq(goals.id, g.id));
      }
    } else if (g.goalType === 'consistency' && !isWarmupOnly) {
      const nextVal = g.currentValue + 1;
      await tx
        .update(goals)
        .set({
          currentValue: nextVal,
          completedAt: nextVal >= g.targetValue ? now : null,
        })
        .where(eq(goals.id, g.id));
    }
  }
}

export async function deleteWorkoutSession(
  db: AppDatabase,
  user: UserRow,
  postId: string
): Promise<{ ok: true }> {
  await withTransaction(db, async (tx) => {
    const [existing] = await tx
      .select()
      .from(workoutPosts)
      .where(and(eq(workoutPosts.id, postId), eq(workoutPosts.userId, user.id)))
      .limit(1);
    if (!existing) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Workout post not found' });
    }

    await tx.delete(workoutPosts).where(eq(workoutPosts.id, postId));

    await tx
      .update(trainingLedgerEvents)
      .set({ deleted: true })
      .where(
        and(
          eq(trainingLedgerEvents.userId, user.id),
          eq(trainingLedgerEvents.entityId, postId)
        )
      );

    await tx
      .delete(metricObservations)
      .where(
        and(
          eq(metricObservations.userId, user.id),
          eq(metricObservations.postId, postId),
          eq(metricObservations.source, 'workout_sync')
        )
      );

    await recalculateUserWorkoutStats(tx, user.id);
  });

  return { ok: true };
}
