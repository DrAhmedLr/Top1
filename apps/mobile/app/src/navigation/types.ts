import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Landing: undefined;
  SignIn: undefined;
  ResetPassword: undefined;
  NewPassword: { token?: string } | undefined;
  OnboardingRankDemo: { duel?: string } | undefined;
  OnboardingCredentials: { fromGuestWorkout?: boolean } | undefined;
};

export type BottomTabParamList = {
  HomeTab: undefined;
  WorkoutsTab: undefined;
  RanksTab: undefined;
};

export type MainStackParamList = {
  BottomNavTabs: NavigatorScreenParams<BottomTabParamList> | undefined;

  // Core Workout Engine
  ExerciseLibrary: { mode?: 'browse' | 'addToWorkout' } | undefined;
  ExerciseDetail: { exerciseId: string };
  NewExercise: undefined;
  NewPreset: undefined;
  PresetDetail: { presetId: string };
  SaveWorkout: undefined;
  WorkoutGenerator:
    | {
        initialMode?: 'smart_next' | 'target_muscles' | 'preset';
        initialPreset?: 'gym' | 'at_home' | 'dumbbells_only' | 'bodyweight' | 'travel' | 'cardio';
        initialIntensity?: 'strength' | 'hypertrophy' | 'endurance';
      }
    | undefined;

  // Progress, Benchmarks & Adaptive Coach
  Bodygraph: { userId?: string; displayName?: string } | undefined;
  BenchmarkLab:
    | {
        initialPillar?: 'all' | 'bodymarkers' | 'strength' | 'recovery';
        initialArea?: 'all' | 'push' | 'pull' | 'lower' | 'running';
        metricId?: string;
        initialMode?: 'retest' | 'correct';
      }
    | undefined;
  CoachHub: { initialTab?: 'today' | 'goals' } | undefined;

  // Private Logs
  PostDetail: { postId: string };
  EditPost: { postId: string };

  // Settings & Privacy
  ProfileSettings: undefined;
  EditProfile: undefined;
};
