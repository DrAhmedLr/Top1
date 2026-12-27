import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { kgToLbs, lbsToKg } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import { HapticRulerInput } from '../../components/inputs';
import { MuscleBodygraphSvg, type BodygraphMode } from '../../components/rank/MuscleBodygraphSvg';
import { MuscleLegendBar } from '../../components/rank/MuscleLegendBar';
import {
  AppButton,
  AppCard,
  AppModal,
  AppText,
  AvatarView,
  PercentageBadge,
  ScreenContainer,
  SegmentedControl,
  SkeletonCard,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { formatTopPercent, percentToVisualSpec } from '../../utils/tierPresentation';

export function RanksTabScreen() {
  const { theme } = useTheme();
  const layout = useResponsiveLayout();
  const c = theme.colors;
  const { locale, l } = useLocale();
  const localeIdx = locale === 'fr' ? 1 : locale === 'ar' ? 2 : 0;
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const unit = user?.unitWeight ?? 'kg';
  const bwKg = user?.bodyweightKg ?? 75;
  const isFemale = user?.rankingSex === 'Female';

  const [bgMode, setBgMode] = useState<BodygraphMode>('capability');
  const [bwModalOpen, setBwModalOpen] = useState(false);
  const [bwDisplayVal, setBwDisplayVal] = useState(
    unit === 'lbs' ? Math.round(kgToLbs(bwKg)) : Math.round(bwKg)
  );

  const top1Query = trpc.top1.getOverview.useQuery();
  const programsQuery = trpc.coach.listPrograms.useQuery();
  const updateProfile = trpc.user.updateProfile.useMutation({
    onSuccess: (updated) => {
      updateUser({ bodyweightKg: updated.bodyweightKg });
      void utils.top1.getOverview.invalidate();
      void utils.top1.listMetrics.invalidate();
      setBwModalOpen(false);
    },
  });

  const top1 = top1Query.data;
  const overallPercent = top1?.overall.overall?.percent ?? null;
  const spec = percentToVisualSpec(overallPercent);
  const muscles = top1?.physiology.svgMuscles ?? {};
  const coverageCount = top1?.coverageSummary?.coverageCount ?? 0;
  const activeGoal = programsQuery.data?.programs?.[0] ?? null;
  const displayBw =
    unit === 'lbs'
      ? `${Math.round(kgToLbs(bwKg))} lbs`
      : `${Number(bwKg.toFixed(1))} kg`;

  return (
    <ScreenContainer
      scroll
      refreshing={top1Query.isRefetching || programsQuery.isRefetching}
      onRefresh={() => {
        void top1Query.refetch();
        void programsQuery.refetch();
      }}
    >
      {/* Minimal Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <AppText size="xxl" weight="black" style={{ letterSpacing: -0.6 }}>
          {l('Progress', 'Progrès', 'التقدم')}
        </AppText>
        <Pressable onPress={() => navigation.navigate('ProfileSettings')} hitSlop={8}>
          <AvatarView config={user?.avatarConfig} name={user?.displayName} size={38} />
        </Pressable>
      </View>

      {top1Query.isLoading ? (
        <SkeletonCard height={180} lines={3} />
      ) : (
        <View
          style={
            layout.isDesktop
              ? { flexDirection: 'row', alignItems: 'flex-start', gap: 20 }
              : { gap: 14 }
          }
        >
          {/* Left: Overall Ring + 4 Axes + Goal/BW */}
          <View style={layout.isDesktop ? { flex: 1.25, gap: 14 } : { gap: 14 }}>
            <AppCard glowColor={overallPercent !== null ? spec.color : undefined} style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <PercentageBadge topPercent={overallPercent} size={82} showShine />
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText size="xxl" weight="black" tabular style={{ letterSpacing: -0.6 }}>
                    {overallPercent !== null ? formatTopPercent(overallPercent) : '—'}
                  </AppText>
                  <AppText size="xsm" weight="semibold" tone="sub" tabular>
                    {coverageCount}/4 {l('axes', 'axes', 'محاور')}
                  </AppText>
                </View>
              </View>

              {top1 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {top1.areas.map((a) => {
                    const pct = a.points !== null ? 100 * 10 ** -a.points : null;
                    const areaSpec = percentToVisualSpec(pct);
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
                          width: '48.5%',
                          flexGrow: 1,
                          padding: 12,
                          borderRadius: 14,
                          backgroundColor: c.thirdBg,
                          gap: 6,
                          borderWidth: 1,
                          borderColor: pct !== null ? hexToRgba(areaSpec.color, 0.28) : 'transparent',
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <AppText size="xsm" weight="semibold" tone="sub">
                            {a.meta.label[localeIdx]}
                          </AppText>
                          <PercentageBadge topPercent={pct} size={34} compact />
                        </View>
                        <View
                          style={{
                            height: 4,
                            borderRadius: RADII.pill,
                            backgroundColor: theme.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
                            overflow: 'hidden',
                          }}
                        >
                          <View
                            style={{
                              height: '100%',
                              width: `${Math.round(areaSpec.progress * 100)}%`,
                              backgroundColor: areaSpec.color,
                            }}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <AppButton
                title={l('Benchmarks', 'Tests', 'الاختبارات')}
                onPress={() => navigation.navigate('BenchmarkLab')}
                fullWidth
                pill
              />
            </AppCard>

            {/* Compact Goal & Bodyweight Card */}
            <AppCard style={{ gap: 12 }}>
              <Pressable
                onPress={() => navigation.navigate('CoachHub', { initialTab: 'goals' })}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText size="md" weight="bold">
                    {activeGoal ? activeGoal.metricName : l('Goals', 'Objectifs', 'الأهداف')}
                  </AppText>
                  <AppText size="xsm" tone="sub" tabular>
                    {activeGoal
                      ? `${activeGoal.current} → ${activeGoal.target} ${activeGoal.unit}`
                      : l('Add goal', 'Ajouter', 'إضافة هدف')}
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.subText} />
              </Pressable>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: hexToRgba(c.text, 0.08),
                }}
              >
                <View>
                  <AppText size="xxsm" weight="semibold" tone="sub">
                    {l('Bodyweight', 'Poids', 'الوزن')}
                  </AppText>
                  <AppText size="lg" weight="black" tabular>
                    {displayBw}
                  </AppText>
                </View>
                <AppButton
                  title={l('Edit', 'Modifier', 'تعديل')}
                  size="sm"
                  variant="secondary"
                  pill
                  onPress={() => {
                    setBwDisplayVal(
                      unit === 'lbs'
                        ? Math.round(kgToLbs(bwKg))
                        : Math.round(bwKg)
                    );
                    setBwModalOpen(true);
                  }}
                />
              </View>
            </AppCard>
          </View>

          {/* Right: Clean Interactive Muscle Map */}
          <AppCard style={{ gap: 12, ...(layout.isDesktop ? { flex: 1 } : {}) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText size="md" weight="bold">
                {l('Muscles', 'Muscles', 'العضلات')}
              </AppText>
              <Pressable onPress={() => navigation.navigate('Bodygraph')} hitSlop={8}>
                <Ionicons name="expand-outline" size={18} color={c.constant} />
              </Pressable>
            </View>

            <SegmentedControl
              value={bgMode}
              onChange={setBgMode}
              options={[
                { label: l('Level', 'Niveau', 'المستوى'), value: 'capability' },
                { label: l('Recovery', 'Récup.', 'التعافي'), value: 'recovery' },
              ]}
            />

            <Pressable
              onPress={() => navigation.navigate('Bodygraph')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-around',
                paddingVertical: 10,
              }}
            >
              <MuscleBodygraphSvg muscles={muscles} side="front" mode={bgMode} isFemale={isFemale} height={layout.bodygraphHeight} />
              <MuscleBodygraphSvg muscles={muscles} side="back" mode={bgMode} isFemale={isFemale} height={layout.bodygraphHeight} />
            </Pressable>

            {bgMode === 'capability' ? <MuscleLegendBar compact /> : null}
          </AppCard>
        </View>
      )}

      {/* Bodyweight Haptic Ruler Modal */}
      <AppModal
        visible={bwModalOpen}
        onClose={() => setBwModalOpen(false)}
        title={l('Bodyweight', 'Poids', 'الوزن')}
      >
        <HapticRulerInput
          value={bwDisplayVal}
          min={unit === 'lbs' ? 80 : 35}
          max={unit === 'lbs' ? 440 : 200}
          step={1}
          unit={unit}
          onChange={setBwDisplayVal}
        />
        <AppButton
          title={l('Save', 'Enregistrer', 'حفظ')}
          size="lg"
          pill
          loading={updateProfile.isPending}
          onPress={() => {
            const kg = unit === 'lbs' ? lbsToKg(bwDisplayVal) : bwDisplayVal;
            updateProfile.mutate({ bodyweightKg: Math.max(35, Math.min(250, Number(kg.toFixed(1)))) });
          }}
          fullWidth
        />
      </AppModal>
    </ScreenContainer>
  );
}
