import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { trpc } from '../../api/trpc';
import { RankUpCinematicModal } from '../../components/fx/RankUpCinematicModal';
import {
  AppleDatePickerField,
  HapticRulerInput,
  LiveRankPreviewHeader,
  RepsCounterInput,
  TimedPerformanceInput,
  WeightRepsInput,
} from '../../components/inputs';
import {
  AppButton,
  AppCard,
  AppModal,
  AppText,
  AvatarView,
  PercentageBadge,
  ScreenContainer,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { localTodayIso } from '../../utils/funnelTelemetry';
import { impactLight, selectionHaptic } from '../../utils/haptics';
import { computePercentUpgradeProtocol } from '../../utils/percentOptimizer';
import { playSound } from '../../utils/soundscape';
import {
  formatHumanBenchmarkValue,
  formatTopPercent,
  inferSilentMethod,
  isLiftMetric,
  isRepsMetric,
  isTimedMetric,
  percentToVisualSpec,
  shortMetricName,
  workspaceEquipmentToGeneratorList,
} from '../../utils/tierPresentation';

const DISCOMFORT_AREAS = [
  { id: 'shoulder', label: ['Shoulder', 'Épaule', 'الكتف'] as [string, string, string] },
  { id: 'lower_back', label: ['Back', 'Dos', 'الظهر'] as [string, string, string] },
  { id: 'knee', label: ['Knee', 'Genou', 'الركبة'] as [string, string, string] },
  { id: 'elbow_wrist', label: ['Arm', 'Bras', 'الذراع'] as [string, string, string] },
  { id: 'hip', label: ['Hip', 'Hanche', 'الورك'] as [string, string, string] },
];

const RPE_LEVELS: Array<{
  rpe: number;
  rir: number;
  label: [string, string, string];
  color: string;
}> = [
  { rpe: 6, rir: 4, label: ['Easy', 'Facile', 'سهل'], color: '#30D158' },
  { rpe: 7, rir: 3, label: ['Steady', 'Modéré', 'متوازن'], color: '#64D2FF' },
  { rpe: 8, rir: 2, label: ['Hard', 'Dur', 'قوي'], color: '#0A84FF' },
  { rpe: 9, rir: 1, label: ['Heavy', 'Intense', 'شديد'], color: '#FF9F0A' },
  { rpe: 10, rir: 0, label: ['Max', 'Max', 'أقصى'], color: '#FF453A' },
];

export function HomeTabScreen() {
  const { theme } = useTheme();
  const layout = useResponsiveLayout();
  const c = theme.colors;
  const { locale, l } = useLocale();
  const localeIdx = locale === 'fr' ? 1 : locale === 'ar' ? 2 : 0;
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const optimizerPrefs = useAuthStore((s) => s.optimizerPrefs);
  const patchOptimizerPrefs = useAuthStore((s) => s.patchOptimizerPrefs);
  const dailyProtocolChecks = useAuthStore((s) => s.dailyProtocolChecks);
  const toggleDailyProtocolItem = useAuthStore((s) => s.toggleDailyProtocolItem);
  const unitWeight = user?.unitWeight ?? 'kg';
  const bwKg = user?.bodyweightKg ?? 75;
  const session = useWorkoutStore((s) => s.session);
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);
  const startEmpty = useWorkoutStore((s) => s.startEmpty);
  const openSheet = useWorkoutStore((s) => s.openSheet);

  // Auto-saved Today adaptation controls (persisted in optimizerPrefs)
  const minutesCap = optimizerPrefs.sessionMinutes;
  const targetRpe = optimizerPrefs.targetRpe;
  const [bodyCheck, setBodyCheck] = useState<'good' | 'sore'>('good');
  const [soreArea, setSoreArea] = useState<string>('shoulder');

  const activeRpeSpec = RPE_LEVELS.find((x) => x.rpe === targetRpe) ?? RPE_LEVELS[2];

  // Upgraded dopaminergic Retest Modal state
  const [retestOpen, setRetestOpen] = useState(false);
  const [retestDate, setRetestDate] = useState(localTodayIso());
  const [retestNumeric, setRetestNumeric] = useState(0);
  const [retestLoadKg, setRetestLoadKg] = useState(70);
  const [retestReps, setRetestReps] = useState(5);
  const [celebration, setCelebration] = useState<{
    metricName: string;
    valueLabel: string;
    previousTopPercent: number | null;
    newTopPercent: number | null;
  } | null>(null);

  const todayIso = localTodayIso();
  const top1Query = trpc.top1.getOverview.useQuery();
  const metricsQuery = trpc.top1.listMetrics.useQuery();
  const weeklyQuery = trpc.gamification.getWeeklyReport.useQuery();
  const presetsQuery = trpc.preset.list.useQuery();
  const coachDecisionQuery = trpc.coach.getTodayDecision.useQuery({
    availableMinutes: minutesCap,
    discomfort: bodyCheck === 'sore' ? { severity: 'mild', area: soreArea } : undefined,
  });

  const genMutation = trpc.workoutGeneration.generateWorkout.useMutation();
  const updateBwMutation = trpc.user.updateProfile.useMutation({
    onSuccess: (updated) => {
      updateUser({ bodyweightKg: updated.bodyweightKg });
      void utils.top1.getOverview.invalidate();
    },
  });
  const logRetest = trpc.top1.logObservation.useMutation({
    onSuccess: (res) => {
      setRetestOpen(false);
      const rp = top1Query.data?.retestPrompt;
      const valLabel = formatHumanBenchmarkValue({
        metricId: res.metricId,
        value: res.value,
        unit: res.unit,
        unitWeight,
        bodyWeightKg: bwKg,
        derivation:
          isLiftMetric(res.metricId)
            ? {
                formula: res.metricId === 'pullup_1rm' ? 'pullup_ratio_v1' : 'epley_ratio_v1',
                inputs: [retestLoadKg, retestReps],
                bodyWeightKg: bwKg,
              }
            : null,
      });
      setCelebration({
        metricName: shortMetricName(res.metricId, res.metricName, l),
        valueLabel: valLabel,
        previousTopPercent: res.overallChange?.previous ?? top1Query.data?.overall.overall?.percent ?? null,
        newTopPercent:
          res.metricProgress?.modelTopPercent ??
          res.overallChange?.current ??
          top1Query.data?.overall.overall?.percent ??
          null,
      });
      if (rp) {
        void utils.top1.getMetricHistory.invalidate({ metricId: rp.metricId });
      }
      void utils.top1.getOverview.invalidate();
      void utils.top1.listMetrics.invalidate();
      void utils.user.me.invalidate();
    },
    onError: (err) => {
      showAlert({ title: l('Could not save', 'Erreur', 'تعذر الحفظ'), message: err.message });
    },
  });

  const top1 = top1Query.data;
  const weekly = weeklyQuery.data;
  const starterPreset = presetsQuery.data?.[0] ?? null;
  const decision = coachDecisionQuery.data?.decision ?? null;
  const retestPrompt = top1?.retestPrompt ?? null;

  const savedEquipment = top1?.savedEquipment;
  useEffect(() => {
    if (!top1 || decision) return;
    if (genMutation.isPending) return;
    const eqList = workspaceEquipmentToGeneratorList(savedEquipment);
    genMutation.mutate({
      mode: 'smart_next',
      durationMin: minutesCap,
      equipment: eqList,
      discomfort: bodyCheck === 'sore' ? { severity: 'mild', area: soreArea } : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(top1), Boolean(decision), minutesCap, bodyCheck, soreArea]);

  const overallPercent = top1?.overall.overall?.percent ?? null;
  const coverageCount = top1?.coverageSummary?.coverageCount ?? 0;
  const generated = genMutation.data;

  const protocol = useMemo(() => {
    const checkInputs = (metricsQuery.data?.items ?? [])
      .filter(
        (m) =>
          m.currentValue !== null &&
          typeof m.progress?.modelTopPercent === 'number'
      )
      .map((m) => ({
        metricId: m.id,
        value: m.currentValue!,
        topPercent: m.progress!.modelTopPercent as number,
      }));
    return computePercentUpgradeProtocol({
      bodyweightKg: bwKg,
      sex: user?.rankingSex ?? 'Male',
      age: user?.age ?? 24,
      unitWeight,
      checks: checkInputs,
      prefs: optimizerPrefs,
      l,
    });
  }, [metricsQuery.data, bwKg, user?.rankingSex, user?.age, unitWeight, optimizerPrefs, l]);

  const completedDailyIds =
    dailyProtocolChecks.dateIso === todayIso ? dailyProtocolChecks.completedIds : [];

  const engineProfile = useMemo(
    () => ({
      age: (user?.age ?? 24) >= 18 ? (user?.age ?? 24) : 24,
      sex: (user?.rankingSex === 'Female' ? 'female' : 'male') as 'male' | 'female',
      weight: bwKg,
    }),
    [user?.age, user?.rankingSex, bwKg]
  );

  const retestEngineValue = useMemo(() => {
    if (!retestPrompt) return undefined;
    if (isLiftMetric(retestPrompt.metricId)) {
      if (retestPrompt.metricId === 'pullup_1rm') {
        const e1rm = retestReps === 1 ? bwKg + retestLoadKg : (bwKg + retestLoadKg) * (1 + retestReps / 30);
        return Number(((e1rm - bwKg) / bwKg).toFixed(3));
      }
      if (retestLoadKg <= 0) return undefined;
      const e1rm = retestReps === 1 ? retestLoadKg : retestLoadKg * (1 + retestReps / 30);
      return Number((e1rm / bwKg).toFixed(3));
    }
    return retestNumeric > 0 ? retestNumeric : undefined;
  }, [retestPrompt, retestLoadKg, retestReps, bwKg, retestNumeric]);

  const openRetestModal = () => {
    if (!retestPrompt) return;
    setRetestDate(todayIso);
    if (isLiftMetric(retestPrompt.metricId)) {
      const deriv = retestPrompt.derivation;
      if (deriv && Array.isArray(deriv.inputs) && deriv.inputs.length >= 2) {
        setRetestLoadKg(Math.round(deriv.inputs[0] / 2.5) * 2.5);
        setRetestReps(Math.max(1, Math.min(10, Math.round(deriv.inputs[1]))));
      } else {
        const approxKg = retestPrompt.lastValue * (retestPrompt.bodyWeightKg || bwKg);
        setRetestLoadKg(Math.max(10, Math.round(approxKg / 2.5) * 2.5));
        setRetestReps(1);
      }
    } else {
      setRetestNumeric(retestPrompt.lastValue);
    }
    setRetestOpen(true);
  };

  const handleSaveRetest = () => {
    if (!retestPrompt || retestEngineValue === undefined) return;
    const isLift = isLiftMetric(retestPrompt.metricId);
    const silentMethod = inferSilentMethod(retestPrompt.metricId, isLift ? retestReps : undefined);
    logRetest.mutate({
      metricId: retestPrompt.metricId,
      value: retestEngineValue,
      localDate: retestDate || todayIso,
      mode: 'retest',
      method: silentMethod,
      bodyWeightKg: bwKg,
      derivation: isLift
        ? {
            formula: retestPrompt.metricId === 'pullup_1rm' ? 'pullup_ratio_v1' : 'epley_ratio_v1',
            inputs: [retestLoadKg, retestReps],
            bodyWeightKg: bwKg,
          }
        : undefined,
    });
  };

  const handleStartToday = () => {
    if (session) {
      openSheet();
      return;
    }
    impactLight();
    playSound('next_step', 0.4);

    if (decision?.recommended) {
      const rec = decision.recommended;
      const isTimed = rec.mode === 'seconds';
      startFromPreset({
        name: rec.exercise[localeIdx],
        exercises: [
          {
            exerciseId:
              decision.affectedGoal.metric === 'bench_1rm'
                ? 'ex_bench_press'
                : decision.affectedGoal.metric === 'squat_1rm'
                  ? 'ex_squat'
                  : decision.affectedGoal.metric === 'deadlift_1rm'
                    ? 'ex_deadlift'
                    : decision.affectedGoal.metric === 'pullups'
                      ? 'ex_pull_ups'
                      : decision.affectedGoal.metric === 'dips'
                        ? 'ex_dips'
                        : decision.affectedGoal.metric === 'dead_hang'
                          ? 'apk_dead_hang'
                          : 'ex_push_ups',
            exerciseName: rec.exercise[localeIdx],
            equipment: rec.loadKg > 0 ? 'Barbell' : 'Bodyweight',
            primaryMuscles: ['Upper Chest'],
            trackingMode: isTimed ? 'seconds' : rec.loadKg > 0 ? 'weight_reps' : 'reps_only',
            restSeconds: rec.restSeconds,
            targetSets: Array.from({ length: rec.sets }, () => ({
              weightKg: rec.loadKg,
              reps: isTimed ? 0 : rec.amount,
              durationSeconds: isTimed ? rec.amount : null,
              setType: 'normal' as const,
            })),
          },
        ],
      });
      return;
    }

    if (generated && generated.status === 'generated' && generated.exercises.length > 0) {
      startFromPreset({
        name: generated.title,
        exercises: generated.exercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          equipment: ex.equipment,
          primaryMuscles: ex.primaryMuscles,
          restSeconds: ex.restSeconds,
          targetSets: ex.sets,
        })),
      });
      return;
    }

    if (starterPreset && starterPreset.exercises.length > 0) {
      startFromPreset({
        id: starterPreset.id,
        name: starterPreset.name,
        exercises: starterPreset.exercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          equipment: ex.equipment,
          primaryMuscles: ex.primaryMuscles,
          supersetGroup: ex.supersetGroup,
          restSeconds: ex.restSeconds,
          notes: ex.notes,
          targetSets: ex.targetSets,
        })),
      });
      return;
    }

    startEmpty(l('Workout', 'Séance', 'تمرين'));
  };

  const weeklyGoal = Math.max(1, weekly?.weeklyGoal ?? 4);
  const weeklyDone = Math.min(weeklyGoal, weekly?.distinctDaysCount ?? 0);

  return (
    <ScreenContainer
      scroll
      refreshing={top1Query.isRefetching}
      onRefresh={() => {
        void top1Query.refetch();
        void weeklyQuery.refetch();
        void presetsQuery.refetch();
        void coachDecisionQuery.refetch();
      }}
    >
      {/* Minimal Header with Weekly Progress Dots */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText size="xxl" weight="black" numberOfLines={1} style={{ letterSpacing: -0.6 }}>
            {user?.displayName ?? l('Athlete', 'Athlète', 'رياضي')}
          </AppText>
          {weekly ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {Array.from({ length: weeklyGoal }).map((_, i) => (
                <View
                  key={i}
                  style={{
                    width: i < weeklyDone ? 18 : 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: i < weeklyDone ? c.check : c.thirdBg,
                  }}
                />
              ))}
              <AppText size="xxsm" weight="semibold" tone="sub" style={{ marginLeft: 4 }} tabular>
                {weeklyDone}/{weeklyGoal}
              </AppText>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={() => navigation.navigate('ProfileSettings')}
          hitSlop={8}
          accessibilityLabel={l('Settings', 'Réglages', 'الإعدادات')}
        >
          <AvatarView config={user?.avatarConfig} name={user?.displayName} size={40} />
        </Pressable>
      </View>

      {/* Main Content */}
      <View
        style={
          layout.isDesktop
            ? { flexDirection: 'row', alignItems: 'flex-start', gap: 20 }
            : { gap: 14 }
        }
      >
        {/* Left Column: Standing + Today's Workout */}
        <View style={layout.isDesktop ? { flex: 1.3, gap: 14 } : { gap: 14 }}>
          {/* Standing Card */}
          <AppCard
            onPress={() => navigation.navigate('BottomNavTabs', { screen: 'RanksTab' })}
            style={{ gap: 16 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <PercentageBadge topPercent={overallPercent} size={76} showShine />
              <View style={{ flex: 1, gap: 4 }}>
                <AppText size="xxl" weight="black" tabular style={{ letterSpacing: -0.6 }}>
                  {overallPercent !== null ? formatTopPercent(overallPercent) : '—'}
                </AppText>
                <AppText size="xsm" weight="semibold" tone="sub" tabular>
                  {coverageCount}/4 {l('axes', 'axes', 'محاور')}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.subText} />
            </View>

            {/* 4 Tappable Axis Mini-Bars */}
            {top1 ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {top1.areas.map((a) => {
                  const pct = a.points !== null ? 100 * 10 ** -a.points : null;
                  const spec = percentToVisualSpec(pct);
                  return (
                    <Pressable
                      key={a.area}
                      onPress={() =>
                        navigation.navigate('BenchmarkLab', {
                          initialPillar: 'strength',
                          initialArea: a.area,
                        })
                      }
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                        borderRadius: 12,
                        backgroundColor: c.thirdBg,
                        gap: 6,
                      }}
                    >
                      <AppText size="xxsm" weight="semibold" tone="sub" numberOfLines={1}>
                        {a.meta.label[localeIdx]}
                      </AppText>
                      <AppText
                        size="sm"
                        weight="black"
                        tabular
                        style={{ color: pct !== null ? spec.color : c.subText }}
                      >
                        {spec.compactLabel}
                      </AppText>
                      <View
                        style={{
                          height: 3,
                          borderRadius: RADII.pill,
                          backgroundColor: theme.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
                          overflow: 'hidden',
                        }}
                      >
                        <View
                          style={{
                            height: '100%',
                            width: `${Math.round(spec.progress * 100)}%`,
                            backgroundColor: spec.color,
                          }}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </AppCard>

          {/* Today's Workout Card */}
          <AppCard style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText size="lg" weight="black" numberOfLines={1}>
                  {session
                    ? session.title
                    : decision?.recommended
                      ? decision.recommended.exercise[localeIdx]
                      : generated?.title ?? starterPreset?.name ?? l('Today’s Workout', 'Séance du jour', 'تمرين اليوم')}
                </AppText>
                <AppText size="xsm" tone="sub" numberOfLines={1}>
                  {session
                    ? `${session.exercises.length} ${l('exercises', 'exercices', 'تمارين')}`
                    : generated?.status === 'generated'
                      ? `${generated.timeBreakdown.totalMinutes}m · ${generated.exercises.length} ${l('exercises', 'exercices', 'تمارين')}`
                      : starterPreset
                        ? `${starterPreset.exercises.length} ${l('exercises', 'exercices', 'تمارين')}`
                        : `${minutesCap}m`}
                </AppText>
              </View>

              <Pressable
                onPress={() => {
                  selectionHaptic();
                  setBodyCheck((b) => (b === 'good' ? 'sore' : 'good'));
                }}
                hitSlop={6}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: bodyCheck === 'sore' ? hexToRgba(c.warning, 0.2) : c.thirdBg,
                }}
              >
                <Ionicons
                  name="bandage-outline"
                  size={17}
                  color={bodyCheck === 'sore' ? c.warning : c.subText}
                />
              </Pressable>
            </View>

            {/* Compact Duration Pills */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {([20, 35, 50] as const).map((m) => {
                const active = minutesCap === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => {
                      selectionHaptic();
                      playSound('tick', 0.25);
                      patchOptimizerPrefs({ sessionMinutes: m });
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: RADII.pill,
                      alignItems: 'center',
                      backgroundColor: active ? c.constant : c.thirdBg,
                    }}
                  >
                    <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'} tabular>
                      {m}m
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {bodyCheck === 'sore' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {DISCOMFORT_AREAS.map((area) => {
                  const active = soreArea === area.id;
                  return (
                    <Pressable
                      key={area.id}
                      onPress={() => setSoreArea(area.id)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: RADII.pill,
                        backgroundColor: active ? hexToRgba(c.warning, 0.22) : c.thirdBg,
                      }}
                    >
                      <AppText
                        size="xxsm"
                        weight="bold"
                        style={{ color: active ? c.warning : c.subText }}
                      >
                        {l(...area.label)}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <AppButton
              title={
                session
                  ? l('Resume', 'Reprendre', 'متابعة')
                  : l('Start Workout', 'Commencer', 'ابدأ التمرين')
              }
              variant={session ? 'check' : 'primary'}
              size="lg"
              fullWidth
              pill
              onPress={handleStartToday}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
              <Pressable
                onPress={() => navigation.navigate('CoachHub', { initialTab: 'protocol' })}
                style={{ paddingVertical: 2 }}
              >
                <AppText size="xsm" weight="bold" tone="constant">
                  {l('% Optimizer', 'Optimiseur %', 'محسّن %')}
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('WorkoutGenerator')}
                style={{ paddingVertical: 2 }}
              >
                <AppText size="xsm" weight="semibold" tone="sub">
                  {l('Customize', 'Personnaliser', 'تخصيص')}
                </AppText>
              </Pressable>
            </View>
          </AppCard>

          {/* Auto-Saved Daily % Protocol Check-Offs */}
          {protocol.dailyActions.length > 0 ? (
            <AppCard style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AppText size="sm" weight="bold">
                  {l('Today’s % Protocol', 'Protocole % du jour', 'خطة اليوم %')}
                </AppText>
                <Pressable onPress={() => navigation.navigate('CoachHub', { initialTab: 'protocol' })}>
                  <AppText size="xxsm" weight="bold" tone="constant" tabular>
                    {protocol.successProbability}% {l('prob.', 'prob.', 'احتمال')}
                  </AppText>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {protocol.dailyActions.map((act) => {
                  const done = completedDailyIds.includes(act.id);
                  return (
                    <Pressable
                      key={act.id}
                      onPress={() => {
                        impactLight();
                        playSound(done ? 'tick' : 'set_complete_1', 0.35);
                        toggleDailyProtocolItem(todayIso, act.id);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: RADII.pill,
                        backgroundColor: done ? hexToRgba(c.check, 0.18) : c.thirdBg,
                        borderWidth: 1,
                        borderColor: done ? hexToRgba(c.check, 0.45) : 'transparent',
                      }}
                    >
                      <Ionicons
                        name={done ? 'checkmark-circle' : 'ellipse-outline'}
                        size={14}
                        color={done ? c.check : c.subText}
                      />
                      <AppText
                        size="xxsm"
                        weight="bold"
                        style={{ color: done ? c.check : c.text }}
                      >
                        {act.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </AppCard>
          ) : null}
        </View>

        {/* Right Column: Standalone Effort (RPE) Block + Single-Row Retest Nudge */}
        <View style={layout.isDesktop ? { flex: 1, gap: 14 } : { gap: 14 }}>
          {/* Standalone Effort / RPE Block (explicit user request #3) */}
          <AppCard style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <AppText size="md" weight="bold">
                {l('Effort Target', 'Intensité', 'الجهد')}
              </AppText>
              <View
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 4,
                  borderRadius: RADII.pill,
                  backgroundColor: hexToRgba(activeRpeSpec.color, 0.16),
                  borderWidth: 1,
                  borderColor: hexToRgba(activeRpeSpec.color, 0.35),
                }}
              >
                <AppText size="xsm" weight="black" style={{ color: activeRpeSpec.color }} tabular>
                  RPE {activeRpeSpec.rpe} · {activeRpeSpec.rir} RIR · {l(...activeRpeSpec.label)}
                </AppText>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 6 }}>
              {RPE_LEVELS.map((lvl) => {
                const active = lvl.rpe === targetRpe;
                return (
                  <Pressable
                    key={lvl.rpe}
                    onPress={() => {
                      selectionHaptic();
                      playSound('ruler_tick', 0.38);
                      patchOptimizerPrefs({ targetRpe: lvl.rpe });
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 12,
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: active ? hexToRgba(lvl.color, 0.2) : c.thirdBg,
                      borderWidth: 1.5,
                      borderColor: active ? lvl.color : 'transparent',
                    }}
                  >
                    <AppText
                      size="md"
                      weight="black"
                      tabular
                      style={{ color: active ? lvl.color : c.text }}
                    >
                      {lvl.rpe}
                    </AppText>
                    <View
                      style={{
                        width: 18,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor: active ? lvl.color : hexToRgba(lvl.color, 0.35),
                      }}
                    />
                  </Pressable>
                );
              })}
            </View>
          </AppCard>

          {/* Compact Single-Row Benchmark / Retest Nudge */}
          <AppCard
            onPress={retestPrompt ? openRetestModal : () => navigation.navigate('BenchmarkLab')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingVertical: 14,
              borderColor: retestPrompt?.due ? hexToRgba(c.check, 0.45) : undefined,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <AppText size="md" weight="bold" numberOfLines={1}>
                {retestPrompt
                  ? shortMetricName(retestPrompt.metricId, retestPrompt.metricName, l)
                  : l('Benchmarks', 'Tests', 'الاختبارات')}
              </AppText>
              {retestPrompt ? (
                <AppText size="xsm" tone="sub" tabular>
                  {formatHumanBenchmarkValue({
                    metricId: retestPrompt.metricId,
                    value: retestPrompt.lastValue,
                    unit: retestPrompt.unit,
                    unitWeight,
                    bodyWeightKg: retestPrompt.bodyWeightKg || bwKg,
                    derivation: retestPrompt.derivation,
                  })}{' '}
                  · {retestPrompt.daysSince}d
                </AppText>
              ) : null}
            </View>

            <View
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: RADII.pill,
                backgroundColor: retestPrompt?.due ? hexToRgba(c.check, 0.16) : c.thirdBg,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <AppText
                size="xsm"
                weight="bold"
                style={{ color: retestPrompt?.due ? c.check : c.constant }}
              >
                {retestPrompt ? l('Retest', 'Re-tester', 'إعادة') : l('Test', 'Tester', 'اختبر')}
              </AppText>
              <Ionicons
                name="chevron-forward"
                size={14}
                color={retestPrompt?.due ? c.check : c.constant}
              />
            </View>
          </AppCard>
        </View>
      </View>

      {/* Upgraded Dopaminergic Retest Modal */}
      <AppModal
        visible={retestOpen}
        onClose={() => setRetestOpen(false)}
        title={retestPrompt ? shortMetricName(retestPrompt.metricId, retestPrompt.metricName, l) : undefined}
      >
        {retestPrompt ? (
          <View style={{ gap: 14 }}>
            <LiveRankPreviewHeader
              metricId={retestPrompt.metricId}
              value={retestEngineValue}
              profile={engineProfile}
              unit={retestPrompt.unit}
              unitWeight={unitWeight}
              currentLoadKg={isLiftMetric(retestPrompt.metricId) ? retestLoadKg : undefined}
              currentReps={isLiftMetric(retestPrompt.metricId) ? retestReps : undefined}
            />

            {isLiftMetric(retestPrompt.metricId) ? (
              <WeightRepsInput
                loadKg={retestLoadKg}
                reps={retestReps}
                bodyWeightKg={bwKg}
                unitWeight={unitWeight}
                isAddedWeight={retestPrompt.metricId === 'pullup_1rm'}
                onChange={(nextKg, nextReps) => {
                  setRetestLoadKg(nextKg);
                  setRetestReps(nextReps);
                }}
                onQuickEditBodyweight={(nextBwKg) => {
                  updateUser({ bodyweightKg: nextBwKg });
                  updateBwMutation.mutate({ bodyweightKg: nextBwKg });
                }}
              />
            ) : isRepsMetric(retestPrompt.metricId) ? (
              <RepsCounterInput value={Math.round(retestNumeric)} onChange={setRetestNumeric} />
            ) : isTimedMetric(retestPrompt.metricId) ? (
              <TimedPerformanceInput
                metricId={retestPrompt.metricId as 'dead_hang' | 'sprint_400m' | 'run_5k'}
                value={retestNumeric}
                onChange={setRetestNumeric}
              />
            ) : (
              <HapticRulerInput
                value={retestNumeric}
                min={0}
                max={120}
                step={retestPrompt.metricId === 'broad_jump' ? 0.05 : 1}
                unit={retestPrompt.unit}
                onChange={setRetestNumeric}
              />
            )}

            <AppleDatePickerField value={retestDate} onChange={setRetestDate} />

            <AppButton
              title={l('Save', 'Enregistrer', 'حفظ')}
              size="lg"
              loading={logRetest.isPending}
              onPress={handleSaveRetest}
              fullWidth
              pill
            />
          </View>
        ) : null}
      </AppModal>

      <RankUpCinematicModal
        visible={Boolean(celebration)}
        onClose={() => setCelebration(null)}
        metricName={celebration?.metricName}
        valueLabel={celebration?.valueLabel}
        previousTopPercent={celebration?.previousTopPercent}
        newTopPercent={celebration?.newTopPercent}
      />
    </ScreenContainer>
  );
}
