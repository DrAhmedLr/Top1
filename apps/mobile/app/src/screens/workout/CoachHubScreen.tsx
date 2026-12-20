import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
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
import { selectionHaptic } from '../../utils/haptics';
import { shortMetricName } from '../../utils/tierPresentation';

const GOAL_CANDIDATES = [
  { id: 'pushups', unit: 'metric' as const, defaultBase: 20, defaultTarget: 35, step: 5 },
  { id: 'pullups', unit: 'metric' as const, defaultBase: 8, defaultTarget: 15, step: 1 },
  { id: 'dips', unit: 'metric' as const, defaultBase: 12, defaultTarget: 22, step: 2 },
  { id: 'bench_1rm', unit: 'kg' as const, defaultBase: 80, defaultTarget: 100, step: 5 },
  { id: 'squat_1rm', unit: 'kg' as const, defaultBase: 100, defaultTarget: 125, step: 5 },
  { id: 'dead_hang', unit: 'metric' as const, defaultBase: 45, defaultTarget: 90, step: 10 },
];

const WEEK_CHOICES = [4, 8, 12, 16] as const;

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
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [newGoal, setNewGoal] = useState(GOAL_CANDIDATES[0]);
  const [baseline, setBaseline] = useState(GOAL_CANDIDATES[0].defaultBase);
  const [target, setTarget] = useState(GOAL_CANDIDATES[0].defaultTarget);
  const [weeks, setWeeks] = useState<number>(8);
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
    onError: (err) => showAlert({ title: l('Error', 'Erreur', 'خطأ'), message: err.message }),
  });

  const programs = programsQuery.data?.programs ?? [];
  const decision = decisionQuery.data?.decision ?? null;

  return (
    <ScreenContainer scroll>
      <StackHeader title={l('Goals', 'Objectifs', 'الأهداف')} />

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { label: l('Goals', 'Objectifs', 'الأهداف'), value: 'goals' },
          { label: l('Today', 'Aujourd’hui', 'اليوم'), value: 'today' },
        ]}
      />

      {tab === 'goals' ? (
        <View style={{ gap: 12 }}>
          <AppButton
            title={l('+ New Goal', '+ Nouvel objectif', '+ هدف جديد')}
            onPress={() => setGoalModalOpen(true)}
            fullWidth
            pill
          />

          {programs.map((p) => {
            const probPct = p.forecast.kind === 'ready' ? Math.round(p.forecast.probability * 100) : null;
            return (
              <AppCard key={p.planId} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <AppText size="md" weight="bold">
                    {p.metricName}
                  </AppText>
                  {probPct !== null ? (
                    <AppText size="md" weight="black" tone={probPct >= 65 ? 'check' : 'constant'} tabular>
                      {probPct}%
                    </AppText>
                  ) : null}
                </View>
                <AppText size="sm" tone="sub" tabular>
                  {p.current} → {p.target} {p.unit} · {p.deadline}
                </AppText>
              </AppCard>
            );
          })}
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
                  <AppText size="xsm" tone="constant" weight="bold" tabular>
                    {decision.recommended.sets} × {decision.recommended.amount}{' '}
                    {decision.recommended.loadKg > 0 ? `@ ${decision.recommended.loadKg} kg` : ''} ·{' '}
                    {decision.recommended.totalMinutes}m
                  </AppText>
                </View>
              ) : null}
              {decision.recommended ? (
                <AppButton
                  title={l('Start', 'Lancer', 'ابدأ')}
                  pill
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
            </AppCard>
          ) : null}
        </View>
      )}

      {/* Tactile Goal Creator */}
      <AppModal
        visible={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={l('New Goal', 'Nouvel objectif', 'هدف جديد')}
      >
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {GOAL_CANDIDATES.map((cand) => {
              const active = cand.id === newGoal.id;
              return (
                <Pressable
                  key={cand.id}
                  onPress={() => {
                    selectionHaptic();
                    setNewGoal(cand);
                    setBaseline(cand.defaultBase);
                    setTarget(cand.defaultTarget);
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                    {shortMetricName(cand.id, cand.id, l)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {/* Current & Target Steppers */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.thirdBg, alignItems: 'center', gap: 6 }}>
              <AppText size="xxsm" weight="semibold" tone="sub">{l('Now', 'Actuel', 'الآن')}</AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable onPress={() => setBaseline((v) => Math.max(0, v - newGoal.step))}>
                  <AppText size="lg" weight="bold">−</AppText>
                </Pressable>
                <AppText size="lg" weight="black" tabular>{baseline}</AppText>
                <Pressable onPress={() => setBaseline((v) => v + newGoal.step)}>
                  <AppText size="lg" weight="bold">+</AppText>
                </Pressable>
              </View>
            </View>

            <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.thirdBg, alignItems: 'center', gap: 6 }}>
              <AppText size="xxsm" weight="semibold" tone="constant">{l('Target', 'Cible', 'الهدف')}</AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable onPress={() => setTarget((v) => Math.max(0, v - newGoal.step))}>
                  <AppText size="lg" weight="bold">−</AppText>
                </Pressable>
                <AppText size="lg" weight="black" tone="constant" tabular>{target}</AppText>
                <Pressable onPress={() => setTarget((v) => v + newGoal.step)}>
                  <AppText size="lg" weight="bold">+</AppText>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Week Chips */}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {WEEK_CHOICES.map((w) => {
              const active = weeks === w;
              return (
                <Pressable
                  key={w}
                  onPress={() => setWeeks(w)}
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: RADII.pill,
                    alignItems: 'center',
                    backgroundColor: active ? c.constant : c.thirdBg,
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'} tabular>
                    {w}w
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {/* Days / week */}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {([1, 2, 3] as const).map((d) => (
              <Pressable
                key={d}
                onPress={() => setDaysPerWeek(d)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: RADII.pill,
                  alignItems: 'center',
                  backgroundColor: daysPerWeek === d ? hexToRgba(c.check, 0.2) : c.thirdBg,
                }}
              >
                <AppText size="xsm" weight="bold" tone={daysPerWeek === d ? 'check' : 'sub'} tabular>
                  {d}× / w
                </AppText>
              </Pressable>
            ))}
          </View>

          <AppButton
            title={l('Save Goal', 'Enregistrer', 'حفظ')}
            size="lg"
            pill
            loading={createGoalMutation.isPending}
            onPress={() =>
              createGoalMutation.mutate({
                metricId: newGoal.id,
                goalUnit: newGoal.unit,
                baseline,
                target,
                weeks,
                daysPerWeek,
                minutesPerSession: 40,
              })
            }
            fullWidth
          />
        </View>
      </AppModal>
    </ScreenContainer>
  );
}
