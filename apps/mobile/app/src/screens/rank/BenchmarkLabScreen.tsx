import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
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
  AppInput,
  AppModal,
  AppText,
  PercentageBadge,
  ScreenContainer,
  SegmentedControl,
  SkeletonCard,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { localTodayIso } from '../../utils/funnelTelemetry';
import {
  formatCalendarDateLabel,
  formatHumanBenchmarkValue,
  formatHumanNextDelta,
  inferSilentMethod,
  isLiftMetric,
  isRepsMetric,
  isTimedMetric,
  PUBLISHED_COHORT_METRICS,
  shortMetricName,
} from '../../utils/tierPresentation';

type AreaFilter = 'all' | 'push' | 'pull' | 'lower' | 'running';

const RULER_BOUNDS: Record<string, { min: number; max: number; step: number; fallback: number }> = {
  broad_jump: { min: 0.5, max: 3.5, step: 0.05, fallback: 2.0 },
  cmj: { min: 10, max: 90, step: 1, fallback: 38 },
  grip_strength: { min: 10, max: 100, step: 0.5, fallback: 45 },
  vo2_max: { min: 15, max: 90, step: 0.5, fallback: 44 },
};

export function BenchmarkLabScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const route = useRoute<RouteProp<MainStackParamList, 'BenchmarkLab'>>();

  const unitWeight = user?.unitWeight ?? 'kg';
  const bwKg = user?.bodyweightKg ?? 75;
  const todayIso = localTodayIso();

  const [area, setArea] = useState<AreaFilter>(route.params?.initialArea ?? 'all');
  const [query, setQuery] = useState('');
  const [selectedMetricId, setSelectedMetricId] = useState<string | null>(
    route.params?.metricId ?? null
  );
  const [entryMode, setEntryMode] = useState<'new' | 'correct'>('new');
  const [numericVal, setNumericVal] = useState<number>(20);
  const [loadKg, setLoadKg] = useState<number>(70);
  const [repsInt, setRepsInt] = useState<number>(5);
  const [measuredDate, setMeasuredDate] = useState(todayIso);
  const [celebration, setCelebration] = useState<{
    metricName: string;
    valueLabel: string;
    previousTopPercent: number | null;
    newTopPercent: number | null;
  } | null>(null);

  const metricsQuery = trpc.top1.listMetrics.useQuery({
    pillar: 'all',
    area,
    tier: 'all',
    includeArchived: false,
    query: query.trim() || undefined,
  });

  const historyQuery = trpc.top1.getMetricHistory.useQuery(
    { metricId: selectedMetricId! },
    { enabled: Boolean(selectedMetricId) }
  );

  const invalidateAll = (metricId?: string) => {
    void utils.top1.listMetrics.invalidate();
    void utils.top1.getOverview.invalidate();
    void utils.physiology.getBodyReport.invalidate();
    void utils.user.me.invalidate();
    void utils.coach.listPrograms.invalidate();
    void utils.coach.getTodayDecision.invalidate();
    if (metricId) {
      void utils.top1.getMetricHistory.invalidate({ metricId });
    }
  };

  const updateBwMutation = trpc.user.updateProfile.useMutation({
    onSuccess: (updated) => {
      updateUser({ bodyweightKg: updated.bodyweightKg });
      invalidateAll();
    },
  });

  const logMutation = trpc.top1.logObservation.useMutation({
    onSuccess: (res) => {
      const prevMetricPct = activeItem?.progress?.modelTopPercent ?? null;
      const savedMetricId = res.metricId;
      const savedLabel = formatHumanBenchmarkValue({
        metricId: res.metricId,
        value: res.value,
        unit: res.unit,
        unitWeight,
        bodyWeightKg: bwKg,
        derivation: isLiftMetric(res.metricId)
          ? {
              formula: res.metricId === 'pullup_1rm' ? 'pullup_ratio_v1' : 'epley_ratio_v1',
              inputs: [loadKg, repsInt],
              bodyWeightKg: bwKg,
            }
          : null,
      });
      invalidateAll(savedMetricId);
      setSelectedMetricId(null);
      setCelebration({
        metricName: shortMetricName(res.metricId, res.metricName, l),
        valueLabel: savedLabel,
        previousTopPercent: prevMetricPct,
        newTopPercent: res.metricProgress?.modelTopPercent ?? prevMetricPct,
      });
    },
    onError: (err) => {
      showAlert({
        title: l('Check Value', 'Vérifier la valeur', 'تحقق من القيمة'),
        message: err.message,
      });
    },
  });

  const clearMutation = trpc.top1.clearObservation.useMutation({
    onSuccess: () => {
      invalidateAll(selectedMetricId ?? undefined);
      setSelectedMetricId(null);
    },
  });

  const items = useMemo(() => {
    const raw = metricsQuery.data?.items ?? [];
    return raw.filter((m) => m.isCompetitive || PUBLISHED_COHORT_METRICS.has(m.id));
  }, [metricsQuery.data]);

  const activeItem = useMemo(
    () => items.find((m) => m.id === selectedMetricId) ?? null,
    [items, selectedMetricId]
  );

  const engineProfile = useMemo(
    () => ({
      age: (user?.age ?? 24) >= 18 ? (user?.age ?? 24) : 24,
      sex: (user?.rankingSex === 'Female' ? 'female' : 'male') as 'male' | 'female',
      weight: bwKg,
    }),
    [user?.age, user?.rankingSex, bwKg]
  );

  const openMetric = (item: (typeof items)[number]) => {
    setSelectedMetricId(item.id);
    setEntryMode('new');
    setMeasuredDate(todayIso);

    if (isLiftMetric(item.id)) {
      const deriv = item.derivation;
      if (deriv && Array.isArray(deriv.inputs) && deriv.inputs.length >= 2) {
        setLoadKg(Math.round(deriv.inputs[0] / 2.5) * 2.5);
        setRepsInt(Math.max(1, Math.min(10, Math.round(deriv.inputs[1]))));
      } else if (item.currentValue !== null) {
        const approxKg = item.currentValue * (item.bodyWeightKg || bwKg);
        setLoadKg(Math.max(item.id === 'pullup_1rm' ? 0 : 20, Math.round(approxKg / 2.5) * 2.5));
        setRepsInt(1);
      } else {
        setLoadKg(item.id === 'pullup_1rm' ? 10 : item.id === 'deadlift_1rm' ? 100 : item.id === 'squat_1rm' ? 80 : 60);
        setRepsInt(5);
      }
    } else if (item.currentValue !== null) {
      setNumericVal(item.currentValue);
    } else if (item.id === 'run_5k') {
      setNumericVal(25);
    } else if (item.id === 'sprint_400m') {
      setNumericVal(70);
    } else if (item.id === 'dead_hang') {
      setNumericVal(45);
    } else if (item.id === 'pushups') {
      setNumericVal(20);
    } else if (item.id === 'pullups') {
      setNumericVal(8);
    } else if (item.id === 'dips') {
      setNumericVal(12);
    } else {
      setNumericVal(RULER_BOUNDS[item.id]?.fallback ?? 40);
    }
  };

  const liveEngineValue = useMemo(() => {
    if (!activeItem) return undefined;
    if (isLiftMetric(activeItem.id)) {
      if (activeItem.id === 'pullup_1rm') {
        const e1rm = repsInt === 1 ? bwKg + loadKg : (bwKg + loadKg) * (1 + repsInt / 30);
        return Number(((e1rm - bwKg) / bwKg).toFixed(3));
      }
      if (loadKg <= 0) return undefined;
      const e1rm = repsInt === 1 ? loadKg : loadKg * (1 + repsInt / 30);
      return Number((e1rm / bwKg).toFixed(3));
    }
    return numericVal >= 0 ? numericVal : undefined;
  }, [activeItem, loadKg, repsInt, bwKg, numericVal]);

  const handleSave = () => {
    if (!activeItem || liveEngineValue === undefined) return;
    const isLift = isLiftMetric(activeItem.id);
    const silentMethod = inferSilentMethod(activeItem.id, isLift ? repsInt : undefined);
    logMutation.mutate({
      metricId: activeItem.id,
      value: liveEngineValue,
      localDate: measuredDate || todayIso,
      mode: entryMode === 'correct' ? 'correct' : 'retest',
      method: silentMethod,
      bodyWeightKg: bwKg,
      derivation: isLift
        ? {
            formula: activeItem.id === 'pullup_1rm' ? 'pullup_ratio_v1' : 'epley_ratio_v1',
            inputs: [loadKg, repsInt],
            bodyWeightKg: bwKg,
          }
        : undefined,
    });
  };

  const historyRows = historyQuery.data?.history ?? [];

  return (
    <ScreenContainer
      scroll
      refreshing={metricsQuery.isRefetching}
      onRefresh={() => void metricsQuery.refetch()}
    >
      <StackHeader title={l('Benchmarks', 'Tests', 'الاختبارات')} />

      <AppInput
        placeholder={l('Search...', 'Rechercher...', 'بحث...')}
        leftIconName="search-outline"
        value={query}
        onChangeText={setQuery}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(
          [
            { id: 'all' as const, label: l('All', 'Tous', 'الكل') },
            { id: 'push' as const, label: l('Push', 'Poussée', 'الدفع') },
            { id: 'pull' as const, label: l('Pull', 'Tirage', 'السحب') },
            { id: 'lower' as const, label: l('Lower', 'Jambes', 'الأرجل') },
            { id: 'running' as const, label: l('Run', 'Course', 'الجري') },
          ]
        ).map((opt) => {
          const active = area === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => setArea(opt.id)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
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
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {metricsQuery.isLoading ? (
        <SkeletonCard height={140} lines={3} />
      ) : (
        <View style={{ gap: 10 }}>
          {items.map((item) => {
            const deltaText = item.progress
              ? formatHumanNextDelta({
                  metricId: item.id,
                  progress: item.progress,
                  unit: item.unit,
                  unitWeight,
                  bodyWeightKg: item.bodyWeightKg || bwKg,
                  currentLoadKg:
                    item.derivation?.inputs?.[0] !== undefined ? item.derivation.inputs[0] : undefined,
                  currentReps:
                    item.derivation?.inputs?.[1] !== undefined ? item.derivation.inputs[1] : undefined,
                  l,
                })
              : null;

            return (
              <AppCard
                key={item.id}
                onPress={() => openMetric(item)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}
              >
                <PercentageBadge
                  topPercent={item.progress?.modelTopPercent ?? null}
                  size={44}
                  compact
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText size="md" weight="bold">
                    {shortMetricName(item.id, item.name, l)}
                  </AppText>
                  <AppText size="xsm" tone="sub" tabular>
                    {item.currentValue !== null
                      ? formatHumanBenchmarkValue({
                          metricId: item.id,
                          value: item.currentValue,
                          unit: item.unit,
                          unitWeight,
                          bodyWeightKg: item.bodyWeightKg || bwKg,
                          derivation: item.derivation,
                        })
                      : '—'}
                  </AppText>
                  {deltaText ? (
                    <AppText size="xxsm" weight="bold" tone="constant" tabular>
                      {deltaText}
                    </AppText>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.subText} />
              </AppCard>
            );
          })}
        </View>
      )}

      {/* Dopaminergic Benchmark Input Modal (Zero METHOD, Zero xBW, Apple Date) */}
      <AppModal
        visible={Boolean(activeItem)}
        onClose={() => setSelectedMetricId(null)}
        title={activeItem ? shortMetricName(activeItem.id, activeItem.name, l) : ''}
      >
        {activeItem ? (
          <View style={{ gap: 14 }}>
            <LiveRankPreviewHeader
              metricId={activeItem.id}
              value={liveEngineValue}
              profile={engineProfile}
              unit={activeItem.unit}
              unitWeight={unitWeight}
              currentLoadKg={isLiftMetric(activeItem.id) ? loadKg : undefined}
              currentReps={isLiftMetric(activeItem.id) ? repsInt : undefined}
            />

            {activeItem.currentValue !== null ? (
              <SegmentedControl
                value={entryMode}
                onChange={setEntryMode}
                options={[
                  { label: l('New Test', 'Nouveau', 'جديد'), value: 'new' },
                  { label: l('Fix Last', 'Corriger', 'تصحيح'), value: 'correct' },
                ]}
              />
            ) : null}

            {isLiftMetric(activeItem.id) ? (
              <WeightRepsInput
                loadKg={loadKg}
                reps={repsInt}
                bodyWeightKg={bwKg}
                unitWeight={unitWeight}
                isAddedWeight={activeItem.id === 'pullup_1rm'}
                onChange={(nextKg, nextReps) => {
                  setLoadKg(nextKg);
                  setRepsInt(nextReps);
                }}
                onQuickEditBodyweight={(nextBwKg) => {
                  updateUser({ bodyweightKg: nextBwKg });
                  updateBwMutation.mutate({ bodyweightKg: nextBwKg });
                }}
              />
            ) : isRepsMetric(activeItem.id) ? (
              <RepsCounterInput value={Math.round(numericVal)} onChange={setNumericVal} />
            ) : isTimedMetric(activeItem.id) ? (
              <TimedPerformanceInput
                metricId={activeItem.id as 'dead_hang' | 'sprint_400m' | 'run_5k'}
                value={numericVal}
                onChange={setNumericVal}
              />
            ) : (
              <HapticRulerInput
                value={numericVal}
                min={RULER_BOUNDS[activeItem.id]?.min ?? activeItem.min}
                max={RULER_BOUNDS[activeItem.id]?.max ?? activeItem.max}
                step={RULER_BOUNDS[activeItem.id]?.step ?? 0.5}
                unit={activeItem.unit}
                onChange={setNumericVal}
              />
            )}

            <AppleDatePickerField value={measuredDate} onChange={setMeasuredDate} />

            <AppButton
              title={
                entryMode === 'correct'
                  ? l('Save Fix', 'Corriger', 'حفظ التصحيح')
                  : l('Save Result', 'Enregistrer', 'حفظ النتيجة')
              }
              size="lg"
              loading={logMutation.isPending}
              onPress={handleSave}
              fullWidth
              pill
            />

            {historyRows.length > 0 ? (
              <View style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: hexToRgba(c.text, 0.08) }}>
                {historyRows.slice(0, 4).map((obs) => (
                  <View key={obs.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText size="xsm" tone="sub">
                      {formatCalendarDateLabel(obs.measuredAt, todayIso, l)}
                    </AppText>
                    <AppText size="xsm" weight="bold" tabular>
                      {formatHumanBenchmarkValue({
                        metricId: activeItem.id,
                        value: obs.value ?? 0,
                        unit: activeItem.unit,
                        unitWeight,
                        bodyWeightKg: obs.bodyWeightKg ?? bwKg,
                        derivation: obs.derivation ?? null,
                      })}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}

            {activeItem.currentValue !== null ? (
              <AppButton
                title={l('Clear', 'Effacer', 'مسح')}
                variant="ghost"
                size="sm"
                loading={clearMutation.isPending}
                onPress={() => clearMutation.mutate({ metricId: activeItem.id })}
              />
            ) : null}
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
