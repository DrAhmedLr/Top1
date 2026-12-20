import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
  formatDuration,
  kgToLbs,
  lbsToKg,
  parseLocaleNumber,
  SUPERSET_COLORS,
  type RankingSex,
  type WeightUnit,
} from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import { useAuthStore } from '../../stores/authStore';
import { useLocale } from '../../i18n/LocaleProvider';
import { useWorkoutStore, type WorkoutSetType } from '../../stores/workoutStore';
import { useBumpSpring } from '../../theme/animations';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII, SPACING } from '../../theme/tokens';
import { impactLight, impactMedium, notifySuccess } from '../../utils/haptics';
import { playSetCompleteTone, playSound } from '../../utils/soundscape';
import type { MainStackParamList } from '../../navigation/types';
import { AppButton, AppCard, AppModal, AppText, useAppAlert } from '../ui';
import { AnimatedCheckFillBackground } from './AnimatedCheckFillBackground';
import { CableStackGuideModal } from './CableStackGuideModal';
import { PlateCalcModal } from './PlateCalcModal';
import { RestTimerModal } from './RestTimerModal';
import { MuscleBodygraphSvg, type MuscleRankEntry } from '../rank/MuscleBodygraphSvg';

const SET_TYPE_CYCLE: WorkoutSetType[] = ['normal', 'warmup', 'drop', 'failure'];
const SUPERSET_GROUPS = ['A', 'B', 'C', 'D'];

