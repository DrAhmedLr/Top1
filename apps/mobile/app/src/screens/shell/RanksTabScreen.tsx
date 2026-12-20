import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { kgToLbs, lbsToKg, parseLocaleNumber, type RankTier } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import { MuscleBodygraphSvg, type BodygraphMode } from '../../components/rank/MuscleBodygraphSvg';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  AppText,
  AvatarView,
  RankBadge,
  ScreenContainer,
  SegmentedControl,
  SkeletonCard,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { RANK_SOLID_ACCENT } from '../../theme/rankGradients';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { formatStandingHeadline } from '../../utils/tierPresentation';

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
  const isFemale = user?.rankingSex === 'Female';

  const [bgMode, setBgMode] = useState<BodygraphMode>('capability');
  const [bwModalOpen, setBwModalOpen] = useState(false);
  const [bwInput, setBwInput] = useState('');

  const top1Query = trpc.top1.getOverview.useQuery();
  const programsQuery = trpc.coach.listPrograms.useQuery();
  const updateProfile = trpc.user.updateProfile.useMutation({
    onSuccess: (updated) => {
      updateUser({ bodyweightKg: updated.bodyweightKg });
      void utils.top1.getOverview.invalidate();
      setBwModalOpen(false);
    },
  });

  const top1 = top1Query.data;
  const overallTier = (top1?.badge.badgeTier ?? 'Unranked') as RankTier;
  const overallDivision = top1?.badge.division ?? 1;
  const accent = RANK_SOLID_ACCENT[overallTier] ?? c.constant;
  const muscles = top1?.physiology.svgMuscles ?? {};
  const coverageCount = top1?.coverageSummary?.coverageCount ?? 0;
  const activeGoal = programsQuery.data?.programs?.[0] ?? null;
  const displayBw =
    unit === 'lbs'
      ? `${Math.round(kgToLbs(user?.bodyweightKg ?? 75))} lbs`
      : `${Number((user?.bodyweightKg ?? 75).toFixed(1))} kg`;

  return (
    <ScreenContainer
      scroll
      refreshing={top1Query.isRefetching || programsQuery.isRefetching}
      onRefresh={() => {
        void top1Query.refetch();
        void programsQuery.refetch();
      }}
    >
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <AppText size="xxsm" weight="xbold" tone="constant" style={{ letterSpacing: 1 }}>
            {l('PROGRESS', 'PROGRÈS', 'التقدم')}
          </AppText>
          <AppText size="xxl" weight="black">
            {l('Standings & Retests', 'Classement & re-tests', 'التصنيف وإعادة الاختبار')}
          </AppText>
        </View>
        <Pressable onPress={() => navigation.navigate('ProfileSettings')} hitSlop={6}>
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
          {/* Left: Overall Standing + 4 Competitive Axes */}
          <View style={layout.isDesktop ? { flex: 1.25, gap: 14 } : { gap: 14 }}>
            <AppCard glowColor={accent} style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <RankBadge tier={overallTier} division={overallDivision} size={74} showShine />
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText size="xxsm" weight="xbold" style={{ color: accent, letterSpacing: 0.8 }}>
                    {l('TOP1 CHALLENGE STANDING', 'CLASSEMENT DÉFI TOP1', 'تصنيف تحدي TOP1')}
                  </AppText>
                  <AppText size="xxl" weight="black">
                    {formatStandingHeadline(top1?.overall.overall?.percent ?? null, coverageCount, l)}
                  </AppText>
                  <AppText size="xsm" tone="sub">
                    {coverageCount < 4
                      ? l(
                          'Provisional — test all 4 axes to unlock full standing.',
                          'Provisoire — teste les 4 axes pour un score complet.',
                          'مبدئي — اختبر المحاور الأربعة لتقييم كامل.'
                        )
                      : l(
                          'All 4 challenge axes measured.',
                          'Les 4 axes de défi sont mesurés.',
                          'تم قياس المحاور الأربعة كاملة.'
                        )}
                  </AppText>
                </View>
              </View>

              {/* 4 Competitive Axis Cards */}
              {top1 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {top1.areas.map((a) => (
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
                        borderRadius: RADII.input,
                        backgroundColor: c.thirdBg,
                        gap: 3,
                        borderWidth: 1,
                        borderColor: hexToRgba(a.meta.color, 0.3),
                      }}
                    >
                      <AppText size="xxsm" weight="bold" tone="sub">
                        {a.meta.label[localeIdx]}
                      </AppText>
                      <AppText size="lg" weight="black" style={{ color: a.tier ? a.meta.color : c.subText }}>
                        {a.tier ? `Top ${a.tier}%` : l('Untested', 'À tester', 'لم يُختبر')}
                      </AppText>
                      <AppText size="xxsm" tone="sub">
                        {a.tests.length > 0
                          ? l(`${a.tests.length} test(s) logged`, `${a.tests.length} test(s)`, `${a.tests.length} اختبار`)
                          : l('Tap to test →', 'Tester →', 'اضغط للاختبار ←')}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <AppButton
                title={l('Open Benchmarks & Retests', 'Ouvrir les repères & re-tests', 'فتح المعايير وإعادة الاختبار')}
                onPress={() => navigation.navigate('BenchmarkLab')}
                fullWidth
              />
            </AppCard>

            {/* Active Goal Forecast + Single Bodyweight Quick Edit */}
            <AppCard style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText size="xxsm" weight="xbold" tone="constant">
                  {l('ACTIVE GOAL & FORECAST', 'OBJECTIF & PRÉVISION', 'الهدف والتوقع')}
                </AppText>
                <Pressable onPress={() => navigation.navigate('CoachHub', { initialTab: 'goals' })}>
                  <AppText size="xsm" weight="bold" tone="constant">
                    {activeGoal ? l('Manage', 'Gérer', 'إدارة') : l('+ Set Goal', '+ Définir', '+ إضافة هدف')}
                  </AppText>
                </Pressable>
              </View>

              {activeGoal ? (
                <View style={{ gap: 4 }}>
                  <AppText size="md" weight="black">
                    {activeGoal.metricName}: {activeGoal.current} → {activeGoal.target} {activeGoal.unit}
                  </AppText>
                  <AppText size="xsm" tone="sub">
                    {l('Deadline', 'Échéance', 'الموعد')}: {activeGoal.deadline}
                    {activeGoal.forecast.kind === 'ready'
                      ? ` · ${Math.round(activeGoal.forecast.probability * 100)}% ${l('on-track chance', 'prob. réussite', 'فرصة النجاح')}`
                      : ''}
                  </AppText>
                </View>
              ) : (
                <AppText size="sm" tone="sub">
                  {l(
                    'Pin one benchmark goal with a target date to unlock pacing guidance.',
                    'Fixe un objectif avec une date cible pour suivre ton rythme.',
                    'حدد هدفاً وتاريخاً مستهدفاً لمتابعة وتيرة تقدمك.'
                  )}
                </AppText>
              )}

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: hexToRgba(c.text, 0.08),
                }}
              >
                <View>
                  <AppText size="xxsm" tone="sub">
                    {l('BODYWEIGHT (USED FOR RATIOS)', 'POIDS DE CORPS', 'وزن الجسم')}
                  </AppText>
                  <AppText size="md" weight="black">
                    {displayBw}
                  </AppText>
                </View>
                <AppButton
                  title={l('Update', 'Mettre à jour', 'تحديث')}
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    setBwInput(
                      unit === 'lbs'
                        ? String(Math.round(kgToLbs(user?.bodyweightKg ?? 75)))
                        : String(Number((user?.bodyweightKg ?? 75).toFixed(1)))
                    );
                    setBwModalOpen(true);
                  }}
                />
              </View>
            </AppCard>
          </View>

          {/* Right: Clean Interactive Body Map (Capability & Recovery only) */}
          <AppCard style={{ gap: 12, ...(layout.isDesktop ? { flex: 1 } : {}) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText size="md" weight="black">
                {l('Muscle Map', 'Carte musculaire', 'خريطة العضلات')}
              </AppText>
              <Pressable onPress={() => navigation.navigate('Bodygraph')}>
                <AppText size="xsm" weight="bold" tone="constant">
                  {l('Full Map →', 'Ouvrir →', 'فتح ←')}
                </AppText>
              </Pressable>
            </View>

            <SegmentedControl
              value={bgMode}
              onChange={setBgMode}
              options={[
                { label: l('Strength Level', 'Niveau', 'المستوى'), value: 'capability' },
                { label: l('Recovery', 'Récupération', 'التعافي'), value: 'recovery' },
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
          </AppCard>
        </View>
      )}

      {/* Single Bodyweight Update Modal */}
      <AppModal
        visible={bwModalOpen}
        onClose={() => setBwModalOpen(false)}
        title={l('Update Bodyweight', 'Mettre à jour le poids', 'تحديث وزن الجسم')}
        subtitle={l('Used across all relative strength calculations.', 'Utilisé pour tous les ratios de force.', 'يُستخدم في جميع حسابات القوة النسبية.')}
      >
        <AppInput
          label={unit === 'lbs' ? 'lbs' : 'kg'}
          keyboardType="decimal-pad"
          value={bwInput}
          onChangeText={setBwInput}
        />
        <AppButton
          title={l('Save Bodyweight', 'Enregistrer', 'حفظ')}
          loading={updateProfile.isPending}
          onPress={() => {
            const parsed = parseLocaleNumber(bwInput);
            if (parsed === null || parsed <= 0) return;
            const kg = unit === 'lbs' ? lbsToKg(parsed) : parsed;
            updateProfile.mutate({ bodyweightKg: Math.max(35, Math.min(250, kg)) });
          }}
          fullWidth
        />
      </AppModal>
    </ScreenContainer>
  );
}
