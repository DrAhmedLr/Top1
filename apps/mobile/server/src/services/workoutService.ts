import { TRPCError } from '@trpc/server';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  buildTop1WorkoutEventFromPost,
  calculateExerciseRank,
  detectTop1BenchmarkFromSets,
  ratingToRank,
  type RankingSex,
} from '@apexlift/shared';
import { withTransaction, type AppDatabase } from '../db/index.js';
import {
  exerciseRanks,
  exercises,
  goals,
  metricObservations,
  notifications,
  presets,
  quests,
  rankHistory,
  trainingLedgerEvents,
  userQuests,
  users,
  workoutExerciseLogs,
  workoutPosts,
  workoutSets,
} from '../db/schema.js';
import { safeJsonParse } from '../lib/accessControl.js';
import { generateId } from '../lib/auth.js';
import {
  nextLedgerSequence,
  nextObservationSequence,
  syncUserTop1Standings,
  type UserRow,
} from '../lib/top1Context.js';
import {
  computeNextStreak,
  localDayKey,
  normalizeTimeZone,
  questPeriodKey,
} from './calendarService.js';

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

function isConfirmedSet(s: WorkoutSetInput): boolean {
  return s.isCompleted === true && (s.reps > 0 || (s.durationSeconds ?? 0) > 0);
}

function isConfirmedWorkingSet(s: WorkoutSetInput): boolean {
  return isConfirmedSet(s) && s.setType !== 'warmup';
}

