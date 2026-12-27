import { router } from '../trpc.js';
import { analyticsRouter } from './analytics.js';
import { authRouter } from './auth.js';
import { coachRouter } from './coach.js';
import { exerciseRouter } from './exercise.js';
import { gamificationRouter } from './gamification.js';
import { healthRouter } from './health.js';
import { physiologyRouter } from './physiology.js';
import { postRouter } from './post.js';
import { presetRouter } from './preset.js';
import { rankRouter } from './rank.js';
import { top1Router } from './top1.js';
import { userRouter } from './user.js';
import { workoutGenerationRouter } from './workoutGeneration.js';

export const appRouter = router({
  health: healthRouter,
  auth: authRouter,
  user: userRouter,
  top1: top1Router,
  coach: coachRouter,
  physiology: physiologyRouter,
  rank: rankRouter,
  exercise: exerciseRouter,
  preset: presetRouter,
  post: postRouter,
  workoutGeneration: workoutGenerationRouter,
  gamification: gamificationRouter,
  analytics: analyticsRouter,
});

export type AppRouter = typeof appRouter;
