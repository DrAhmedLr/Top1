import { and, desc, eq, gte } from 'drizzle-orm';
import { workoutPosts } from '../db/schema.js';
import {
  localDayKey,
  localIsoWeekKey,
  localWeekDayKeys,
  normalizeTimeZone,
} from '../services/calendarService.js';
import { protectedProcedure, router } from '../trpc.js';

export const gamificationRouter = router({
  getWeeklyReport: protectedProcedure.query(async ({ ctx }) => {
    const nowDate = new Date();
    const tz = normalizeTimeZone(ctx.user.timeZone);
    const currentWeekKey = localIsoWeekKey(nowDate, tz);
    const weekDayKeys = localWeekDayKeys(nowDate, tz);
    const lookbackIso = new Date(nowDate.getTime() - 14 * 24 * 3600 * 1000).toISOString();

    const posts = await ctx.db
      .select()
      .from(workoutPosts)
      .where(and(eq(workoutPosts.userId, ctx.user.id), gte(workoutPosts.completedAt, lookbackIso)))
      .orderBy(desc(workoutPosts.completedAt));

    const workoutDaysInTz = new Set(
      posts.map((p) => localDayKey(new Date(p.completedAt), tz))
    );
    const thisWeekPosts = posts.filter(
      (p) => localIsoWeekKey(new Date(p.completedAt), tz) === currentWeekKey
    );
    const distinctSessionDaysThisWeek = new Set(
      thisWeekPosts.map((p) => localDayKey(new Date(p.completedAt), tz))
    );
    const totalVolumeKg = thisWeekPosts.reduce((sum, p) => sum + p.totalVolumeKg, 0);
    const totalSets = thisWeekPosts.reduce((sum, p) => sum + p.totalSets, 0);
    const totalMinutes = Math.round(
      thisWeekPosts.reduce((sum, p) => sum + p.durationSeconds, 0) / 60
    );

    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const days = weekDayKeys.map((iso, idx) => ({
      iso,
      label: dayLabels[idx],
      workedOut: workoutDaysInTz.has(iso),
    }));

    const weeklyGoal = Math.max(1, ctx.user.weeklyWorkoutGoal || 4);
    const sessionsThisWeek = distinctSessionDaysThisWeek.size;

    return {
      weekKey: currentWeekKey,
      timeZone: tz,
      workoutsCount: thisWeekPosts.length,
      distinctDaysCount: sessionsThisWeek,
      weeklyGoal,
      remainingToWeeklyGoal: Math.max(0, weeklyGoal - sessionsThisWeek),
      restDaysRespected: true,
      totalVolumeKg: Number(totalVolumeKg.toFixed(1)),
      totalSets,
      totalMinutes,
      streak: ctx.user.streaks,
      longestStreak: ctx.user.longestStreak,
      days,
    };
  }),
});
