import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { parseLocaleNumber, type RankTier } from '@apexlift/shared';
import { allowedMethods } from '@top1/engine';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  AppText,
  RankBadge,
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
  formatNextMilestoneDelta,
  formatTopPercent,
  isPublishedCohortMetric,
  PUBLISHED_COHORT_METRICS,
} from '../../utils/tierPresentation';

type AreaFilter = 'all' | 'push' | 'pull' | 'lower' | 'running';
type MethodKey =
  | 'manual'
  | 'direct_cpet'
  | 'cooper_estimate'
  | 'wearable_estimate'
  | 'dynamometer_single_hand'
  | 'direct_1rm'
  | 'epley_estimate'
  | 'device';

const METHOD_LABELS: Record<MethodKey, [string, string, string]> = {
  manual: ['Manual Test', 'Test manuel', 'اختبار يدوي'],
  direct_1rm: ['Direct 1RM', '1RM direct', '1RM مباشر'],
  epley_estimate: ['Estimated (Epley)', 'Estimé (Epley)', 'تقديري'],
  direct_cpet: ['Direct CPET', 'Test CPET direct', 'اختبار CPET'],
  cooper_estimate: ['Cooper 12m', 'Cooper 12 min', 'كوبر 12 دقيقة'],
  dynamometer_single_hand: ['Dynamometer', 'Dynamomètre', 'مقياس القبضة'],
  wearable_estimate: ['Watch Estimate', 'Estimation montre', 'تقدير الساعة'],
  device: ['Device', 'Appareil', 'جهاز'],
};