function CheckmarkButton({
  checked,
  setIndex,
  onPress,
  onLongPress,
}: {
  checked: boolean;
  setIndex: number;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { scale, bump } = useBumpSpring();

  return (
    <Pressable
      onPress={() => {
        bump(1.22);
        if (!checked) {
          impactMedium();
          playSetCompleteTone(setIndex);
        } else {
          playSound('tick', 0.3);
        }
        onPress();
      }}
      onLongPress={onLongPress}
    >
      <Animated.View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: checked ? c.check : c.thirdBg,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: checked ? c.check : theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
          transform: [{ scale }],
        }}
      >
        <Ionicons name="checkmark" size={20} color={checked ? '#000000' : c.subText} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * Inline 1-tap stopwatch pill for timed sets inside ActiveWorkoutSheet.
 */
function InlineSetStopwatch({
  seconds,
  onUpdateSeconds,
}: {
  seconds: number;
  onUpdateSeconds: (sec: number) => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const start = Date.now() - seconds * 1000;
    const id = setInterval(() => {
      onUpdateSeconds(Math.max(1, Math.floor((Date.now() - start) / 1000)));
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  return (
    <Pressable
      onPress={() => {
        impactLight();
        playSound(running ? 'timed_exercise_complete' : 'tick', 0.38);
        setRunning((r) => !r);
      }}
      style={{
        width: 34,
        height: 40,
        borderRadius: 10,
        backgroundColor: running ? hexToRgba(c.danger, 0.2) : hexToRgba(c.constant, 0.16),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons
        name={running ? 'stop' : 'play'}
        size={15}
        color={running ? c.danger : c.constant}
      />
    </Pressable>
  );
}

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
  const restTimerDurationSec = useWorkoutStore((s) => s.restTimerDurationSec);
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
    <Modal
      visible={isSheetOpen}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={closeSheet}
    >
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
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: SPACING.std,
              paddingBottom: 10,
              gap: 10,
            }}
          >
            <Pressable
              onPress={closeSheet}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c.secondBg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="chevron-down" size={20} color={c.text} />
            </Pressable>

            <View style={{ flex: 1, minWidth: 0 }}>
              <TextInput
                value={session.title}
                onChangeText={setTitle}
                placeholder={l('Workout', 'Séance', 'تمرين')}
                placeholderTextColor={c.subText}
                style={{
                  color: c.text,
                  fontSize: 16,
                  fontWeight: '800',
                  paddingVertical: 1,
                  minWidth: 0,
                  width: '100%',
                }}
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
              <Ionicons
                name="body-outline"
                size={17}
                color={showLiveBodygraph ? c.constant : c.subText}
              />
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
              <Ionicons
                name="timer-outline"
                size={16}
                color={restRemainingSec > 0 ? c.constant : c.subText}
              />
              {restRemainingSec > 0 ? (
                <AppText size="xsm" weight="bold" tone="constant" tabular>
                  {formatDuration(restRemainingSec)}
                </AppText>
              ) : null}
            </Pressable>

            <AppButton
              label={l('Finish', 'Terminer', 'إنهاء')}
              size="sm"
              variant="check"
              pill
              onPress={handleFinish}
            />
          </View>

          {/* Slim Animated Session Progress Bar */}
          <View style={{ height: 3, backgroundColor: theme.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }}>
            <View
              style={{
                height: '100%',
                width: `${Math.round(sessionProgress * 100)}%`,
                backgroundColor: c.check,
              }}
            />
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
                <Pressable
                  onPress={() => adjustRestTimer(-15)}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill, backgroundColor: c.secondBg }}
                >
                  <AppText size="xxsm" weight="bold">-15s</AppText>
                </Pressable>
                <Pressable
                  onPress={() => adjustRestTimer(15)}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill, backgroundColor: c.secondBg }}
                >
                  <AppText size="xxsm" weight="bold">+15s</AppText>
                </Pressable>
                <Pressable
                  onPress={clearRestTimer}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill, backgroundColor: hexToRgba(c.danger, 0.18) }}
                >
                  <AppText size="xxsm" weight="bold" style={{ color: c.danger }}>
                    {l('Skip', 'Passer', 'تخطي')}
                  </AppText>
                </Pressable>
              </View>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={{
              padding: SPACING.std,
              paddingBottom: Math.max(44, insets.bottom + 24),
              gap: 12,
            }}
          >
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
              session.exercises.map((ex) => {
                const supIdx = ex.supersetGroup ? SUPERSET_GROUPS.indexOf(ex.supersetGroup) : -1;
                const supColor = supIdx >= 0 ? SUPERSET_COLORS[supIdx % SUPERSET_COLORS.length] : null;
                const prevSets = prevSetsMap[ex.exerciseId] ?? [];
                const showNotes = Boolean(openNotesExIds[ex.id] || ex.notes.trim().length > 0);

                return (
                  <AppCard
                    key={ex.id}
                    glowColor={supColor ?? undefined}
                    style={{ gap: 10 }}
                  >
                    {/* Clean Minimal Exercise Header */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <AppText size="md" weight="bold" numberOfLines={1}>
                            {ex.exerciseName}
                          </AppText>
                          {ex.supersetGroup ? (
                            <View
                              style={{
                                paddingHorizontal: 6,
                                paddingVertical: 2,
                                borderRadius: 6,
                                backgroundColor: hexToRgba(supColor ?? c.constant, 0.22),
                              }}
                            >
                              <AppText size="xxsm" weight="bold" style={{ color: supColor ?? c.constant }}>
                                {ex.supersetGroup}
                              </AppText>
                            </View>
                          ) : null}
                        </View>
                        {prevSets.length > 0 ? (
                          <AppText size="xxsm" tone="sub" tabular>
                            {l('Last', 'Dern.', 'السابق')}:{' '}
                            {prevSets[0].weightKg <= 0
                              ? 'BW'
                              : unit === 'lbs'
                                ? `${Math.round(kgToLbs(prevSets[0].weightKg))} lbs`
                                : `${Number(prevSets[0].weightKg.toFixed(1))} kg`}{' '}
                            × {prevSets[0].durationSeconds ? `${prevSets[0].durationSeconds}s` : prevSets[0].reps}
                          </AppText>
                        ) : null}
                      </View>

                      <Pressable
                        onPress={() => {
                          impactLight();
                          setMenuExId(ex.id);
                        }}
                        hitSlop={8}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: c.thirdBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="ellipsis-horizontal" size={18} color={c.subText} />
                      </Pressable>
                    </View>

                    {/* Clean Set Column Headers (NO RPE column — RPE lives on Home!) */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
                      <AppText size="xxsm" weight="bold" tone="sub" style={{ width: 34, textAlign: 'center' }}>
                        {l('Set', 'Sér.', 'مج')}
                      </AppText>
                      <AppText size="xxsm" weight="bold" tone="sub" style={{ flex: 1, textAlign: 'center' }}>
                        {unit.toUpperCase()}
                      </AppText>
                      <AppText size="xxsm" weight="bold" tone="sub" style={{ flex: 1, textAlign: 'center' }}>
                        {ex.trackingMode === 'seconds' ? l('Sec', 'Sec', 'ث') : l('Reps', 'Rép.', 'تكرار')}
                      </AppText>
                      <View style={{ width: 40, alignItems: 'center' }}>
                        <Ionicons name="checkmark" size={14} color={c.subText} />
                      </View>
                    </View>

                    {/* Spacious Tactile Set Rows */}
                    {ex.sets.map((s, sIdx) => {
                      const displayWeight =
                        unit === 'lbs'
                          ? String(Math.round(kgToLbs(s.weightKg) * 2) / 2)
                          : String(Number(s.weightKg.toFixed(1)));
                      const typeBadge =
                        s.setType === 'warmup'
                          ? 'W'
                          : s.setType === 'drop'
                            ? 'D'
                            : s.setType === 'failure'
                              ? 'F'
                              : String(sIdx + 1);
                      const typeColor =
                        s.setType === 'warmup'
                          ? c.warning
                          : s.setType === 'drop'
                            ? c.constant
                            : s.setType === 'failure'
                              ? c.danger
                              : c.text;

                      return (
                        <View
                          key={s.id}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                            paddingVertical: 5,
                            paddingHorizontal: 4,
                            borderRadius: 12,
                            overflow: 'hidden',
                            backgroundColor: hexToRgba(c.thirdBg, 0.36),
                          }}
                        >
                          <AnimatedCheckFillBackground
                            checked={s.isCompleted}
                            backgroundColor={hexToRgba(c.check, 0.2)}
                          />

                          <Pressable
                            onPress={() => {
                              const next =
                                SET_TYPE_CYCLE[
                                  (SET_TYPE_CYCLE.indexOf(s.setType) + 1) % SET_TYPE_CYCLE.length
                                ];
                              updateSet(ex.id, s.id, { setType: next });
                            }}
                            style={{
                              width: 34,
                              height: 40,
                              borderRadius: 10,
                              backgroundColor: c.thirdBg,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <AppText size="xsm" weight="black" style={{ color: typeColor }}>
                              {typeBadge}
                            </AppText>
                          </Pressable>

                          <TextInput
                            keyboardType="decimal-pad"
                            value={weightDrafts[s.id] !== undefined ? weightDrafts[s.id] : displayWeight}
                            onChangeText={(txt) => {
                              const cleaned = txt.replace(/[^0-9.,]/g, '');
                              setWeightDrafts((prev) => ({ ...prev, [s.id]: cleaned }));
                              if (cleaned === '') {
                                updateSet(ex.id, s.id, { weightKg: 0 });
                                return;
                              }
                              const parsed = parseLocaleNumber(cleaned);
                              if (parsed !== null && parsed >= 0) {
                                updateSet(ex.id, s.id, {
                                  weightKg: unit === 'lbs' ? lbsToKg(parsed) : parsed,
                                });
                              }
                            }}
                            onBlur={() => {
                              setWeightDrafts((prev) => {
                                const next = { ...prev };
                                delete next[s.id];
                                return next;
                              });
                            }}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              width: '100%',
                              height: 40,
                              borderRadius: 10,
                              backgroundColor: c.thirdBg,
                              color: c.text,
                              textAlign: 'center',
                              fontWeight: '700',
                              fontSize: 15,
                            }}
                          />

                          {ex.trackingMode === 'seconds' ? (
                            <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <TextInput
                                keyboardType="number-pad"
                                value={
                                  secDrafts[s.id] !== undefined
                                    ? secDrafts[s.id]
                                    : String(s.durationSeconds ?? 0)
                                }
                                onChangeText={(txt) => {
                                  const cleaned = txt.replace(/[^0-9]/g, '');
                                  setSecDrafts((prev) => ({ ...prev, [s.id]: cleaned }));
                                  if (cleaned === '') {
                                    updateSet(ex.id, s.id, { durationSeconds: 0, reps: 0 });
                                    return;
                                  }
                                  const parsed = parseInt(cleaned, 10);
                                  if (Number.isFinite(parsed) && parsed >= 0) {
                                    updateSet(ex.id, s.id, { durationSeconds: parsed, reps: 0 });
                                  }
                                }}
                                onBlur={() => {
                                  setSecDrafts((prev) => {
                                    const next = { ...prev };
                                    delete next[s.id];
                                    return next;
                                  });
                                }}
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  width: '100%',
                                  height: 40,
                                  borderRadius: 10,
                                  backgroundColor: c.thirdBg,
                                  color: c.text,
                                  textAlign: 'center',
                                  fontWeight: '700',
                                  fontSize: 15,
                                }}
                              />
                              <InlineSetStopwatch
                                seconds={s.durationSeconds ?? 0}
                                onUpdateSeconds={(sec) =>
                                  updateSet(ex.id, s.id, { durationSeconds: sec, reps: 0 })
                                }
                              />
                            </View>
                          ) : (
                            <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <TextInput
                                keyboardType="number-pad"
                                value={repDrafts[s.id] !== undefined ? repDrafts[s.id] : String(s.reps)}
                                onChangeText={(txt) => {
                                  const cleaned = txt.replace(/[^0-9]/g, '');
                                  setRepDrafts((prev) => ({ ...prev, [s.id]: cleaned }));
                                  if (cleaned === '') {
                                    updateSet(ex.id, s.id, { reps: 0 });
                                    return;
                                  }
                                  const parsed = parseInt(cleaned, 10);
                                  if (Number.isFinite(parsed) && parsed >= 0) {
                                    updateSet(ex.id, s.id, { reps: parsed });
                                  }
                                }}
                                onBlur={() => {
                                  setRepDrafts((prev) => {
                                    const next = { ...prev };
                                    delete next[s.id];
                                    return next;
                                  });
                                }}
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  width: '100%',
                                  height: 40,
                                  borderRadius: 10,
                                  backgroundColor: c.thirdBg,
                                  color: c.text,
                                  textAlign: 'center',
                                  fontWeight: '700',
                                  fontSize: 15,
                                }}
                              />
                              <Pressable
                                onPress={() => {
                                  impactLight();
                                  playSound('ruler_tick', 0.3);
                                  updateSet(ex.id, s.id, { reps: Math.min(200, s.reps + 1) });
                                }}
                                style={{
                                  width: 30,
                                  height: 40,
                                  borderRadius: 10,
                                  backgroundColor: c.thirdBg,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <AppText size="xxsm" weight="black" tone="constant">+1</AppText>
                              </Pressable>
                            </View>
                          )}

                          <CheckmarkButton
                            checked={s.isCompleted}
                            setIndex={sIdx}
                            onPress={() => toggleSetComplete(ex.id, s.id)}
                            onLongPress={() => deleteSet(ex.id, s.id)}
                          />
                        </View>
                      );
                    })}

                    {showNotes ? (
                      <TextInput
                        value={ex.notes}
                        onChangeText={(txt) => setExerciseNotes(ex.id, txt)}
                        placeholder={l('Notes...', 'Notes...', 'ملاحظات...')}
                        placeholderTextColor={c.subText}
                        style={{
                          height: 36,
                          borderRadius: 10,
                          paddingHorizontal: 10,
                          backgroundColor: hexToRgba(c.thirdBg, 0.6),
                          color: c.text,
                          fontSize: 13,
                        }}
                      />
                    ) : null}

                    <AppButton
                      label={l('+ Add Set', '+ Série', '+ مجموعة')}
                      variant="secondary"
                      size="sm"
                      pill
                      onPress={() => addSet(ex.id)}
                      fullWidth
                    />
                  </AppCard>
                );
              })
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
              <AppButton
                label={l('Discard', 'Annuler', 'إلغاء')}
                variant="ghost"
                onPress={handleDiscard}
                fullWidth
              />
            </View>
          </ScrollView>

          {/* Clean Exercise ••• Action Sheet */}
          <AppModal
            visible={Boolean(menuEx)}
            onClose={() => setMenuExId(null)}
            title={menuEx?.exerciseName}
          >
            {menuEx ? (
              <View style={{ gap: 8 }}>
                <AppButton
                  label={l('Plate Calculator', 'Calculateur disques', 'حاسبة الأوزان')}
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    const first = menuEx.sets[0];
                    setMenuExId(null);
                    if (first) {
                      setPlateTarget({
                        localExId: menuEx.id,
                        setId: first.id,
                        weightKg: first.weightKg,
                      });
                    }
                  }}
                />
                <AppButton
                  label={l('Cable Guide', 'Guide poulie', 'دليل الكابل')}
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    setMenuExId(null);
                    setCableGuideOpen(true);
                  }}
                />
                <AppButton
                  label={
                    menuEx.supersetGroup
                      ? `${l('Superset', 'Superset', 'سوبر سيت')}: ${menuEx.supersetGroup}`
                      : l('Add Superset', 'Ajouter superset', 'سوبر سيت')
                  }
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    const supIdx = menuEx.supersetGroup ? SUPERSET_GROUPS.indexOf(menuEx.supersetGroup) : -1;
                    const nextIdx = (supIdx + 1) % (SUPERSET_GROUPS.length + 1);
                    setExerciseSuperset(
                      menuEx.id,
                      nextIdx === SUPERSET_GROUPS.length ? null : SUPERSET_GROUPS[nextIdx]
                    );
                  }}
                />
                <AppButton
                  label={l('Add Note', 'Ajouter une note', 'إضافة ملاحظة')}
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    setOpenNotesExIds((prev) => ({ ...prev, [menuEx.id]: true }));
                    setMenuExId(null);
                  }}
                />
                {menuExIdx > 0 ? (
                  <AppButton
                    label={l('Move Up', 'Monter', 'تحريك لأعلى')}
                    variant="secondary"
                    fullWidth
                    onPress={() => {
                      moveExercise(menuEx.id, -1);
                      setMenuExId(null);
                    }}
                  />
                ) : null}
                {menuExIdx >= 0 && menuExIdx < session.exercises.length - 1 ? (
                  <AppButton
                    label={l('Move Down', 'Descendre', 'تحريك لأسفل')}
                    variant="secondary"
                    fullWidth
                    onPress={() => {
                      moveExercise(menuEx.id, 1);
                      setMenuExId(null);
                    }}
                  />
                ) : null}
                {menuEx.sets.length > 1 ? (
                  <AppButton
                    label={l('Remove Last Set', 'Retirer dernière série', 'حذف آخر مجموعة')}
                    variant="secondary"
                    fullWidth
                    onPress={() => {
                      deleteSet(menuEx.id, menuEx.sets[menuEx.sets.length - 1].id);
                      setMenuExId(null);
                    }}
                  />
                ) : null}
                <AppButton
                  label={l('Remove Exercise', 'Supprimer', 'حذف التمرين')}
                  variant="danger"
                  fullWidth
                  onPress={() => {
                    removeExercise(menuEx.id);
                    setMenuExId(null);
                  }}
                />
              </View>
            ) : null}
          </AppModal>

          {/* Reorder Modal */}
          <AppModal
            visible={reorderOpen}
            onClose={() => setReorderOpen(false)}
            title={l('Reorder', 'Réorganiser', 'ترتيب')}
          >
            <View style={{ gap: 8 }}>
              {session.exercises.map((ex, idx) => (
                <View
                  key={ex.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 10,
                    borderRadius: 12,
                    backgroundColor: c.thirdBg,
                  }}
                >
                  <AppText size="sm" weight="bold" style={{ flex: 1 }} numberOfLines={1}>
                    {idx + 1}. {ex.exerciseName}
                  </AppText>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pressable
                      disabled={idx === 0}
                      onPress={() => moveExercise(ex.id, -1)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: c.secondBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: idx === 0 ? 0.3 : 1,
                      }}
                    >
                      <Ionicons name="arrow-up" size={15} color={c.text} />
                    </Pressable>
                    <Pressable
                      disabled={idx === session.exercises.length - 1}
                      onPress={() => moveExercise(ex.id, 1)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: c.secondBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: idx === session.exercises.length - 1 ? 0.3 : 1,
                      }}
                    >
                      <Ionicons name="arrow-down" size={15} color={c.text} />
                    </Pressable>
                  </View>
                </View>
              ))}
              <AppButton label={l('Done', 'Terminé', 'تم')} onPress={() => setReorderOpen(false)} fullWidth pill />
            </View>
          </AppModal>

          <RestTimerModal
            visible={restModalVisible}
            onClose={() => setRestModalVisible(false)}
          />

          <CableStackGuideModal
            visible={cableGuideOpen}
            onClose={() => setCableGuideOpen(false)}
            unit={unit}
          />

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
