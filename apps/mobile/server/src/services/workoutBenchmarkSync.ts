import { eq } from 'drizzle-orm';
import {
  buildTop1WorkoutEventFromPost,
  detectTop1BenchmarkFromSets,
} from '@top1/shared';
import { metricObservations, trainingLedgerEvents } from '../db/schema.js';
import { generateId } from '../lib/auth.js';
import {
  nextLedgerSequence,
  nextObservationSequence,
  type UserRow,
} from '../lib/top1Context.js';
import {
  isConfirmedWorkingSet,
  type CreateWorkoutInput,
  type ExerciseRow,
} from './workoutRanking.js';

export async function syncWorkoutToLedgerAndBenchmarks(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any;
  user: UserRow;
  input: CreateWorkoutInput;
  exMap: Map<string, ExerciseRow>;
  postId: string;
  timeZone: string;
  todayLocal: string;
  now: string;
  isWarmupOnly: boolean;
}): Promise<Array<{ metricId: string; value: number; unit: string }>> {
  const { tx, user, input, exMap, postId, timeZone, todayLocal, now, isWarmupOnly } = params;

  const ledgerSeq = await nextLedgerSequence(tx, user.id);
  const top1Event = buildTop1WorkoutEventFromPost({
    postId,
    sequence: ledgerSeq,
    title: input.title,
    notes: input.notes,
    timeZone,
    startedAt: input.startedAt ?? now,
    completedAt: now,
    exercises: input.exercises.map((exIn) => {
      const meta = exMap.get(exIn.exerciseId);
      return {
        exerciseId: exIn.exerciseId,
        exerciseName: meta?.name ?? 'Exercise',
        equipment: meta?.equipment ?? '',
        notes: exIn.notes,
        sets: exIn.sets.filter(isConfirmedWorkingSet),
      };
    }),
  });

  await tx.insert(trainingLedgerEvents).values({
    id: generateId('tle'),
    userId: user.id,
    entityId: top1Event.id,
    sequence: ledgerSeq,
    revision: 1,
    kind: 'workout',
    source: 'personal',
    deleted: false,
    dataJson: JSON.stringify(top1Event.data),
    recordedAt: now,
  });

  const syncedBenchmarks: Array<{ metricId: string; value: number; unit: string }> = [];
  if (isWarmupOnly) return syncedBenchmarks;

  const existingObs: Array<typeof metricObservations.$inferSelect> = await tx
    .select()
    .from(metricObservations)
    .where(eq(metricObservations.userId, user.id));
  const latestDirect1rmByMetric = new Map<string, string>();
  for (const o of existingObs) {
    if (
      !o.cleared &&
      o.entryKind !== 'workout_estimate' &&
      o.source !== 'workout_sync' &&
      o.method === 'direct_1rm'
    ) {
      const prevDate = latestDirect1rmByMetric.get(o.metricId) ?? '';
      const curDate = o.localDate ?? o.measuredAt?.slice(0, 10) ?? '';
      if (curDate >= prevDate) latestDirect1rmByMetric.set(o.metricId, curDate);
    }
  }

  for (const exIn of input.exercises) {
    const meta = exMap.get(exIn.exerciseId);
    if (!meta) continue;
    const confirmedWorking = exIn.sets.filter(isConfirmedWorkingSet);
    if (confirmedWorking.length === 0) continue;

    const detected = detectTop1BenchmarkFromSets({
      exerciseId: exIn.exerciseId,
      exerciseName: meta.name,
      bodyweightKg: user.bodyweightKg,
      sets: confirmedWorking,
    });
    if (!detected) continue;

    if (detected.derivation) {
      const directDate = latestDirect1rmByMetric.get(detected.metricId);
      if (directDate && directDate >= todayLocal) continue;
    }

    const obsSeq = await nextObservationSequence(tx, user.id);
    await tx.insert(metricObservations).values({
      id: generateId('obs'),
      userId: user.id,
      metricId: detected.metricId,
      value: detected.value,
      unit: detected.unit,
      measuredAt: now,
      recordedAt: now,
      sequence: obsSeq,
      method: detected.derivation ? 'epley_estimate' : 'manual',
      derivationJson: detected.derivation ? JSON.stringify(detected.derivation) : null,
      bodyWeightKg: user.bodyweightKg,
      ageAtMeasurement: user.age >= 18 ? user.age : null,
      cleared: false,
      postId,
      localDate: todayLocal,
      entryKind: 'workout_estimate',
      source: 'workout_sync',
    });
    syncedBenchmarks.push({
      metricId: detected.metricId,
      value: detected.value,
      unit: detected.unit,
    });
  }

  return syncedBenchmarks;
}
