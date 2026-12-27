import { TRPCError } from '@trpc/server';
import { users } from '../db/schema.js';

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const PUBLIC_USER_SELECT = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  bio: users.bio,
  avatarConfigJson: users.avatarConfigJson,
  rankingSex: users.rankingSex,
  peakAverageRank: users.peakAverageRank,
  peakAverageRating: users.peakAverageRating,
  overallTopPercent: users.overallTopPercent,
  overallTierLabel: users.overallTierLabel,
  streaks: users.streaks,
  totalWorkouts: users.totalWorkouts,
  experiencePoints: users.experiencePoints,
  lastWorkoutAt: users.lastWorkoutAt,
  equippedTitleId: users.equippedTitleId,
  equippedBorderId: users.equippedBorderId,
  equippedBannerId: users.equippedBannerId,
  equippedMedalIdsJson: users.equippedMedalIdsJson,
  isPublicLeaderboard: users.isPublicLeaderboard,
};

export function assertCanViewPost(
  viewerId: string,
  post: { userId: string; visibility: string }
): void {
  if (post.userId === viewerId) return;
  if (post.visibility === 'public') return;
  throw new TRPCError({ code: 'NOT_FOUND', message: 'Workout post not found' });
}