export function BenchmarkLabScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();
  const user = useAuthStore((s) => s.user);
  const route = useRoute<RouteProp<MainStackParamList, 'BenchmarkLab'>>();

  const [area, setArea] = useState<AreaFilter>(route.params?.initialArea ?? 'all');
  const [query, setQuery] = useState('');
  const [selectedMetricId, setSelectedMetricId] = useState<string | null>(
    route.params?.metricId ?? null
  );
  const [entryMode, setEntryMode] = useState<'new' | 'correct'>('new');
  const [valueInput, setValueInput] = useState('');
  const [measuredDateInput, setMeasuredDateInput] = useState(localTodayIso());
  const [method, setMethod] = useState<MethodKey>('manual');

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

  const invalidateAll = () => {
    void utils.top1.listMetrics.invalidate();
    void utils.top1.getOverview.invalidate();
    void utils.physiology.getBodyReport.invalidate();
    void utils.duel.listMine.invalidate();
    void utils.user.me.invalidate();
    void utils.coach.listPrograms.invalidate();
    void utils.coach.getTodayDecision.invalidate();
    if (selectedMetricId) {
      void utils.top1.getMetricHistory.invalidate({ metricId: selectedMetricId });
    }
  };

  const logMutation = trpc.top1.logObservation.useMutation({
    onSuccess: (res) => {
      invalidateAll();
      setSelectedMetricId(null);
      setValueInput('');
      showAlert({
        title: l('Result Saved', 'Résultat enregistré', 'تم حفظ النتيجة'),
        message: `${res.metricName}: ${res.value} ${res.unit}`,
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
      invalidateAll();
      setSelectedMetricId(null);
    },
  });

  // Focused offer: 13 competitive challenges + 3 published adult cohort benchmarks (zero blood lab / experimental noise)
  const items = useMemo(() => {
    const raw = metricsQuery.data?.items ?? [];
    return raw.filter((m) => m.isCompetitive || PUBLISHED_COHORT_METRICS.has(m.id));
  }, [metricsQuery.data]);

  const activeItem = useMemo(
    () => items.find((m) => m.id === selectedMetricId) ?? null,
    [items, selectedMetricId]
  );

  const permittedMethods = useMemo(() => {
    if (!activeItem) return [] as MethodKey[];
    return (allowedMethods(activeItem.id) as MethodKey[]).filter((m) => m in METHOD_LABELS);
  }, [activeItem]);

  const openMetric = (item: (typeof items)[number]) => {
    setSelectedMetricId(item.id);
    setEntryMode('new');
    setValueInput(item.currentValue !== null ? String(item.currentValue) : '');
    setMeasuredDateInput(localTodayIso());
    const allowed = (allowedMethods(item.id) as MethodKey[]).filter((m) => m in METHOD_LABELS);
    const preferred =
      (item.method as MethodKey) ||
      (item.id === 'vo2_max'
        ? 'direct_cpet'
        : ['bench_1rm', 'squat_1rm', 'deadlift_1rm', 'pullup_1rm'].includes(item.id)
          ? 'direct_1rm'
          : 'manual');
    setMethod(allowed.length > 0 && !allowed.includes(preferred) ? allowed[0] : preferred);
  };

  const historyRows = historyQuery.data?.history ?? [];

  return (
    <ScreenContainer
      scroll
      refreshing={metricsQuery.isRefetching}
      onRefresh={() => void metricsQuery.refetch()}
    >
      <StackHeader
        title={l('Benchmarks & Retests', 'Repères & re-tests', 'المعايير وإعادة الاختبار')}
        subtitle={l(
          '13 challenges + 3 published cohort references',
          '13 défis + 3 références scientifiques publiées',
          '13 تحدياً + 3 مراجع علمية منشورة'
        )}
      />

      <AppInput
        placeholder={l('Search push-ups, bench, 5K, grip...', 'Rechercher pompes, couché, 5 km...', 'ابحث عن تمرين...')}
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
                paddingVertical: 8,
                borderRadius: RADII.pill,
                backgroundColor: active ? c.constant : c.secondBg,
                borderWidth: 1,
                borderColor: active ? c.constant : c.thirdBg,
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
            const published = isPublishedCohortMetric(item.id, user?.age);
            const deltaText = item.progress
              ? formatNextMilestoneDelta(
                  item.progress,
                  item.unit,
                  item.polarity === -1 ? 'minutes' : 'value',
                  l
                )
              : null;

            return (
              <AppCard
                key={item.id}
                onPress={() => openMetric(item)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <RankBadge
                  tier={(item.badge.badgeTier ?? 'Unranked') as RankTier}
                  division={item.badge.division}
                  size={44}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <AppText size="md" weight="bold">
                      {item.name}
                    </AppText>
                    {published ? (
                      <View
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: RADII.pill,
                          backgroundColor: hexToRgba(c.check, 0.16),
                        }}
                      >
                        <AppText size="xxsm" weight="bold" tone="check">
                          {l('Published Reference', 'Référence publiée', 'مرجع علمي')}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                  <AppText size="xsm" tone="sub">
                    {item.currentValue !== null
                      ? `${item.currentValue} ${item.unit} · ${formatTopPercent(item.progress?.modelTopPercent)}`
                      : l('Not tested yet — tap to log', 'Pas encore testé — toucher', 'غير مُختبر — اضغط للتسجيل')}
                  </AppText>
                  {deltaText ? (
                    <AppText size="xxsm" weight="bold" tone="constant">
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

      {/* Focused Single-Input Retest / Correction Modal */}
      <AppModal
        visible={Boolean(activeItem)}
        onClose={() => setSelectedMetricId(null)}
        title={activeItem?.name ?? ''}
        subtitle={activeItem?.protocol ?? undefined}
      >
        {activeItem ? (
          <View style={{ gap: 12 }}>
            {activeItem.currentValue !== null ? (
              <SegmentedControl
                value={entryMode}
                onChange={setEntryMode}
                options={[
                  { label: l('New Retest', 'Nouveau re-test', 'إعادة اختبار'), value: 'new' },
                  { label: l('Fix Last Entry', 'Corriger saisie', 'تصحيح آخر قيمة'), value: 'correct' },
                ]}
              />
            ) : null}

            <AppInput
              label={l(`Value (${activeItem.unit})`, `Valeur (${activeItem.unit})`, `القيمة (${activeItem.unit})`)}
              keyboardType="decimal-pad"
              value={valueInput}
              onChangeText={setValueInput}
              placeholder={String(activeItem.target ?? '')}
            />

            <AppInput
              label={l('Date (YYYY-MM-DD)', 'Date (AAAA-MM-JJ)', 'التاريخ')}
              value={measuredDateInput}
              onChangeText={setMeasuredDateInput}
            />

            {permittedMethods.length > 1 ? (
              <View style={{ gap: 6 }}>
                <AppText size="xxsm" weight="bold" tone="sub">
                  {l('METHOD', 'MÉTHODE', 'الطريقة')}
                </AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {permittedMethods.map((m) => {
                    const active = method === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setMethod(m)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: RADII.pill,
                          backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                        }}
                      >
                        <AppText size="xxsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                          {l(...METHOD_LABELS[m])}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <AppButton
              title={
                entryMode === 'correct'
                  ? l('Save Correction', 'Enregistrer correction', 'حفظ التصحيح')
                  : l('Save Test Result', 'Enregistrer le test', 'حفظ النتيجة')
              }
              loading={logMutation.isPending}
              onPress={() => {
                const parsed = parseLocaleNumber(valueInput);
                if (parsed === null) return;
                logMutation.mutate({
                  metricId: activeItem.id,
                  value: parsed,
                  localDate: measuredDateInput.trim() || localTodayIso(),
                  mode: entryMode === 'correct' ? 'correct' : 'retest',
                  method,
                });
              }}
              fullWidth
            />

            {historyRows.length > 0 ? (
              <View style={{ gap: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: hexToRgba(c.text, 0.08) }}>
                <AppText size="xxsm" weight="bold" tone="sub">
                  {l('COMPARABLE HISTORY', 'HISTORIQUE COMPARABLE', 'سجل الاختبارات')}
                </AppText>
                {historyRows.slice(0, 5).map((obs) => (
                  <View key={obs.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText size="xsm" tone="sub">
                      {obs.measuredAt?.slice(0, 10)}
                    </AppText>
                    <AppText size="xsm" weight="bold">
                      {obs.value} {activeItem.unit}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}

            {activeItem.currentValue !== null ? (
              <AppButton
                title={l('Clear Latest Result', 'Effacer la dernière mesure', 'مسح آخر نتيجة')}
                variant="ghost"
                size="sm"
                loading={clearMutation.isPending}
                onPress={() => clearMutation.mutate({ metricId: activeItem.id })}
              />
            ) : null}
          </View>
        ) : null}
      </AppModal>
    </ScreenContainer>
  );
}
