import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { kgToLbs } from '@top1/shared/client';
import { challengeProgress } from '@top1/engine/client';
import { CheckInputBeat } from '../../components/onboarding/CheckInputBeat';
import {
  MuscleMapResultBeat,
  type OnboardingChallengeOption,
} from '../../components/onboarding/MuscleMapResultBeat';
import { UpgradeProtocolBeat } from '../../components/onboarding/UpgradeProtocolBeat';
import { ScreenContainer, StackHeader } from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { RADII } from '../../theme/tokens';
import { impactLight, impactMedium } from '../../utils/haptics';
import { BENCHMARK_MUSCLE_WEIGHTS, buildCumulativeMuscleMap } from '../../utils/muscleMap';
import { computePercentUpgradeProtocol } from '../../utils/percentOptimizer';
import { playSound } from '../../utils/soundscape';
import { equipmentTierToWorkspace, formatTopPercent } from '../../utils/tierPresentation';

type Props = NativeStackScreenProps<AuthStackParamList, 'OnboardingRankDemo'>;

const CHALLENGES: readonly OnboardingChallengeOption[] = [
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
    exerciseId: 'ex_dead_hang',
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
    return (CHALLENGES.find((x) => x.id === initialMetricId) ?? CHALLENGES[0]).defaultValue;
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

  const computeEngineValue = (
    ch: OnboardingChallengeOption,
    rawNum: number,
    rawLoadKg: number,
    rawReps: number
  ) => {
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

  const autoSaveMetric = (
    ch: OnboardingChallengeOption,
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

  const handleSelectChallenge = (item: OnboardingChallengeOption) => {
    impactLight();
    playSound('tick', 0.3);
    setSelectedId(item.id);
    setMapSide(item.side);
    setSelectedMuscle(null);
    setShowCue(false);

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
            if (n <= step || n === 2 || (n === 3 && savedChecksList.length > 0)) {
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
          <CheckInputBeat
            rankingSex={draft.rankingSex}
            unitWeight={unitWeight}
            bwDisplay={bwDisplay}
            onChangeSex={(rankingSex) => patchDraft({ rankingSex })}
            onChangeUnit={(nextUnit) => {
              if (nextUnit === unitWeight) return;
              patchDraft({
                unitWeight: nextUnit,
                unitMeasure: nextUnit === 'lbs' ? 'in' : 'cm',
              });
            }}
            onChangeBodyweightKg={(nextKg) => patchDraft({ bodyweightKg: nextKg })}
            onNext={() => goToStep(2)}
            l={l}
          />
        ) : step === 2 ? (
          <MuscleMapResultBeat
            challenges={CHALLENGES}
            challenge={challenge}
            savedChecks={savedChecks}
            savedChecksCount={savedChecksList.length}
            isCurrentSaved={isCurrentSaved}
            top1Percent={top1Prog?.modelTopPercent ?? null}
            engineValue={engineValue}
            engineProfile={engineProfile}
            unitWeight={unitWeight}
            bwKg={bwKg}
            rankingSex={draft.rankingSex}
            loadKg={loadKg}
            repsInt={repsInt}
            numericVal={numericVal}
            showCue={showCue}
            mapSide={mapSide}
            selectedMuscle={selectedMuscle}
            highlightedMuscles={highlightedMuscles}
            cumulativeMap={cumulativeMap}
            onSelectChallenge={handleSelectChallenge}
            onToggleCue={() => setShowCue((v) => !v)}
            onChangeLift={(nextKg, nextReps) => {
              setLoadKg(nextKg);
              setRepsInt(nextReps);
              autoSaveMetric(challenge, numericVal, nextKg, nextReps);
            }}
            onChangeNumeric={(nextVal) => {
              setNumericVal(nextVal);
              autoSaveMetric(challenge, nextVal, loadKg, repsInt);
            }}
            onQuickEditBodyweight={(nextBwKg) => patchDraft({ bodyweightKg: nextBwKg })}
            onSaveCurrent={() => autoSaveMetric(challenge, numericVal, loadKg, repsInt)}
            onToggleMapSide={() => setMapSide((s) => (s === 'front' ? 'back' : 'front'))}
            onSelectMuscle={(m) => setSelectedMuscle((prev) => (prev === m ? null : m))}
            onBuildProtocol={handleBuildProtocol}
            l={l}
          />
        ) : (
          <UpgradeProtocolBeat
            protocol={protocol}
            prefs={optimizerPrefs}
            onPatchPrefs={patchOptimizerPrefs}
            onSaveProtocol={handleSaveProtocol}
            onStartGuestSession={handleStartGuestSession}
            l={l}
          />
        )}
      </ScreenContainer>
    </View>
  );
}
