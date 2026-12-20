import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
  kgToLbs,
  lbsToKg,
  RANKED_MUSCLE_GROUPS,
  topPercentToBadge,
  type RankTier,
} from '@apexlift/shared';
import { challengeProgress } from '@top1/engine';
import {
  HapticRulerInput,
  LiveRankPreviewHeader,
  RepsCounterInput,
  TimedPerformanceInput,
  WeightRepsInput,
} from '../../components/inputs';
import { MuscleBodygraphSvg, type MuscleRankEntry } from '../../components/rank/MuscleBodygraphSvg';
import {
  AppButton,
  AppCard,
  AppText,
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
import { impactLight, impactMedium } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import {
  buildGuestDay1Preset,
  formatTopPercent,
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
  muscles: readonly string[];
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
    muscles: ['Upper Chest', 'Lower Chest', 'Triceps', 'Front Delt'],
  },
  {
    id: 'pullups',
    exerciseId: 'ex_pull_ups',
    mode: 'reps',
    unit: 'reps',
    cue: ['Dead hang start, chin over bar.', 'Départ bras tendus, menton au-dessus.', 'بداية بتعلق كامل والذقن فوق البار.'],
    defaultValue: 8,
    side: 'back',
    muscles: ['Lats', 'Upper Back', 'Biceps', 'Forearms'],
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
    muscles: ['Upper Chest', 'Lower Chest', 'Triceps', 'Front Delt'],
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
    muscles: ['Quadriceps', 'Glutes', 'Hamstrings', 'Lower Back'],
  },
  {
    id: 'dead_hang',
    exerciseId: 'apk_dead_hang',
    mode: 'seconds',
    unit: 's',
    cue: ['Two hands overhand, feet off floor.', 'Deux mains en pronation, pieds décollés.', 'قبضة علوية بكلتا اليدين دون لمس الأرض.'],
    defaultValue: 55,
    side: 'back',
    muscles: ['Forearms', 'Lats'],
  },
  {
    id: 'run_5k',
    exerciseId: 'ex_run',
    mode: 'minutes',
    unit: 'min',
    cue: ['Continuous 5 km run.', 'Course continue de 5 km.', 'جري متواصل لمسافة 5 كم.'],
    defaultValue: 25,
    side: 'front',
    muscles: ['Quadriceps', 'Hamstrings', 'Calves'],
  },
];

