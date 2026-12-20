import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
  formatWeight,
  kgToLbs,
  lbsToKg,
  parseLocaleNumber,
  RANKED_MUSCLE_GROUPS,
  topPercentToBadge,
  type RankTier,
} from '@apexlift/shared';
import { challengeProgress } from '@top1/engine';
import { trpc } from '../../api/trpc';
import { MuscleBodygraphSvg, type MuscleRankEntry } from '../../components/rank/MuscleBodygraphSvg';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  RankBadge,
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
  formatNextMilestoneDelta,
  formatTopPercent,
} from '../../utils/tierPresentation';

type Props = NativeStackScreenProps<AuthStackParamList, 'OnboardingRankDemo'>;

interface ChallengeOption {
  id: string;
  exerciseId: string;
  category: 'bodyweight' | 'gym';
  mode: 'reps' | 'seconds' | 'weight_reps' | 'minutes';
  label: [string, string, string];
  unit: string;
  protocol: [string, string, string];
  demoValue: string;
  demoReps?: string;
  muscles: readonly string[];
}

const CHALLENGES: readonly ChallengeOption[] = [
  {
    id: 'pushups',
    exerciseId: 'ex_push_ups',
    category: 'bodyweight',
    mode: 'reps',
    label: ['Strict Push-Ups', 'Pompes strictes', 'ضغط صارم'],
    unit: 'reps',
    protocol: [
      'Full lockout, chest near floor, continuous set.',
      'Bras tendus, poitrine proche du sol, série continue.',
      'فرد كامل للذراعين والصدر قريب من الأرض، مجموعة متصلة.',
    ],
    demoValue: '24',
    muscles: ['Upper Chest', 'Lower Chest', 'Triceps', 'Front Delt'],
  },
  {
    id: 'pullups',
    exerciseId: 'ex_pull_ups',
    category: 'bodyweight',
    mode: 'reps',
    label: ['Strict Pull-Ups', 'Tractions strictes', 'عقلة صارمة'],
    unit: 'reps',
    protocol: [
      'Overhand grip, dead hang start, chin over bar.',
      'Prise pronation, départ bras tendus, menton au-dessus.',
      'قبضة علوية، بداية بمد كامل، الذقن فوق البار.',
    ],
    demoValue: '10',
    muscles: ['Lats', 'Upper Back', 'Biceps', 'Forearms'],
  },
  {
    id: 'dips',
    exerciseId: 'ex_dips',
    category: 'bodyweight',
    mode: 'reps',
    label: ['Parallel Dips', 'Dips parallèles', 'غطس متوازي'],
    unit: 'reps',
    protocol: [
      'Full lockout at top, shoulders below elbows at bottom.',
      'Verrouillage en haut, épaules sous les coudes en bas.',
      'فرد كامل بالأعلى، الكتفان أسفل المرفقين بالأسفل.',
    ],
    demoValue: '14',
    muscles: ['Lower Chest', 'Triceps', 'Front Delt'],
  },
  {
    id: 'dead_hang',
    exerciseId: 'apk_dead_hang',
    category: 'bodyweight',
    mode: 'seconds',
    label: ['Dead Hang', 'Suspension barre', 'تعلق على البار'],
    unit: 's',
    protocol: [
      'Two hands overhand, feet off floor, stop when grip releases.',
      'Deux mains en pronation, pieds décollés, chrono continu.',
      'بكلتا اليدين دون لمس الأرض حتى إفلات القبضة.',
    ],
    demoValue: '55',
    muscles: ['Forearms', 'Lats'],
  },
  {
    id: 'bench_1rm',
    exerciseId: 'ex_bench_press',
    category: 'gym',
    mode: 'weight_reps',
    label: ['Barbell Bench', 'Développé couché', 'ضغط صدر'],
    unit: 'kg',
    protocol: [
      'Flat barbell bench, touch chest, full lockout (1–10 reps).',
      'Barre à plat, touche poitrine, verrouillage (1–10 rép.).',
      'بار مستوي مع ملامسة الصدر وفرد كامل (1–10 تكرارات).',
    ],
    demoValue: '80',
    demoReps: '5',
    muscles: ['Upper Chest', 'Lower Chest', 'Triceps', 'Front Delt'],
  },
  {
    id: 'squat_1rm',
    exerciseId: 'ex_squat',
    category: 'gym',
    mode: 'weight_reps',
    label: ['Back Squat', 'Squat arrière', 'سكوات خلفي'],
    unit: 'kg',
    protocol: [
      'Barbell back squat below parallel (1–10 reps).',
      'Squat barre sous la parallèle (1–10 rép.).',
      'سكوات بار أسفل المستوى الموازي (1–10 تكرارات).',
    ],
    demoValue: '100',
    demoReps: '5',
    muscles: ['Quadriceps', 'Glutes', 'Hamstrings', 'Lower Back'],
  },
  {
    id: 'deadlift_1rm',
    exerciseId: 'ex_deadlift',
    category: 'gym',
    mode: 'weight_reps',
    label: ['Deadlift', 'Soulevé de terre', 'رفعة ميتة'],
    unit: 'kg',
    protocol: [
      'Barbell from floor to full hip lockout (1–10 reps).',
      'Barre du sol jusqu’au verrouillage complet (1–10 rép.).',
      'بار من الأرض حتى فرد الورك بالكامل (1–10 تكرارات).',
    ],
    demoValue: '120',
    demoReps: '5',
    muscles: ['Hamstrings', 'Glutes', 'Lower Back', 'Traps'],
  },
  {
    id: 'run_5k',
    exerciseId: 'ex_run',
    category: 'gym',
    mode: 'minutes',
    label: ['5K Run', 'Course 5 km', 'جري 5 كم'],
    unit: 'min',
    protocol: [
      'Continuous 5 km time in minutes (e.g. 24,5).',
      'Temps continu sur 5 km en minutes (ex. 24,5).',
      'زمن الجري المتواصل لمسافة 5 كم بالدقائق.',
    ],
    demoValue: '24',
    muscles: ['Quadriceps', 'Hamstrings', 'Calves'],
  },
];

