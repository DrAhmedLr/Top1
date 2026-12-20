import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration, formatWeight } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import { DuelModal } from '../../components/social/DuelModal';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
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
  const [title, setTitle] = useState(session?.title ?? 'Workout Session');
  const [notes, setNotes] = useState('');
  const [duelOpen, setDuelOpen] = useState(false);

  const [savedSummary, setSavedSummary] = useState<{
    totalVolumeKg: number;
    totalSets: number;
    prCount: number;
    tierLabel: string | null;
  } | null>(null);

  const createPost = trpc.post.create.useMutation({
    onSuccess: async (res) => {
      notifySuccess();
      playSound('workout_complete');
      setSavedSummary({
        totalVolumeKg: res.totalVolumeKg,
        totalSets: res.totalSets,
        prCount: res.prCount,
        tierLabel: res.top1Impact?.tierLabel ?? null,
      });
      resetSession();
      void utils.post.myHistory.invalidate();
      void utils.post.getPreviousSets.invalidate();
      void utils.top1.getOverview.invalidate();
      void utils.physiology.getBodyReport.invalidate();
      void utils.coach.getTodayDecision.invalidate();
      void utils.coach.listPrograms.invalidate();
      void utils.duel.listMine.invalidate();
      void utils.gamification.getWeeklyReport.invalidate();
      try {
        const fresh = await utils.user.me.fetch();
        setUser(fresh);
      } catch {
        // non-blocking
      }
    },
    onError: (err) => {
      showAlert({
        title: l('Could not save workout', 'Sauvegarde impossible', 'تعذر حفظ التمرين'),
        message: err.message,
      });
    },
  });

  if (!session && !savedSummary) {
    return (
      <ScreenContainer>
        <StackHeader title={l('Save Workout', 'Enregistrer', 'حفظ التمرين')} />
        <AppCard style={{ gap: 12 }}>
          <AppText size="md" weight="bold">
            {l('No active workout to save.', 'Aucune séance en cours à sauvegarder.', 'لا يوجد تمرين نشط للحفظ.')}
          </AppText>
          <AppButton
            title={l('Back to Today', 'Retour', 'العودة')}
            onPress={() => navigation.navigate('BottomNavTabs', { screen: 'HomeTab' })}
          />
        </AppCard>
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
    if (!session || totalCompletedSets === 0) {
      showAlert({
        title: l('Check off at least one set', 'Coche au moins une série', 'حدّد مجموعة واحدة على الأقل'),
        message: l(
          'Only completed sets are saved.',
          'Seules les séries cochées sont enregistrées.',
          'يتم حفظ المجموعات المؤكدة فقط.'
        ),
      });
      return;
    }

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
      title: title.trim() || 'Workout Session',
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
    <ScreenContainer scroll contentStyle={{ maxWidth: 520, alignSelf: 'center', width: '100%', gap: 14 }}>
      <StackHeader
        title={savedSummary ? l('Workout Saved', 'Séance enregistrée', 'تم حفظ التمرين') : l('Save Workout', 'Enregistrer la séance', 'حفظ التمرين')}
        subtitle={l('Saved privately to your training log', 'Enregistré en privé dans ton journal', 'محفوظ بشكل خاص في سجل تمارينك')}
      />

      {savedSummary ? (
        <AppCard
          glowColor={c.check}
          style={{ gap: 16, alignItems: 'center', paddingVertical: 26 }}
        >
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: hexToRgba(c.check, 0.16),
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="checkmark" size={34} color={c.check} />
          </View>
          <AppText size="xxl" weight="black" align="center">
            {l('Logged & Synced', 'Séance validée', 'تم التسجيل بنجاح')}
          </AppText>

          <View style={{ flexDirection: 'row', gap: 16, width: '100%', justifyContent: 'space-around' }}>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="constant">
                {savedSummary.totalSets}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Sets', 'Séries', 'مجموعات')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black">
                {formatWeight(savedSummary.totalVolumeKg, unit)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Volume', 'Volume', 'الحجم')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="check">
                {savedSummary.prCount}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('New PRs', 'Records', 'أرقام قياسية')}
              </AppText>
            </View>
          </View>

          {savedSummary.tierLabel && savedSummary.tierLabel !== 'Unranked' ? (
            <View
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: RADII.pill,
                backgroundColor: hexToRgba(c.constant, 0.14),
              }}
            >
              <AppText size="xsm" weight="bold" tone="constant">
                {l('Updated standing', 'Classement mis à jour', 'تم تحديث التصنيف')}: {savedSummary.tierLabel}
              </AppText>
            </View>
          ) : null}

          <View style={{ gap: 8, width: '100%' }}>
            <AppButton
              title={l('Done', 'Terminé', 'تم')}
              size="lg"
              onPress={() => navigation.navigate('BottomNavTabs', { screen: 'HomeTab' })}
              fullWidth
            />
            <AppButton
              title={l('Challenge a Friend', 'Défier un ami', 'تحدَّ صديقاً')}
              variant="secondary"
              size="sm"
              onPress={() => setDuelOpen(true)}
              fullWidth
            />
          </View>
        </AppCard>
      ) : session ? (
        <>
          <AppCard style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 18 }}>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="constant">
                {formatDuration(durationSeconds)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Duration', 'Durée', 'المدة')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black">
                {totalCompletedSets}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Sets', 'Séries', 'مجموعات')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="xl" weight="black" tone="check">
                {formatWeight(totalVolumeKg, unit)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Volume', 'Volume', 'الحجم')}
              </AppText>
            </View>
          </AppCard>

          <AppButton
            title={l('Save Workout Privately', 'Enregistrer en privé', 'حفظ التمرين بشكل خاص')}
            size="lg"
            loading={createPost.isPending}
            onPress={handleSave}
            fullWidth
          />

          <Pressable
            onPress={() => setShowDetails((v) => !v)}
            style={{ alignSelf: 'center', paddingVertical: 6 }}
          >
            <AppText size="xsm" weight="bold" tone="sub">
              {showDetails
                ? l('Hide title & private notes ▲', 'Masquer titre & notes ▲', 'إخفاء العنوان والملاحظات ▲')
                : l('Edit title or add private notes ▼', 'Modifier le titre ou ajouter une note ▼', 'تعديل العنوان أو إضافة ملاحظة ▼')}
            </AppText>
          </Pressable>

          {showDetails ? (
            <AppCard style={{ gap: 12 }}>
              <AppInput
                label={l('Session Title', 'Titre', 'العنوان')}
                value={title}
                onChangeText={setTitle}
              />
              <AppInput
                label={l('Private Notes (only visible to you)', 'Notes privées', 'ملاحظات خاصة')}
                value={notes}
                onChangeText={setNotes}
                multiline
                placeholder={l('Cues, sleep, next target...', 'Consignes, sensations...', 'ملاحظاتك...')}
              />
            </AppCard>
          ) : null}
        </>
      ) : null}

      <DuelModal visible={duelOpen} onClose={() => setDuelOpen(false)} />
    </ScreenContainer>
  );
}
