import { desc, gte, isNotNull } from 'drizzle-orm';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db/index.js';
import { appFunnelEvents, cronJobRuns, prospectiveGoalForecasts } from '../db/schema.js';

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

export async function queryMaturedGoalForecasts(db: AppDatabase, limit = 2000) {
  return db
    .select()
    .from(prospectiveGoalForecasts)
    .where(isNotNull(prospectiveGoalForecasts.reached))
    .orderBy(desc(prospectiveGoalForecasts.issuedAt))
    .limit(limit);
}
