import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { kgToLbs, lbsToKg } from '@apexlift/shared';
import { challengeProgress } from '@top1/engine';
import {
  HapticRulerInput,
  LiveRankPreviewHeader,
  RepsCounterInput,
  TimedPerformanceInput,
  WeightRepsInput,
} from '../../components/inputs';
import { MuscleBodygraphSvg } from '../../components/rank/MuscleBodygraphSvg';
import { MuscleLegendBar } from '../../components/rank/MuscleLegendBar';
import { PercentProtocolView } from '../../components/rank/PercentProtocolView';
import {
  AppButton,
  AppCard,
  AppText,
  PercentageBadge,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight, impactMedium, selectionHaptic } from '../../utils/haptics';
import { BENCHMARK_MUSCLE_WEIGHTS, buildCumulativeMuscleMap } from '../../utils/muscleMap';
import { computePercentUpgradeProtocol } from '../../utils/percentOptimizer';
import { playSound } from '../../utils/soundscape';
import {
  equipmentTierToWorkspace,
  formatTopPercent,
  percentToVisualSpec,
  shortMetricName,
} from '../../utils/tierPresentation';

type Props = NativeStackScreenProps<AuthStackParamList, 'OnboardingRankDemo'>;

interface ChallengeOption {
  id: string;
  exerciseId: string;
  mode: 'reps' | 'seconds' | 'weight_reps' | 'minutes';
  unit: string;
  cue: [string, string, string];
  defaultValue: number;
  defaultLoadKg?: number;
  defaultReps?: number;
  side: 'front' | 'back';
}

const CHALLENGES: readonly ChallengeOption[] = [
  {
    id: 'pushups',
    exerciseId: 'ex_push_ups',
    mode: 'reps',
    unit: 'reps',
    cue: ['Chest near floor, full lockout, one unbroken set.', 'Poitrine près du sol, bras tendus, série continue.', 'الصدر قريب من الأرض مع فرد كامل.'],
    defaultValue: 20,
    side: 'front',
  },
  {
    id: 'pullups',
    exerciseId: 'ex_pull_ups',
    mode: 'reps',
    unit: 'reps',
    cue: ['Dead hang start, chin over bar.', 'Départ bras tendus, menton au-dessus.', 'بداية بتعلق كامل والذقن فوق البار.'],
    defaultValue: 8,
    side: 'back',
  },
  {
    id: 'bench_1rm',
    exerciseId: 'ex_bench_press',
    mode: 'weight_reps',
    unit: 'kg',
    cue: ['Flat barbell bench, touch chest, full lockout.', 'Barre à plat, touche poitrine, verrouillage.', 'بار مستوي مع ملامسة الصدر وفرد كامل.'],
    defaultValue: 80,
    defaultLoadKg: 70,
    defaultReps: 5,
    side: 'front',
  },
  {
    id: 'squat_1rm',
    exerciseId: 'ex_squat',
    mode: 'weight_reps',
    unit: 'kg',
    cue: ['Barbell back squat below parallel.', 'Squat barre sous la parallèle.', 'سكوات خلفي أسفل الموازي.'],
    defaultValue: 100,
    defaultLoadKg: 90,
    defaultReps: 5,
    side: 'front',
  },
  {
    id: 'dead_hang',
    exerciseId: 'apk_dead_hang',
    mode: 'seconds',
    unit: 's',
    cue: ['Two hands overhand, feet off floor.', 'Deux mains en pronation, pieds décollés.', 'قبضة علوية بكلتا اليدين دون لمس الأرض.'],
    defaultValue: 55,
    side: 'back',
  },
  {
    id: 'run_5k',
    exerciseId: 'ex_run',
    mode: 'minutes',
    unit: 'min',
    cue: ['Continuous 5 km run.', 'Course continue de 5 km.', 'جري متواصل لمسافة 5 كم.'],
    defaultValue: 25,
    side: 'front',
  },
];

