import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { appFunnelEvents, users } from '../db/schema.js';
import { generateId } from '../lib/auth.js';
import { protectedProcedure, publicProcedure, router } from '../trpc.js';

const funnelStepEnum = z.enum([
  'landing_view',
  'first_result_shown',
  'signup_completed',
  'workout_started',
  'workout_completed',
  'second_workout_7d',
  'comparable_retest_14d',
]);

// Strictly allowlist minimal pseudonymous fields — zero email, notes, weight, or raw measurements.
const funnelEventSchema = z
  .object({
    eventId: z.string().min(8).max(80),
    anonId: z.string().min(8).max(80),
    variant: z.enum(['challenge_first_v1', 'classic_flow']).default('challenge_first_v1'),
    step: funnelStepEnum,
    clientSurface: z.enum(['expo_web', 'expo_ios', 'expo_android']).default('expo_web'),
    isReturning: z.boolean().default(false),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    consentGranted: z.literal(true),
  })
  .strict();

export const analyticsRouter = router({
  recordFunnelEvent: publicProcedure
    .input(funnelEventSchema)
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .insert(appFunnelEvents)
        .values({
          id: generateId('fev'),
          eventId: input.eventId,
          anonId: input.anonId,
          variant: input.variant,
          step: input.step,
          clientSurface: input.clientSurface,
          isReturning: input.isReturning,
          localDate: input.localDate,
          createdAt: new Date().toISOString(),
        })
        .onConflictDoNothing();
      return { ok: true };
    }),

  withdrawConsent: publicProcedure
    .input(z.object({ anonId: z.string().min(8).max(80) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(appFunnelEvents)
        .where(eq(appFunnelEvents.anonId, input.anonId));
      return { ok: true };
    }),

  setAccountConsent: protectedProcedure
    .input(z.object({ analyticsConsent: z.boolean(), anonId: z.string().min(8).max(80).optional() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(users)
        .set({ analyticsConsent: input.analyticsConsent, updatedAt: new Date().toISOString() })
        .where(eq(users.id, ctx.user.id));
      if (!input.analyticsConsent && input.anonId) {
        await ctx.db
          .delete(appFunnelEvents)
          .where(eq(appFunnelEvents.anonId, input.anonId));
      }
      return { ok: true, analyticsConsent: input.analyticsConsent };
    }),
});
