import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { formatWeight } from '@apexlift/shared';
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
      // If a finished guest Day-1 workout is pending, InnerApp persists it reliably after mount switch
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
          'Fill all 3 fields (password at least 6 characters).',
          'Remplis les 3 champs (mot de passe : 6 caractères minimum).',
          'يرجى تعبئة الحقول الثلاثة (كلمة المرور 6 أحرف على الأقل).'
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

    const saveConfirmedBenchmark =
      draft.benchmarkConfirmedByUser === true &&
      !draft.benchmarkIsDemoExample &&
      draft.benchmarkReps > 0;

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
      benchmarkConfirmedByUser: draft.benchmarkConfirmedByUser && !draft.benchmarkIsDemoExample,
      starterChallengeMetricId: draft.starterChallengeMetricId,
      starterChallengeValue:
        draft.benchmarkConfirmedByUser &&
        !draft.benchmarkIsDemoExample &&
        draft.starterChallengeValue != null
          ? draft.starterChallengeValue
          : undefined,
      pendingDuelCode: draft.pendingDuelCode ?? undefined,
      onboardingBenchmarks: saveConfirmedBenchmark
        ? [
            {
              exerciseId: draft.benchmarkExerciseId,
              weightKg: Math.max(0, draft.benchmarkWeightKg),
              reps: draft.benchmarkReps,
            },
          ]
        : undefined,
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <StackHeader
        title={l('Save Your Progress', 'Sauvegarder ta progression', 'حفظ تقدمك')}
        onBack={() => navigation.goBack()}
      />
      <ScreenContainer
        scroll
        safeTop={false}
        contentStyle={{ paddingTop: 14, gap: 14, maxWidth: 460, alignSelf: 'center', width: '100%' }}
      >
        {guestWorkout ? (
          <AppCard
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderColor: hexToRgba(c.check, 0.5),
              backgroundColor: hexToRgba(c.check, 0.12),
            }}
          >
            <Ionicons name="checkmark-circle" size={26} color={c.check} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText size="sm" weight="black" tone="check">
                {l('Day-1 Workout Complete!', 'Séance Jour 1 terminée !', 'اكتمل تمرين اليوم الأول!')}
              </AppText>
              <AppText size="xsm" tone="sub">
                {guestWorkout.totalSets} {l('sets', 'séries', 'مجموعات')} ·{' '}
                {formatWeight(guestWorkout.totalVolumeKg, draft.unitWeight)} —{' '}
                {l(
                  'create your private account to keep it.',
                  'crée ton compte privé pour la conserver.',
                  'أنشئ حسابك الخاص للاحتفاظ بها.'
                )}
              </AppText>
            </View>
          </AppCard>
        ) : null}

        {draft.pendingDuelCode ? (
          <AppCard
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: hexToRgba(c.constant, 0.12),
              borderColor: hexToRgba(c.constant, 0.4),
            }}
          >
            <Ionicons name="trophy-outline" size={20} color={c.constant} />
            <AppText size="xsm" weight="bold" style={{ flex: 1 }}>
              {l(
                `Duel ${draft.pendingDuelCode} will connect automatically on signup.`,
                `Le duel ${draft.pendingDuelCode} sera lié automatiquement.`,
                `سيتم ربط التحدي ${draft.pendingDuelCode} تلقائياً عند التسجيل.`
              )}
            </AppText>
          </AppCard>
        ) : null}

        <View style={{ gap: 4 }}>
          <AppText size="xl" weight="black">
            {l('Create your private account', 'Crée ton compte privé', 'أنشئ حسابك الخاص')}
          </AppText>
          <AppText size="sm" tone="sub">
            {l(
              'Your workouts and baselines stay private by default. Handle is generated automatically.',
              'Tes séances et repères restent privés par défaut. Ton identifiant est créé automatiquement.',
              'تمارينك ونتائجك خاصة افتراضياً. يتم إنشاء اسم المستخدم تلقائياً.'
            )}
          </AppText>
        </View>

        <AppCard style={{ gap: 14 }}>
          <AppInput
            label={l('Your Name', 'Ton prénom', 'اسمك')}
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
            placeholder={l('At least 6 characters', 'Au moins 6 caractères', '6 أحرف على الأقل')}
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
                ? l('Save My Day-1 Workout', 'Sauvegarder ma séance Jour 1', 'حفظ تمرين اليوم الأول')
                : l('Create Account', 'Créer mon compte', 'إنشاء الحساب')
            }
            size="lg"
            loading={signUpMutation.isPending}
            onPress={handleCreate}
            fullWidth
          />
        </AppCard>
      </ScreenContainer>
    </View>
  );
}
