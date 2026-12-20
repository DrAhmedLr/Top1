import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { parseLocaleNumber } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  AppText,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';

const GOAL_CANDIDATES = [
  { id: 'pushups', label: ['Strict Push-Ups', 'Pompes strictes', 'ضغط صارم'] as [string, string, string], unit: 'metric' as const, defaultBase: 20, defaultTarget: 35 },
  { id: 'pullups', label: ['Strict Pull-Ups', 'Tractions strictes', 'عقلة صارمة'] as [string, string, string], unit: 'metric' as const, defaultBase: 8, defaultTarget: 15 },
  { id: 'dips', label: ['Parallel Dips', 'Dips parallèles', 'غطس متوازي'] as [string, string, string], unit: 'metric' as const, defaultBase: 12, defaultTarget: 22 },
  { id: 'bench_1rm', label: ['Bench Press (kg)', 'Développé couché (kg)', 'ضغط صدر (كغ)'] as [string, string, string], unit: 'kg' as const, defaultBase: 80, defaultTarget: 100 },
  { id: 'squat_1rm', label: ['Back Squat (kg)', 'Squat arrière (kg)', 'سكوات (كغ)'] as [string, string, string], unit: 'kg' as const, defaultBase: 100, defaultTarget: 125 },
  { id: 'dead_hang', label: ['Dead Hang (sec)', 'Suspension (s)', 'تعلق (ث)'] as [string, string, string], unit: 'metric' as const, defaultBase: 45, defaultTarget: 90 },
];

