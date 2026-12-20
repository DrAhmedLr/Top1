import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AvatarConfig, MeasureUnit, RankingSex, WeightUnit } from '@apexlift/shared';
import {
  ACCESS_TOKEN_KEY,
  deleteSecureItem,
  REFRESH_TOKEN_KEY,
  setSecureItem,
  TOKEN_EXPIRY_KEY,
} from './storage';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  avatarConfig: AvatarConfig;
  rankingSex: RankingSex;
  age: number;
  heightCm: number;
  bodyweightKg: number;
  unitWeight: WeightUnit;
  unitMeasure: MeasureUnit;
  themeId: string;
  language: string;
  fitnessGoal: string;
  experienceLevel: string;
  experiencePoints: number;
  level: number;
  levelProgress: number;
  credits: number;
  streaks: number;
  longestStreak: number;
  weeklyWorkoutGoal: number;
  lastWorkoutAt: string | null;
  peakAverageRank: string;
  peakAverageRating: number;
  overallTopPercent?: number | null;
  overallTierLabel?: string;
  scientificModelScore?: number | null;
  timeZone?: string;
  isPublicLeaderboard?: boolean;
  publicProfileEnabled?: boolean;
  publicProfileToken?: string | null;
  publicProfileFields?: {
    showStanding: boolean;
    showCoverage: boolean;
    showStreak: boolean;
  };
  onboardingVariant?: string;
  focusMuscles?: string[];
  analyticsConsent?: boolean;
  totalWorkouts: number;
  totalVolumeKg: number;
  equippedTitleId: string;
  equippedBorderId: string;
  equippedBannerId: string;
  equippedMedalIds: string[];
  referralCode: string;
  isProDemo: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface CompletedGuestWorkout {
  clientSessionId: string;
  title: string;
  durationSeconds: number;
  startedAt: string;
  totalSets: number;
  totalVolumeKg: number;
  exercises: Array<{
    exerciseId: string;
    notes: string;
    sets: Array<{
      setType: 'normal' | 'warmup' | 'drop' | 'failure';
      weightKg: number;
      reps: number;
      durationSeconds: number | null;
      rpe: number | null;
      rir: number | null;
      isCompleted: boolean;
    }>;
  }>;
}

export interface OnboardingDraft {
  displayName: string;
  fitnessGoal: 'build_muscle' | 'get_stronger' | 'lose_fat' | 'athletic';
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
  weeklyWorkoutGoal: number;
  rankingSex: RankingSex;
  age: number;
  heightCm: number;
  bodyweightKg: number;
  unitWeight: WeightUnit;
  unitMeasure: MeasureUnit;
  selectedEquipment: string[];
  equipmentTier: 'bodyweight' | 'dumbbells' | 'gym';
  focusMuscles: string[];
  onboardingStep: number;
  starterChallengeMetricId: string;
  starterChallengeValue: number | null;
  benchmarkExerciseId: string;
  benchmarkWeightKg: number;
  benchmarkReps: number;
  benchmarkConfirmedByUser: boolean;
  benchmarkIsDemoExample: boolean;
  pendingDuelCode: string | null;
  completedGuestWorkout: CompletedGuestWorkout | null;
  demoRating: number;
  demoRankLabel: string;
  avatarConfig: AvatarConfig;
  notificationsEnabled: boolean;
}

const DEFAULT_ONBOARDING_DRAFT: OnboardingDraft = {
  displayName: '',
  fitnessGoal: 'build_muscle',
  experienceLevel: 'intermediate',
  weeklyWorkoutGoal: 3,
  rankingSex: 'Male',
  age: 24,
  heightCm: 178,
  bodyweightKg: 75,
  unitWeight: 'kg',
  unitMeasure: 'cm',
  selectedEquipment: ['Bodyweight'],
  equipmentTier: 'bodyweight',
  focusMuscles: ['Upper Chest', 'Lats', 'Quadriceps'],
  onboardingStep: 0,
  starterChallengeMetricId: 'pushups',
  starterChallengeValue: null,
  benchmarkExerciseId: 'ex_push_ups',
  benchmarkWeightKg: 0,
  benchmarkReps: 0,
  benchmarkConfirmedByUser: false,
  benchmarkIsDemoExample: false,
  pendingDuelCode: null,
  completedGuestWorkout: null,
  demoRating: 0,
  demoRankLabel: 'Unranked',
  avatarConfig: {
    skinTone: '#E0AC69',
    hairStyle: 'fade',
    hairColor: '#1F1A17',
    outfitColor: '#59B9F9',
    accessory: 'headphones',
    backgroundColor: '#1A1524',
  },
  notificationsEnabled: true,
};

interface AuthState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  passwordResetMode: boolean;
  onboardingDraft: OnboardingDraft;
  setHydrated: (hydrated: boolean) => void;
  setPasswordResetMode: (active: boolean) => void;
  setSession: (payload: {
    accessToken: string;
    accessTokenExpiresAt: number;
    refreshToken: string;
    user: UserProfile;
  }) => Promise<void>;
  updateUser: (partial: Partial<UserProfile>) => void;
  setUser: (user: UserProfile) => void;
  clearSession: () => Promise<void>;
  patchOnboardingDraft: (partial: Partial<OnboardingDraft>) => void;
  resetOnboardingDraft: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isHydrated: false,
      passwordResetMode: false,
      onboardingDraft: DEFAULT_ONBOARDING_DRAFT,
      setHydrated: (isHydrated) => set({ isHydrated }),
      setPasswordResetMode: (passwordResetMode) => set({ passwordResetMode }),
      setSession: async ({ accessToken, accessTokenExpiresAt, refreshToken, user }) => {
        await setSecureItem(ACCESS_TOKEN_KEY, accessToken);
        await setSecureItem(REFRESH_TOKEN_KEY, refreshToken);
        await setSecureItem(TOKEN_EXPIRY_KEY, String(accessTokenExpiresAt));
        set({ user, isAuthenticated: true });
      },
      updateUser: (partial) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...partial } : null,
        })),
      setUser: (user) => set({ user, isAuthenticated: true }),
      clearSession: async () => {
        await deleteSecureItem(ACCESS_TOKEN_KEY);
        await deleteSecureItem(REFRESH_TOKEN_KEY);
        await deleteSecureItem(TOKEN_EXPIRY_KEY);
        set({ user: null, isAuthenticated: false });
      },
      patchOnboardingDraft: (partial) =>
        set((state) => ({
          onboardingDraft: { ...state.onboardingDraft, ...partial },
        })),
      resetOnboardingDraft: () => set({ onboardingDraft: DEFAULT_ONBOARDING_DRAFT }),
    }),
    {
      name: 'apexlift-auth-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        onboardingDraft: state.onboardingDraft,
      }),
      onRehydrateStorage: () => () => {
        useAuthStore.getState().setHydrated(true);
      },
    }
  )
);
