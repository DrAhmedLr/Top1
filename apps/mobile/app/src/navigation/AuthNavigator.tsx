import React from 'react';
import { Platform } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { LandingScreen } from '../screens/auth/LandingScreen';
import { NewPasswordScreen } from '../screens/auth/NewPasswordScreen';
import { OnboardingCredentialsScreen } from '../screens/auth/OnboardingCredentialsScreen';
import { OnboardingRankDemoScreen } from '../screens/auth/OnboardingRankDemoScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { SignInScreen } from '../screens/auth/SignInScreen';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

function getInitialWebParams(): { isResetPath: boolean; token?: string; duel?: string } {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { isResetPath: false };
  }
  const params = new URLSearchParams(window.location.search);
  const duel = params.get('duel') ?? undefined;
  if (window.location.pathname === '/new-password') {
    return { isResetPath: true, token: params.get('token') ?? undefined };
  }
  return { isResetPath: false, duel };
}

export function AuthNavigator() {
  const { theme } = useTheme();
  const webInit = getInitialWebParams();

  return (
    <Stack.Navigator
      initialRouteName={
        webInit.isResetPath
          ? 'NewPassword'
          : webInit.duel
            ? 'OnboardingRankDemo'
            : 'Landing'
      }
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Landing" component={LandingScreen} />
      <Stack.Screen name="SignIn" component={SignInScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen
        name="NewPassword"
        component={NewPasswordScreen}
        initialParams={webInit.token ? { token: webInit.token } : undefined}
      />
      <Stack.Screen
        name="OnboardingRankDemo"
        component={OnboardingRankDemoScreen}
        initialParams={webInit.duel ? { duel: webInit.duel } : undefined}
      />
      <Stack.Screen name="OnboardingCredentials" component={OnboardingCredentialsScreen} />
    </Stack.Navigator>
  );
}
