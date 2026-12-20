import { TRPCError } from '@trpc/server';
import { and, desc, eq, inArray, lt, notInArray, or } from 'drizzle-orm';
import { z } from 'zod';
import {
  exercises,
  friendships,
  postComments,
  postReactions,
  trainingLedgerEvents,
  users,
  workoutExerciseLogs,
  workoutPosts,
  workoutSets,
} from '../db/schema.js';
import {
  assertCanViewPost,
  getBlockedUserIds,
  PUBLIC_USER_SELECT,
  safeJsonParse,
} from '../lib/accessControl.js';
import {
  deleteWorkoutSession,
  recordWorkoutSession,
} from '../services/workoutService.js';
import { protectedProcedure, router } from '../trpc.js';

const setInputSchema = z.object({
  setType: z.enum(['normal', 'warmup', 'drop', 'failure']).default('normal'),
  weightKg: z.number().min(0),
  reps: z.number().int().min(0),
  durationSeconds: z.number().int().min(0).max(7200).nullable().optional(),
  rpe: z.number().min(5).max(10).nullable().optional(),
  rir: z.number().int().min(0).max(10).nullable().optional(),
  isCompleted: z.boolean().default(false),
});

const exerciseLogInputSchema = z.object({
  exerciseId: z.string(),
  supersetGroup: z.string().nullable().optional(),
  notes: z.string().default(''),
  sets: z.array(setInputSchema).min(1),
});

function visiblePost(post: typeof workoutPosts.$inferSelect, viewer: string) {
  const {
    id,
    userId,
    title,
    caption,
    durationSeconds,
    totalVolumeKg,
    totalSets,
    visibility,
    mediaUrlsJson,
    xpEarned,
    startedAt,
    completedAt,
    createdAt,
  } = post;
  return {
    id,
    userId,
    title,
    caption,
    durationSeconds,
    totalVolumeKg,
    totalSets,
    visibility,
    mediaUrlsJson,
    xpEarned,
    startedAt,
    completedAt,
    createdAt,
    ...(viewer === userId ? { notes: post.notes, presetId: post.presetId } : {}),
  };
}

