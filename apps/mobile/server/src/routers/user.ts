import { TRPCError } from '@trpc/server';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import crypto from 'node:crypto';
import { z } from 'zod';
import { updateProfileSchema } from '@apexlift/shared';
import {
  blockedUsers,
  bodyMeasurements,
  coachDecisions,
  customExerciseOntology,
  dailyVaultClaims,
  exerciseRanks,
  exercises,
  foodBundles,
  foodLogs,
  foods,
  friendships,
  goals,
  healthLogs,
  macroGoals,
  metricObservations,
  notificationSettings,
  personalWorkspaces,
  presetExercises,
  presets,
  publicDuels,
  rankHistory,
  scheduleRules,
  trainingLedgerEvents,
  userInventory,
  userMedals,
  userQuests,
  users,
  wearableSnapshots,
  workoutEnvironments,
  workoutExerciseLogs,
  workoutFolders,
  workoutPlans,
  workoutPosts,
  workoutSets,
} from '../db/schema.js';
import { safeJsonParse } from '../lib/accessControl.js';
import { protectedProcedure, publicProcedure, router } from '../trpc.js';
import { serializeUser } from './auth.js';

export const userRouter = router({
  me: protectedProcedure.query(({ ctx }) => {
    return serializeUser(ctx.user);
  }),

  checkUsernameAvailable: publicProcedure
    .input(z.object({ username: z.string().trim().min(3).max(24) }))
    .query(async ({ ctx, input }) => {
      const [found] = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, input.username.toLowerCase()))
        .limit(1);
      return { available: !found };
    }),

  updateProfile: protectedProcedure
    .input(updateProfileSchema)
    .mutation(async ({ ctx, input }) => {
      const updates: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date().toISOString(),
      };
      if (input.displayName !== undefined) updates.displayName = input.displayName;
      if (input.username !== undefined) {
        const nextUsername = input.username.toLowerCase();
        const [taken] = await ctx.db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.username, nextUsername), ne(users.id, ctx.user.id)))
          .limit(1);
        if (taken) {
          throw new TRPCError({ code: 'CONFLICT', message: 'That username is already taken.' });
        }
        updates.username = nextUsername;
      }
      if (input.bio !== undefined) updates.bio = input.bio;
      if (input.rankingSex !== undefined) updates.rankingSex = input.rankingSex;
      if (input.age !== undefined) updates.age = input.age;
      if (input.heightCm !== undefined) updates.heightCm = input.heightCm;
      if (input.bodyweightKg !== undefined) updates.bodyweightKg = input.bodyweightKg;
      if (input.unitWeight !== undefined) updates.unitWeight = input.unitWeight;
      if (input.unitMeasure !== undefined) updates.unitMeasure = input.unitMeasure;
      if (input.themeId !== undefined) updates.themeId = input.themeId;
      if (input.language !== undefined) updates.language = input.language;
      if (input.timeZone !== undefined) updates.timeZone = input.timeZone;
      if (input.weeklyWorkoutGoal !== undefined) updates.weeklyWorkoutGoal = input.weeklyWorkoutGoal;
      if (input.isPublicLeaderboard !== undefined) updates.isPublicLeaderboard = input.isPublicLeaderboard;
      if (input.analyticsConsent !== undefined) updates.analyticsConsent = input.analyticsConsent;
      if (input.avatarConfig !== undefined) {
        updates.avatarConfigJson = JSON.stringify(input.avatarConfig);
      }

      await ctx.db.update(users).set(updates).where(eq(users.id, ctx.user.id));
      const [updated] = await ctx.db
        .select()
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);

      return serializeUser(updated);
    }),

  updatePublicProfile: protectedProcedure
    .input(
      z.object({
        enabled: z.boolean(),
        rotateToken: z.boolean().optional(),
        fields: z
          .object({
            showStanding: z.boolean().default(true),
            showCoverage: z.boolean().default(true),
            showStreak: z.boolean().default(false),
          })
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const nextToken =
        !input.enabled
          ? null
          : input.rotateToken || !ctx.user.publicProfileToken
            ? crypto.randomBytes(12).toString('base64url')
            : ctx.user.publicProfileToken;
      const nextFields = input.fields
        ? JSON.stringify(input.fields)
        : ctx.user.publicProfileFieldsJson;
      await ctx.db
        .update(users)
        .set({
          publicProfileEnabled: input.enabled,
          publicProfileToken: nextToken,
          publicProfileFieldsJson: nextFields,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(users.id, ctx.user.id));
      return {
        enabled: input.enabled,
        token: nextToken,
        sharePath: nextToken ? `/share/card/${nextToken}` : null,
        fields: safeJsonParse(nextFields, {
          showStanding: true,
          showCoverage: true,
          showStreak: false,
        }),
      };
    }),

  exportData: protectedProcedure.query(async ({ ctx }) => {
    const uid = ctx.user.id;
    const [
      posts,
      userPresets,
      folders,
      ranks,
      rHistory,
      observations,
      ledgerEvents,
      workspaces,
      decisions,
      customExRows,
      customFoodRows,
      bundles,
      mGoals,
      measurements,
      nutritionLogs,
      dailyHealth,
      wearables,
      userGoals,
      plans,
      schedRules,
      envs,
      uQuests,
      uMedals,
      vaultClaims,
      inventory,
      notifSettingsRows,
      friendRows,
      blockedRows,
      duels,
      customOnt,
    ] = await Promise.all([
      ctx.db.select().from(workoutPosts).where(eq(workoutPosts.userId, uid)).orderBy(desc(workoutPosts.completedAt)),
      ctx.db.select().from(presets).where(eq(presets.userId, uid)),
      ctx.db.select().from(workoutFolders).where(eq(workoutFolders.userId, uid)),
      ctx.db.select().from(exerciseRanks).where(eq(exerciseRanks.userId, uid)),
      ctx.db.select().from(rankHistory).where(eq(rankHistory.userId, uid)),
      ctx.db.select().from(metricObservations).where(eq(metricObservations.userId, uid)),
      ctx.db.select().from(trainingLedgerEvents).where(eq(trainingLedgerEvents.userId, uid)),
      ctx.db.select().from(personalWorkspaces).where(eq(personalWorkspaces.userId, uid)),
      ctx.db.select().from(coachDecisions).where(eq(coachDecisions.userId, uid)),
      ctx.db.select().from(exercises).where(eq(exercises.authorId, uid)),
      ctx.db.select().from(foods).where(eq(foods.authorId, uid)),
      ctx.db.select().from(foodBundles).where(eq(foodBundles.userId, uid)),
      ctx.db.select().from(macroGoals).where(eq(macroGoals.userId, uid)),
      ctx.db.select().from(bodyMeasurements).where(eq(bodyMeasurements.userId, uid)),
      ctx.db.select().from(foodLogs).where(eq(foodLogs.userId, uid)),
      ctx.db.select().from(healthLogs).where(eq(healthLogs.userId, uid)),
      ctx.db.select().from(wearableSnapshots).where(eq(wearableSnapshots.userId, uid)),
      ctx.db.select().from(goals).where(eq(goals.userId, uid)),
      ctx.db.select().from(workoutPlans).where(eq(workoutPlans.userId, uid)),
      ctx.db.select().from(scheduleRules).where(eq(scheduleRules.userId, uid)),
      ctx.db.select().from(workoutEnvironments).where(eq(workoutEnvironments.userId, uid)),
      ctx.db.select().from(userQuests).where(eq(userQuests.userId, uid)),
      ctx.db.select().from(userMedals).where(eq(userMedals.userId, uid)),
      ctx.db.select().from(dailyVaultClaims).where(eq(dailyVaultClaims.userId, uid)),
      ctx.db.select().from(userInventory).where(eq(userInventory.userId, uid)),
      ctx.db.select().from(notificationSettings).where(eq(notificationSettings.userId, uid)),
      ctx.db.select().from(friendships).where(eq(friendships.userId, uid)),
      ctx.db.select().from(blockedUsers).where(eq(blockedUsers.blockerId, uid)),
      ctx.db.select().from(publicDuels).where(eq(publicDuels.creatorUserId, uid)),
      ctx.db.select().from(customExerciseOntology).where(eq(customExerciseOntology.userId, uid)),
    ]);

    // Nest workout exercise logs + sets inside each exported workout post
    const postIds = posts.map((p) => p.id);
    const logs = postIds.length > 0
      ? await ctx.db.select().from(workoutExerciseLogs).where(inArray(workoutExerciseLogs.postId, postIds))
      : [];
    const logIds = logs.map((l) => l.id);
    const sets = logIds.length > 0
      ? await ctx.db.select().from(workoutSets).where(inArray(workoutSets.exerciseLogId, logIds))
      : [];
    const setsByLog = new Map<string, Array<typeof workoutSets.$inferSelect>>();
    for (const s of sets) {
      const arr = setsByLog.get(s.exerciseLogId) ?? [];
      arr.push(s);
      setsByLog.set(s.exerciseLogId, arr);
    }
    const logsByPost = new Map<string, Array<typeof workoutExerciseLogs.$inferSelect & { sets: Array<typeof workoutSets.$inferSelect> }>>();
    for (const l of logs) {
      const arr = logsByPost.get(l.postId) ?? [];
      arr.push({ ...l, sets: (setsByLog.get(l.id) ?? []).sort((a, b) => a.setIndex - b.setIndex) });
      logsByPost.set(l.postId, arr);
    }

    // Nest preset exercises inside each exported preset
    const presetIds = userPresets.map((p) => p.id);
    const pExRows = presetIds.length > 0
      ? await ctx.db.select().from(presetExercises).where(inArray(presetExercises.presetId, presetIds))
      : [];
    const pExByPreset = new Map<string, Array<typeof presetExercises.$inferSelect>>();
    for (const pe of pExRows) {
      const arr = pExByPreset.get(pe.presetId) ?? [];
      arr.push(pe);
      pExByPreset.set(pe.presetId, arr);
    }

    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      platform: 'TOP1%',
      exportCompleteness: {
        includesNestedWorkoutSets: true,
        includesPresetExercises: true,
        includesTrainingLedger: true,
        includesSettings: true,
        deviceOnlyAssetsExcluded: ['web_workout_photos_local_storage'],
      },
      profile: serializeUser(ctx.user),
      workoutPosts: posts.map((p) => ({
        ...p,
        exercises: (logsByPost.get(p.id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder),
      })),
      workoutFolders: folders,
      presets: userPresets.map((p) => ({
        ...p,
        exercises: (pExByPreset.get(p.id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder),
      })),
      exerciseRanks: ranks,
      rankHistory: rHistory,
      metricObservations: observations,
      trainingLedgerEvents: ledgerEvents,
      personalWorkspace: workspaces[0] ?? null,
      coachDecisions: decisions,
      customExercises: customExRows,
      customExerciseOntology: customOnt,
      customFoods: customFoodRows,
      foodBundles: bundles,
      macroGoals: mGoals[0] ?? null,
      bodyMeasurements: measurements,
      foodLogs: nutritionLogs,
      healthLogs: dailyHealth,
      wearableSnapshots: wearables,
      goals: userGoals,
      workoutPlans: plans,
      scheduleRules: schedRules,
      workoutEnvironments: envs,
      userQuests: uQuests,
      userMedals: uMedals,
      dailyVaultClaims: vaultClaims,
      inventory,
      notificationSettings: notifSettingsRows[0] ?? null,
      friends: friendRows,
      blockedUsers: blockedRows,
      publicDuels: duels,
    };
  }),
});
