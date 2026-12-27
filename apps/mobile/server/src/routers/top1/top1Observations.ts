import { TRPCError } from '@trpc/server';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  allowedMethods,
  challengeProgress,
  COMPETITIVE_CHALLENGE_METRICS,
  metrics,
  normalizeMeasurementMetadata,
  overallChangeForSave,
  valid,
  type MeasurementDetails,
  type MeasurementMethod,
} from '@top1/engine';
import { topPercentToBadge } from '@top1/shared';
import type { AppDatabase } from '../../db/index.js';
import { metricObservations, users } from '../../db/schema.js';
import { generateId } from '../../lib/auth.js';
import {
  loadUserTop1Context,
  nextObservationSequence,
  syncUserTop1Standings,
  type UserRow,
} from '../../lib/top1Context.js';
import { safeMeasurementTimestamp } from '../../services/calendarService.js';

export const methodEnum = z
  .enum([
    'manual',
    'lab',
    'direct_cpet',
    'cooper_estimate',
    'wearable_estimate',
    'dynamometer_single_hand',
    'dexa',
    'skinfold_estimate',
    'direct_1rm',
    'epley_estimate',
    'device',
  ])
  .optional();

export const logObservationInputSchema = z.object({
  metricId: z.string(),
  value: z.number(),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  measuredAt: z.string().optional(),
  mode: z.enum(['retest', 'correct']).default('retest'),
  observationId: z.string().optional(),
  method: methodEnum,
  exerciseMode: z.enum(['treadmill', 'cycle']).optional(),
  protocol: z.record(z.unknown()).optional(),
  ageAtMeasurement: z.number().int().min(18).max(120).optional(),
  bodyWeightKg: z.number().min(25).max(350).optional(),
  derivation: z
    .object({
      formula: z.enum([
        'epley_ratio_v1',
        'pullup_ratio_v1',
        'cooper_v1',
        'skinfold_v1',
        'jackson_pollock_male_3site_v1',
        'jackson_pollock_female_3site_v1',
      ]),
      inputs: z.array(z.number()),
      bodyWeightKg: z.number().optional(),
    })
    .optional(),
});

