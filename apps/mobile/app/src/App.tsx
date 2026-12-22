import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
  Figtree_900Black,
  useFonts,
} from '@expo-google-fonts/figtree';
import { TRPCProvider, trpc } from './api/trpc';
import { AlertProvider, AppButton, AppText } from './components/ui';
import { ActiveWorkoutSheet } from './components/workout/ActiveWorkoutSheet';
import { LocaleProvider, useLocale } from './i18n/LocaleProvider';
import { AuthNavigator } from './navigation/AuthNavigator';
import { linkingConfig } from './navigation/linking';
import { MainNavigator } from './navigation/MainNavigator';
import { useAppStore } from './stores/appStore';
import { useAuthStore } from './stores/authStore';
import { useWorkoutStore } from './stores/workoutStore';
import { ThemeProvider, useTheme } from './theme/ThemeProvider';
import { usePwaInstallStore } from './utils/pwaInstall';

void SplashScreen.preventAutoHideAsync().catch(() => {});

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: '#0B0D12',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            gap: 14,
          }}
        >
          <AppText size="xl" weight="black" tone="constant">
            TOP1.Fit Recovery Mode
          </AppText>
          <AppText size="sm" tone="sub" align="center">
            {this.state.message}
          </AppText>
          <AppButton
            label="Reload App"
            onPress={() => this.setState({ hasError: false, message: '' })}
          />
        </View>
      );
    }
    return this.props.children;
  }
}

function InnerApp() {
  const { theme, setThemeById } = useTheme();
  const { setLocale } = useLocale();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const passwordResetMode = useAuthStore((s) => s.passwordResetMode);
  const setPasswordResetMode = useAuthStore((s) => s.setPasswordResetMode);
  const setUser = useAuthStore((s) => s.setUser);
  const completedGuestWorkout = useAuthStore((s) => s.onboardingDraft.completedGuestWorkout);
  const resetOnboardingDraft = useAuthStore((s) => s.resetOnboardingDraft);
  const resetSession = useWorkoutStore((s) => s.resetSession);
  const serverStatus = useAppStore((s) => s.serverStatus);
  const utils = trpc.useUtils();
  const [bootTimedOut, setBootTimedOut] = useState(false);
  const clearedForResetRef = useRef(false);
  const syncedTzRef = useRef(false);
  const syncingGuestWorkoutRef = useRef<string | null>(null);

  useEffect(() => {
    usePwaInstallStore.getState().init();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const isResetPath = window.location.pathname === '/new-password';
    if (isResetPath) {
      setPasswordResetMode(true);
    }
    const onPopState = () => {
      const active = window.location.pathname === '/new-password';
      setPasswordResetMode(active);
      if (!active) clearedForResetRef.current = false;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [setPasswordResetMode]);

  useEffect(() => {
    if (!passwordResetMode || !isHydrated) return;
    if (isAuthenticated && !clearedForResetRef.current) {
      clearedForResetRef.current = true;
      void useAuthStore.getState().clearSession();
    }
  }, [passwordResetMode, isHydrated, isAuthenticated]);

  const [fontsLoaded, fontError] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
    Figtree_900Black,
  });

  useEffect(() => {
    const t = setTimeout(() => {
      setBootTimedOut(true);
      if (!useAuthStore.getState().isHydrated) {
        useAuthStore.getState().setHydrated(true);
      }
    }, 3000);
    return () => clearTimeout(t);
  }, []);

  const fontsReady = fontsLoaded || Boolean(fontError) || bootTimedOut;

  const meQuery = trpc.user.me.useQuery(undefined, {
    enabled: isHydrated && isAuthenticated && !passwordResetMode,
    retry: false,
  });
  const updateTzMutation = trpc.user.updateProfile.useMutation();
  const syncGuestPostMutation = trpc.post.create.useMutation();

  useEffect(() => {
    if (
      !isHydrated ||
      !isAuthenticated ||
      passwordResetMode ||
      !completedGuestWorkout ||
      completedGuestWorkout.exercises.length === 0 ||
      syncingGuestWorkoutRef.current === completedGuestWorkout.clientSessionId
    ) {
      return;
    }
    syncingGuestWorkoutRef.current = completedGuestWorkout.clientSessionId;
    void syncGuestPostMutation
      .mutateAsync({
        clientSessionId: completedGuestWorkout.clientSessionId,
        title: completedGuestWorkout.title,
        caption: '',
        notes: '',
        durationSeconds: completedGuestWorkout.durationSeconds,
        visibility: 'private',
        startedAt: completedGuestWorkout.startedAt,
        exercises: completedGuestWorkout.exercises,
      })
      .then(() => {
        resetSession();
        resetOnboardingDraft();
        void utils.post.myHistory.invalidate();
        void utils.post.getPreviousSets.invalidate();
        void utils.top1.getOverview.invalidate();
        void utils.physiology.getBodyReport.invalidate();
        void utils.gamification.getWeeklyReport.invalidate();
        void utils.user.me.invalidate();
      })
      .catch(() => {
        // Keep completedGuestWorkout in onboardingDraft so a retry/reload can persist it safely
        syncingGuestWorkoutRef.current = null;
      });
  }, [
    isHydrated,
    isAuthenticated,
    passwordResetMode,
    completedGuestWorkout,
    resetSession,
    resetOnboardingDraft,
    utils,
  ]);

  useEffect(() => {
    if (meQuery.data) {
      setUser(meQuery.data);
      if (meQuery.data.themeId) {
        void setThemeById(meQuery.data.themeId);
      }
      if (meQuery.data.language === 'en' || meQuery.data.language === 'fr' || meQuery.data.language === 'ar') {
        void setLocale(meQuery.data.language);
      }
      if (!syncedTzRef.current && (!meQuery.data.timeZone || meQuery.data.timeZone === 'UTC')) {
        try {
          const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
          if (browserTz && browserTz !== 'UTC') {
            syncedTzRef.current = true;
            updateTzMutation.mutate({ timeZone: browserTz });
          }
        } catch {
          // Ignore unavailable Intl timezone
        }
      }
    }
  }, [meQuery.data, setUser, setThemeById, setLocale]);

  useEffect(() => {
    if (fontsReady && isHydrated) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady, isHydrated]);

  if (!fontsReady || !isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.constant} />
      </View>
    );
  }

  const navTheme = {
    ...(theme.dark ? DarkTheme : DefaultTheme),
    dark: theme.dark,
    colors: {
      ...(theme.dark ? DarkTheme.colors : DefaultTheme.colors),
      primary: theme.colors.constant,
      background: theme.colors.background,
      card: theme.colors.secondBg,
      text: theme.colors.text,
      border: theme.colors.thirdBg,
      notification: theme.colors.notificationBadge,
    },
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {serverStatus !== 'OK' ? (
        <View
          style={{
            backgroundColor: theme.colors.notificationBadge,
            paddingVertical: 8,
            paddingHorizontal: 16,
            alignItems: 'center',
          }}
        >
          <AppText size="xsm" weight="bold" tone="white">
            Server status: {serverStatus}
          </AppText>
        </View>
      ) : null}
      <NavigationContainer theme={navTheme} linking={linkingConfig}>
        <View style={{ flex: 1 }}>
          {isAuthenticated && !passwordResetMode ? <MainNavigator /> : <AuthNavigator />}
          <ActiveWorkoutSheet />
        </View>
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <TRPCProvider>
          <ThemeProvider>
            <LocaleProvider>
              <AlertProvider>
                <AppErrorBoundary>
                  <InnerApp />
                </AppErrorBoundary>
              </AlertProvider>
            </LocaleProvider>
          </ThemeProvider>
        </TRPCProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