export function OnboardingRankDemoScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const draft = useAuthStore((s) => s.onboardingDraft);
  const patchDraft = useAuthStore((s) => s.patchOnboardingDraft);
  const saveOnboardingCheck = useAuthStore((s) => s.saveOnboardingCheck);
  const optimizerPrefs = useAuthStore((s) => s.optimizerPrefs);
  const patchOptimizerPrefs = useAuthStore((s) => s.patchOptimizerPrefs);
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);

  const savedChecks = draft.savedChecks ?? {};
  const savedChecksList = useMemo(() => Object.values(savedChecks), [savedChecks]);

  // 3-beat crystal-clear flow: 1 Calibration → 2 Your Top % (zero gear clutter!) → 3 % Upgrade Protocol
  const [step, setStep] = useState<1 | 2 | 3>(() =>
    savedChecksList.length > 0 && draft.onboardingBeat >= 2 ? draft.onboardingBeat : 1
  );
  const [showCue, setShowCue] = useState(false);

  const initialMetricId = draft.starterChallengeMetricId || 'pushups';
  const [selectedId, setSelectedId] = useState<string>(initialMetricId);
  const [mapSide, setMapSide] = useState<'front' | 'back'>(
    () => (CHALLENGES.find((x) => x.id === initialMetricId) ?? CHALLENGES[0]).side
  );
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);

  const [numericVal, setNumericVal] = useState<number>(() => {
    const saved = savedChecks[initialMetricId];
    if (saved && saved.mode !== 'weight_reps') return saved.value;
    const ch = CHALLENGES.find((x) => x.id === initialMetricId) ?? CHALLENGES[0];
    return ch.defaultValue;
  });
  const [loadKg, setLoadKg] = useState<number>(() => {
    const saved = savedChecks[initialMetricId];
    if (saved?.loadKg && saved.loadKg > 0) return saved.loadKg;
    return draft.benchmarkWeightKg > 0 ? draft.benchmarkWeightKg : 70;
  });
  const [repsInt, setRepsInt] = useState<number>(() => {
    const saved = savedChecks[initialMetricId];
    if (saved?.reps && saved.reps >= 1 && saved.reps <= 10) return saved.reps;
    return draft.benchmarkReps >= 1 && draft.benchmarkReps <= 10 ? draft.benchmarkReps : 5;
  });

  const unitWeight = draft.unitWeight;
  const bwKg = draft.bodyweightKg >= 35 ? draft.bodyweightKg : 75;
  const bwDisplay = unitWeight === 'lbs' ? Math.round(kgToLbs(bwKg)) : Math.round(bwKg);

  const challenge = CHALLENGES.find((ch) => ch.id === selectedId) ?? CHALLENGES[0];
  const isCurrentSaved = Boolean(savedChecks[challenge.id]);

  const engineProfile = useMemo(
    () => ({
      age: draft.age >= 18 ? draft.age : 24,
      sex: (draft.rankingSex === 'Female' ? 'female' : 'male') as 'male' | 'female',
      weight: bwKg,
    }),
    [draft.age, draft.rankingSex, bwKg]
  );

  // Convert lift loadKg + reps into ratio internally — NEVER shown to user
  const computeEngineValue = (ch: ChallengeOption, rawNum: number, rawLoadKg: number, rawReps: number) => {
    if (ch.mode === 'weight_reps') {
      if (rawLoadKg <= 0) return undefined;
      const e1rm = rawReps === 1 ? rawLoadKg : rawLoadKg * (1 + rawReps / 30);
      return Number((e1rm / bwKg).toFixed(3));
    }
    return rawNum > 0 ? rawNum : undefined;
  };

  const engineValue = useMemo(
    () => computeEngineValue(challenge, numericVal, loadKg, repsInt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [challenge.id, challenge.mode, loadKg, repsInt, bwKg, numericVal]
  );

  const top1Prog = useMemo(() => {
    if (engineValue === undefined) return null;
    return challengeProgress(challenge.id, engineValue, engineProfile);
  }, [challenge.id, engineValue, engineProfile]);

  // Every user input auto-saves immediately!
  const autoSaveMetric = (
    ch: ChallengeOption,
    rawNum: number,
    rawLoadKg: number,
    rawReps: number
  ) => {
    const val = computeEngineValue(ch, rawNum, rawLoadKg, rawReps);
    if (val === undefined) return;
    const prog = challengeProgress(ch.id, val, engineProfile);
    const pct = prog?.modelTopPercent;
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return;
    saveOnboardingCheck({
      metricId: ch.id,
      exerciseId: ch.exerciseId,
      mode: ch.mode,
      value: val,
      loadKg: ch.mode === 'weight_reps' ? rawLoadKg : undefined,
      reps: ch.mode === 'weight_reps' ? rawReps : undefined,
      topPercent: pct,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectChallenge = (item: ChallengeOption) => {
    impactLight();
    playSound('tick', 0.3);
    setSelectedId(item.id);
    setMapSide(item.side);
    setSelectedMuscle(null);
    setShowCue(false);

    // ALWAYS restore previously saved value if the user checked this benchmark before!
    const existing = savedChecks[item.id];
    if (existing) {
      if (item.mode === 'weight_reps') {
        setLoadKg(existing.loadKg ?? item.defaultLoadKg ?? 70);
        setRepsInt(existing.reps ?? item.defaultReps ?? 5);
      } else {
        setNumericVal(existing.value);
      }
      patchDraft({ starterChallengeMetricId: item.id });
      return;
    }

    if (item.mode === 'weight_reps') {
      setLoadKg(item.defaultLoadKg ?? 70);
      setRepsInt(item.defaultReps ?? 5);
    } else {
      setNumericVal(item.defaultValue);
    }
    patchDraft({ starterChallengeMetricId: item.id });
  };

  const goToStep = (next: 1 | 2 | 3) => {
    setStep(next);
    patchDraft({ onboardingBeat: next });
  };

  // Cumulative living muscle map — retains every saved benchmark's color permanently!
  const cumulativeMap = useMemo(
    () =>
      buildCumulativeMuscleMap(
        savedChecksList.map((chk) => ({
          metricId: chk.metricId,
          exerciseId: chk.exerciseId,
          topPercent: chk.topPercent,
        })),
        top1Prog && typeof top1Prog.modelTopPercent === 'number'
          ? {
              metricId: challenge.id,
              exerciseId: challenge.exerciseId,
              topPercent: top1Prog.modelTopPercent,
            }
          : null,
        l
      ),
    [savedChecksList, top1Prog, challenge.id, challenge.exerciseId, l]
  );

  const activeMapping = BENCHMARK_MUSCLE_WEIGHTS[challenge.id];
  const highlightedMuscles = activeMapping
    ? [...activeMapping.primary, ...activeMapping.secondary]
    : [];

  const protocol = useMemo(() => {
    const checkInputs =
      savedChecksList.length > 0
        ? savedChecksList.map((chk) => ({
            metricId: chk.metricId,
            value: chk.value,
            topPercent: chk.topPercent,
            loadKg: chk.loadKg,
            reps: chk.reps,
          }))
        : top1Prog && typeof top1Prog.modelTopPercent === 'number' && engineValue !== undefined
          ? [
              {
                metricId: challenge.id,
                value: engineValue,
                topPercent: top1Prog.modelTopPercent,
                loadKg: challenge.mode === 'weight_reps' ? loadKg : undefined,
                reps: challenge.mode === 'weight_reps' ? repsInt : undefined,
              },
            ]
          : [];
    return computePercentUpgradeProtocol({
      bodyweightKg: bwKg,
      sex: draft.rankingSex,
      age: draft.age >= 18 ? draft.age : 24,
      unitWeight,
      checks: checkInputs,
      prefs: optimizerPrefs,
      l,
    });
  }, [savedChecksList, top1Prog, engineValue, challenge, loadKg, repsInt, bwKg, draft.rankingSex, draft.age, unitWeight, optimizerPrefs, l]);

  const handleBuildProtocol = () => {
    playSound('next_step', 0.45);
    impactMedium();
    // Auto-lock the currently visible benchmark if user hasn't saved any yet
    if (savedChecksList.length === 0) {
      autoSaveMetric(challenge, numericVal, loadKg, repsInt);
    }
    goToStep(3);
  };

  const handleSaveProtocol = () => {
    playSound('flow_complete', 0.5);
    patchDraft({
      equipmentTier: optimizerPrefs.equipmentTier,
      selectedEquipment: equipmentTierToWorkspace(optimizerPrefs.equipmentTier),
      weeklyWorkoutGoal: optimizerPrefs.daysPerWeek,
      demoRankLabel:
        cumulativeMap.overallTopPercent !== null
          ? formatTopPercent(cumulativeMap.overallTopPercent)
          : 'Unranked',
    });
    navigation.navigate('OnboardingCredentials');
  };

  const handleStartGuestSession = () => {
    playSound('next_step', 0.45);
    impactMedium();
    patchDraft({
      equipmentTier: optimizerPrefs.equipmentTier,
      selectedEquipment: equipmentTierToWorkspace(optimizerPrefs.equipmentTier),
      weeklyWorkoutGoal: optimizerPrefs.daysPerWeek,
    });
    startFromPreset(protocol.topSessionPreset);
  };

  const stepDots = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 }}>
      {([1, 2, 3] as const).map((n) => (
        <Pressable
          key={n}
          hitSlop={8}
          onPress={() => {
            if (n <= step || (n === 2) || (n === 3 && savedChecksList.length > 0)) {
              goToStep(n);
            }
          }}
        >
          <View
            style={{
              width: step === n ? 18 : 6,
              height: 6,
              borderRadius: RADII.pill,
              backgroundColor: step === n ? c.constant : n < step ? c.check : c.thirdBg,
            }}
          />
        </Pressable>
      ))}
    </View>
  );

  const activeMuscleEntry = selectedMuscle ? cumulativeMap.muscles[selectedMuscle] : null;

  return (
    <View style={{ flex: 1 }}>
      <StackHeader
        title={
          step === 1
            ? l('Calibration', 'Calibration', 'المعايرة')
            : step === 2
              ? l('Your Top %', 'Ton Top %', 'نسبتك %')
              : l('% Optimizer', 'Optimiseur %', 'محسّن %')
        }
        onBack={() => (step === 3 ? goToStep(2) : step === 2 ? goToStep(1) : navigation.goBack())}
        rightSlot={stepDots}
      />

      <ScreenContainer
        scroll
        safeTop={false}
        contentStyle={{ paddingTop: 10, gap: 14, maxWidth: 620, alignSelf: 'center', width: '100%' }}
      >
        {step === 1 ? (
          <>
            <AppCard style={{ gap: 20, paddingVertical: 22 }}>
              <AppText size="xsm" tone="sub" align="center">
                {l(
                  'Bodyweight calibrates every % score automatically.',
                  'Ton poids calibre chaque score % automatiquement.',
                  'وزنك يعاير كل نسبة مئوية تلقائياً.'
                )}
              </AppText>

              <SegmentedControl
                value={draft.rankingSex}
                onChange={(rankingSex) => patchDraft({ rankingSex })}
                options={[
                  { label: l('Male', 'Homme', 'ذكر'), value: 'Male' },
                  { label: l('Female', 'Femme', 'أنثى'), value: 'Female' },
                ]}
              />

              <SegmentedControl
                value={unitWeight}
                onChange={(nextUnit) => {
                  if (nextUnit === unitWeight) return;
                  patchDraft({
                    unitWeight: nextUnit,
                    unitMeasure: nextUnit === 'lbs' ? 'in' : 'cm',
                  });
                }}
                options={[
                  { label: 'kg', value: 'kg' },
                  { label: 'lbs', value: 'lbs' },
                ]}
              />

              <HapticRulerInput
                label={l('Bodyweight', 'Poids', 'وزن الجسم')}
                value={bwDisplay}
                min={unitWeight === 'lbs' ? 80 : 35}
                max={unitWeight === 'lbs' ? 440 : 200}
                step={1}
                unit={unitWeight}
                onChange={(nextVal) => {
                  const nextKg = unitWeight === 'lbs' ? lbsToKg(nextVal) : nextVal;
                  patchDraft({ bodyweightKg: Math.max(35, Math.min(250, Number(nextKg.toFixed(1)))) });
                }}
              />
            </AppCard>

            <AppButton
              title={l('Check My %', 'Calculer mon %', 'احسب نسبتي %')}
              size="lg"
              fullWidth
              pill
              onPress={() => {
                playSound('next_step', 0.4);
                impactLight();
                goToStep(2);
              }}
            />
          </>
        ) : step === 2 ? (
          <>
            {/* Live Overall % + Auto-Save Indicator */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 16,
                backgroundColor: c.secondBg,
                borderWidth: 1,
                borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <PercentageBadge
                  topPercent={cumulativeMap.overallTopPercent ?? top1Prog?.modelTopPercent ?? null}
                  size={40}
                  compact
                />
                <View>
                  <AppText size="sm" weight="black" tabular>
                    {cumulativeMap.overallTopPercent !== null
                      ? formatTopPercent(cumulativeMap.overallTopPercent)
                      : top1Prog
                        ? formatTopPercent(top1Prog.modelTopPercent)
                        : '—'}
                  </AppText>
                  <AppText size="xxsm" tone="sub" tabular>
                    {savedChecksList.length > 0
                      ? l(
                          `${savedChecksList.length} saved`,
                          `${savedChecksList.length} enregistrés`,
                          `${savedChecksList.length} محفوظة`
                        )
                      : l('Adjust any check to save', 'Ajuste pour enregistrer', 'عدّل أي رقم للحفظ')}
                  </AppText>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: RADII.pill,
                  backgroundColor: hexToRgba(c.check, 0.14),
                }}
              >
                <Ionicons name="checkmark-circle" size={13} color={c.check} />
                <AppText size="xxsm" weight="bold" style={{ color: c.check }}>
                  {l('Auto-saved', 'Auto-sauvé', 'حفظ تلقائي')}
                </AppText>
              </View>
            </View>

            {/* Challenge Selector Chips — Show Earned % & Saved Dot */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {CHALLENGES.map((item) => {
                const active = item.id === challenge.id;
                const saved = savedChecks[item.id];
                const savedSpec = saved ? percentToVisualSpec(saved.topPercent) : null;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectChallenge(item)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 13,
                      paddingVertical: 8,
                      borderRadius: RADII.pill,
                      backgroundColor: active ? c.constant : c.secondBg,
                      borderWidth: 1,
                      borderColor: active
                        ? c.constant
                        : savedSpec
                          ? hexToRgba(savedSpec.color, 0.5)
                          : theme.dark
                            ? hexToRgba('#FFFFFF', 0.08)
                            : hexToRgba('#000000', 0.06),
                    }}
                  >
                    {saved ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={13}
                        color={active ? '#FFFFFF' : savedSpec!.color}
                      />
                    ) : null}
                    <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'}>
                      {shortMetricName(item.id, item.id, l)}
                    </AppText>
                    {saved && savedSpec ? (
                      <AppText
                        size="xxsm"
                        weight="black"
                        tabular
                        style={{ color: active ? 'rgba(255,255,255,0.9)' : savedSpec.color }}
                      >
                        {savedSpec.compactLabel}
                      </AppText>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Pure Benchmark Check Card (NO stray equipment buttons!) */}
            <AppCard style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <AppText size="lg" weight="black">
                    {shortMetricName(challenge.id, challenge.id, l)}
                  </AppText>
                  {isCurrentSaved ? (
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: RADII.pill,
                        backgroundColor: hexToRgba(c.check, 0.16),
                      }}
                    >
                      <AppText size="xxsm" weight="bold" style={{ color: c.check }}>
                        ✓ {l('Saved', 'Enregistré', 'محفوظ')}
                      </AppText>
                    </View>
                  ) : null}
                </View>

                <Pressable onPress={() => setShowCue((v) => !v)} hitSlop={10}>
                  <Ionicons
                    name={showCue ? 'information-circle' : 'information-circle-outline'}
                    size={20}
                    color={showCue ? c.constant : c.subText}
                  />
                </Pressable>
              </View>

              {showCue ? (
                <AppText size="xsm" tone="sub">
                  {l(...challenge.cue)}
                </AppText>
              ) : null}

              <LiveRankPreviewHeader
                metricId={challenge.id}
                value={engineValue}
                profile={engineProfile}
                unit={challenge.unit}
                unitWeight={unitWeight}
                currentLoadKg={challenge.mode === 'weight_reps' ? loadKg : undefined}
                currentReps={challenge.mode === 'weight_reps' ? repsInt : undefined}
              />

              {/* Interactive Tactile Input — Auto-Saves Every Change */}
              {challenge.mode === 'weight_reps' ? (
                <WeightRepsInput
                  loadKg={loadKg}
                  reps={repsInt}
                  bodyWeightKg={bwKg}
                  unitWeight={unitWeight}
                  onChange={(nextKg, nextReps) => {
                    setLoadKg(nextKg);
                    setRepsInt(nextReps);
                    autoSaveMetric(challenge, numericVal, nextKg, nextReps);
                  }}
                  onQuickEditBodyweight={(nextBwKg) => patchDraft({ bodyweightKg: nextBwKg })}
                />
              ) : challenge.mode === 'reps' ? (
                <RepsCounterInput
                  value={Math.round(numericVal)}
                  min={0}
                  max={150}
                  onChange={(nextVal) => {
                    setNumericVal(nextVal);
                    autoSaveMetric(challenge, nextVal, loadKg, repsInt);
                  }}
                />
              ) : (
                <TimedPerformanceInput
                  metricId={challenge.id as 'dead_hang' | 'run_5k'}
                  value={numericVal}
                  onChange={(nextVal) => {
                    setNumericVal(nextVal);
                    autoSaveMetric(challenge, nextVal, loadKg, repsInt);
                  }}
                />
              )}

              {!isCurrentSaved ? (
                <Pressable
                  onPress={() => {
                    impactLight();
                    playSound('set_complete_1', 0.45);
                    autoSaveMetric(challenge, numericVal, loadKg, repsInt);
                  }}
                  style={{
                    alignSelf: 'center',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: RADII.pill,
                    backgroundColor: hexToRgba(c.constant, 0.14),
                    borderWidth: 1,
                    borderColor: hexToRgba(c.constant, 0.35),
                  }}
                >
                  <Ionicons name="checkmark" size={14} color={c.constant} />
                  <AppText size="xsm" weight="bold" tone="constant">
                    {challenge.mode === 'weight_reps'
                      ? l(`Save ${loadKg} kg × ${repsInt}`, `Sauver ${loadKg} kg × ${repsInt}`, `حفظ ${loadKg} كجم × ${repsInt}`)
                      : l(
                          `Save ${Math.round(numericVal)} ${challenge.unit}`,
                          `Sauver ${Math.round(numericVal)} ${challenge.unit}`,
                          `حفظ ${Math.round(numericVal)}`
                        )}
                  </AppText>
                </Pressable>
              ) : null}
            </AppCard>

            {/* Continuous Living Human Body Map (All Saved Checks Persist Colors!) */}
            <AppCard style={{ alignItems: 'center', gap: 12, position: 'relative' }}>
              <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AppText size="sm" weight="black">
                  {l('Muscle Map', 'Carte musculaire', 'خريطة العضلات')}
                </AppText>
                <Pressable
                  onPress={() => {
                    selectionHaptic();
                    setMapSide((s) => (s === 'front' ? 'back' : 'front'));
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: RADII.pill,
                    backgroundColor: c.thirdBg,
                  }}
                >
                  <Ionicons name="sync-outline" size={13} color={c.constant} />
                  <AppText size="xxsm" weight="bold" tone="constant">
                    {mapSide === 'front' ? l('Front', 'Avant', 'أمام') : l('Back', 'Arrière', 'خلف')}
                  </AppText>
                </Pressable>
              </View>

              <MuscleBodygraphSvg
                muscles={cumulativeMap.muscles}
                side={mapSide}
                isFemale={draft.rankingSex === 'Female'}
                selectedMuscle={selectedMuscle}
                highlightedMuscles={highlightedMuscles}
                onSelectMuscle={(m) => {
                  selectionHaptic();
                  setSelectedMuscle((prev) => (prev === m ? null : m));
                }}
                height={186}
              />

              {activeMuscleEntry ? (
                <View
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: RADII.pill,
                    backgroundColor: c.thirdBg,
                  }}
                >
                  <AppText size="xsm" weight="bold" tabular>
                    {activeMuscleEntry.muscle} ·{' '}
                    {activeMuscleEntry.topPercent != null
                      ? `${formatTopPercent(activeMuscleEntry.topPercent)} (${activeMuscleEntry.topExerciseName})`
                      : l('Not tested yet', 'Pas encore testé', 'غير مختبر بعد')}
                  </AppText>
                </View>
              ) : null}

              <MuscleLegendBar
                bestMuscle={cumulativeMap.bestMuscle}
                weakestMuscle={cumulativeMap.weakestMuscle}
                compact
              />
            </AppCard>

            {/* Single Crystal-Clear Next Step */}
            <AppButton
              title={l('Build My % Upgrade Protocol', 'Créer mon plan %', 'إنشاء خطة تطوير %')}
              size="lg"
              fullWidth
              pill
              onPress={handleBuildProtocol}
            />
          </>
        ) : (
          <>
            <PercentProtocolView
              protocol={protocol}
              prefs={optimizerPrefs}
              onPatchPrefs={patchOptimizerPrefs}
            />

            <View style={{ gap: 10, paddingBottom: 12 }}>
              <AppButton
                title={l('Save My Protocol', 'Sauvegarder mon plan', 'حفظ خطتي')}
                size="lg"
                fullWidth
                pill
                onPress={handleSaveProtocol}
              />
              <AppButton
                title={l('Start #1 Session Now', 'Lancer la séance #1', 'ابدأ الجلسة الأولى الآن')}
                variant="secondary"
                size="md"
                fullWidth
                pill
                onPress={handleStartGuestSession}
              />
            </View>
          </>
        )}
      </ScreenContainer>
    </View>
  );
}
