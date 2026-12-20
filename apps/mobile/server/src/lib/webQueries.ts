import { and, desc, eq, gte, isNull } from 'drizzle-orm';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db/index.js';
import { appFunnelEvents, cronJobRuns, publicDuels, users } from '../db/schema.js';
import { safeJsonParse } from './accessControl.js';
import { loadUserTop1Context } from './top1Context.js';
import { overallPerformance } from '@top1/engine';

export async function queryExpoFunnelAndCron(db: AppDatabase, sinceIso: string) {
  const [events, cronRuns] = await Promise.all([
    db.select().from(appFunnelEvents).where(gte(appFunnelEvents.createdAt, sinceIso)),
    db.select().from(cronJobRuns).orderBy(desc(cronJobRuns.ranAt)).limit(15),
  ]);
  return { events, cronRuns };
}

export async function insertCronJobRun(
  db: AppDatabase,
  params: { jobName: string; status: 'succeeded' | 'unconfigured' | 'failed'; details: unknown }
) {
  await db.insert(cronJobRuns).values({
    id: `cron_${crypto.randomBytes(8).toString('hex')}`,
    jobName: params.jobName,
    status: params.status,
    detailsJson: JSON.stringify(params.details),
    ranAt: new Date().toISOString(),
  });
}

export async function queryPublicDuelByCode(db: AppDatabase, code: string) {
  const [duel] = await db
    .select()
    .from(publicDuels)
    .where(and(eq(publicDuels.code, code.toUpperCase()), isNull(publicDuels.revokedAt)))
    .limit(1);
  if (!duel) return null;

  const shared = safeJsonParse(duel.sharedFieldsJson, {
    showName: true,
    showBaseline: true,
    showDelta: true,
  });
  const [creator] = shared.showName
    ? await db
        .select({ displayName: users.displayName })
        .from(users)
        .where(eq(users.id, duel.creatorUserId))
        .limit(1)
    : [];

  return { duel, shared, creatorName: creator?.displayName ?? null };
}

export async function queryPublicAthleteCardByToken(db: AppDatabase, token: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.publicProfileToken, token), eq(users.publicProfileEnabled, true)))
    .limit(1);
  if (!user) return null;

  const fields = safeJsonParse(user.publicProfileFieldsJson, {
    showStanding: true,
    showCoverage: true,
    showStreak: false,
  });
  const t1 = await loadUserTop1Context(db, user);
  const overall = overallPerformance(t1.values, t1.details, t1.profile);
  const measuredAxes = overall.areas.filter((a) => a.tests.length > 0).map((a) => a.area);

  return { user, fields, overall, measuredAxes };
}
