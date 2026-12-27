import { TRPCError } from '@trpc/server';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import {
  avatarConfigSchema,
  confirmResetPasswordSchema,
  resetPasswordRequestSchema,
  signInInputSchema,
  signUpInputSchema,
} from '@top1/shared';
import { withTransaction } from '../db/index.js';
import { exercises, passwordResetTokens, sessions, users } from '../db/schema.js';
import {
  generateId,
  generateOpaqueToken,
  getRefreshExpiryIso,
  hashPasswordAsync,
  hashToken,
  signAccessToken,
  verifyPasswordAsync,
} from '../lib/auth.js';
import {
  buildPasswordResetUrl,
  isEmailDeliveryConfigured,
  sendPasswordResetEmail,
} from '../lib/email.js';
import { enforceRateLimit } from '../lib/rateLimit.js';
import { localDayKey, normalizeTimeZone } from '../services/calendarService.js';
import { protectedProcedure, publicProcedure, router } from '../trpc.js';
import {
  computeOnboardingBenchmarks,
  provisionSignedUpUserInTx,
} from './auth/onboardingProvisioner.js';
import { generateUniqueUsername, serializeUser } from './auth/userSerializer.js';

export { serializeUser };

export const authRouter = router({
  signUp: publicProcedure.input(signUpInputSchema).mutation(async ({ ctx, input }) => {
    const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    if (isProd && process.env.TOP1_OPEN_SIGNUP !== 'true') {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'TOP1.Fit is currently invitation-only. Apply for the waitlist at top1.fit.',
      });
    }

    await enforceRateLimit(ctx.db, {
      scope: 'auth.signUp.ip',
      identifier: ctx.clientIp ?? 'unknown',
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });

    const emailLower = input.email.toLowerCase();
    const usernameLower = input.username
      ? input.username.toLowerCase()
      : await generateUniqueUsername(ctx.db, input.displayName);

    const existing = await ctx.db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(or(eq(users.email, emailLower), eq(users.username, usernameLower)))
      .limit(1);

    if (existing.length > 0) {
      const conflictField = existing[0].email === emailLower ? 'email' : 'username';
      throw new TRPCError({
        code: 'CONFLICT',
        message: `That ${conflictField} is already registered.`,
      });
    }

    const nowDate = new Date();
    const now = nowDate.toISOString();
    const userId = generateId('usr');
    const timeZone = normalizeTimeZone(input.timeZone);
    const localDate = localDayKey(nowDate, timeZone);
    const language = input.language ?? 'en';
    const selectedEquipment = input.selectedEquipment ?? ['Barbell', 'Dumbbell', 'Bodyweight'];
    const focusMuscles = input.focusMuscles ?? [];
    const onboardingVariant = input.onboardingVariant ?? 'challenge_first_v1';
    const benchmarkConfirmed =
      input.benchmarkConfirmedByUser === false
        ? false
        : Boolean(
            input.benchmarkConfirmedByUser ||
              (input.onboardingBenchmarks && input.onboardingBenchmarks.length > 0)
          );
    const referralCode = `${usernameLower.slice(0, 6).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
    const avatarConfig = avatarConfigSchema.parse(input.avatarConfig ?? {});

    const { peakAverageRating, peakAverageRank, computedBenchmarks } =
      await computeOnboardingBenchmarks(ctx.db, input, benchmarkConfirmed);

    const passwordHash = await hashPasswordAsync(input.password);
    const { createdUser, refreshToken, accessToken, accessTokenExpiresAt } = await withTransaction(
      ctx.db,
      (tx) =>
        provisionSignedUpUserInTx({
          tx,
          userId,
          emailLower,
          usernameLower,
          passwordHash,
          input,
          timeZone,
          localDate,
          now,
          language,
          selectedEquipment,
          focusMuscles,
          onboardingVariant,
          benchmarkConfirmed,
          referralCode,
          avatarConfig,
          peakAverageRating,
          peakAverageRank,
          computedBenchmarks,
        })
    );

    ctx.setRefreshCookie?.(refreshToken);

    return {
      accessToken,
      accessTokenExpiresAt,
      refreshToken,
      user: serializeUser(createdUser),
    };
  }),

  signIn: publicProcedure.input(signInInputSchema).mutation(async ({ ctx, input }) => {
    const idLower = input.identifier.toLowerCase();
    await enforceRateLimit(ctx.db, {
      scope: 'auth.signIn.ip',
      identifier: ctx.clientIp ?? 'unknown',
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    await enforceRateLimit(ctx.db, {
      scope: 'auth.signIn.id',
      identifier: `${ctx.clientIp ?? 'unknown'}:${idLower}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    const [user] = await ctx.db
      .select()
      .from(users)
      .where(or(eq(users.email, idLower), eq(users.username, idLower)))
      .limit(1);

    if (!user || !(await verifyPasswordAsync(input.password, user.passwordHash))) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Invalid email/username or password.',
      });
    }

    const now = new Date().toISOString();
    const sessionId = generateId('ses');
    const refreshToken = generateOpaqueToken(32);
    await ctx.db.insert(sessions).values({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiryIso(),
      createdAt: now,
    });

    const { accessToken, accessTokenExpiresAt } = signAccessToken(user.id, sessionId);
    ctx.setRefreshCookie?.(refreshToken);

    return {
      accessToken,
      accessTokenExpiresAt,
      refreshToken,
      user: serializeUser(user),
    };
  }),

  refreshToken: publicProcedure
    .input(z.object({ refreshToken: z.string().min(1).optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      const rawToken = input?.refreshToken || ctx.refreshCookie || '';
      if (!rawToken) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Session not found' });
      }
      const tokenHash = hashToken(rawToken);
      const [row] = await ctx.db
        .select({ session: sessions, user: users })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(eq(sessions.refreshTokenHash, tokenHash))
        .limit(1);

      if (!row || row.session.revokedAt) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Session not found' });
      }
      if (new Date(row.session.expiresAt).getTime() <= Date.now()) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Refresh token expired' });
      }

      const { accessToken, accessTokenExpiresAt } = signAccessToken(row.user.id, row.session.id);
      return { accessToken, accessTokenExpiresAt };
    }),

  removeSession: publicProcedure
    .input(z.object({ refreshToken: z.string().min(1).optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      const rawToken = input?.refreshToken || ctx.refreshCookie || '';
      if (rawToken) {
        const tokenHash = hashToken(rawToken);
        await ctx.db
          .update(sessions)
          .set({ revokedAt: new Date().toISOString() })
          .where(eq(sessions.refreshTokenHash, tokenHash));
      }
      ctx.setRefreshCookie?.(null);
      return { ok: true };
    }),

  requestPasswordReset: publicProcedure
    .input(resetPasswordRequestSchema)
    .mutation(async ({ ctx, input }) => {
      const emailLower = input.email.toLowerCase();
      await enforceRateLimit(ctx.db, {
        scope: 'auth.resetRequest.ip',
        identifier: ctx.clientIp ?? 'unknown',
        limit: 10,
        windowMs: 60 * 60 * 1000,
      });
      await enforceRateLimit(ctx.db, {
        scope: 'auth.resetRequest.email',
        identifier: `${ctx.clientIp ?? 'unknown'}:${emailLower}`,
        limit: 3,
        windowMs: 15 * 60 * 1000,
      });

      const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
      const emailConfigured = isEmailDeliveryConfigured();

      if (isProd && !emailConfigured) {
        console.error('[auth] RESEND_API_KEY is not configured; cannot send password reset email.');
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Password reset email delivery is currently unavailable. Please contact support.',
        });
      }

      const [user] = await ctx.db
        .select({ id: users.id, email: users.email, displayName: users.displayName })
        .from(users)
        .where(eq(users.email, emailLower))
        .limit(1);

      if (!user) {
        return { ok: true, devResetToken: null as string | null };
      }

      const token = generateOpaqueToken(16);
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      await ctx.db.insert(passwordResetTokens).values({
        id: generateId('prt'),
        userId: user.id,
        token: hashToken(token),
        expiresAt,
        createdAt: now,
      });

      if (emailConfigured) {
        try {
          await sendPasswordResetEmail({
            to: user.email,
            displayName: user.displayName,
            token,
            resetUrl: buildPasswordResetUrl(token),
          });
        } catch (err) {
          console.error('[auth] Failed to send password reset email:', err);
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Unable to send password reset email right now. Please try again shortly.',
          });
        }
        return { ok: true, devResetToken: null as string | null };
      }

      return { ok: true, devResetToken: token as string | null };
    }),

  resetPassword: publicProcedure
    .input(confirmResetPasswordSchema)
    .mutation(async ({ ctx, input }) => {
      await enforceRateLimit(ctx.db, {
        scope: 'auth.resetPassword.ip',
        identifier: ctx.clientIp ?? 'unknown',
        limit: 5,
        windowMs: 15 * 60 * 1000,
      });

      const hashedToken = hashToken(input.token);
      const [record] = await ctx.db
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.token, hashedToken))
        .limit(1);

      if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Reset link is invalid or has expired.',
        });
      }

      const now = new Date().toISOString();
      const nextHash = await hashPasswordAsync(input.newPassword);
      await withTransaction(ctx.db, async (tx) => {
        await tx
          .update(users)
          .set({ passwordHash: nextHash, updatedAt: now })
          .where(eq(users.id, record.userId));
        await tx
          .update(passwordResetTokens)
          .set({ usedAt: now })
          .where(eq(passwordResetTokens.id, record.id));
        await tx
          .update(sessions)
          .set({ revokedAt: now })
          .where(eq(sessions.userId, record.userId));
      });

      ctx.setRefreshCookie?.(null);
      return { ok: true };
    }),

  deleteAccount: protectedProcedure
    .input(z.object({ password: z.string().min(1, 'Please confirm your password.') }))
    .mutation(async ({ ctx, input }) => {
      const ok = await verifyPasswordAsync(input.password, ctx.user.passwordHash);
      if (!ok) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Password confirmation did not match.' });
      }
      const uid = ctx.user.id;
      await withTransaction(ctx.db, async (tx) => {
        await tx.delete(exercises).where(eq(exercises.authorId, uid));
        await tx.delete(users).where(eq(users.id, uid));
      });
      ctx.setRefreshCookie?.(null);
      return { ok: true };
    }),
});