const GEAR_OPTIONS: Array<{
  id: 'bodyweight' | 'dumbbells' | 'gym';
  label: [string, string, string];
  equipment: string[];
}> = [
  { id: 'bodyweight', label: ['Bodyweight', 'Poids du corps', 'وزن الجسم'], equipment: ['Bodyweight'] },
  { id: 'dumbbells', label: ['Dumbbells', 'Haltères', 'دمبل'], equipment: ['Dumbbell', 'Bodyweight'] },
  { id: 'gym', label: ['Full Gym', 'Salle complète', 'نادي كامل'], equipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight'] },
];

export function OnboardingRankDemoScreen({ navigation, route }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const draft = useAuthStore((s) => s.onboardingDraft);
  const patchDraft = useAuthStore((s) => s.patchOnboardingDraft);
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);
  const session = useWorkoutStore((s) => s.session);
  const isSheetOpen = useWorkoutStore((s) => s.isSheetOpen);
  const openSheet = useWorkoutStore((s) => s.openSheet);
  const activeCompletedSets = session
    ? session.exercises.reduce((sum, ex) => sum + ex.sets.filter((st) => st.isCompleted).length, 0)
    : 0;

  // Read pending duel invite from route params or URL query string (?duel=CODE)
  const webDuelCode = useMemo(() => {
    if (route.params?.duel) return route.params.duel.toUpperCase();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('duel');
      if (q) return q.toUpperCase();
    }
    return draft.pendingDuelCode ?? null;
  }, [route.params?.duel, draft.pendingDuelCode]);

  const duelQuery = trpc.duel.getByCode.useQuery(
    { code: webDuelCode ?? '' },
    { enabled: Boolean(webDuelCode && webDuelCode.length >= 4), retry: false }
  );

  const [category, setCategory] = useState<'bodyweight' | 'gym'>(() => {
    const ch = CHALLENGES.find((x) => x.id === draft.starterChallengeMetricId);
    return ch?.category ?? 'bodyweight';
  });
  const [selectedId, setSelectedId] = useState<string>(draft.starterChallengeMetricId || 'pushups');
  const [primaryStr, setPrimaryStr] = useState<string>(
    draft.benchmarkConfirmedByUser && draft.starterChallengeValue != null
      ? String(draft.starterChallengeValue)
      : ''
  );
  const [repsStr, setRepsStr] = useState<string>(
    draft.benchmarkConfirmedByUser && draft.benchmarkReps > 0 ? String(draft.benchmarkReps) : '5'
  );
  const [isDemoExample, setIsDemoExample] = useState(false);

  // Inline calibration (bodyweight + sex + units right on the card!)
  const [bwInput, setBwInput] = useState(() =>
    String(
      Math.round(
        draft.unitWeight === 'lbs' ? kgToLbs(draft.bodyweightKg || 75) : draft.bodyweightKg || 75
      )
    )
  );
  const [gearTier, setGearTier] = useState<'bodyweight' | 'dumbbells' | 'gym'>(
    draft.equipmentTier || 'bodyweight'
  );

  // Auto-select duel challenge metric when invite link is opened
  const appliedDuelRef = useRef<string | null>(null);
  useEffect(() => {
    if (!duelQuery.data || appliedDuelRef.current === duelQuery.data.code) return;
    appliedDuelRef.current = duelQuery.data.code;
    patchDraft({ pendingDuelCode: duelQuery.data.code });
    const match = CHALLENGES.find((ch) => ch.id === duelQuery.data!.metricId);
    if (match) {
      setCategory(match.category);
      setSelectedId(match.id);
      setPrimaryStr('');
      setIsDemoExample(false);
    }
  }, [duelQuery.data, patchDraft]);

  const visibleChallenges = CHALLENGES.filter((ch) => ch.category === category);
  const challenge =
    CHALLENGES.find((ch) => ch.id === selectedId) ?? visibleChallenges[0] ?? CHALLENGES[0];

  const handleCategoryChange = (next: 'bodyweight' | 'gym') => {
    setCategory(next);
    const first = CHALLENGES.find((ch) => ch.category === next);
    if (first) {
      setSelectedId(first.id);
      setPrimaryStr('');
      setRepsStr(first.demoReps ?? '5');
      setIsDemoExample(false);
      if (next === 'gym' && gearTier === 'bodyweight') setGearTier('gym');
    }
  };

  const handleUnitToggle = (nextUnit: 'kg' | 'lbs') => {
    if (nextUnit === draft.unitWeight) return;
    const rawBw = parseLocaleNumber(bwInput) ?? 75;
    const nextBw = nextUnit === 'lbs' ? Math.round(kgToLbs(rawBw)) : Math.round(lbsToKg(rawBw));
    setBwInput(String(nextBw));
    patchDraft({ unitWeight: nextUnit, unitMeasure: nextUnit === 'lbs' ? 'in' : 'cm' });
  };

  const parsedBw = parseLocaleNumber(bwInput);
  const bwKg = useMemo(() => {
    if (parsedBw === null || parsedBw <= 0) return draft.bodyweightKg > 25 ? draft.bodyweightKg : 75;
    const rawKg = draft.unitWeight === 'lbs' ? lbsToKg(parsedBw) : parsedBw;
    return Math.max(35, Math.min(250, rawKg));
  }, [parsedBw, draft.unitWeight, draft.bodyweightKg]);

  const parsedPrimary = parseLocaleNumber(primaryStr);
  const parsedReps = parseLocaleNumber(repsStr);
  const hasInput = parsedPrimary !== null && parsedPrimary >= 0 && primaryStr.trim().length > 0;
  const isInvalidNumber = primaryStr.trim().length > 0 && parsedPrimary === null;
  const isOutOfRepRange =
    challenge.mode === 'weight_reps' &&
    hasInput &&
    (parsedReps === null || parsedReps < 1 || parsedReps > 10);

  const loadKg = useMemo(() => {
    if (parsedPrimary === null) return 0;
    return draft.unitWeight === 'lbs' ? lbsToKg(parsedPrimary) : parsedPrimary;
  }, [parsedPrimary, draft.unitWeight]);

  const repsInt = useMemo(() => {
    if (parsedReps === null) return 5;
    return Math.max(1, Math.min(10, Math.round(parsedReps)));
  }, [parsedReps]);

  const engineProfile = useMemo(
    () => ({
      age: draft.age >= 18 ? draft.age : 24,
      sex: (draft.rankingSex === 'Female' ? 'female' : 'male') as 'male' | 'female',
      weight: bwKg,
    }),
    [draft.age, draft.rankingSex, bwKg]
  );

  // Convert weight+reps lift into Epley ratio x BW cleanly
  const metricChallengeValue = useMemo(() => {
    if (!hasInput || parsedPrimary === null) return undefined;
    if (challenge.mode === 'weight_reps') {
      if (loadKg <= 0 || isOutOfRepRange) return undefined;
      const e1rm = repsInt === 1 ? loadKg : loadKg * (1 + repsInt / 30);
      return Number((e1rm / bwKg).toFixed(3));
    }
    if (parsedPrimary <= 0 && challenge.mode === 'minutes') return undefined;
    return parsedPrimary;
  }, [hasInput, parsedPrimary, challenge.mode, loadKg, repsInt, bwKg, isOutOfRepRange]);

  const top1Prog = useMemo(() => {
    if (metricChallengeValue === undefined) return null;
    return challengeProgress(challenge.id, metricChallengeValue, engineProfile);
  }, [challenge.id, metricChallengeValue, engineProfile]);

  // Honest tier badge derived strictly from actual engine output (never hardcoded Veteran/Gold!)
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
        topExerciseName: hit ? challenge.label[0] : null,
        topExerciseId: hit ? challenge.exerciseId : null,
        exerciseCount: hit ? 1 : 0,
      };
    }
    return map;
  }, [challenge, top1Prog, resultBadge]);

  const deltaText = useMemo(() => {
    if (!top1Prog) return null;
    if (challenge.mode === 'weight_reps' && top1Prog.next) {
      const targetRatio = top1Prog.next.value;
      const targetE1rmKg = targetRatio * bwKg;
      const targetLoadKg = repsInt === 1 ? targetE1rmKg : targetE1rmKg / (1 + repsInt / 30);
      const diffDisplay =
        draft.unitWeight === 'lbs'
          ? kgToLbs(Math.max(0, targetLoadKg - loadKg))
          : Math.max(0, targetLoadKg - loadKg);
      return l(
        `+${diffDisplay.toFixed(1)} ${draft.unitWeight} at ${repsInt} reps to reach Top ${top1Prog.next.tier}%`,
        `+${diffDisplay.toFixed(1)} ${draft.unitWeight} sur ${repsInt} rép. pour atteindre Top ${top1Prog.next.tier}%`,
        `+${diffDisplay.toFixed(1)} ${draft.unitWeight} لـ ${repsInt} تكرارات للوصول إلى Top ${top1Prog.next.tier}%`
      );
    }
    return formatNextMilestoneDelta(
      top1Prog,
      challenge.unit,
      challenge.mode,
      l
    );
  }, [top1Prog, challenge, bwKg, repsInt, loadKg, draft.unitWeight, l]);

  const persistDraft = () => {
    const isReal = !isDemoExample && hasInput && metricChallengeValue !== undefined;
    const gearOpt = GEAR_OPTIONS.find((g) => g.id === gearTier) ?? GEAR_OPTIONS[0];

    patchDraft({
      bodyweightKg: bwKg,
      equipmentTier: gearTier,
      selectedEquipment: gearOpt.equipment,
      starterChallengeMetricId: challenge.id,
      starterChallengeValue: isReal ? metricChallengeValue ?? null : null,
      benchmarkExerciseId: challenge.exerciseId,
      benchmarkWeightKg: isReal && challenge.mode === 'weight_reps' ? loadKg : 0,
      benchmarkReps:
        isReal
          ? challenge.mode === 'weight_reps'
            ? repsInt
            : challenge.mode === 'reps' && parsedPrimary !== null
              ? Math.round(parsedPrimary)
              : 0
          : 0,
      benchmarkConfirmedByUser: isReal,
      benchmarkIsDemoExample: isDemoExample,
      demoRating: 0,
      demoRankLabel: isReal && top1Prog ? formatTopPercent(top1Prog.modelTopPercent) : 'Unranked',
      pendingDuelCode: webDuelCode,
    });
  };

  const handleStartGuestWorkout = () => {
    playSound('next_step');
    impactMedium();
    persistDraft();
    startFromPreset(buildGuestDay1Preset(gearTier, l));
  };

  const handleCreateAccount = () => {
    playSound('flow_complete');
    persistDraft();
    navigation.navigate('OnboardingCredentials');
  };

  return (
    <View style={{ flex: 1 }}>
      <StackHeader
        title={l('60s Level Check', 'Bilan en 60 s', 'فحص المستوى في 60 ثانية')}
        onBack={() => navigation.goBack()}
      />
      <ScreenContainer
        scroll
        safeTop={false}
        contentStyle={{ paddingTop: 8, gap: 14, maxWidth: 620, alignSelf: 'center', width: '100%' }}
      >
        {/* Active Guest Workout Banner */}
        {session && !isSheetOpen ? (
          <Pressable onPress={openSheet}>
            <AppCard
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                borderColor: hexToRgba(c.check, 0.55),
                backgroundColor: hexToRgba(c.check, 0.14),
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Ionicons name="barbell-outline" size={20} color={c.check} />
                <View style={{ flex: 1 }}>
                  <AppText size="sm" weight="black" numberOfLines={1}>
                    {session.title || l('Active Workout', 'Séance en cours', 'تمرين نشط')}
                  </AppText>
                  <AppText size="xxsm" tone="sub">
                    {activeCompletedSets} {l('sets completed', 'séries validées', 'مجموعات مكتملة')}
                  </AppText>
                </View>
              </View>
              <AppText size="xsm" weight="black" tone="check">
                {l('Resume', 'Reprendre', 'متابعة')} →
              </AppText>
            </AppCard>
          </Pressable>
        ) : null}

        {/* Private Duel Invite Banner */}
        {duelQuery.data ? (
          <AppCard
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderColor: hexToRgba(c.constant, 0.55),
              backgroundColor: hexToRgba(c.constant, 0.12),
            }}
          >
            <Ionicons name="trophy-outline" size={22} color={c.constant} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText size="xxsm" weight="black" tone="constant">
                {l('PRIVATE DUEL INVITE', 'INVITATION À UN DUEL PRIVÉ', 'دعوة تحدي خاص')}
              </AppText>
              <AppText size="sm" weight="bold">
                {l(
                  `${duelQuery.data.creatorName} challenged you on ${duelQuery.data.metricName}`,
                  `${duelQuery.data.creatorName} te défie sur ${duelQuery.data.metricName}`,
                  `${duelQuery.data.creatorName} يتحدّاك في ${duelQuery.data.metricName}`
                )}
              </AppText>
              <AppText size="xxsm" tone="sub">
                {l(
                  'Log your starting result below — it joins the duel automatically after signup.',
                  'Entre ton résultat de départ — tu rejoins le duel automatiquement après inscription.',
                  'سجّل نتيجتك الأولى أدناه للانضمام تلقائياً بعد إنشاء الحساب.'
                )}
              </AppText>
            </View>
          </AppCard>
        ) : null}

        {/* Category Toggle + Challenge Chips */}
        <SegmentedControl
          value={category}
          onChange={handleCategoryChange}
          options={[
            { label: l('Bodyweight / Home', 'Sans matériel', 'وزن الجسم'), value: 'bodyweight' },
            { label: l('Barbell / Running', 'Barre / Course', 'بار / جري'), value: 'gym' },
          ]}
        />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {visibleChallenges.map((item) => {
            const active = item.id === challenge.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  impactLight();
                  playSound('tick', 0.45);
                  setSelectedId(item.id);
                  setPrimaryStr('');
                  setRepsStr(item.demoReps ?? '5');
                  setIsDemoExample(false);
                }}
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 8,
                  borderRadius: RADII.pill,
                  backgroundColor: active ? c.constant : c.secondBg,
                  borderWidth: 1,
                  borderColor: active ? c.constant : c.thirdBg,
                }}
              >
                <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'reg'}>
                  {l(...item.label)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Input + Inline Calibration Card */}
        <AppCard style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <AppText size="md" weight="black">
              {l(...challenge.label)}
            </AppText>
            <Pressable
              onPress={() => {
                if (isDemoExample) {
                  setPrimaryStr('');
                  setIsDemoExample(false);
                } else {
                  setPrimaryStr(challenge.demoValue);
                  setRepsStr(challenge.demoReps ?? '5');
                  setIsDemoExample(true);
                }
              }}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: RADII.pill,
                backgroundColor: isDemoExample ? hexToRgba(c.warning, 0.2) : c.thirdBg,
              }}
            >
              <AppText size="xxsm" weight="bold" style={{ color: isDemoExample ? c.warning : c.subText }}>
                {isDemoExample
                  ? l('Clear preview', 'Effacer exemple', 'مسح المثال')
                  : l('Try example', 'Voir un exemple', 'جرّب مثالاً')}
              </AppText>
            </Pressable>
          </View>

          <AppText size="xsm" tone="sub">
            {l(...challenge.protocol)}
          </AppText>

          {/* Primary Input Row */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <AppInput
                label={
                  challenge.mode === 'weight_reps'
                    ? l('Weight', 'Charge', 'الوزن')
                    : challenge.mode === 'seconds'
                      ? l('Hold Time', 'Durée', 'المدة')
                      : challenge.mode === 'minutes'
                        ? l('5K Time', 'Temps 5 km', 'زمن 5 كم')
                        : l('Max Strict Reps', 'Rép. strictes', 'التكرارات')
                }
                placeholder={`e.g. ${challenge.demoValue}`}
                keyboardType="decimal-pad"
                suffix={challenge.mode === 'weight_reps' ? draft.unitWeight : challenge.unit}
                value={primaryStr}
                onChangeText={(txt) => {
                  setPrimaryStr(txt);
                  setIsDemoExample(false);
                }}
              />
            </View>
            {challenge.mode === 'weight_reps' ? (
              <View style={{ width: 112 }}>
                <AppInput
                  label={l('Reps (1–10)', 'Rép. (1–10)', 'التكرار')}
                  placeholder="5"
                  keyboardType="numeric"
                  value={repsStr}
                  onChangeText={(txt) => {
                    setRepsStr(txt);
                    setIsDemoExample(false);
                  }}
                />
              </View>
            ) : null}
          </View>

          {/* Compact Inline Calibration (Sex / Units / Bodyweight) so every barbell & BW rank is accurate immediately */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              paddingTop: 6,
              borderTopWidth: 1,
              borderTopColor: hexToRgba(c.text, 0.08),
            }}
          >
            {(['Male', 'Female'] as const).map((sexOpt) => {
              const active = draft.rankingSex === sexOpt;
              return (
                <Pressable
                  key={sexOpt}
                  onPress={() => patchDraft({ rankingSex: sexOpt })}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                  }}
                >
                  <AppText size="xxsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                    {sexOpt === 'Male' ? l('Male', 'Homme', 'ذكر') : l('Female', 'Femme', 'أنثى')}
                  </AppText>
                </Pressable>
              );
            })}

            {challenge.mode === 'weight_reps' ? (
              <>
                <View style={{ flexDirection: 'row', backgroundColor: c.thirdBg, borderRadius: RADII.pill, padding: 2 }}>
                  {(['kg', 'lbs'] as const).map((u) => {
                    const active = draft.unitWeight === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => handleUnitToggle(u)}
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderRadius: RADII.pill,
                          backgroundColor: active ? c.constant : 'transparent',
                        }}
                      >
                        <AppText size="xxsm" weight="black" tone={active ? 'constantT' : 'sub'}>
                          {u}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ width: 112 }}>
                  <AppInput
                    placeholder={draft.unitWeight === 'lbs' ? '165' : '75'}
                    keyboardType="decimal-pad"
                    suffix={`BW ${draft.unitWeight}`}
                    value={bwInput}
                    onChangeText={setBwInput}
                  />
                </View>
              </>
            ) : null}
          </View>

          {isInvalidNumber ? (
            <AppText size="xsm" tone="negative">
              {l('Enter a valid number.', 'Saisis un nombre valide.', 'أدخل رقماً صحيحاً.')}
            </AppText>
          ) : null}
          {isOutOfRepRange ? (
            <AppText size="xsm" tone="negative">
              {l(
                'Enter between 1 and 10 reps for reliable barbell estimates.',
                'Entre 1 à 10 répétitions pour une estimation fiable.',
                'أدخل من 1 إلى 10 تكرارات لحساب دقيق.'
              )}
            </AppText>
          ) : null}
          {isDemoExample ? (
            <AppText size="xsm" weight="semibold" style={{ color: c.warning }}>
              {l(
                'Preview only — this example is never saved to your profile.',
                'Aperçu uniquement — cet exemple n’est jamais sauvegardé.',
                'معاينة فقط — لن يُحفظ هذا المثال في حسابك.'
              )}
            </AppText>
          ) : null}
        </AppCard>

        {/* Instant Result Card (strictly derived from engine, zero hardcoded Veteran/Gold!) */}
        {top1Prog ? (
          <AppCard
            glowColor={c.constant}
            style={{ gap: 14, paddingVertical: 18 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 10 }}>
              <View style={{ alignItems: 'center', gap: 6, flex: 1 }}>
                <RankBadge
                  tier={resultBadge.badgeTier}
                  division={resultBadge.division}
                  size={84}
                  showShine
                />
                <AppText size="xxsm" weight="xbold" tone={isDemoExample ? 'default' : 'constant'}>
                  {isDemoExample
                    ? l('EXAMPLE PREVIEW', 'APERÇU EXEMPLE', 'معاينة مثال')
                    : l('CHALLENGE TIER', 'PALIER DÉFI', 'مستوى التحدي')}
                </AppText>
                <AppText size="xxl" weight="black" align="center">
                  {formatTopPercent(top1Prog.modelTopPercent)}
                </AppText>
                <AppText size="xsm" tone="sub" align="center">
                  {challenge.mode === 'weight_reps'
                    ? `${formatWeight(loadKg, draft.unitWeight)} × ${repsInt}`
                    : `${parsedPrimary} ${challenge.unit}`}
                </AppText>
              </View>

              <MuscleBodygraphSvg
                muscles={liveBodygraphData}
                side={
                  challenge.id === 'pullups' ||
                  challenge.id === 'deadlift_1rm' ||
                  challenge.id === 'dead_hang'
                    ? 'back'
                    : 'front'
                }
                isFemale={draft.rankingSex === 'Female'}
                height={146}
              />
            </View>

            {deltaText ? (
              <View
                style={{
                  padding: 12,
                  borderRadius: RADII.input,
                  backgroundColor: hexToRgba(c.check, 0.14),
                  borderWidth: 1,
                  borderColor: hexToRgba(c.check, 0.35),
                  gap: 2,
                }}
              >
                <AppText size="xxsm" weight="xbold" tone="check">
                  {l('NEXT MILESTONE', 'PROCHAIN PALIER', 'المستوى القادم')}
                </AppText>
                <AppText size="md" weight="black">
                  {deltaText}
                </AppText>
              </View>
            ) : null}

            <AppText size="xxsm" tone="sub" align="center">
              {l(
                'TOP1 challenge milestone (not a population percentile). 1 of 4 axes measured.',
                'Palier de défi TOP1 (pas un percentile de population). 1 axe sur 4 mesuré.',
                'معيار تحدي TOP1 (وليس نسبة سكانية). تم قياس محور 1 من 4.'
              )}
            </AppText>
          </AppCard>
        ) : null}

        {/* Equipment selector for Day-1 Workout */}
        <AppCard style={{ gap: 10 }}>
          <AppText size="xxsm" weight="xbold" tone="sub">
            {l('YOUR GEAR FOR DAY 1', 'TON MATÉRIEL JOUR 1', 'معداتك لليوم الأول')}
          </AppText>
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
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    borderRadius: RADII.input,
                    alignItems: 'center',
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                    borderWidth: 1.5,
                    borderColor: active ? c.constant : 'transparent',
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'constant' : 'default'}>
                    {l(...opt.label)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </AppCard>

        {/* Value-first CTAs: Launch Guest Workout immediately OR Save & Create Account */}
        <View style={{ gap: 10 }}>
          <AppButton
            title={l(
              'Start Day-1 Workout (No Account)',
              'Lancer ma séance Jour 1 (sans compte)',
              'ابدأ تمرين اليوم الأول (بدون حساب)'
            )}
            size="lg"
            fullWidth
            onPress={handleStartGuestWorkout}
          />
          <AppButton
            title={l(
              'Save Result & Create Account',
              'Sauvegarder & créer mon compte',
              'حفظ النتيجة وإنشاء حساب'
            )}
            variant="secondary"
            fullWidth
            onPress={handleCreateAccount}
          />
        </View>
      </ScreenContainer>
    </View>
  );
}
