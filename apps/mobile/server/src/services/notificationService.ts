import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/index.js';
import { notifications, notificationSettings } from '../db/schema.js';
import { isBlockedBetween } from '../lib/accessControl.js';
import { generateId } from '../lib/auth.js';

export type NotificationPreferenceKey =
  | 'reminder'
  | 'progress'
  | 'feed'
  | 'comments'
  | 'reactions'
  | 'friends'
  | 'slacking'
  | 'presetDownload'
  | 'rankChallenge'
  | 'announcement';

export async function createNotificationIfAllowed(
  db: AppDatabase,
  params: {
    userId: string;
    actorId?: string | null;
    type: string;
    preferenceKey: NotificationPreferenceKey;
    title: string;
    body: string;
    payload?: Record<string, unknown>;
  }
): Promise<boolean> {
  if (params.actorId && params.actorId !== params.userId) {
    const blocked = await isBlockedBetween(db, params.userId, params.actorId);
    if (blocked) return false;
  }

  const [settings] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, params.userId))
    .limit(1);

  if (settings && settings[params.preferenceKey] === false) {
    return false;
  }

  await db.insert(notifications).values({
    id: generateId('ntf'),
    userId: params.userId,
    actorId: params.actorId ?? null,
    type: params.type,
    title: params.title,
    body: params.body,
    payloadJson: JSON.stringify(params.payload ?? {}),
    createdAt: new Date().toISOString(),
  });
  return true;
}

export async function upsertNotificationSettings(
  db: AppDatabase,
  userId: string,
  updates: Partial<{
    reminder: boolean;
    progress: boolean;
    feed: boolean;
    comments: boolean;
    reactions: boolean;
    friends: boolean;
    slacking: boolean;
    presetDownload: boolean;
    rankChallenge: boolean;
    announcement: boolean;
    reminderWeekdaysJson: string;
    reminderTime: string;
  }>
): Promise<void> {
  const now = new Date().toISOString();
  const [existing] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, userId))
    .limit(1);

  if (existing) {
    await db
      .update(notificationSettings)
      .set({ ...updates, updatedAt: now })
      .where(eq(notificationSettings.userId, userId));
  } else {
    await db.insert(notificationSettings).values({
      userId,
      reminder: updates.reminder ?? true,
      progress: updates.progress ?? true,
      feed: updates.feed ?? true,
      comments: updates.comments ?? true,
      reactions: updates.reactions ?? true,
      friends: updates.friends ?? true,
      slacking: updates.slacking ?? true,
      presetDownload: updates.presetDownload ?? true,
      rankChallenge: updates.rankChallenge ?? true,
      announcement: updates.announcement ?? true,
      reminderWeekdaysJson: updates.reminderWeekdaysJson ?? '[1,3,5]',
      reminderTime: updates.reminderTime ?? '18:00',
      updatedAt: now,
    });
  }
}