const GEAR_OPTIONS: Array<{
  id: 'bodyweight' | 'dumbbells' | 'gym';
  label: [string, string, string];
  icon: keyof typeof Ionicons.glyphMap;
  equipment: string[];
}> = [
  { id: 'bodyweight', label: ['Bodyweight', 'Poids corps', 'وزن الجسم'], icon: 'body-outline', equipment: ['Bodyweight'] },
  { id: 'dumbbells', label: ['Dumbbells', 'Haltères', 'دمبل'], icon: 'fitness-outline', equipment: ['Dumbbell', 'Bodyweight'] },
  { id: 'gym', label: ['Gym', 'Salle', 'نادي'], icon: 'barbell-outline', equipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight'] },
];

export function OnboardingRankDemoScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const draft = useAuthStore((s) => s.onboardingDraft);
  const patchDraft = useAuthStore((s) => s.patchOnboardingDraft);
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);

  // 2-beat guided flow: Beat 1 = Bodyweight & Sex, Beat 2 = First Benchmark & Live Gauge
  const [step, setStep] = useState<1 | 2>(1);
  const [showCue, setShowCue] = useState(false);

  const [selectedId, setSelectedId] = useState<string>(draft.starterChallengeMetricId || 'pushups');
  const [numericVal, setNumericVal] = useState<number>(() => {
    const ch = CHALLENGES.find((x) => x.id === (draft.starterChallengeMetricId || 'pushups')) ?? CHALLENGES[0];
    return ch.defaultValue;
  });
  const [loadKg, setLoadKg] = useState<number>(draft.benchmarkWeightKg > 0 ? draft.benchmarkWeightKg : 70);
  const [repsInt, setRepsInt] = useState<number>(
    draft.benchmarkReps >= 1 && draft.benchmarkReps <= 10 ? draft.benchmarkReps : 5
  );
  const [gearTier, setGearTier] = useState<'bodyweight' | 'dumbbells' | 'gym'>(draft.equipmentTier || 'bodyweight');

  const unitWeight = draft.unitWeight;
  const bwKg = draft.bodyweightKg >= 35 ? draft.bodyweightKg : 75;
  const bwDisplay = unitWeight === 'lbs' ? Math.round(kgToLbs(bwKg)) : Math.round(bwKg);

  const challenge = CHALLENGES.find((ch) => ch.id === selectedId) ?? CHALLENGES[0];

  const handleSelectChallenge = (item: ChallengeOption) => {
    impactLight();
    playSound('tick', 0.3);
    setSelectedId(item.id);
    setShowCue(false);
    if (item.mode === 'weight_reps') {
      setLoadKg(item.defaultLoadKg ?? 70);
      setRepsInt(item.defaultReps ?? 5);
    } else {
      setNumericVal(item.defaultValue);
    }
  };

  const engineProfile = useMemo(
    () => ({
      age: draft.age >= 18 ? draft.age : 24,
      sex: (draft.rankingSex === 'Female' ? 'female' : 'male') as 'male' | 'female',
      weight: bwKg,
    }),
    [draft.age, draft.rankingSex, bwKg]
  );

  // Convert lift loadKg + reps into ratio internally — NEVER shown to user
  const engineValue = useMemo(() => {
    if (challenge.mode === 'weight_reps') {
      if (loadKg <= 0) return undefined;
      const e1rm = repsInt === 1 ? loadKg : loadKg * (1 + repsInt / 30);
      return Number((e1rm / bwKg).toFixed(3));
    }
    return numericVal > 0 ? numericVal : undefined;
  }, [challenge.mode, loadKg, repsInt, bwKg, numericVal]);

  const top1Prog = useMemo(() => {
    if (engineValue === undefined) return null;
    return challengeProgress(challenge.id, engineValue, engineProfile);
  }, [challenge.id, engineValue, engineProfile]);

  const resultBadge = useMemo(
    () => topPercentToBadge(top1Prog?.modelTopPercent ?? null),
    [top1Prog]
  );

  const liveBodygraphData = useMemo(() => {
    const map: Record<string, MuscleRankEntry> = {};
    const tier: RankTier = top1Prog ? resultBadge.badgeTier : 'Unranked';
    for (const m of RANKED_MUSCLE_GROUPS) {
      const hit = challenge.muscles.includes(m) && top1Prog !== null;
      map[m] = {
        muscle: m,
        rating: hit ? 450 : 0,
        tier: hit ? tier : 'Unranked',
        division: hit ? resultBadge.division : 1,
        label: hit ? resultBadge.topLabel : 'Unranked',
        topExerciseName: hit ? shortMetricName(challenge.id, challenge.id, l) : null,
        topExerciseId: hit ? challenge.exerciseId : null,
        exerciseCount: hit ? 1 : 0,
      };
    }
    return map;
  }, [challenge, top1Prog, resultBadge, l]);

  const persistDraft = () => {
    const isReal = engineValue !== undefined;
    const gearOpt = GEAR_OPTIONS.find((g) => g.id === gearTier) ?? GEAR_OPTIONS[0];
    patchDraft({
      bodyweightKg: bwKg,
      equipmentTier: gearTier,
      selectedEquipment: gearOpt.equipment,
      starterChallengeMetricId: challenge.id,
      starterChallengeValue: isReal ? engineValue : null,
      benchmarkExerciseId: challenge.exerciseId,
      benchmarkWeightKg: isReal && challenge.mode === 'weight_reps' ? loadKg : 0,
      benchmarkReps: isReal
        ? challenge.mode === 'weight_reps'
          ? repsInt
          : challenge.mode === 'reps'
            ? Math.round(numericVal)
            : 0
        : 0,
      benchmarkConfirmedByUser: isReal,
      benchmarkIsDemoExample: false,
      pendingDuelCode: null,
      demoRankLabel: isReal && top1Prog ? formatTopPercent(top1Prog.modelTopPercent) : 'Unranked',
    });
  };

  const handleStartGuestWorkout = () => {
    playSound('next_step', 0.45);
    impactMedium();
    persistDraft();
    startFromPreset(buildGuestDay1Preset(gearTier, l));
  };

  const handleCreateAccount = () => {
    playSound('flow_complete', 0.5);
    persistDraft();
    navigation.navigate('OnboardingCredentials');
  };

  const stepDots = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 }}>
      {[1, 2].map((n) => (
        <View
          key={n}
          style={{
            width: step === n ? 18 : 6,
            height: 6,
            borderRadius: RADII.pill,
            backgroundColor: step === n ? c.constant : c.thirdBg,
          }}
        />
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <StackHeader
        title={step === 1 ? l('Your Profile', 'Ton profil', 'ملفك') : l('First Check', 'Premier test', 'أول اختبار')}
        onBack={() => (step === 2 ? setStep(1) : navigation.goBack())}
        rightSlot={stepDots}
      />

      <ScreenContainer
        scroll
        safeTop={false}
        contentStyle={{ paddingTop: 12, gap: 16, maxWidth: 620, alignSelf: 'center', width: '100%' }}
      >
        {step === 1 ? (
          <>
            <AppCard style={{ gap: 20, paddingVertical: 22 }}>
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
              title={l('Continue', 'Continuer', 'متابعة')}
              size="lg"
              fullWidth
              pill
              onPress={() => {
                playSound('next_step', 0.4);
                impactLight();
                setStep(2);
              }}
            />
          </>
        ) : (
          <>
            {/* Single Clean Horizontal Challenge Row */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {CHALLENGES.map((item) => {
                const active = item.id === challenge.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectChallenge(item)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: RADII.pill,
                      backgroundColor: active ? c.constant : c.secondBg,
                      borderWidth: 1,
                      borderColor: active
                        ? c.constant
                        : theme.dark
                          ? hexToRgba('#FFFFFF', 0.08)
                          : hexToRgba('#000000', 0.06),
                    }}
                  >
                    <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'}>
                      {shortMetricName(item.id, item.id, l)}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Live Percentage Ring + Mini Muscle Map */}
            <AppCard style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AppText size="lg" weight="black">
                  {shortMetricName(challenge.id, challenge.id, l)}
                </AppText>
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

              {/* Interactive Tactile Input */}
              {challenge.mode === 'weight_reps' ? (
                <WeightRepsInput
                  loadKg={loadKg}
                  reps={repsInt}
                  bodyWeightKg={bwKg}
                  unitWeight={unitWeight}
                  onChange={(nextKg, nextReps) => {
                    setLoadKg(nextKg);
                    setRepsInt(nextReps);
                  }}
                  onQuickEditBodyweight={(nextBwKg) => patchDraft({ bodyweightKg: nextBwKg })}
                />
              ) : challenge.mode === 'reps' ? (
                <RepsCounterInput
                  value={Math.round(numericVal)}
                  min={0}
                  max={150}
                  onChange={setNumericVal}
                />
              ) : (
                <TimedPerformanceInput
                  metricId={challenge.id as 'dead_hang' | 'run_5k'}
                  value={numericVal}
                  onChange={setNumericVal}
                />
              )}

              {/* Subtle Live Muscle Map */}
              <View style={{ alignItems: 'center', paddingTop: 4 }}>
                <MuscleBodygraphSvg
                  muscles={liveBodygraphData}
                  side={challenge.side}
                  isFemale={draft.rankingSex === 'Female'}
                  height={118}
                />
              </View>
            </AppCard>

            {/* Compact 3-Tile Gear Row */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {GEAR_OPTIONS.map((opt) => {
                const active = gearTier === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      impactLight();
                      setGearTier(opt.id);
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 11,
                      borderRadius: 14,
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: active ? hexToRgba(c.constant, 0.16) : c.secondBg,
                      borderWidth: 1,
                      borderColor: active
                        ? c.constant
                        : theme.dark
                          ? hexToRgba('#FFFFFF', 0.08)
                          : hexToRgba('#000000', 0.06),
                    }}
                  >
                    <Ionicons name={opt.icon} size={18} color={active ? c.constant : c.subText} />
                    <AppText size="xxsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                      {l(...opt.label)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {/* Primary CTAs */}
            <View style={{ gap: 10 }}>
              <AppButton
                title={l('Start Day 1', 'Lancer Jour 1', 'ابدأ اليوم الأول')}
                size="lg"
                fullWidth
                pill
                onPress={handleStartGuestWorkout}
              />
              <AppButton
                title={l('Save & Continue', 'Sauvegarder', 'حفظ ومتابعة')}
                variant="secondary"
                size="md"
                fullWidth
                pill
                onPress={handleCreateAccount}
              />
            </View>
          </>
        )}
      </ScreenContainer>
    </View>
  );
}