export async function recordWorkoutSession(
  db: AppDatabase,
  user: UserRow,
  input: CreateWorkoutInput,
  nowDate = new Date()
): Promise<CreateWorkoutResult> {
  // 1. Idempotency check — returning exact cached payload prevents double-counting on retry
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
        if (cached) {
          return { ...cached, idempotentReplay: true };
        }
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

  // 2. Hard gate: reject sessions with ZERO confirmed sets (never fabricate work from drafts!)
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

  // 3. Validate referenced preset and exercises belong to the user or built-in catalog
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
  const exRows = await db
    .select()
    .from(exercises)
    .where(inArray(exercises.id, uniqueExIds));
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
  const bwKg = user.bodyweightKg;

  try {
    return await withTransaction(db, async (tx) => {
      const existingRanks = await tx
        .select()
        .from(exerciseRanks)
        .where(eq(exerciseRanks.userId, user.id));
      const rankMap = new Map(existingRanks.map((r) => [r.exerciseId, { ...r }]));

      let totalVolumeKg = 0;
      const muscleHeatmap: Record<string, number> = {};
      const rankUps: CreateWorkoutResult['rankUps'] = [];
      let prCount = 0;

      const preparedLogs: Array<{
        logId: string;
        input: WorkoutExerciseLogInput;
        sortOrder: number;
        bestE1rmKg: number;
        bestRating: number;
        bestRankTier: string;
        bestRankDivision: number;
        prFlags: boolean[];
        rankChanged: boolean;
      }> = [];

      for (let i = 0; i < input.exercises.length; i++) {
        const exIn = input.exercises[i];
        const exMeta = exMap.get(exIn.exerciseId);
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
          if (!isConfirmedSet(s)) continue;

          // Only confirmed working sets count toward volume PRs, ranks, and heatmap!
          if (s.setType === 'warmup') continue;

          if (s.reps > 0) {
            totalVolumeKg += s.weightKg * s.reps;
          }

          // Timed exercises (duration_seconds only, reps == 0) do not feed 1RM strength rank formula
          if (s.reps > 0 && exMeta?.inputType !== 'duration_seconds') {
            const res = calculateExerciseRank({
              weightKg: s.weightKg,
              reps: s.reps,
              bodyweightKg: bwKg,
              sex,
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

        // Only mark the single peak set in the exercise as PR when strictly beating previous peak
        if (bestSetIdx >= 0 && bestE1rm > prevPeakE1rm && bestE1rm > 0) {
          prFlags[bestSetIdx] = true;
          prCount += 1;
        }

        // Only populate heatmap for confirmed working sets with actual rating (no fake 200 SR!)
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
          // Update in-memory rankMap immediately so duplicate exercises inside one workout never insert twice!
          rankMap.set(exIn.exerciseId, {
            id: prevRank?.id ?? generateId('rnk'),
            userId: user.id,
            exerciseId: exIn.exerciseId,
            peakE1rmKg: bestE1rm,
            peakRating: bestRating,
            rankTier: bestTier,
            rankDivision: bestDiv,
            postId,
            achievedAt: now,
            updatedAt: now,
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

      // Daily XP & Credits cap scoped to user's LOCAL calendar day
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

      // 4. Insert workout_posts FIRST so FK references are valid for all children
      await tx.insert(workoutPosts).values({
        id: postId,
        userId: user.id,
        presetId: input.presetId ?? null,
        title: input.title,
        caption: input.caption,
        notes: input.notes,
        durationSeconds: input.durationSeconds,
        totalVolumeKg: Number(totalVolumeKg.toFixed(1)),
        totalSets: totalWorkingSets > 0 ? totalWorkingSets : totalConfirmedSets,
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

      // 5. Insert exercise logs & sets (ONLY persisting durationSeconds when timed)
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

      // 6. Persist updated exercise_ranks atomically via onConflictDoUpdate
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

      // 7. Recompute average exercise rank
      const allUserRanks = await tx
        .select()
        .from(exerciseRanks)
        .where(eq(exerciseRanks.userId, user.id));
      const avgRating =
        allUserRanks.length > 0
          ? Math.round(allUserRanks.reduce((sum, r) => sum + r.peakRating, 0) / allUserRanks.length)
          : 0;
      const avgRankInfo = ratingToRank(avgRating);

      // Read fresh user row inside tx for accurate streak calculation
      const [currentUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      const nextStreak = computeNextStreak({
        lastWorkoutAt: currentUser?.lastWorkoutAt ?? user.lastWorkoutAt,
        now: nowDate,
        timeZone: tz,
        currentStreak: currentUser?.streaks ?? user.streaks,
        graceHours: currentUser?.streaksGraceHours ?? user.streaksGraceHours ?? 48,
      });
      const nextLongest = Math.max(currentUser?.longestStreak ?? user.longestStreak, nextStreak);

      // Atomic SQL increments prevent lost updates under concurrent writes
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

      // 8. Advance period-scoped quests (reset cleanly by day/ISO-week in user's timezone!)
      if (!isWarmupOnly) {
        const allQuests = await tx.select().from(quests);
        for (const q of allQuests) {
          if (q.metricKey !== 'workouts' && q.metricKey !== 'sets') continue;
          const periodKey = questPeriodKey(q.category, nowDate, tz);
          const delta = q.metricKey === 'workouts' ? 1 : totalWorkingSets;
          const [uq] = await tx
            .select()
            .from(userQuests)
            .where(
              and(
                eq(userQuests.userId, user.id),
                eq(userQuests.questId, q.id),
                eq(userQuests.periodKey, periodKey)
              )
            )
            .limit(1);
          if (uq) {
            await tx
              .update(userQuests)
              .set({ progress: uq.progress + delta, updatedAt: now })
              .where(eq(userQuests.id, uq.id));
          } else {
            await tx.insert(userQuests).values({
              id: generateId('uq'),
              userId: user.id,
              questId: q.id,
              periodKey,
              progress: delta,
              updatedAt: now,
            });
          }
        }
      }

      // 9. Advance matching goals (strength & consistency)
      const userGoals = await tx.select().from(goals).where(eq(goals.userId, user.id));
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

      // 10. Sync confirmed working sets into TOP1% Training Ledger
      const ledgerSeq = await nextLedgerSequence(tx, user.id);
      const top1Event = buildTop1WorkoutEventFromPost({
        postId,
        sequence: ledgerSeq,
        title: input.title,
        notes: input.notes,
        timeZone: tz,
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

      // 11. Strict benchmark auto-sync (never overwrite a direct manual test with an estimate!)
      const syncedBenchmarks: Array<{ metricId: string; value: number; unit: string }> = [];
      if (!isWarmupOnly) {
        const existingObs = await tx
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
            bodyweightKg: bwKg,
            sets: confirmedWorking,
          });
          if (!detected) continue;

          // Only skip Epley 1RM estimates when a higher-fidelity same-day direct 1RM test exists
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
            bodyWeightKg: bwKg,
            // Youth athletes (<18): never insert invalid adult ageAtMeasurement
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
      }

      const [freshUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      const top1Standing = freshUser
        ? await syncUserTop1Standings(tx, freshUser, {
            fallbackRankLabel: avgRankInfo.label,
          })
        : null;

      const result: CreateWorkoutResult = {
        postId,
        idempotentReplay: false,
        totalVolumeKg: Number(totalVolumeKg.toFixed(1)),
        totalSets: totalWorkingSets > 0 ? totalWorkingSets : totalConfirmedSets,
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
    // Handle concurrent retry race hitting UNIQUE(user_id, client_session_id)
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

  // Rebuild exercise_ranks from remaining workout logs + sets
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

  // Recompute current streak from remaining distinct local dates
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

    // Tombstone ledger events so Physiology & Coach immediately stop counting deleted session
    await tx
      .update(trainingLedgerEvents)
      .set({ deleted: true })
      .where(
        and(
          eq(trainingLedgerEvents.userId, user.id),
          eq(trainingLedgerEvents.entityId, postId)
        )
      );

    // Clear workout-synced benchmark observations tied to this deleted post
    await tx
      .delete(metricObservations)
      .where(
        and(
          eq(metricObservations.userId, user.id),
          eq(metricObservations.postId, postId),
          eq(metricObservations.source, 'workout_sync')
        )
      );

    // Clean up notifications pointing to this deleted post
    const userNotifs = await tx
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id));
    const staleIds = userNotifs
      .filter((n) => {
        const p = safeJsonParse<{ postId?: string }>(n.payloadJson, {});
        return p.postId === postId;
      })
      .map((n) => n.id);
    if (staleIds.length > 0) {
      await tx.delete(notifications).where(inArray(notifications.id, staleIds));
    }

    await recalculateUserWorkoutStats(tx, user.id);
  });

  return { ok: true };
}
