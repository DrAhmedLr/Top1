import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { formatDuration, formatWeight } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import { ConfettiOverlay } from '../../components/fx/ConfettiOverlay';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  PercentageBadge,
  ScreenContainer,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { notifySuccess } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';

export function SaveWorkoutScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const unit = user?.unitWeight ?? 'kg';
  const session = useWorkoutStore((s) => s.session);
  const resetSession = useWorkoutStore((s) => s.resetSession);

  const [showDetails, setShowDetails] = useState(false);
  const [title, setTitle] = useState(session?.title ?? 'Workout');
  const [notes, setNotes] = useState('');

  const [savedSummary, setSavedSummary] = useState<{
    totalVolumeKg: number;
    totalSets: number;
    prCount: number;
    topPercent: number | null;
  } | null>(null);

  const createPost = trpc.post.create.useMutation({
    onSuccess: async (res) => {
      notifySuccess();
      playSound('pr_sparkle', 0.8);
      resetSession();
      void utils.post.myHistory.invalidate();
      void utils.post.getPreviousSets.invalidate();
      void utils.top1.getOverview.invalidate();
      void utils.physiology.getBodyReport.invalidate();
      void utils.coach.getTodayDecision.invalidate();
      void utils.coach.listPrograms.invalidate();
      void utils.gamification.getWeeklyReport.invalidate();

      let nextTopPct: number | null = user?.overallTopPercent ?? null;
      try {
        const fresh = await utils.user.me.fetch();
        setUser(fresh);
        nextTopPct = fresh.overallTopPercent ?? nextTopPct;
      } catch {
        // non-blocking
      }

      setSavedSummary({
        totalVolumeKg: res.totalVolumeKg,
        totalSets: res.totalSets,
        prCount: res.prCount,
        topPercent: nextTopPct,
      });
    },
    onError: (err) => {
      showAlert({
        title: l('Could not save', 'Erreur', 'تعذر الحفظ'),
        message: err.message,
      });
    },
  });

  if (!session && !savedSummary) {
    return (
      <ScreenContainer>
        <StackHeader title={l('Workout', 'Séance', 'تمرين')} />
        <AppButton
          title={l('Done', 'Terminé', 'تم')}
          onPress={() => navigation.navigate('BottomNavTabs', { screen: 'HomeTab' })}
          pill
        />
      </ScreenContainer>
    );
  }

  const durationSeconds = session
    ? Math.max(60, Math.floor((Date.now() - session.startedAt) / 1000))
    : 0;

  const totalCompletedSets =
    session?.exercises.reduce(
      (sum, ex) =>
        sum + ex.sets.filter((s) => s.isCompleted && (s.reps > 0 || (s.durationSeconds ?? 0) > 0)).length,
      0
    ) ?? 0;

  const totalVolumeKg =
    session?.exercises.reduce(
      (sum, ex) =>
        sum +
        ex.sets
          .filter((s) => s.isCompleted)
          .reduce((acc, s) => acc + s.weightKg * s.reps, 0),
      0
    ) ?? 0;

  const handleSave = () => {
    if (!session || totalCompletedSets === 0) return;

    const formatted = session.exercises
      .filter((ex) => ex.sets.some((s) => s.isCompleted && (s.reps > 0 || (s.durationSeconds ?? 0) > 0)))
      .map((ex) => ({
        exerciseId: ex.exerciseId,
        supersetGroup: ex.supersetGroup,
        notes: ex.notes,
        sets: ex.sets
          .filter((s) => s.isCompleted && (s.reps > 0 || (s.durationSeconds ?? 0) > 0))
          .map((s) => ({
            setType: s.setType,
            weightKg: s.weightKg,
            reps: s.reps,
            durationSeconds: s.durationSeconds ?? null,
            rpe: s.rpe,
            rir: s.rir,
            isCompleted: true,
          })),
      }));

    createPost.mutate({
      clientSessionId: session.clientSessionId,
      title: title.trim() || 'Workout',
      caption: '',
      notes: notes.trim(),
      presetId: session.presetId,
      durationSeconds,
      visibility: 'private',
      startedAt: new Date(session.startedAt).toISOString(),
      exercises: formatted,
    });
  };

  return (
    <ScreenContainer scroll contentStyle={{ maxWidth: 480, alignSelf: 'center', width: '100%', gap: 14 }}>
      <ConfettiOverlay visible={Boolean(savedSummary)} count={36} />
      <StackHeader
        title={savedSummary ? l('Workout Saved', 'Séance enregistrée', 'تم الحفظ') : l('Finish Workout', 'Terminer', 'إنهاء التمرين')}
      />

      {savedSummary ? (
        <AppCard glowColor={c.check} style={{ gap: 20, alignItems: 'center', paddingVertical: 30 }}>
          <PercentageBadge topPercent={savedSummary.topPercent} size={104} showShine floating />

          <View style={{ flexDirection: 'row', gap: 16, width: '100%', justifyContent: 'space-around' }}>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="constant" tabular>
                {savedSummary.totalSets}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Sets', 'Séries', 'مجموعات')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tabular>
                {formatWeight(savedSummary.totalVolumeKg, unit)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Volume', 'Volume', 'الحجم')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="check" tabular>
                {savedSummary.prCount}
              </AppText>
              <AppText size="xsm" tone="sub">
                PRs
              </AppText>
            </View>
          </View>

          <AppButton
            title={l('Done', 'Terminé', 'تم')}
            size="lg"
            pill
            onPress={() => navigation.navigate('BottomNavTabs', { screen: 'HomeTab' })}
            fullWidth
          />
        </AppCard>
      ) : session ? (
        <>
          <AppCard style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 20 }}>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="constant" tabular>
                {formatDuration(durationSeconds)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Time', 'Durée', 'المدة')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tabular>
                {totalCompletedSets}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Sets', 'Séries', 'مجموعات')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="check" tabular>
                {formatWeight(totalVolumeKg, unit)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Volume', 'Volume', 'الحجم')}
              </AppText>
            </View>
          </AppCard>

          <AppButton
            title={l('Save Workout', 'Enregistrer', 'حفظ التمرين')}
            size="lg"
            pill
            loading={createPost.isPending}
            onPress={handleSave}
            fullWidth
          />

          <Pressable
            onPress={() => setShowDetails((v) => !v)}
            style={{ alignSelf: 'center', paddingVertical: 6 }}
          >
            <AppText size="xsm" weight="semibold" tone="sub">
              {showDetails
                ? l('Hide notes', 'Masquer', 'إخفاء')
                : l('Title & notes', 'Titre & notes', 'العنوان والملاحظات')}
            </AppText>
          </Pressable>

          {showDetails ? (
            <AppCard style={{ gap: 12 }}>
              <AppInput
                label={l('Title', 'Titre', 'العنوان')}
                value={title}
                onChangeText={setTitle}
              />
              <AppInput
                label={l('Notes', 'Notes', 'ملاحظات')}
                value={notes}
                onChangeText={setNotes}
                multiline
              />
            </AppCard>
          ) : null}
        </>
      ) : null}
    </ScreenContainer>
  );
}
