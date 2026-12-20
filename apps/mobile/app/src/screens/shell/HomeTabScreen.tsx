import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { parseLocaleNumber, type RankTier } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import { DuelModal } from '../../components/social/DuelModal';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  AppText,
  AvatarView,
  RankBadge,
  ScreenContainer,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { RANK_SOLID_ACCENT } from '../../theme/rankGradients';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { localTodayIso } from '../../utils/funnelTelemetry';
import { impactLight, notifySuccess } from '../../utils/haptics';
import { playSound } from '../../utils/soundscape';
import {
  formatStandingHeadline,
  formatTopPercent,
  workspaceEquipmentToGeneratorList,
} from '../../utils/tierPresentation';

const DISCOMFORT_AREAS = [
  { id: 'shoulder', label: ['Shoulder', 'Épaule', 'الكتف'] as [string, string, string] },
  { id: 'lower_back', label: ['Lower Back', 'Bas du dos', 'أسفل الظهر'] as [string, string, string] },
  { id: 'knee', label: ['Knee', 'Genou', 'الركبة'] as [string, string, string] },
  { id: 'elbow_wrist', label: ['Elbow / Wrist', 'Coude / Poignet', 'المرفق / الرسغ'] as [string, string, string] },
  { id: 'hip', label: ['Hip', 'Hanche', 'الورك'] as [string, string, string] },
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
  const session = useWorkoutStore((s) => s.session);
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);
  const startEmpty = useWorkoutStore((s) => s.startEmpty);
  const openSheet = useWorkoutStore((s) => s.openSheet);

  // Zero-friction inline Today adaptations
  const [minutesCap, setMinutesCap] = useState<20 | 35 | 50>(35);
  const [bodyCheck, setBodyCheck] = useState<'good' | 'sore'>('good');
  const [soreArea, setSoreArea] = useState<string>('shoulder');

  // 3-second morning check-in
  const [sleepQ, setSleepQ] = useState<'poor' | 'ok' | 'great'>('ok');
  const [energy, setEnergy] = useState<'low' | 'normal' | 'high'>('normal');
  const [checkInDoneToday, setCheckInDoneToday] = useState(false);

  // Retest ritual modal
  const [retestOpen, setRetestOpen] = useState(false);
  const [retestInput, setRetestInput] = useState('');
  const [retestDelta, setRetestDelta] = useState<{ before: number; after: number; unit: string; name: string } | null>(null);

  // Private duels modal
  const [duelOpen, setDuelOpen] = useState(false);

  const todayIso = localTodayIso();
  const top1Query = trpc.top1.getOverview.useQuery();
  const weeklyQuery = trpc.gamification.getWeeklyReport.useQuery();
  const presetsQuery = trpc.preset.list.useQuery();
  const duelsQuery = trpc.duel.listMine.useQuery();
  const coachDecisionQuery = trpc.coach.getTodayDecision.useQuery({
    availableMinutes: minutesCap,
    discomfort: bodyCheck === 'sore' ? { severity: 'mild', area: soreArea } : undefined,
  });

  const genMutation = trpc.workoutGeneration.generateWorkout.useMutation();
  const checkInMutation = trpc.wearable.logSubjectiveCheckIn.useMutation({
    onSuccess: () => {
      setCheckInDoneToday(true);
      notifySuccess();
      void utils.top1.getOverview.invalidate();
      void utils.physiology.getBodyReport.invalidate();
    },
  });
  const logRetest = trpc.top1.logObservation.useMutation({
    onSuccess: (res) => {
      const rp = top1Query.data?.retestPrompt;
      if (rp) {
        setRetestDelta({
          before: rp.lastValue,
          after: res.value,
          unit: res.unit,
          name: res.metricName,
        });
      }
      setRetestInput('');
      notifySuccess();
      playSound('workout_complete');
      void utils.top1.getOverview.invalidate();
      void utils.duel.listMine.invalidate();
      void utils.user.me.invalidate();
    },
    onError: (err) => {
      showAlert({ title: l('Could not save retest', 'Échec de l’enregistrement', 'تعذر حفظ إعادة الاختبار'), message: err.message });
    },
  });

  const top1 = top1Query.data;
  const weekly = weeklyQuery.data;
  const starterPreset = presetsQuery.data?.[0] ?? null;
  const duels = duelsQuery.data ?? [];
  const decision = coachDecisionQuery.data?.decision ?? null;
  const retestPrompt = top1?.retestPrompt ?? null;

  // Automatically preview an equipment-matched session when there is no active coach decision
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

  const standingTier = (top1?.badge.badgeTier ?? 'Unranked') as RankTier;
  const standingDivision = top1?.badge.division ?? 1;
  const standingAccent = RANK_SOLID_ACCENT[standingTier] ?? c.constant;
  const coverageCount = top1?.coverageSummary?.coverageCount ?? 0;

  const alreadyCheckedInToday =
    checkInDoneToday || (top1?.wearable.latestDate === todayIso && top1?.wearable.hasWearableData);

  const generated = genMutation.data;

  const handleStartToday = () => {
    if (session) {
      openSheet();
      return;
    }
    impactLight();
    playSound('next_step');

    // Priority 1: Active coach decision session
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

    // Priority 2: Adapted smart generated workout matching user's gear & time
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

    // Priority 3: User's saved starter preset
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

    startEmpty(l('Freestyle Workout', 'Séance libre', 'تمرين حر'));
  };

  return (
    <ScreenContainer
      scroll
      refreshing={top1Query.isRefetching || duelsQuery.isRefetching}
      onRefresh={() => {
        void top1Query.refetch();
        void weeklyQuery.refetch();
        void presetsQuery.refetch();
        void duelsQuery.refetch();
        void coachDecisionQuery.refetch();
      }}
    >
      {/* Clean Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <AppText size="xxsm" weight="xbold" tone="constant" style={{ letterSpacing: 1 }}>
            {l('TODAY', 'AUJOURD’HUI', 'اليوم')}
          </AppText>
          <AppText size="xxl" weight="black" numberOfLines={1}>
            {user?.displayName ?? l('Athlete', 'Athlète', 'رياضي')}
          </AppText>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {weekly ? (
            <View
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: RADII.pill,
                backgroundColor: c.secondBg,
                borderWidth: 1,
                borderColor: c.thirdBg,
              }}
            >
              <AppText size="xsm" weight="bold" tone="sub">
                {weekly.distinctDaysCount}/{weekly.weeklyGoal}{' '}
                {l('this week', 'cette sem.', 'هذا الأسبوع')}
              </AppText>
            </View>
          ) : null}

          <Pressable
            onPress={() => navigation.navigate('ProfileSettings')}
            hitSlop={6}
            accessibilityLabel={l('Profile & Settings', 'Profil & réglages', 'الملف والإعدادات')}
          >
            <AvatarView config={user?.avatarConfig} name={user?.displayName} size={40} />
          </Pressable>
        </View>
      </View>

      {/* Main Content Grid */}
      <View
        style={
          layout.isDesktop
            ? { flexDirection: 'row', alignItems: 'flex-start', gap: 20 }
            : { gap: 14 }
        }
      >
        {/* PRIMARY HERO: What should I do today? */}
        <View style={layout.isDesktop ? { flex: 1.35, gap: 14 } : { gap: 14 }}>
          <AppCard glowColor={c.constant} style={{ gap: 16 }}>
            {/* Standing Strip */}
            <Pressable
              onPress={() => navigation.navigate('BottomNavTabs', { screen: 'RanksTab' })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <RankBadge tier={standingTier} division={standingDivision} size={50} />
              <View style={{ flex: 1 }}>
                <AppText size="xxsm" weight="xbold" style={{ color: standingAccent, letterSpacing: 0.8 }}>
                  {l('CURRENT STANDING', 'CLASSEMENT ACTUEL', 'المستوى الحالي')}
                </AppText>
                <AppText size="lg" weight="black">
                  {formatStandingHeadline(top1?.overall.overall?.percent ?? null, coverageCount, l)}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.subText} />
            </Pressable>

            {/* 2 Zero-Friction Inline Adaptation Controls */}
            <View
              style={{
                gap: 10,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: hexToRgba(c.text, 0.08),
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <AppText size="xsm" weight="bold" tone="sub">
                  {l('Time today', 'Temps dispo', 'الوقت المتاح')}
                </AppText>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {([20, 35, 50] as const).map((m) => {
                    const active = minutesCap === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => {
                          impactLight();
                          setMinutesCap(m);
                        }}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: RADII.pill,
                          backgroundColor: active ? c.constant : c.thirdBg,
                        }}
                      >
                        <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'}>
                          {m}m
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <AppText size="xsm" weight="bold" tone="sub">
                  {l('Body check', 'Forme', 'حالة الجسم')}
                </AppText>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pressable
                    onPress={() => setBodyCheck('good')}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: RADII.pill,
                      backgroundColor: bodyCheck === 'good' ? hexToRgba(c.check, 0.22) : c.thirdBg,
                    }}
                  >
                    <AppText size="xsm" weight="bold" tone={bodyCheck === 'good' ? 'check' : 'sub'}>
                      {l('Good', 'En forme', 'ممتاز')}
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => setBodyCheck('sore')}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: RADII.pill,
                      backgroundColor: bodyCheck === 'sore' ? hexToRgba(c.warning, 0.22) : c.thirdBg,
                    }}
                  >
                    <AppText
                      size="xsm"
                      weight="bold"
                      style={{ color: bodyCheck === 'sore' ? c.warning : c.subText }}
                    >
                      {l('Sore joint', 'Gêne artic.', 'ألم مفصل')}
                    </AppText>
                  </Pressable>
                </View>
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
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: RADII.pill,
                          backgroundColor: active ? hexToRgba(c.warning, 0.2) : c.thirdBg,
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
            </View>

            {/* Recommended Session Preview */}
            <View
              style={{
                padding: 14,
                borderRadius: RADII.input,
                backgroundColor: c.thirdBg,
                gap: 6,
              }}
            >
              <AppText size="xxsm" weight="xbold" tone="constant">
                {session
                  ? l('IN PROGRESS', 'EN COURS', 'جارٍ الآن')
                  : l('TODAY’S SESSION', 'SÉANCE DU JOUR', 'تمرين اليوم')}
              </AppText>
              <AppText size="md" weight="black">
                {session
                  ? session.title
                  : decision?.recommended
                    ? decision.recommended.exercise[localeIdx]
                    : generated?.title ?? starterPreset?.name ?? l('Ready to train', 'Prêt à démarrer', 'جاهز للتمرين')}
              </AppText>
              <AppText size="xsm" tone="sub">
                {session
                  ? l(
                      `${session.exercises.length} exercises active`,
                      `${session.exercises.length} exercices en cours`,
                      `${session.exercises.length} تمارين نشطة`
                    )
                  : decision
                    ? decision.athleteSentence[localeIdx]
                    : generated?.status === 'generated'
                      ? `${generated.timeBreakdown.totalMinutes} min · ${generated.exercises.length} ${l('exercises', 'exercices', 'تمارين')} · ${generated.totalSets} ${l('sets', 'séries', 'مجموعات')}`
                      : starterPreset
                        ? `${starterPreset.exercises.length} ${l('exercises', 'exercices', 'تمارين')}`
                        : l('Tailored to your saved gear', 'Adaptée à ton matériel', 'مخصصة لمعداتك')}
              </AppText>
            </View>

            {/* One Bold Primary CTA */}
            <AppButton
              title={
                session
                  ? l('Resume Workout', 'Reprendre la séance', 'متابعة التمرين')
                  : l('Start Today’s Session', 'Lancer ma séance', 'ابدأ جلسة اليوم')
              }
              variant={session ? 'check' : 'primary'}
              size="lg"
              fullWidth
              onPress={handleStartToday}
              rightIcon={<Ionicons name="arrow-forward" size={18} color={c.constantText} />}
            />

            <Pressable
              onPress={() => navigation.navigate('WorkoutGenerator')}
              style={{ alignSelf: 'center', paddingVertical: 2 }}
            >
              <AppText size="xsm" tone="sub">
                {l('Customize session or target split', 'Personnaliser la séance', 'تخصيص الجلسة أو العضلات')}
              </AppText>
            </Pressable>
          </AppCard>
        </View>

        {/* SECONDARY RAIL: Check-in, Retest Ritual & Active Duels */}
        <View style={layout.isDesktop ? { flex: 1, gap: 14 } : { gap: 14 }}>
          {/* 3-Second Morning Check-In */}
          {!alreadyCheckedInToday ? (
            <AppCard style={{ gap: 12 }}>
              <View>
                <AppText size="xxsm" weight="xbold" tone="constant">
                  {l('3-SECOND CHECK-IN', 'BILAN 3 SECONDES', 'تقييم في 3 ثوانٍ')}
                </AppText>
                <AppText size="md" weight="black">
                  {l('How did you wake up?', 'Comment te sens-tu ?', 'كيف تشعر اليوم؟')}
                </AppText>
              </View>

              <View style={{ gap: 6 }}>
                <AppText size="xsm" weight="bold" tone="sub">
                  {l('Sleep', 'Sommeil', 'النوم')}
                </AppText>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(['poor', 'ok', 'great'] as const).map((q) => {
                    const active = sleepQ === q;
                    return (
                      <Pressable
                        key={q}
                        onPress={() => setSleepQ(q)}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: RADII.input,
                          alignItems: 'center',
                          backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                          borderWidth: 1,
                          borderColor: active ? c.constant : 'transparent',
                        }}
                      >
                        <AppText size="xsm" weight="bold" tone={active ? 'constant' : 'default'}>
                          {q === 'poor'
                            ? l('Poor', 'Court', 'ضعيف')
                            : q === 'ok'
                              ? l('OK', 'Correct', 'مقبول')
                              : l('Great', 'Top', 'ممتاز')}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={{ gap: 6 }}>
                <AppText size="xsm" weight="bold" tone="sub">
                  {l('Energy', 'Énergie', 'الطاقة')}
                </AppText>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(['low', 'normal', 'high'] as const).map((e) => {
                    const active = energy === e;
                    return (
                      <Pressable
                        key={e}
                        onPress={() => setEnergy(e)}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: RADII.input,
                          alignItems: 'center',
                          backgroundColor: active ? hexToRgba(c.check, 0.2) : c.thirdBg,
                          borderWidth: 1,
                          borderColor: active ? c.check : 'transparent',
                        }}
                      >
                        <AppText size="xsm" weight="bold" tone={active ? 'check' : 'default'}>
                          {e === 'low'
                            ? l('Low', 'Basse', 'منخفضة')
                            : e === 'normal'
                              ? l('Normal', 'Normale', 'متوسطة')
                              : l('High', 'Haute', 'عالية')}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <AppButton
                title={l('Save Check-In', 'Enregistrer', 'حفظ التقييم')}
                size="sm"
                variant="secondary"
                loading={checkInMutation.isPending}
                onPress={() =>
                  checkInMutation.mutate({
                    date: todayIso,
                    sleepQuality: sleepQ,
                    energy,
                    soreness: bodyCheck === 'sore' ? 'mild' : 'none',
                  })
                }
                fullWidth
              />
            </AppCard>
          ) : (
            <AppCard style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="checkmark-circle" size={18} color={c.check} />
                <AppText size="sm" weight="bold">
                  {l('Morning check-in logged', 'Bilan du matin enregistré', 'تم تسجيل تقييم الصباح')}
                </AppText>
              </View>
              <Pressable onPress={() => setCheckInDoneToday(false)}>
                <AppText size="xsm" weight="bold" tone="constant">
                  {l('Edit', 'Modifier', 'تعديل')}
                </AppText>
              </Pressable>
            </AppCard>
          )}

          {/* Comparable Retest Ritual Card */}
          <AppCard
            style={{
              gap: 10,
              borderColor: retestPrompt?.due ? hexToRgba(c.check, 0.55) : undefined,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText size="xxsm" weight="xbold" tone={retestPrompt?.due ? 'check' : 'constant'}>
                {retestPrompt?.due
                  ? l('RETEST DUE', 'RE-TEST DISPONIBLE', 'حان موعد إعادة الاختبار')
                  : l('COMPARABLE RETEST', 'RE-TEST COMPARABLE', 'إعادة اختبار موحدة')}
              </AppText>
              {retestPrompt ? (
                <AppText size="xxsm" tone="sub">
                  {retestPrompt.daysSince}d {l('ago', 'depuis', 'مضت')}
                </AppText>
              ) : null}
            </View>

            {retestPrompt ? (
              <>
                <AppText size="md" weight="black">
                  {retestPrompt.metricName}
                </AppText>
                <AppText size="xsm" tone="sub">
                  {l(
                    `Last test: ${retestPrompt.lastValue} ${retestPrompt.unit} on ${retestPrompt.lastDate}`,
                    `Dernier test : ${retestPrompt.lastValue} ${retestPrompt.unit} le ${retestPrompt.lastDate}`,
                    `آخر نتيجة: ${retestPrompt.lastValue} ${retestPrompt.unit} في ${retestPrompt.lastDate}`
                  )}
                </AppText>
                <AppButton
                  title={l('Run 60s Retest', 'Re-tester en 60 s', 'أعد الاختبار الآن')}
                  size="sm"
                  variant={retestPrompt.due ? 'check' : 'secondary'}
                  onPress={() => {
                    setRetestDelta(null);
                    setRetestInput('');
                    setRetestOpen(true);
                  }}
                  fullWidth
                />
              </>
            ) : (
              <>
                <AppText size="sm" tone="sub">
                  {l(
                    'Log your first benchmark test to unlock scheduled comparable retests.',
                    'Enregistre ton premier repère pour suivre tes re-tests comparables.',
                    'سجّل أول اختبار لك لتفعيل إعادة الاختبار الموحدة.'
                  )}
                </AppText>
                <AppButton
                  title={l('Pick a Benchmark', 'Choisir un repère', 'اختر معياراً')}
                  size="sm"
                  variant="secondary"
                  onPress={() => navigation.navigate('BenchmarkLab')}
                  fullWidth
                />
              </>
            )}
          </AppCard>

          {/* Active Private Friend Duels */}
          <AppCard style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText size="xxsm" weight="xbold" tone="constant">
                {l('PRIVATE DUELS', 'DUELS PRIVÉS', 'التحديات الخاصة')}
              </AppText>
              <Pressable onPress={() => setDuelOpen(true)}>
                <AppText size="xsm" weight="bold" tone="constant">
                  {duels.length > 0 ? l('Manage', 'Gérer', 'إدارة') : l('+ Challenge', '+ Défier', '+ تحدّ صديق')}
                </AppText>
              </Pressable>
            </View>

            {duels.length === 0 ? (
              <AppText size="xsm" tone="sub">
                {l(
                  'Compare improvement over baseline 1-on-1 with a friend via private link.',
                  'Compare ta progression en 1-contre-1 avec un ami par lien privé.',
                  'قارن تطورك مع صديق عبر رابط خاص واحد لواحد.'
                )}
              </AppText>
            ) : (
              duels.slice(0, 2).map((d) => {
                const myDelta = d.role === 'creator' ? d.creatorDelta : (d.challengerDelta ?? 0);
                const otherDelta = d.role === 'creator' ? d.challengerDelta : d.creatorDelta;
                const otherName = d.role === 'creator' ? d.challengerDisplayName : d.creatorDisplayName;
                return (
                  <View
                    key={d.id}
                    style={{
                      padding: 10,
                      borderRadius: RADII.input,
                      backgroundColor: c.thirdBg,
                      gap: 3,
                    }}
                  >
                    <AppText size="sm" weight="bold">
                      {d.title}
                    </AppText>
                    <AppText size="xsm" tone="sub">
                      {l('You', 'Toi', 'أنت')}: {myDelta >= 0 ? `+${myDelta}` : myDelta} {d.unit}
                      {otherName && otherDelta !== null
                        ? ` · ${otherName}: ${otherDelta >= 0 ? `+${otherDelta}` : otherDelta} ${d.unit}`
                        : ` · ${l('Waiting for friend', 'En attente', 'بانتظار الصديق')}`}
                    </AppText>
                  </View>
                );
              })
            )}
          </AppCard>
        </View>
      </View>

      {/* Comparable Retest Modal */}
      <AppModal
        visible={retestOpen}
        onClose={() => setRetestOpen(false)}
        title={retestPrompt ? retestPrompt.metricName : l('Comparable Retest', 'Re-test', 'إعادة اختبار')}
        subtitle={
          retestPrompt
            ? l(
                `Same protocol as ${retestPrompt.lastDate} (${retestPrompt.lastValue} ${retestPrompt.unit})`,
                `Même protocole que le ${retestPrompt.lastDate} (${retestPrompt.lastValue} ${retestPrompt.unit})`,
                `نفس البروتوكول منذ ${retestPrompt.lastDate}`
              )
            : undefined
        }
      >
        {retestDelta ? (
          <View style={{ gap: 12, alignItems: 'center', paddingVertical: 8 }}>
            <Ionicons name="trending-up" size={38} color={c.check} />
            <AppText size="xl" weight="black">
              {retestDelta.before} → {retestDelta.after} {retestDelta.unit}
            </AppText>
            <AppText size="sm" tone="check" weight="bold">
              {retestDelta.after >= retestDelta.before
                ? `+${Number((retestDelta.after - retestDelta.before).toFixed(2))} ${retestDelta.unit}`
                : `${Number((retestDelta.after - retestDelta.before).toFixed(2))} ${retestDelta.unit}`}
            </AppText>
            <AppButton
              title={l('Done', 'Terminé', 'تم')}
              onPress={() => setRetestOpen(false)}
              fullWidth
            />
          </View>
        ) : retestPrompt ? (
          <View style={{ gap: 12 }}>
            <AppText size="xsm" tone="sub">
              {retestPrompt.protocol}
            </AppText>
            <AppInput
              label={l(`New Result (${retestPrompt.unit})`, `Nouveau résultat (${retestPrompt.unit})`, `النتيجة الجديدة (${retestPrompt.unit})`)}
              keyboardType="decimal-pad"
              placeholder={String(retestPrompt.lastValue)}
              value={retestInput}
              onChangeText={setRetestInput}
            />
            <AppButton
              title={l('Save Retest', 'Enregistrer le re-test', 'حفظ النتيجة')}
              loading={logRetest.isPending}
              onPress={() => {
                const parsed = parseLocaleNumber(retestInput);
                if (parsed === null || parsed < 0) return;
                logRetest.mutate({
                  metricId: retestPrompt.metricId,
                  value: parsed,
                  localDate: todayIso,
                  mode: 'retest',
                });
              }}
              fullWidth
            />
          </View>
        ) : null}
      </AppModal>

      <DuelModal visible={duelOpen} onClose={() => setDuelOpen(false)} />
    </ScreenContainer>
  );
}
