import { createMigratingAsyncStorage } from './migratingStorage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AvatarConfig, MeasureUnit, RankingSex, WeightUnit } from '@top1/shared/client';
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

export interface SavedOnboardingCheck {
  metricId: string;
  exerciseId: string;
  mode: 'reps' | 'seconds' | 'weight_reps' | 'minutes';
  value: number;
  loadKg?: number;
  reps?: number;
  topPercent: number;
  updatedAt: string;
}

export interface OptimizerPreferences {
  equipmentTier: 'bodyweight' | 'dumbbells' | 'gym';
  daysPerWeek: 2 | 3 | 4 | 5;
  includeNutrition: boolean;
  includeSupplements: boolean;
  bodyCompGoal: 'auto' | 'lean_cut' | 'recomp' | 'lean_gain';
  targetRpe: number;
  sessionMinutes: 20 | 35 | 50;
}

export interface DailyProtocolChecks {
  dateIso: string;
  completedIds: string[];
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
  onboardingBeat: 1 | 2 | 3;
  savedChecks: Record<string, SavedOnboardingCheck>;
  starterChallengeMetricId: string;
  starterChallengeValue: number | null;
  benchmarkExerciseId: string;
  benchmarkWeightKg: number;
  benchmarkReps: number;
  benchmarkConfirmedByUser: boolean;
  benchmarkIsDemoExample: boolean;
  completedGuestWorkout: CompletedGuestWorkout | null;
  demoRating: number;
  demoRankLabel: string;
  avatarConfig: AvatarConfig;
  notificationsEnabled: boolean;
}

export const DEFAULT_OPTIMIZER_PREFS: OptimizerPreferences = {
  equipmentTier: 'gym',
  daysPerWeek: 3,
  includeNutrition: true,
  includeSupplements: true,
  bodyCompGoal: 'auto',
  targetRpe: 8,
  sessionMinutes: 35,
};

const DEFAULT_DAILY_PROTOCOL_CHECKS: DailyProtocolChecks = {
  dateIso: '',
  completedIds: [],
};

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
  selectedEquipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight'],
  equipmentTier: 'gym',
  focusMuscles: ['Upper Chest', 'Lats', 'Quadriceps'],
  onboardingStep: 0,
  onboardingBeat: 1,
  savedChecks: {},
  starterChallengeMetricId: 'pushups',
  starterChallengeValue: null,
  benchmarkExerciseId: 'ex_push_ups',
  benchmarkWeightKg: 0,
  benchmarkReps: 0,
  benchmarkConfirmedByUser: false,
  benchmarkIsDemoExample: false,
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
  optimizerPrefs: OptimizerPreferences;
  dailyProtocolChecks: DailyProtocolChecks;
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
  saveOnboardingCheck: (check: SavedOnboardingCheck) => void;
  patchOptimizerPrefs: (partial: Partial<OptimizerPreferences>) => void;
  toggleDailyProtocolItem: (dateIso: string, itemId: string) => void;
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
      optimizerPrefs: DEFAULT_OPTIMIZER_PREFS,
      dailyProtocolChecks: DEFAULT_DAILY_PROTOCOL_CHECKS,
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
      saveOnboardingCheck: (check) =>
        set((state) => ({
          onboardingDraft: {
            ...state.onboardingDraft,
            savedChecks: {
              ...(state.onboardingDraft.savedChecks ?? {}),
              [check.metricId]: check,
            },
            starterChallengeMetricId: check.metricId,
            starterChallengeValue: check.value,
            benchmarkExerciseId: check.exerciseId,
            benchmarkWeightKg: check.mode === 'weight_reps' ? (check.loadKg ?? 0) : 0,
            benchmarkReps:
              check.mode === 'weight_reps'
                ? (check.reps ?? 1)
                : check.mode === 'reps'
                  ? Math.round(check.value)
                  : 0,
            benchmarkConfirmedByUser: true,
            benchmarkIsDemoExample: false,
          },
        })),
      patchOptimizerPrefs: (partial) =>
        set((state) => ({
          optimizerPrefs: { ...state.optimizerPrefs, ...partial },
        })),
      toggleDailyProtocolItem: (dateIso, itemId) =>
        set((state) => {
          const sameDay = state.dailyProtocolChecks.dateIso === dateIso;
          const prev = sameDay ? state.dailyProtocolChecks.completedIds : [];
          const next = prev.includes(itemId)
            ? prev.filter((id) => id !== itemId)
            : [...prev, itemId];
          return {
            dailyProtocolChecks: { dateIso, completedIds: next },
          };
        }),
      resetOnboardingDraft: () => set({ onboardingDraft: DEFAULT_ONBOARDING_DRAFT }),
    }),
    {
      name: 'top1-auth-store',
      storage: createJSONStorage(() => createMigratingAsyncStorage('apexlift-auth-store')),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        onboardingDraft: state.onboardingDraft,
        optimizerPrefs: state.optimizerPrefs,
        dailyProtocolChecks: state.dailyProtocolChecks,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<AuthState>) ?? {};
        return {
          ...currentState,
          ...persisted,
          onboardingDraft: {
            ...DEFAULT_ONBOARDING_DRAFT,
            ...(persisted.onboardingDraft ?? {}),
            savedChecks: persisted.onboardingDraft?.savedChecks ?? {},
            onboardingBeat: persisted.onboardingDraft?.onboardingBeat ?? 1,
          },
          optimizerPrefs: {
            ...DEFAULT_OPTIMIZER_PREFS,
            ...(persisted.optimizerPrefs ?? {}),
          },
          dailyProtocolChecks: {
            ...DEFAULT_DAILY_PROTOCOL_CHECKS,
            ...(persisted.dailyProtocolChecks ?? {}),
          },
        };
      },
      onRehydrateStorage: () => () => {
        useAuthStore.getState().setHydrated(true);
      },
    }
  )
);
