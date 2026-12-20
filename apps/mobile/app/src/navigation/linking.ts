import * as Linking from 'expo-linking';
import { getStateFromPath as defaultGetStateFromPath, type LinkingOptions } from '@react-navigation/native';
import type { AuthStackParamList, MainStackParamList } from './types';

export const LEGACY_PATH_ALIASES: Record<string, string> = {
  '/Landing': '/',
  '/SignIn': '/login',
  '/ResetPassword': '/forgot-password',
  '/NewPassword': '/new-password',
  '/OnboardingRankDemo': '/start/check',
  '/OnboardingQuestionnaire': '/start/check',
  '/OnboardingPlanAndGoal': '/start/check',
  '/OnboardingAvatar': '/start/check',
  '/OnboardingCredentials': '/start/account',
  '/start/setup': '/start/check',
  '/start/plan': '/start/check',
  '/start/avatar': '/start/check',
  '/BenchmarkLab': '/ranks/lab',
  '/CoachHub': '/coach',
  // Unified 3-tab aliases & retired routes mapped cleanly (never 404)
  '/today': '/home',
  '/train': '/workouts',
  '/progress': '/ranks',
  '/nutrition': '/home',
  '/nutrition/search': '/home',
  '/recovery/check-in': '/home',
  '/schedule': '/workouts',
  '/shop': '/profile',
  '/themes': '/profile',
  '/leaderboard': '/ranks',
  '/friends': '/profile',
  '/recap': '/ranks',
  '/feedback': '/profile',
  '/notifications': '/home',
  '/settings': '/profile',
  '/settings/avatar': '/profile',
  '/settings/notifications': '/profile',
  '/rank/gallery': '/ranks',
  '/rank/calculator': '/ranks/lab',
  '/rank/prediction': '/coach',
  '/rank/leagues': '/ranks',
  '/progress/streaks': '/ranks',
  '/progress/quests': '/coach',
  '/progress/health': '/home',
};

export function normalizeAppPath(path: string): string {
  const [pathname, search] = path.split('?');
  const mapped = LEGACY_PATH_ALIASES[pathname] ?? pathname;
  return search ? `${mapped}?${search}` : mapped;
}

export const linkingConfig: LinkingOptions<AuthStackParamList & MainStackParamList> = {
  prefixes: [Linking.createURL('/'), 'top1://', 'https://top1.fit'],
  getStateFromPath(path, options) {
    return defaultGetStateFromPath(normalizeAppPath(path), options);
  },
  config: {
    screens: {
      // Streamlined 2-step onboarding
      Landing: '',
      OnboardingRankDemo: 'start/check',
      OnboardingCredentials: 'start/account',
      SignIn: 'login',
      ResetPassword: 'forgot-password',
      NewPassword: 'new-password',
      // 3-Tab Action-First App
      BottomNavTabs: {
        screens: {
          HomeTab: 'home',
          WorkoutsTab: 'workouts',
          RanksTab: 'ranks',
        },
      },
      ExerciseLibrary: 'exercises',
      NewExercise: 'exercises/new',
      ExerciseDetail: 'exercise/:exerciseId',
      NewPreset: 'preset/new',
      PresetDetail: 'preset/:presetId',
      SaveWorkout: 'workout/save',
      WorkoutGenerator: 'generator',
      Bodygraph: 'rank/bodygraph',
      BenchmarkLab: 'ranks/lab',
      CoachHub: 'coach',
      PostDetail: 'post/:postId',
      EditPost: 'post/:postId/edit',
      ProfileSettings: 'profile',
      EditProfile: 'settings/profile',
    },
  },
};
