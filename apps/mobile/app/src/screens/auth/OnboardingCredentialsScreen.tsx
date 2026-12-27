import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { formatWeight } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba } from '../../theme/tokens';

import { formatTopPercent } from '../../utils/tierPresentation';

type Props = NativeStackScreenProps<AuthStackParamList, 'OnboardingCredentials'>;

export function OnboardingCredentialsScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { locale, l } = useLocale();
  const draft = useAuthStore((s) => s.onboardingDraft);
  const setSession = useAuthStore((s) => s.setSession);
  const resetOnboardingDraft = useAuthStore((s) => s.resetOnboardingDraft);

  const [displayName, setDisplayName] = useState(draft.displayName ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const guestWorkout = draft.completedGuestWorkout;

  const signUpMutation = trpc.auth.signUp.useMutation({
    onSuccess: async (data) => {
      setErrorMsg(null);
      await setSession(data);
      if (!guestWorkout || guestWorkout.exercises.length === 0) {
        resetOnboardingDraft();
      }
    },
    onError: (err) => {
      setErrorMsg(err.message);
    },
  });

  const handleCreate = () => {
    if (!displayName.trim() || !email.trim() || password.length < 6) {
      setErrorMsg(
        l(
          'Fill all 3 fields (6+ character password).',
          'Remplis les 3 champs (6 caractères min.).',
          'يرجى تعبئة الحقول الثلاثة (6 أحرف على الأقل).'
        )
      );
      return;
    }
    setErrorMsg(null);

    const browserTz = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      } catch {
        return 'UTC';
      }
    })();

    const savedList = Object.values(draft.savedChecks ?? {});
    const starterChallenges = savedList
      .filter((chk) => Number.isFinite(chk.value) && chk.value > 0)
      .map((chk) => ({
        metricId: chk.metricId,
        value: chk.value,
        loadKg: chk.mode === 'weight_reps' ? chk.loadKg : undefined,
        reps: chk.mode === 'weight_reps' ? chk.reps : undefined,
      }));

    const onboardingBenchmarks = savedList
      .filter((chk) => chk.mode === 'weight_reps' || chk.mode === 'reps')
      .map((chk) => ({
        exerciseId: chk.exerciseId,
        weightKg: chk.mode === 'weight_reps' ? Math.max(0, chk.loadKg ?? 0) : 0,
        reps:
          chk.mode === 'weight_reps'
            ? Math.max(1, Math.min(30, Math.round(chk.reps ?? 1)))
            : Math.max(1, Math.min(30, Math.round(chk.value))),
      }));

    const saveConfirmedBenchmark =
      starterChallenges.length > 0 ||
      (draft.benchmarkConfirmedByUser === true &&
        !draft.benchmarkIsDemoExample &&
        draft.benchmarkReps > 0);

    signUpMutation.mutate({
      displayName: displayName.trim(),
      email: email.trim().toLowerCase(),
      password,
      rankingSex: draft.rankingSex,
      age: draft.age,
      heightCm: draft.heightCm,
      bodyweightKg: draft.bodyweightKg,
      unitWeight: draft.unitWeight,
      unitMeasure: draft.unitMeasure,
      fitnessGoal: draft.fitnessGoal,
      experienceLevel: draft.experienceLevel,
      weeklyWorkoutGoal: draft.weeklyWorkoutGoal,
      language: locale,
      timeZone: browserTz,
      selectedEquipment: draft.selectedEquipment,
      focusMuscles: [],
      notificationsEnabled: false,
      onboardingVariant: 'challenge_first_v1',
      benchmarkConfirmedByUser: saveConfirmedBenchmark,
      starterChallengeMetricId: draft.starterChallengeMetricId,
      starterChallengeValue:
        draft.benchmarkConfirmedByUser &&
        !draft.benchmarkIsDemoExample &&
        draft.starterChallengeValue != null
          ? draft.starterChallengeValue
          : undefined,
      starterChallenges: starterChallenges.length > 0 ? starterChallenges : undefined,
      onboardingBenchmarks:
        onboardingBenchmarks.length > 0
          ? onboardingBenchmarks
          : saveConfirmedBenchmark && draft.benchmarkReps > 0
            ? [
                {
                  exerciseId: draft.benchmarkExerciseId,
                  weightKg: Math.max(0, draft.benchmarkWeightKg),
                  reps: Math.min(30, draft.benchmarkReps),
                },
              ]
            : undefined,
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <StackHeader
        title={l('Save Progress', 'Sauvegarder', 'حفظ التقدم')}
        onBack={() => navigation.goBack()}
      />
      <ScreenContainer
        scroll
        safeTop={false}
        contentStyle={{ paddingTop: 18, gap: 14, maxWidth: 440, alignSelf: 'center', width: '100%' }}
      >
        {Object.keys(draft.savedChecks ?? {}).length > 0 ? (
          <AppCard
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderColor: hexToRgba(c.constant, 0.35),
              backgroundColor: hexToRgba(c.constant, 0.1),
            }}
          >
            <Ionicons name="checkmark-circle" size={20} color={c.constant} />
            <AppText size="sm" weight="bold" tone="constant" style={{ flex: 1 }} tabular>
              {(() => {
                const arr = Object.values(draft.savedChecks ?? {});
                const avgPct =
                  10 **
                  (arr.reduce((s, ch) => s + Math.log10(Math.max(0.01, Math.min(100, ch.topPercent))), 0) /
                    arr.length);
                return l(
                  `${arr.length} checks saved · ${formatTopPercent(avgPct)}`,
                  `${arr.length} tests enregistrés · ${formatTopPercent(avgPct)}`,
                  `${arr.length} اختبارات محفوظة · ${formatTopPercent(avgPct)}`
                );
              })()}
            </AppText>
          </AppCard>
        ) : null}

        {guestWorkout ? (
          <AppCard
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderColor: hexToRgba(c.check, 0.4),
              backgroundColor: hexToRgba(c.check, 0.12),
            }}
          >
            <Ionicons name="checkmark-circle" size={24} color={c.check} />
            <AppText size="sm" weight="bold" tone="check" style={{ flex: 1 }}>
              {guestWorkout.totalSets} {l('sets', 'séries', 'مجموعات')} · {formatWeight(guestWorkout.totalVolumeKg, draft.unitWeight)}
            </AppText>
          </AppCard>
        ) : null}

        <AppCard style={{ gap: 14 }}>
          <AppInput
            label={l('Name', 'Prénom', 'الاسم')}
            placeholder="Alex"
            leftIconName="person-outline"
            value={displayName}
            onChangeText={setDisplayName}
          />
          <AppInput
            label={l('Email', 'Courriel', 'البريد الإلكتروني')}
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            leftIconName="mail-outline"
            value={email}
            onChangeText={setEmail}
          />
          <AppInput
            label={l('Password', 'Mot de passe', 'كلمة المرور')}
            placeholder={l('6+ characters', '6 caractères min.', '6 أحرف على الأقل')}
            isPassword
            leftIconName="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
          />

          {errorMsg ? (
            <AppText size="sm" tone="negative">
              {errorMsg}
            </AppText>
          ) : null}

          <AppButton
            title={
              guestWorkout
                ? l('Save Workout', 'Sauvegarder', 'حفظ التمرين')
                : l('Create Account', 'Créer mon compte', 'إنشاء الحساب')
            }
            size="lg"
            loading={signUpMutation.isPending}
            onPress={handleCreate}
            fullWidth
            pill
          />
        </AppCard>
      </ScreenContainer>
    </View>
  );
}
