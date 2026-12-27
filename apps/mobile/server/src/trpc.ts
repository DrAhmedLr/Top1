import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from './db/index.js';
import { sessions, users } from './db/schema.js';
import { verifyAccessToken } from './lib/auth.js';

export interface TRPCContext {
  db: AppDatabase;
  authorizationHeader?: string;
  clientIp?: string;
  refreshCookie?: string;
  setRefreshCookie?: (token: string | null) => void;
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  const header = ctx.authorizationHeader ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid token' });
  }

  const verified = verifyAccessToken(token);
  if (!verified.ok) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: verified.reason === 'expired' ? 'Token has expired' : 'Invalid token',
    });
  }

  // Single JOIN round-trip instead of sequential sessions + users queries
  const [row] = await ctx.db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, verified.payload.sid))
    .limit(1);

  if (!row || row.session.revokedAt) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Session not found' });
  }

  if (
    row.session.userId !== verified.payload.sub ||
    new Date(row.session.expiresAt).getTime() <= Date.now()
  ) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid session' });
  }

  return next({
    ctx: {
      ...ctx,
      user: row.user,
      session: row.session,
    },
  });
});
