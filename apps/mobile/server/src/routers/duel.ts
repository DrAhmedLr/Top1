import { TRPCError } from '@trpc/server';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import crypto from 'node:crypto';
import { z } from 'zod';
import { COMPETITIVE_CHALLENGE_METRICS, metrics } from '@top1/engine';
import { publicDuels, users } from '../db/schema.js';
import { safeJsonParse } from '../lib/accessControl.js';
import { generateId } from '../lib/auth.js';
import { loadUserTop1Context } from '../lib/top1Context.js';
import { protectedProcedure, publicProcedure, router } from '../trpc.js';

const sharedFieldsSchema = z.object({
  showName: z.boolean().default(true),
  showBaseline: z.boolean().default(true),
  showDelta: z.boolean().default(true),
});

function makeDuelCode(): string {
  return crypto.randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase();
}

export const duelRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        metricId: z.string(),
        title: z.string().trim().min(2).max(60).optional(),
        baselineValue: z.number().min(0).max(5000).optional(),
        sharedFields: sharedFieldsSchema.optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!COMPETITIVE_CHALLENGE_METRICS.has(input.metricId)) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Choose a supported TOP1 challenge for a private duel.',
        });
      }
      const metric = metrics.find((m) => m.id === input.metricId);
      if (!metric) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Challenge metric not found.' });
      }

      const t1 = await loadUserTop1Context(ctx.db, ctx.user);
      const baseline = input.baselineValue ?? t1.values[input.metricId];
      if (baseline === undefined || baseline === null) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Log your ${metric.name} baseline first before inviting a friend.`,
        });
      }

      const now = new Date().toISOString();
      const id = generateId('dul');
      const code = makeDuelCode();
      const sharedFields = input.sharedFields ?? {
        showName: true,
        showBaseline: true,
        showDelta: true,
      };
      const title = input.title?.trim() || `${metric.name} Improvement Duel`;

      await ctx.db.insert(publicDuels).values({
        id,
        code,
        creatorUserId: ctx.user.id,
        metricId: metric.id,
        title,
        creatorBaselineValue: Number(baseline.toFixed(3)),
        creatorCurrentValue: Number(baseline.toFixed(3)),
        unit: metric.unit,
        sharedFieldsJson: JSON.stringify(sharedFields),
        createdAt: now,
        updatedAt: now,
      });

      return { id, code, sharePath: `/duel/${code}`, title, metricId: metric.id, unit: metric.unit };
    }),

  listMine: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db
      .select()
      .from(publicDuels)
      .where(
        and(
          isNull(publicDuels.revokedAt),
          or(
            eq(publicDuels.creatorUserId, ctx.user.id),
            eq(publicDuels.challengerUserId, ctx.user.id)
          )
        )
      )
      .orderBy(desc(publicDuels.updatedAt));

    const out = [];
    for (const r of rows) {
      let creatorDisplayName = 'TOP1% Athlete';
      if (r.creatorUserId === ctx.user.id) {
        creatorDisplayName = ctx.user.displayName;
      } else {
        const [creator] = await ctx.db
          .select({ displayName: users.displayName })
          .from(users)
          .where(eq(users.id, r.creatorUserId))
          .limit(1);
        if (creator) creatorDisplayName = creator.displayName;
      }

      out.push({
        id: r.id,
        code: r.code,
        sharePath: `/duel/${r.code}`,
        role: r.creatorUserId === ctx.user.id ? ('creator' as const) : ('challenger' as const),
        metricId: r.metricId,
        title: r.title,
        unit: r.unit,
        creatorDisplayName,
        creatorBaselineValue: r.creatorBaselineValue,
        creatorCurrentValue: r.creatorCurrentValue,
        creatorDelta: Number((r.creatorCurrentValue - r.creatorBaselineValue).toFixed(3)),
        challengerDisplayName: r.challengerDisplayName,
        challengerBaselineValue: r.challengerBaselineValue,
        challengerCurrentValue: r.challengerCurrentValue,
        challengerDelta:
          r.challengerBaselineValue !== null && r.challengerCurrentValue !== null
            ? Number((r.challengerCurrentValue - r.challengerBaselineValue).toFixed(3))
            : null,
        sharedFields: safeJsonParse(r.sharedFieldsJson, {
          showName: true,
          showBaseline: true,
          showDelta: true,
        }),
        createdAt: r.createdAt,
      });
    }
    return out;
  }),

  getByCode: publicProcedure
    .input(z.object({ code: z.string().trim().min(4).max(16) }))
    .query(async ({ ctx, input }) => {
      const [duel] = await ctx.db
        .select()
        .from(publicDuels)
        .where(and(eq(publicDuels.code, input.code.toUpperCase()), isNull(publicDuels.revokedAt)))
        .limit(1);
      if (!duel) throw new TRPCError({ code: 'NOT_FOUND', message: 'This duel link is unavailable or revoked.' });

      const shared = safeJsonParse(duel.sharedFieldsJson, {
        showName: true,
        showBaseline: true,
        showDelta: true,
      });
      const [creator] = shared.showName
        ? await ctx.db
            .select({ displayName: users.displayName })
            .from(users)
            .where(eq(users.id, duel.creatorUserId))
            .limit(1)
        : [];
      const metric = metrics.find((m) => m.id === duel.metricId);

      return {
        code: duel.code,
        title: duel.title,
        metricId: duel.metricId,
        metricName: metric?.name ?? duel.metricId,
        unit: duel.unit,
        polarity: metric?.polarity ?? 1,
        creatorName: shared.showName ? creator?.displayName ?? 'TOP1% Athlete' : 'Private Challenger',
        creatorBaselineValue: shared.showBaseline ? duel.creatorBaselineValue : null,
        creatorCurrentValue: shared.showBaseline ? duel.creatorCurrentValue : null,
        creatorDelta: shared.showDelta
          ? Number((duel.creatorCurrentValue - duel.creatorBaselineValue).toFixed(3))
          : null,
        challengerJoined: duel.challengerUserId !== null,
        challengerDisplayName: duel.challengerDisplayName,
        challengerBaselineValue: shared.showBaseline ? duel.challengerBaselineValue : null,
        challengerCurrentValue: shared.showBaseline ? duel.challengerCurrentValue : null,
        challengerDelta:
          duel.challengerBaselineValue !== null && duel.challengerCurrentValue !== null
            ? Number((duel.challengerCurrentValue - duel.challengerBaselineValue).toFixed(3))
            : null,
        createdAt: duel.createdAt,
      };
    }),

  join: protectedProcedure
    .input(
      z.object({
        code: z.string().trim().min(4).max(16),
        baselineValue: z.number().min(0).max(5000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [duel] = await ctx.db
        .select()
        .from(publicDuels)
        .where(and(eq(publicDuels.code, input.code.toUpperCase()), isNull(publicDuels.revokedAt)))
        .limit(1);
      if (!duel) throw new TRPCError({ code: 'NOT_FOUND', message: 'Duel not found or revoked.' });
      if (duel.creatorUserId === ctx.user.id) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Share this link with a friend to join.' });
      }
      if (duel.challengerUserId && duel.challengerUserId !== ctx.user.id) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'This 1-on-1 duel already has a challenger.',
        });
      }
      const t1 = await loadUserTop1Context(ctx.db, ctx.user);
      const metric = metrics.find((m) => m.id === duel.metricId);
      const resolvedBaseline = input.baselineValue ?? t1.values[duel.metricId];
      if (resolvedBaseline === undefined || resolvedBaseline === null) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Log your ${metric?.name ?? duel.metricId} baseline first before joining this duel.`,
        });
      }
      const roundedBaseline = Number(resolvedBaseline.toFixed(3));
      const currentValue = Number((t1.values[duel.metricId] ?? roundedBaseline).toFixed(3));
      const now = new Date().toISOString();
      await ctx.db
        .update(publicDuels)
        .set({
          challengerUserId: ctx.user.id,
          challengerDisplayName: ctx.user.displayName,
          challengerBaselineValue: roundedBaseline,
          challengerCurrentValue: currentValue,
          updatedAt: now,
        })
        .where(eq(publicDuels.id, duel.id));
      return { ok: true, code: duel.code, metricId: duel.metricId, title: duel.title };
    }),

  revoke: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const [existing] = await ctx.db
        .select()
        .from(publicDuels)
        .where(and(eq(publicDuels.id, input.id), eq(publicDuels.creatorUserId, ctx.user.id)))
        .limit(1);
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Duel not found.' });
      await ctx.db
        .update(publicDuels)
        .set({ revokedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
        .where(eq(publicDuels.id, existing.id));
      return { ok: true };
    }),
});