export function CoachHubScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { locale, l } = useLocale();
  const localeIdx = locale === 'fr' ? 1 : locale === 'ar' ? 2 : 0;
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();
  const route = useRoute<RouteProp<MainStackParamList, 'CoachHub'>>();
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);

  const [tab, setTab] = useState<'goals' | 'today'>(route.params?.initialTab ?? 'goals');
  const [showWhy, setShowWhy] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [newGoal, setNewGoal] = useState(GOAL_CANDIDATES[0]);
  const [baselineStr, setBaselineStr] = useState(String(GOAL_CANDIDATES[0].defaultBase));
  const [targetStr, setTargetStr] = useState(String(GOAL_CANDIDATES[0].defaultTarget));
  const [weeksStr, setWeeksStr] = useState('8');
  const [daysPerWeek, setDaysPerWeek] = useState<1 | 2 | 3>(3);

  const decisionQuery = trpc.coach.getTodayDecision.useQuery({});
  const programsQuery = trpc.coach.listPrograms.useQuery();

  const createGoalMutation = trpc.coach.createGoalProgram.useMutation({
    onSuccess: () => {
      void utils.coach.listPrograms.invalidate();
      void utils.coach.getTodayDecision.invalidate();
      void utils.top1.getOverview.invalidate();
      setGoalModalOpen(false);
    },
    onError: (err) => showAlert({ title: l('Could not create goal', 'Erreur', 'تعذر إنشاء الهدف'), message: err.message }),
  });

  const programs = programsQuery.data?.programs ?? [];
  const decision = decisionQuery.data?.decision ?? null;

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={l('Goals & Coach Plan', 'Objectifs & plan coach', 'الأهداف وخطة المدرب')}
        subtitle={l(
          'Set a target date and pace your weekly sessions',
          'Fixe une échéance et adapte tes séances',
          'حدد هدفاً وتاريخاً لتنظيم جلساتك'
        )}
      />

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { label: l('Goals & Forecast', 'Objectifs', 'الأهداف'), value: 'goals' },
          { label: l('Today’s Guidance', 'Séance du jour', 'توجيه اليوم'), value: 'today' },
        ]}
      />

      {tab === 'goals' ? (
        <View style={{ gap: 12 }}>
          <AppButton
            title={l('+ Set New Goal', '+ Nouvel objectif', '+ هدف جديد')}
            onPress={() => setGoalModalOpen(true)}
            fullWidth
          />

          {programs.length === 0 ? (
            <AppCard>
              <AppText size="sm" tone="sub">
                {l(
                  'No active goals yet. Pin one movement to unlock weekly sessions and forecast odds.',
                  'Aucun objectif actif. Choisis un mouvement pour débloquer ton plan.',
                  'لا توجد أهداف نشطة بعد. اختر تمريناً لتفعيل خطتك.'
                )}
              </AppText>
            </AppCard>
          ) : (
            programs.map((p) => {
              const probPct =
                p.forecast.kind === 'ready' ? Math.round(p.forecast.probability * 100) : null;
              return (
                <AppCard key={p.planId} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <AppText size="md" weight="black">
                      {p.metricName}
                    </AppText>
                    {probPct !== null ? (
                      <AppText size="md" weight="black" tone={probPct >= 65 ? 'check' : 'constant'}>
                        {probPct}%
                      </AppText>
                    ) : null}
                  </View>
                  <AppText size="sm" tone="sub">
                    {p.current} → {p.target} {p.unit} · {l('Target date', 'Échéance', 'الموعد')}: {p.deadline}
                  </AppText>
                  <AppText size="xsm" tone="sub">
                    {l(
                      `Next prescription: ${p.prescription.sets} × ${p.prescription.amount}`,
                      `Prochaine séance : ${p.prescription.sets} × ${p.prescription.amount}`,
                      `الجلسة القادمة: ${p.prescription.sets} × ${p.prescription.amount}`
                    )}
                  </AppText>
                </AppCard>
              );
            })
          )}
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {decision ? (
            <AppCard style={{ gap: 12 }}>
              <AppText size="lg" weight="black">
                {decision.athleteSentence[localeIdx]}
              </AppText>
              {decision.recommended ? (
                <View style={{ padding: 12, borderRadius: RADII.input, backgroundColor: c.thirdBg, gap: 4 }}>
                  <AppText size="md" weight="bold">
                    {decision.recommended.exercise[localeIdx]}
                  </AppText>
                  <AppText size="xsm" tone="constant" weight="bold">
                    {decision.recommended.sets} × {decision.recommended.amount}{' '}
                    {decision.recommended.loadKg > 0 ? `@ ${decision.recommended.loadKg} kg` : ''} ·{' '}
                    {decision.recommended.totalMinutes} min
                  </AppText>
                </View>
              ) : null}
              {decision.recommended ? (
                <AppButton
                  title={l('Start This Session', 'Lancer cette séance', 'ابدأ هذه الجلسة')}
                  onPress={() => {
                    const rec = decision.recommended!;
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
                  }}
                  fullWidth
                />
              ) : null}

              <Pressable onPress={() => setShowWhy((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="information-circle-outline" size={16} color={c.subText} />
                <AppText size="xsm" tone="sub">
                  {showWhy
                    ? l('Hide reasoning', 'Masquer l’explication', 'إخفاء السبب')
                    : l('Why this session?', 'Pourquoi cette séance ?', 'لماذا هذه الجلسة؟')}
                </AppText>
              </Pressable>
              {showWhy ? (
                <AppText size="xsm" tone="sub">
                  {l(
                    'Chosen automatically based on your recovery, available time, and active goal deadline.',
                    'Choisi automatiquement selon ta récupération, ton temps et ton échéance.',
                    'تم اختيارها تلقائياً بناءً على تعافيك ووقتك وموعد هدفك.'
                  )}
                </AppText>
              ) : null}
            </AppCard>
          ) : (
            <AppCard>
              <AppText size="sm" tone="sub">
                {l(
                  'Create a goal first to receive tailored daily guidance.',
                  'Crée d’abord un objectif pour recevoir ta séance guidée.',
                  'أنشئ هدفاً أولاً لتلقي التوجيه اليومي.'
                )}
              </AppText>
            </AppCard>
          )}
        </View>
      )}

      {/* Create Goal Modal */}
      <AppModal
        visible={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={l('New Goal', 'Nouvel objectif', 'هدف جديد')}
      >
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {GOAL_CANDIDATES.map((cand) => {
              const active = cand.id === newGoal.id;
              return (
                <Pressable
                  key={cand.id}
                  onPress={() => {
                    setNewGoal(cand);
                    setBaselineStr(String(cand.defaultBase));
                    setTargetStr(String(cand.defaultTarget));
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.constant, 0.22) : c.thirdBg,
                  }}
                >
                  <AppText size="xxsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                    {l(...cand.label)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <AppInput
              label={l('Current', 'Actuel', 'الحالي')}
              keyboardType="decimal-pad"
              value={baselineStr}
              onChangeText={setBaselineStr}
              containerStyle={{ flex: 1 }}
            />
            <AppInput
              label={l('Target', 'Cible', 'الهدف')}
              keyboardType="decimal-pad"
              value={targetStr}
              onChangeText={setTargetStr}
              containerStyle={{ flex: 1 }}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <AppInput
              label={l('Weeks (4–24)', 'Semaines (4–24)', 'أسابيع')}
              keyboardType="number-pad"
              value={weeksStr}
              onChangeText={setWeeksStr}
              containerStyle={{ flex: 1 }}
            />
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {([1, 2, 3] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setDaysPerWeek(d)}
                  style={{
                    paddingHorizontal: 12,
                    height: 44,
                    borderRadius: RADII.input,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: daysPerWeek === d ? c.constant : c.thirdBg,
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={daysPerWeek === d ? 'constantT' : 'sub'}>
                    {d}×
                  </AppText>
                </Pressable>
              ))}
            </View>
          </View>

          <AppButton
            title={l('Create Goal', 'Créer l’objectif', 'إنشاء الهدف')}
            loading={createGoalMutation.isPending}
            onPress={() => {
              const base = parseLocaleNumber(baselineStr);
              const targ = parseLocaleNumber(targetStr);
              if (base === null || targ === null) return;
              createGoalMutation.mutate({
                metricId: newGoal.id,
                goalUnit: newGoal.unit,
                baseline: base,
                target: targ,
                weeks: Math.max(4, Math.min(24, parseInt(weeksStr, 10) || 8)),
                daysPerWeek,
                minutesPerSession: 40,
              });
            }}
            fullWidth
          />
        </View>
      </AppModal>
    </ScreenContainer>
  );
}
