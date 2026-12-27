import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration, type RankingSex, type WeightUnit } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import { useAuthStore } from '../../stores/authStore';
import { useLocale } from '../../i18n/LocaleProvider';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII, SPACING } from '../../theme/tokens';
import { notifySuccess } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import type { MainStackParamList } from '../../navigation/types';
import { AppButton, AppCard, AppText, useAppAlert } from '../ui';
import { MuscleBodygraphSvg, type MuscleRankEntry } from '../rank/MuscleBodygraphSvg';
import { CableStackGuideModal } from './CableStackGuideModal';
import { PlateCalcModal } from './PlateCalcModal';
import { RestTimerModal } from './RestTimerModal';
import { WorkoutExerciseCard } from './WorkoutExerciseCard';
import { WorkoutFinishModal } from './WorkoutFinishModal';

export function ActiveWorkoutSheet() {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { showAlert } = useAppAlert();

  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const patchOnboardingDraft = useAuthStore((s) => s.patchOnboardingDraft);
  const draft = useAuthStore((s) => s.onboardingDraft);
  const unit: WeightUnit = user?.unitWeight ?? draft.unitWeight ?? 'kg';
  const sex: RankingSex = user?.rankingSex ?? draft.rankingSex ?? 'Male';

  const session = useWorkoutStore((s) => s.session);
  const isSheetOpen = useWorkoutStore((s) => s.isSheetOpen);
  const restTimerEndAt = useWorkoutStore((s) => s.restTimerEndAt);
  const closeSheet = useWorkoutStore((s) => s.closeSheet);
  const setTitle = useWorkoutStore((s) => s.setTitle);
  const removeExercise = useWorkoutStore((s) => s.removeExercise);
  const moveExercise = useWorkoutStore((s) => s.moveExercise);
  const setExerciseSuperset = useWorkoutStore((s) => s.setExerciseSuperset);
  const setExerciseNotes = useWorkoutStore((s) => s.setExerciseNotes);
  const addSet = useWorkoutStore((s) => s.addSet);
  const updateSet = useWorkoutStore((s) => s.updateSet);
  const toggleSetComplete = useWorkoutStore((s) => s.toggleSetComplete);
  const deleteSet = useWorkoutStore((s) => s.deleteSet);
  const adjustRestTimer = useWorkoutStore((s) => s.adjustRestTimer);
  const clearRestTimer = useWorkoutStore((s) => s.clearRestTimer);
  const resetSession = useWorkoutStore((s) => s.resetSession);

  const [now, setNow] = useState(Date.now());
  const [restModalVisible, setRestModalVisible] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [cableGuideOpen, setCableGuideOpen] = useState(false);
  const [showLiveBodygraph, setShowLiveBodygraph] = useState(false);
  const [menuExId, setMenuExId] = useState<string | null>(null);
  const [openNotesExIds, setOpenNotesExIds] = useState<Record<string, boolean>>({});
  const [weightDrafts, setWeightDrafts] = useState<Record<string, string>>({});
  const [repDrafts, setRepDrafts] = useState<Record<string, string>>({});
  const [secDrafts, setSecDrafts] = useState<Record<string, string>>({});
  const [plateTarget, setPlateTarget] = useState<{
    localExId: string;
    setId: string;
    weightKg: number;
  } | null>(null);

  useEffect(() => {
    if (!isSheetOpen || !session) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isSheetOpen, session]);

  const elapsedSec = session ? Math.max(0, Math.floor((now - session.startedAt) / 1000)) : 0;
  const restRemainingSec = restTimerEndAt
    ? Math.max(0, Math.ceil((restTimerEndAt - now) / 1000))
    : 0;

  const stats = useMemo(() => {
    if (!session) return { setsDone: 0, totalSets: 0, volumeKg: 0 };
    let setsDone = 0;
    let totalSets = 0;
    let volumeKg = 0;
    for (const ex of session.exercises) {
      for (const s of ex.sets) {
        totalSets += 1;
        if (s.isCompleted) {
          setsDone += 1;
          volumeKg += s.weightKg * s.reps;
        }
      }
    }
    return { setsDone, totalSets, volumeKg };
  }, [session]);

  const sessionProgress = stats.totalSets > 0 ? stats.setsDone / stats.totalSets : 0;

  const liveMuscles = useMemo(() => {
    if (!session) return {};
    const map: Record<string, MuscleRankEntry> = {};
    for (const ex of session.exercises) {
      const completedSets = ex.sets.filter((s) => s.isCompleted).length;
      const tier =
        completedSets >= 4
          ? 'Champion'
          : completedSets >= 2
            ? 'Elite'
            : completedSets >= 1
              ? 'Intermediate'
              : 'Novice';
      for (const m of ex.primaryMuscles) {
        map[m] = {
          muscle: m,
          tier,
          division: 1,
          rating: completedSets * 200,
          label: tier,
          topExerciseName: ex.exerciseName,
          topExerciseId: ex.exerciseId,
          exerciseCount: 1,
        };
      }
    }
    return map;
  }, [session]);

  const exerciseIds = useMemo(
    () => (session ? Array.from(new Set(session.exercises.map((e) => e.exerciseId))) : []),
    [session]
  );

  const prevSetsQuery = trpc.post.getPreviousSets.useQuery(
    { exerciseIds },
    { enabled: isAuthenticated && isSheetOpen && exerciseIds.length > 0 }
  );
  const prevSetsMap = prevSetsQuery.data ?? {};

  if (!session) return null;

  const menuEx = menuExId ? session.exercises.find((e) => e.id === menuExId) ?? null : null;
  const menuExIdx = menuEx ? session.exercises.findIndex((e) => e.id === menuEx.id) : -1;

  const updateDraft = (
    setter: React.Dispatch<React.SetStateAction<Record<string, string>>>,
    setId: string,
    value: string | undefined
  ) => {
    setter((prev) => {
      if (value === undefined) {
        const next = { ...prev };
        delete next[setId];
        return next;
      }
      return { ...prev, [setId]: value };
    });
  };

  const handleFinish = () => {
    if (session.exercises.length === 0) {
      showAlert({
        title: l('Add an exercise', 'Ajoute un exercice', 'أضف تمريناً'),
        message: l('Log at least one set first.', 'Valide au moins une série.', 'أكمل مجموعة واحدة أولاً.'),
      });
      return;
    }
    const confirmedCount = session.exercises.reduce(
      (sum, ex) =>
        sum +
        ex.sets.filter((s) => s.isCompleted && (s.reps > 0 || (s.durationSeconds ?? 0) > 0)).length,
      0
    );
    if (confirmedCount === 0) {
      showAlert({
        title: l('Check a set', 'Coche une série', 'حدّد مجموعة'),
        message: l('Tap ✓ next to completed sets.', 'Appuie sur ✓ pour valider.', 'اضغط ✓ على المجموعات المكتملة.'),
      });
      return;
    }
    notifySuccess();
    playSound('workout_complete');
    closeSheet();

    if (!isAuthenticated) {
      const formattedExercises = session.exercises
        .filter((ex) => ex.sets.some((s) => s.isCompleted && (s.reps > 0 || (s.durationSeconds ?? 0) > 0)))
        .map((ex) => ({
          exerciseId: ex.exerciseId,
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
      patchOnboardingDraft({
        completedGuestWorkout: {
          clientSessionId: session.clientSessionId,
          title: session.title || 'Day 1',
          durationSeconds: Math.max(60, Math.floor((Date.now() - session.startedAt) / 1000)),
          startedAt: new Date(session.startedAt).toISOString(),
          totalSets: stats.setsDone,
          totalVolumeKg: stats.volumeKg,
          exercises: formattedExercises,
        },
      });
      navigation.navigate('OnboardingCredentials' as never);
      return;
    }

    navigation.navigate('SaveWorkout');
  };

  const handleDiscard = () => {
    showAlert({
      title: l('Discard workout?', 'Annuler la séance ?', 'إلغاء التمرين؟'),
      message: l('Current sets will be cleared.', 'Les séries en cours seront effacées.', 'سيتم حذف المجموعات الحالية.'),
      actions: [
        { label: l('Keep', 'Continuer', 'متابعة'), variant: 'secondary' },
        { label: l('Discard', 'Supprimer', 'حذف'), variant: 'danger', onPress: () => resetSession() },
      ],
    });
  };

  return (
    <Modal visible={isSheetOpen} animationType="slide" presentationStyle="fullScreen" onRequestClose={closeSheet}>
      <View
        style={{
          flex: 1,
          backgroundColor: theme.dark ? '#000000' : c.background,
          alignItems: 'center',
          paddingVertical: layout.isDesktop ? 20 : 0,
          paddingHorizontal: layout.isDesktop ? 24 : 0,
        }}
      >
        <View
          style={{
            flex: 1,
            width: '100%',
            maxWidth: layout.isDesktop ? 860 : layout.isWide ? 660 : undefined,
            backgroundColor: c.background,
            borderRadius: layout.isDesktop ? RADII.cardLarge : 0,
            borderWidth: layout.isDesktop ? 1 : 0,
            borderColor: hexToRgba(c.text, 0.08),
            overflow: 'hidden',
            paddingTop: Math.max(12, insets.top),
          }}
        >
          {/* Minimal Top Bar */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.std, paddingBottom: 10, gap: 10 }}>
            <Pressable
              onPress={closeSheet}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.secondBg, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="chevron-down" size={20} color={c.text} />
            </Pressable>

            <View style={{ flex: 1, minWidth: 0 }}>
              <TextInput
                value={session.title}
                onChangeText={setTitle}
                placeholder={l('Workout', 'Séance', 'تمرين')}
                placeholderTextColor={c.subText}
                style={{ color: c.text, fontSize: 16, fontWeight: '800', paddingVertical: 1, minWidth: 0, width: '100%' }}
              />
              <AppText size="xsm" tone="sub" tabular>
                {formatDuration(elapsedSec)} · {stats.setsDone}/{stats.totalSets}
              </AppText>
            </View>

            <Pressable
              onPress={() => setShowLiveBodygraph((v) => !v)}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: showLiveBodygraph ? hexToRgba(c.constant, 0.2) : c.secondBg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="body-outline" size={17} color={showLiveBodygraph ? c.constant : c.subText} />
            </Pressable>

            <Pressable
              onPress={() => setRestModalVisible(true)}
              style={{
                paddingHorizontal: 10,
                height: 36,
                borderRadius: 18,
                backgroundColor: restRemainingSec > 0 ? hexToRgba(c.constant, 0.2) : c.secondBg,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Ionicons name="timer-outline" size={16} color={restRemainingSec > 0 ? c.constant : c.subText} />
              {restRemainingSec > 0 ? (
                <AppText size="xsm" weight="bold" tone="constant" tabular>
                  {formatDuration(restRemainingSec)}
                </AppText>
              ) : null}
            </Pressable>

            <AppButton label={l('Finish', 'Terminer', 'إنهاء')} size="sm" variant="check" pill onPress={handleFinish} />
          </View>

          {/* Slim Session Progress Bar */}
          <View style={{ height: 3, backgroundColor: theme.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }}>
            <View style={{ height: '100%', width: `${Math.round(sessionProgress * 100)}%`, backgroundColor: c.check }} />
          </View>

          {/* Compact Inline Rest Bar */}
          {restRemainingSec > 0 ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: SPACING.std,
                paddingVertical: 8,
                backgroundColor: hexToRgba(c.constant, 0.12),
                borderBottomWidth: 1,
                borderBottomColor: hexToRgba(c.constant, 0.24),
              }}
            >
              <AppText size="sm" weight="black" tone="constant" tabular>
                {formatDuration(restRemainingSec)}
              </AppText>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable onPress={() => adjustRestTimer(-15)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill, backgroundColor: c.secondBg }}>
                  <AppText size="xxsm" weight="bold">-15s</AppText>
                </Pressable>
                <Pressable onPress={() => adjustRestTimer(15)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill, backgroundColor: c.secondBg }}>
                  <AppText size="xxsm" weight="bold">+15s</AppText>
                </Pressable>
                <Pressable onPress={clearRestTimer} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill, backgroundColor: hexToRgba(c.danger, 0.18) }}>
                  <AppText size="xxsm" weight="bold" style={{ color: c.danger }}>
                    {l('Skip', 'Passer', 'تخطي')}
                  </AppText>
                </Pressable>
              </View>
            </View>
          ) : null}

          <ScrollView contentContainerStyle={{ padding: SPACING.std, paddingBottom: Math.max(44, insets.bottom + 24), gap: 12 }}>
            {showLiveBodygraph && session.exercises.length > 0 ? (
              <AppCard style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 12 }}>
                <MuscleBodygraphSvg muscles={liveMuscles} side="front" isFemale={sex === 'Female'} height={118} />
                <MuscleBodygraphSvg muscles={liveMuscles} side="back" isFemale={sex === 'Female'} height={118} />
              </AppCard>
            ) : null}

            {session.exercises.length === 0 ? (
              <AppCard style={{ alignItems: 'center', paddingVertical: 32, gap: 10 }}>
                <Ionicons name="barbell-outline" size={36} color={c.constant} />
                <AppText size="lg" weight="bold">
                  {l('Add an exercise', 'Ajoute un exercice', 'أضف تمريناً')}
                </AppText>
              </AppCard>
            ) : (
              session.exercises.map((ex) => (
                <WorkoutExerciseCard
                  key={ex.id}
                  exercise={ex}
                  prevSets={prevSetsMap[ex.exerciseId] ?? []}
                  unit={unit}
                  showNotes={Boolean(openNotesExIds[ex.id] || ex.notes.trim().length > 0)}
                  l={l}
                  weightDrafts={weightDrafts}
                  repDrafts={repDrafts}
                  secDrafts={secDrafts}
                  onOpenMenu={setMenuExId}
                  onChangeWeightDraft={(id, val) => updateDraft(setWeightDrafts, id, val)}
                  onChangeRepDraft={(id, val) => updateDraft(setRepDrafts, id, val)}
                  onChangeSecDraft={(id, val) => updateDraft(setSecDrafts, id, val)}
                  onUpdateSet={updateSet}
                  onToggleComplete={toggleSetComplete}
                  onDeleteSet={deleteSet}
                  onChangeNotes={setExerciseNotes}
                  onAddSet={addSet}
                />
              ))
            )}

            <View style={{ gap: 8, marginTop: 4 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {isAuthenticated ? (
                  <AppButton
                    label={l('+ Exercise', '+ Exercice', '+ تمرين')}
                    variant="secondary"
                    pill
                    onPress={() => {
                      closeSheet();
                      navigation.navigate('ExerciseLibrary', { mode: 'addToWorkout' });
                    }}
                    style={{ flex: 1 }}
                  />
                ) : null}
                {session.exercises.length > 1 ? (
                  <AppButton
                    label={l('Reorder', 'Réorganiser', 'ترتيب')}
                    variant="secondary"
                    pill
                    onPress={() => setReorderOpen(true)}
                    style={{ flex: 1 }}
                  />
                ) : null}
              </View>
              <AppButton label={l('Discard', 'Annuler', 'إلغاء')} variant="ghost" onPress={handleDiscard} fullWidth />
            </View>
          </ScrollView>

          <WorkoutFinishModal
            menuEx={menuEx}
            menuExIdx={menuExIdx}
            exercises={session.exercises}
            reorderOpen={reorderOpen}
            l={l}
            onCloseMenu={() => setMenuExId(null)}
            onCloseReorder={() => setReorderOpen(false)}
            onOpenPlateCalc={setPlateTarget}
            onOpenCableGuide={() => setCableGuideOpen(true)}
            onSetSuperset={setExerciseSuperset}
            onOpenNotes={(id) => setOpenNotesExIds((prev) => ({ ...prev, [id]: true }))}
            onMoveExercise={moveExercise}
            onDeleteSet={deleteSet}
            onRemoveExercise={removeExercise}
          />

          <RestTimerModal visible={restModalVisible} onClose={() => setRestModalVisible(false)} />
          <CableStackGuideModal visible={cableGuideOpen} onClose={() => setCableGuideOpen(false)} unit={unit} />
          {plateTarget ? (
            <PlateCalcModal
              visible
              onClose={() => setPlateTarget(null)}
              initialWeightKg={plateTarget.weightKg}
              defaultUnit={unit}
              onApplyWeightKg={(weightKg) =>
                updateSet(plateTarget.localExId, plateTarget.setId, { weightKg })
              }
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