export async function logTop1Observation(
  db: AppDatabase,
  user: UserRow,
  input: z.infer<typeof logObservationInputSchema>
) {
  const metric = metrics.find((m) => m.id === input.metricId);
  if (!metric) {
    throw new TRPCError({ code: 'NOT_FOUND', message: `Unknown metric: ${input.metricId}` });
  }
  if (!valid(metric, input.value)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `Value ${input.value} is outside valid bounds (${metric.min}–${metric.max} ${metric.unit}) for ${metric.name}.`,
    });
  }

  const t1 = await loadUserTop1Context(db, user);
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const measuredAt = input.localDate
    ? safeMeasurementTimestamp(input.localDate, nowDate, t1.timeZone)
    : input.measuredAt ?? now;
  const localDate = input.localDate ?? measuredAt.slice(0, 10);

  const permittedMethods = allowedMethods(metric.id);
  const defaultMethod: MeasurementMethod =
    input.method ??
    (permittedMethods[0] as MeasurementMethod | undefined) ??
    (metric.pillar === 'bodymarkers'
      ? 'lab'
      : metric.pillar === 'recovery'
        ? 'device'
        : ['bench_1rm', 'squat_1rm', 'deadlift_1rm', 'pullup_1rm'].includes(metric.id)
          ? 'direct_1rm'
          : 'manual');

  if (input.method && permittedMethods.length > 0 && !permittedMethods.includes(input.method)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `Method "${input.method}" is not compatible with ${metric.name}. Allowed: ${permittedMethods.join(', ')}.`,
    });
  }

  const effectiveAge = t1.isYouthProfile
    ? undefined
    : input.ageAtMeasurement ?? t1.profile.age;

  const detail: MeasurementDetails = {
    method: defaultMethod,
    measuredAt,
    source: 'mobile',
    ...(effectiveAge !== undefined ? { ageAtMeasurement: effectiveAge } : {}),
    ...(input.exerciseMode ? { exerciseMode: input.exerciseMode } : {}),
    ...(input.protocol ? { protocol: input.protocol as unknown as MeasurementDetails['protocol'] } : {}),
    ...(input.derivation ? { derivation: input.derivation as MeasurementDetails['derivation'] } : {}),
  };

  try {
    normalizeMeasurementMetadata({ [metric.id]: detail }, { now: nowDate.getTime() });
  } catch (err) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: err instanceof Error ? err.message : 'Invalid measurement protocol or date.',
    });
  }

  const effectiveProfile = {
    ...t1.profile,
    weight: input.bodyWeightKg ?? t1.profile.weight,
  };

  const saveDelta = overallChangeForSave(
    metric.id,
    input.value,
    detail,
    t1.values,
    t1.details,
    t1.profile,
    effectiveProfile,
    nowDate.getTime()
  );

  let savedId = '';
  if (input.mode === 'correct') {
    const targetObs = input.observationId
      ? t1.observations.find((o) => o.id === input.observationId && o.metricId === metric.id)
      : [...t1.observations].reverse().find((o) => o.metricId === metric.id && !o.cleared);
    if (targetObs) {
      savedId = targetObs.id;
      await db
        .update(metricObservations)
        .set({
          value: Number(input.value.toFixed(3)),
          measuredAt,
          localDate,
          recordedAt: now,
          method: defaultMethod,
          exerciseMode: input.exerciseMode ?? null,
          protocolJson: input.protocol ? JSON.stringify(input.protocol) : null,
          derivationJson: input.derivation ? JSON.stringify(input.derivation) : null,
          ageAtMeasurement: effectiveAge ?? null,
          bodyWeightKg: input.bodyWeightKg ?? user.bodyweightKg,
          entryKind: 'test',
          cleared: false,
        })
        .where(and(eq(metricObservations.id, targetObs.id), eq(metricObservations.userId, user.id)));
    }
  }

  if (!savedId) {
    const seq = await nextObservationSequence(db, user.id);
    savedId = generateId('obs');
    await db.insert(metricObservations).values({
      id: savedId,
      userId: user.id,
      metricId: metric.id,
      value: Number(input.value.toFixed(3)),
      unit: metric.unit,
      measuredAt,
      localDate,
      recordedAt: now,
      sequence: seq,
      method: defaultMethod,
      exerciseMode: input.exerciseMode ?? null,
      protocolJson: input.protocol ? JSON.stringify(input.protocol) : null,
      derivationJson: input.derivation ? JSON.stringify(input.derivation) : null,
      ageAtMeasurement: effectiveAge ?? null,
      bodyWeightKg: input.bodyWeightKg ?? user.bodyweightKg,
      cleared: false,
      entryKind: 'test',
      source: 'mobile',
    });
  }

  const xpGain =
    input.mode === 'correct'
      ? 0
      : saveDelta && (saveDelta.previous === null || saveDelta.current < saveDelta.previous)
        ? 100
        : 40;
  const creditsGain = input.mode === 'correct' ? 0 : 20;
  if (xpGain > 0 || creditsGain > 0) {
    await db
      .update(users)
      .set({
        experiencePoints: sql`${users.experiencePoints} + ${xpGain}`,
        credits: sql`${users.credits} + ${creditsGain}`,
      })
      .where(eq(users.id, user.id));
  }

  const [freshUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const synced = await syncUserTop1Standings(db, freshUser ?? user);
  const metricProg = COMPETITIVE_CHALLENGE_METRICS.has(metric.id)
    ? challengeProgress(metric.id, input.value, effectiveProfile)
    : null;
  const prevBadge = topPercentToBadge(saveDelta?.previous ?? null);
  const nextBadge = topPercentToBadge(saveDelta?.current ?? synced.overall.overall?.percent ?? null);
  const tierImproved =
    input.mode !== 'correct' &&
    saveDelta !== null &&
    (saveDelta.previous === null ||
      (saveDelta.current < saveDelta.previous && prevBadge.topLabel !== nextBadge.topLabel));

  return {
    observationId: savedId,
    metricId: metric.id,
    metricName: metric.name,
    value: Number(input.value.toFixed(3)),
    unit: metric.unit,
    mode: input.mode,
    metricProgress: metricProg,
    overallChange: saveDelta,
    overallBadge: nextBadge,
    coverageSummary: synced.coverageSummary,
    scientificModelScore:
      !synced.isYouthProfile && synced.scientific.ready
        ? Number(synced.scientific.modelScore.toFixed(1))
        : null,
    tierImproved,
    xpEarned: xpGain,
  };
}
