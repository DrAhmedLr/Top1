import { z } from 'zod';
import { MAX_PINNED_GOALS } from '@top1/engine';
import { loadUserTop1Context } from '../lib/top1Context.js';
import { protectedProcedure, publicProcedure, router } from '../trpc.js';
import { logObservationInputSchema, logTop1Observation } from './top1/top1Observations.js';
import {
  clearTop1Observation,
  getTop1MetricHistory,
  getTop1Overview,
  listTop1Metrics,
} from './top1/top1Overview.js';
import {
  exploreTop1Rank,
  getScientificAudit,
  previewGoalProbability,
  simulateTop1Scenario,
  updateTop1Workspace,
} from './top1/top1Protocols.js';

export const top1Router = router({
  getOverview: protectedProcedure.query(({ ctx }) => getTop1Overview(ctx.db, ctx.user)),

  listMetrics: protectedProcedure
    .input(
      z
        .object({
          pillar: z.enum(['all', 'blood', 'bodymarkers', 'strength', 'recovery']).default('all'),
          area: z.enum(['all', 'push', 'pull', 'lower', 'running']).default('all'),
          tier: z
            .enum(['all', 'tier1_everyday', 'tier2_standard', 'tier3_precision'])
            .default('all'),
          includeArchived: z.boolean().default(false),
          query: z.string().optional(),
        })
        .optional()
    )
    .query(({ ctx, input }) => listTop1Metrics(ctx.db, ctx.user, input)),

  getMetricHistory: protectedProcedure
    .input(z.object({ metricId: z.string() }))
    .query(({ ctx, input }) => getTop1MetricHistory(ctx.db, ctx.user, input.metricId)),

  clearObservation: protectedProcedure
    .input(z.object({ metricId: z.string() }))
    .mutation(({ ctx, input }) => clearTop1Observation(ctx.db, ctx.user, input.metricId)),

  getScientificAudit: protectedProcedure.query(({ ctx }) => getScientificAudit(ctx.db, ctx.user)),

  previewGoalProbability: protectedProcedure
    .input(
      z.object({
        metricId: z.string(),
        goalUnit: z.enum(['metric', 'kg']).default('metric'),
        baseline: z.number(),
        target: z.number(),
        weeks: z.number().int().min(4).max(24),
        daysPerWeek: z.number().int().min(1).max(6),
        minutesPerSession: z.number().int().min(15).max(90).default(40),
      })
    )
    .query(({ ctx, input }) => previewGoalProbability(ctx.db, ctx.user, input)),

  logObservation: protectedProcedure
    .input(logObservationInputSchema)
    .mutation(({ ctx, input }) => logTop1Observation(ctx.db, ctx.user, input)),

  simulateScenario: protectedProcedure
    .input(
      z.object({
        targetScore: z.number().min(10).max(100),
        strategy: z.enum(['Easiest first', 'Cardio focus', 'Strength focus', 'Balanced']),
      })
    )
    .query(({ ctx, input }) => simulateTop1Scenario(ctx.db, ctx.user, input)),

  exploreRank: publicProcedure
    .input(
      z.object({
        metricId: z.string(),
        value: z.number(),
        age: z.number().int().min(18).max(120).default(27),
        sex: z.enum(['male', 'female']).default('male'),
        weightKg: z.number().min(30).max(250).default(78),
      })
    )
    .mutation(({ input }) => exploreTop1Rank(input)),

  getWorkspace: protectedProcedure.query(async ({ ctx }) => {
    const t1 = await loadUserTop1Context(ctx.db, ctx.user);
    return t1.workspace;
  }),

  updateWorkspace: protectedProcedure
    .input(
      z.object({
        experience: z.enum(['new', 'under_year', 'one_to_three', 'over_three']).optional(),
        days: z.number().int().min(1).max(7).optional(),
        minutes: z.number().int().min(10).max(180).optional(),
        equipment: z
          .array(z.enum(['none', 'pullup_bar', 'dumbbells', 'barbell', 'machines', 'outdoor']))
          .optional(),
        limitations: z.string().max(240).optional(),
        style: z.enum(['direct', 'supportive', 'minimal']).optional(),
        pinnedMetrics: z.array(z.string()).max(MAX_PINNED_GOALS).optional(),
      })
    )
    .mutation(({ ctx, input }) => updateTop1Workspace(ctx.db, ctx.user, input)),
});