async function hydratePosts(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  viewerId: string,
  posts: Array<typeof workoutPosts.$inferSelect>,
  blockedSet: Set<string>
) {
  if (posts.length === 0) return [];
  const postIds = posts.map((p) => p.id);
  const userIds = Array.from(new Set(posts.map((p) => p.userId)));

  const [authorRows, allLogs, allReactions, allComments] = await Promise.all([
    db.select(PUBLIC_USER_SELECT).from(users).where(inArray(users.id, userIds)),
    db.select().from(workoutExerciseLogs).where(inArray(workoutExerciseLogs.postId, postIds)),
    db.select().from(postReactions).where(inArray(postReactions.postId, postIds)),
    db.select().from(postComments).where(inArray(postComments.postId, postIds)),
  ]);

  const logIds: string[] = allLogs.map((l: typeof workoutExerciseLogs.$inferSelect) => l.id);
  const exIds: string[] = Array.from(new Set(allLogs.map((l: typeof workoutExerciseLogs.$inferSelect) => l.exerciseId)));

  const [allSets, exRows] = await Promise.all([
    logIds.length > 0
      ? db.select().from(workoutSets).where(inArray(workoutSets.exerciseLogId, logIds))
      : Promise.resolve([]),
    exIds.length > 0
      ? db.select().from(exercises).where(inArray(exercises.id, exIds))
      : Promise.resolve([]),
  ]);

  const authorMap = new Map<string, Record<string, unknown>>(
    authorRows.map((u: Record<string, unknown>) => [String(u.id), u])
  );
  const exMap = new Map<string, typeof exercises.$inferSelect>(
    exRows.map((e: typeof exercises.$inferSelect) => [e.id, e])
  );

  const logsByPost = new Map<string, Array<typeof workoutExerciseLogs.$inferSelect>>();
  for (const l of allLogs) {
    const arr = logsByPost.get(l.postId) ?? [];
    arr.push(l);
    logsByPost.set(l.postId, arr);
  }

  const setsByLog = new Map<string, Array<typeof workoutSets.$inferSelect>>();
  for (const s of allSets) {
    const arr = setsByLog.get(s.exerciseLogId) ?? [];
    arr.push(s);
    setsByLog.set(s.exerciseLogId, arr);
  }

  const reactionsByPost = new Map<string, Array<typeof postReactions.$inferSelect>>();
  for (const r of allReactions) {
    if (blockedSet.has(r.userId)) continue;
    const arr = reactionsByPost.get(r.postId) ?? [];
    arr.push(r);
    reactionsByPost.set(r.postId, arr);
  }

  const commentsByPost = new Map<string, Array<typeof postComments.$inferSelect>>();
  for (const c of allComments) {
    if (blockedSet.has(c.userId)) continue;
    const arr = commentsByPost.get(c.postId) ?? [];
    arr.push(c);
    commentsByPost.set(c.postId, arr);
  }

  return posts.map((p) => {
    const author = authorMap.get(p.userId);
    const logs = (logsByPost.get(p.id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder);
    const reactions = reactionsByPost.get(p.id) ?? [];
    const comments = commentsByPost.get(p.id) ?? [];

    const reactionCounts: Record<string, number> = {};
    let myReaction: string | null = null;
    for (const r of reactions) {
      reactionCounts[r.reactionKey] = (reactionCounts[r.reactionKey] ?? 0) + 1;
      if (r.userId === viewerId) myReaction = r.reactionKey;
    }

    const exercisesSummary = logs.map((l) => ({
      id: l.id,
      exerciseId: l.exerciseId,
      exerciseName: exMap.get(l.exerciseId)?.name ?? 'Exercise',
      bestE1rmKg: l.bestE1rmKg,
      bestRating: l.bestRating,
      bestRankTier: l.bestRankTier,
      bestRankDivision: l.bestRankDivision,
      ...(p.userId === viewerId ? { notes: l.notes } : {}),
      sets: (setsByLog.get(l.id) ?? []).sort((a, b) => a.setIndex - b.setIndex),
    }));

    return {
      ...visiblePost(p, viewerId),
      muscleHeatmap: safeJsonParse<Record<string, number>>(p.muscleHeatmapJson, {}),
      author: author
        ? {
            id: String(author.id),
            username: String(author.username),
            displayName: String(author.displayName),
            avatarConfig: safeJsonParse<Record<string, unknown>>(
              String(author.avatarConfigJson ?? '{}'),
              {}
            ),
            peakAverageRank: String(author.peakAverageRank ?? 'Unranked'),
            peakAverageRating: Number(author.peakAverageRating ?? 0),
            equippedTitleId: String(author.equippedTitleId ?? ''),
            equippedBorderId: String(author.equippedBorderId ?? ''),
          }
        : null,
      exercises: exercisesSummary,
      reactionCounts,
      totalReactions: reactions.length,
      myReaction,
      commentCount: comments.length,
    };
  });
}

const cursorSchema = z
  .object({
    completedAt: z.string(),
    id: z.string(),
  })
  .optional();

export const postRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        clientSessionId: z.string().min(8).max(80).optional(),
        title: z.string().trim().min(1).max(80),
        caption: z.string().max(120).default(''),
        notes: z.string().max(400).default(''),
        presetId: z.string().nullable().optional(),
        durationSeconds: z.number().int().min(0).default(1800),
        visibility: z.enum(['public', 'friends', 'private']).default('private'),
        startedAt: z.string().optional(),
        exercises: z.array(exerciseLogInputSchema).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return recordWorkoutSession(ctx.db, ctx.user, input);
    }),

  myHistory: protectedProcedure
    .input(
      z
        .object({
          limit: z.number().int().min(1).max(50).default(20),
          cursor: cursorSchema,
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const limit = input?.limit ?? 20;
      const conds = [eq(workoutPosts.userId, ctx.user.id)];
      if (input?.cursor) {
        const cursorCond = or(
          lt(workoutPosts.completedAt, input.cursor.completedAt),
          and(
            eq(workoutPosts.completedAt, input.cursor.completedAt),
            lt(workoutPosts.id, input.cursor.id)
          )
        );
        if (cursorCond) conds.push(cursorCond);
      }

      const posts = await ctx.db
        .select()
        .from(workoutPosts)
        .where(and(...conds))
        .orderBy(desc(workoutPosts.completedAt), desc(workoutPosts.id))
        .limit(limit);

      const blockedSet = await getBlockedUserIds(ctx.db, ctx.user.id);
      return hydratePosts(ctx.db, ctx.user.id, posts, blockedSet);
    }),

  feed: protectedProcedure
    .input(
      z
        .object({
          scope: z.enum(['all', 'friends', 'mine']).default('all'),
          limit: z.number().int().min(1).max(50).default(20),
          cursor: cursorSchema,
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const scope = input?.scope ?? 'all';
      const limit = input?.limit ?? 20;

      const blockedSet = await getBlockedUserIds(ctx.db, ctx.user.id);
      const blockedIds = Array.from(blockedSet);

      const friendRows = await ctx.db
        .select()
        .from(friendships)
        .where(eq(friendships.userId, ctx.user.id));
      const friendIds = Array.from(
        new Set(friendRows.map((f) => f.friendId).filter((id) => !blockedSet.has(id)))
      );

      // Push ALL owner/visibility/blocked predicates directly into SQL BEFORE LIMIT
      const conds = [];
      if (scope === 'mine') {
        conds.push(eq(workoutPosts.userId, ctx.user.id));
      } else if (scope === 'friends') {
        const allowed =
          friendIds.length > 0
            ? or(
                eq(workoutPosts.userId, ctx.user.id),
                and(
                  inArray(workoutPosts.userId, friendIds),
                  or(
                    eq(workoutPosts.visibility, 'public'),
                    eq(workoutPosts.visibility, 'friends')
                  )
                )
              )
            : eq(workoutPosts.userId, ctx.user.id);
        if (allowed) conds.push(allowed);
      } else {
        const visParts = [
          eq(workoutPosts.userId, ctx.user.id),
          eq(workoutPosts.visibility, 'public'),
        ];
        if (friendIds.length > 0) {
          const friendsCond = and(
            inArray(workoutPosts.userId, friendIds),
            eq(workoutPosts.visibility, 'friends')
          );
          if (friendsCond) visParts.push(friendsCond);
        }
        const combined = or(...visParts);
        if (combined) conds.push(combined);
      }

      if (scope !== 'mine' && blockedIds.length > 0) {
        conds.push(notInArray(workoutPosts.userId, blockedIds));
      }

      if (input?.cursor) {
        const cursorCond = or(
          lt(workoutPosts.completedAt, input.cursor.completedAt),
          and(
            eq(workoutPosts.completedAt, input.cursor.completedAt),
            lt(workoutPosts.id, input.cursor.id)
          )
        );
        if (cursorCond) conds.push(cursorCond);
      }

      const posts = await ctx.db
        .select()
        .from(workoutPosts)
        .where(conds.length > 0 ? and(...conds) : undefined)
        .orderBy(desc(workoutPosts.completedAt), desc(workoutPosts.id))
        .limit(limit);

      return hydratePosts(ctx.db, ctx.user.id, posts, blockedSet);
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const [p] = await ctx.db
        .select()
        .from(workoutPosts)
        .where(eq(workoutPosts.id, input.id))
        .limit(1);
      if (!p) throw new TRPCError({ code: 'NOT_FOUND', message: 'Workout post not found' });

      await assertCanViewPost(ctx.db, ctx.user.id, p);

      const [author] = await ctx.db
        .select(PUBLIC_USER_SELECT)
        .from(users)
        .where(eq(users.id, p.userId))
        .limit(1);
      const logs = await ctx.db
        .select()
        .from(workoutExerciseLogs)
        .where(eq(workoutExerciseLogs.postId, p.id));

      const logIds = logs.map((l) => l.id);
      const exIds = Array.from(new Set(logs.map((l) => l.exerciseId)));

      const [allSets, exRows] = await Promise.all([
        logIds.length > 0
          ? ctx.db.select().from(workoutSets).where(inArray(workoutSets.exerciseLogId, logIds))
          : Promise.resolve([]),
        exIds.length > 0
          ? ctx.db.select().from(exercises).where(inArray(exercises.id, exIds))
          : Promise.resolve([]),
      ]);

      const exMap = new Map(exRows.map((e) => [e.id, e]));
      const setsByLog = new Map<string, Array<typeof workoutSets.$inferSelect>>();
      for (const s of allSets) {
        const arr = setsByLog.get(s.exerciseLogId) ?? [];
        arr.push(s);
        setsByLog.set(s.exerciseLogId, arr);
      }

      const exercisesDetail = logs
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((l) => ({
          id: l.id,
          exerciseId: l.exerciseId,
          sortOrder: l.sortOrder,
          bestE1rmKg: l.bestE1rmKg,
          bestRating: l.bestRating,
          bestRankTier: l.bestRankTier,
          bestRankDivision: l.bestRankDivision,
          ...(p.userId === ctx.user.id ? { notes: l.notes } : {}),
          exerciseName: exMap.get(l.exerciseId)?.name ?? 'Exercise',
          sets: (setsByLog.get(l.id) ?? []).sort((a, b) => a.setIndex - b.setIndex),
        }));

      return {
        ...visiblePost(p, ctx.user.id),
        muscleHeatmap: safeJsonParse<Record<string, number>>(p.muscleHeatmapJson, {}),
        author: author
          ? {
              id: author.id,
              username: author.username,
              displayName: author.displayName,
              avatarConfig: safeJsonParse<Record<string, unknown>>(author.avatarConfigJson, {}),
              peakAverageRank: author.peakAverageRank,
            }
          : null,
        exercises: exercisesDetail,
      };
    }),

  editPost: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        title: z.string().trim().min(1).max(80).optional(),
        caption: z.string().max(120).optional(),
        notes: z.string().max(400).optional(),
        visibility: z.enum(['public', 'friends', 'private']).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [existing] = await ctx.db
        .select()
        .from(workoutPosts)
        .where(and(eq(workoutPosts.id, input.id), eq(workoutPosts.userId, ctx.user.id)))
        .limit(1);
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Post not found' });

      const nextTitle = input.title ?? existing.title;
      const nextNotes = input.notes ?? existing.notes;
      await ctx.db
        .update(workoutPosts)
        .set({
          title: nextTitle,
          caption: input.caption ?? existing.caption,
          notes: nextNotes,
          visibility: input.visibility ?? existing.visibility,
        })
        .where(eq(workoutPosts.id, input.id));

      // Keep training ledger title/notes synchronized
      const [ledger] = await ctx.db
        .select()
        .from(trainingLedgerEvents)
        .where(
          and(
            eq(trainingLedgerEvents.userId, ctx.user.id),
            eq(trainingLedgerEvents.entityId, input.id)
          )
        )
        .limit(1);
      if (ledger) {
        const data = safeJsonParse<Record<string, unknown>>(ledger.dataJson, {});
        await ctx.db
          .update(trainingLedgerEvents)
          .set({
            dataJson: JSON.stringify({ ...data, title: nextTitle, notes: nextNotes }),
            revision: ledger.revision + 1,
          })
          .where(eq(trainingLedgerEvents.id, ledger.id));
      }
      return { ok: true };
    }),

  getPreviousSets: protectedProcedure
    .input(z.object({ exerciseIds: z.array(z.string()).max(40) }))
    .query(async ({ ctx, input }) => {
      const uniqueIds = Array.from(new Set(input.exerciseIds.filter(Boolean)));
      if (uniqueIds.length === 0) return {} as Record<string, Array<{
        weightKg: number;
        reps: number;
        durationSeconds: number | null;
        setType: string;
        completedAt: string;
      }>>;

      const rows = await ctx.db
        .select({
          logId: workoutExerciseLogs.id,
          exerciseId: workoutExerciseLogs.exerciseId,
          completedAt: workoutPosts.completedAt,
        })
        .from(workoutExerciseLogs)
        .innerJoin(workoutPosts, eq(workoutExerciseLogs.postId, workoutPosts.id))
        .where(
          and(
            eq(workoutPosts.userId, ctx.user.id),
            inArray(workoutExerciseLogs.exerciseId, uniqueIds)
          )
        )
        .orderBy(desc(workoutPosts.completedAt));

      const latestLogByEx = new Map<string, { logId: string; completedAt: string }>();
      for (const r of rows) {
        if (!latestLogByEx.has(r.exerciseId)) {
          latestLogByEx.set(r.exerciseId, { logId: r.logId, completedAt: r.completedAt });
        }
      }

      const logIds = Array.from(latestLogByEx.values()).map((v) => v.logId);
      if (logIds.length === 0) return {};

      const setRows = await ctx.db
        .select()
        .from(workoutSets)
        .where(inArray(workoutSets.exerciseLogId, logIds));

      const setsByLog = new Map<string, Array<typeof workoutSets.$inferSelect>>();
      for (const s of setRows) {
        if (!s.isCompleted) continue;
        const arr = setsByLog.get(s.exerciseLogId) ?? [];
        arr.push(s);
        setsByLog.set(s.exerciseLogId, arr);
      }

      const result: Record<
        string,
        Array<{
          weightKg: number;
          reps: number;
          durationSeconds: number | null;
          setType: string;
          completedAt: string;
        }>
      > = {};

      for (const [exerciseId, info] of latestLogByEx.entries()) {
        const sets = (setsByLog.get(info.logId) ?? [])
          .sort((a, b) => a.setIndex - b.setIndex)
          .filter((s) => s.setType !== 'warmup')
          .map((s) => ({
            weightKg: s.weightKg,
            reps: s.reps,
            durationSeconds: s.durationSeconds ?? null,
            setType: s.setType,
            completedAt: info.completedAt,
          }));
        if (sets.length > 0) {
          result[exerciseId] = sets;
        }
      }

      return result;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return deleteWorkoutSession(ctx.db, ctx.user, input.id);
    }),
});
