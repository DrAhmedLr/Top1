import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '../../i18n/LocaleProvider';
import type { OptimizerPreferences } from '../../stores/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight, selectionHaptic } from '../../utils/haptics';
import type { PercentUpgradeProtocol } from '../../utils/percentOptimizer';
import { formatTopPercent, percentToVisualSpec } from '../../utils/tierPresentation';
import { AppCard } from '../ui/AppCard';
import { AppText } from '../ui/AppText';
import { PercentageBadge } from '../ui/RankBadge';

export interface PercentProtocolViewProps {
  protocol: PercentUpgradeProtocol;
  prefs: OptimizerPreferences;
  onPatchPrefs: (partial: Partial<OptimizerPreferences>) => void;
  showBodyCompSelector?: boolean;
}

const GEAR_OPTIONS: Array<{
  id: OptimizerPreferences['equipmentTier'];
  label: [string, string, string];
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'bodyweight', label: ['Bodyweight', 'Poids corps', 'وزن الجسم'], icon: 'body-outline' },
  { id: 'dumbbells', label: ['Dumbbells', 'Haltères', 'دمبل'], icon: 'fitness-outline' },
  { id: 'gym', label: ['Gym', 'Salle', 'نادي'], icon: 'barbell-outline' },
];

const BODY_COMP_OPTIONS: Array<{
  id: OptimizerPreferences['bodyCompGoal'];
  label: [string, string, string];
}> = [
  { id: 'auto', label: ['Auto', 'Auto', 'تلقائي'] },
  { id: 'lean_cut', label: ['Cut', 'Sèche', 'تنشيف'] },
  { id: 'recomp', label: ['Recomp', 'Recomp', 'تثبيت'] },
  { id: 'lean_gain', label: ['Gain', 'Prise', 'زيادة'] },
];

function LeverSection({
  icon,
  title,
  accent,
  items,
  footerNote,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  accent: string;
  items: PercentUpgradeProtocol['trainingLevers'];
  footerNote?: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (items.length === 0) return null;

  return (
    <AppCard style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 9,
            backgroundColor: hexToRgba(accent, 0.16),
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={15} color={accent} />
        </View>
        <AppText size="md" weight="black">
          {title}
        </AppText>
      </View>

      <View style={{ gap: 8 }}>
        {items.map((item) => (
          <View
            key={item.id}
            style={{
              padding: 11,
              borderRadius: 13,
              backgroundColor: c.thirdBg,
              gap: 3,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <AppText size="sm" weight="bold" style={{ flex: 1 }}>
                {item.title}
              </AppText>
              <AppText size="xxsm" weight="black" style={{ color: accent }} tabular>
                {item.doseOrTarget}
              </AppText>
            </View>
            <AppText size="xxsm" tone="sub">
              {item.detail}
            </AppText>
          </View>
        ))}
      </View>

      {footerNote ? (
        <AppText size="xxsm" tone="ghost">
          {footerNote}
        </AppText>
      ) : null}
    </AppCard>
  );
}

/**
 * Shared Apple-style % Upgrade Protocol view used identically in Onboarding Beat 3
 * and the authenticated CoachHub (% Optimizer).
 */
export function PercentProtocolView({
  protocol,
  prefs,
  onPatchPrefs,
  showBodyCompSelector = true,
}: PercentProtocolViewProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();

  const curSpec = percentToVisualSpec(protocol.currentOverallPercent);
  const projSpec = percentToVisualSpec(protocol.projectedOverallPercent);
  const topBottleneck = protocol.bottlenecks[0] ?? null;

  return (
    <View style={{ gap: 14 }}>
      {/* Projected % Jump Hero */}
      <AppCard glowColor={projSpec.color} style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <PercentageBadge topPercent={protocol.currentOverallPercent} size={56} compact />
            <Ionicons name="arrow-forward" size={18} color={c.subText} />
            <PercentageBadge topPercent={protocol.projectedOverallPercent} size={64} compact showShine />
          </View>

          <View
            style={{
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: RADII.pill,
              backgroundColor: hexToRgba(c.check, 0.16),
              borderWidth: 1,
              borderColor: hexToRgba(c.check, 0.35),
              alignItems: 'center',
            }}
          >
            <AppText size="sm" weight="black" style={{ color: c.check }} tabular>
              {protocol.successProbability}%
            </AppText>
            <AppText size="xxsm" weight="semibold" tone="sub">
              {l('prob.', 'prob.', 'احتمال')}
            </AppText>
          </View>
        </View>

        <View style={{ gap: 2 }}>
          <AppText size="lg" weight="black" tabular>
            {protocol.currentOverallPercent !== null && protocol.projectedOverallPercent !== null
              ? `${formatTopPercent(protocol.currentOverallPercent)} → ${formatTopPercent(protocol.projectedOverallPercent)}`
              : l('6-Week % Upgrade', 'Plan 6 semaines', 'خطة 6 أسابيع')}
          </AppText>
          <AppText size="xsm" tone="sub">
            {topBottleneck
              ? l(
                  `#1 lever: ${topBottleneck.metricName} (${formatTopPercent(topBottleneck.currentTopPercent)} → ${formatTopPercent(topBottleneck.targetTopPercent)}) in ${protocol.horizonWeeks} weeks`,
                  `Levier #1 : ${topBottleneck.metricName} (${formatTopPercent(topBottleneck.currentTopPercent)} → ${formatTopPercent(topBottleneck.targetTopPercent)}) en ${protocol.horizonWeeks} sem.`,
                  `الأولوية #1: ${topBottleneck.metricName} خلال ${protocol.horizonWeeks} أسابيع`
                )
              : l(
                  `Highest-probability ${protocol.horizonWeeks}-week protocol.`,
                  `Protocole ${protocol.horizonWeeks} semaines à haute probabilité.`,
                  `أعلى احتمال لتطوير مستواك خلال ${protocol.horizonWeeks} أسابيع.`
                )}
          </AppText>
        </View>

        {/* Quiet color accent bar */}
        <View
          style={{
            height: 4,
            borderRadius: RADII.pill,
            backgroundColor: theme.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
            overflow: 'hidden',
            flexDirection: 'row',
          }}
        >
          <View style={{ width: `${Math.round(curSpec.progress * 100)}%`, backgroundColor: curSpec.color }} />
          <View
            style={{
              width: `${Math.max(0, Math.round((projSpec.progress - curSpec.progress) * 100))}%`,
              backgroundColor: c.check,
            }}
          />
        </View>
      </AppCard>

      {/* Auto-Saved Protocol Controls (Equipment, Days/wk, Body Comp, Pillars) */}
      <AppCard style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText size="sm" weight="black">
            {l('Optimize For', 'Optimiser pour', 'تحسين وفق')}
          </AppText>
          <AppText size="xxsm" weight="semibold" style={{ color: c.check }}>
            ✓ {l('Auto-saved', 'Sauvegardé', 'محفوظ تلقائياً')}
          </AppText>
        </View>

        {/* Equipment Row (lives here inside Optimizer, never cluttering First Check!) */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {GEAR_OPTIONS.map((opt) => {
            const active = prefs.equipmentTier === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  selectionHaptic();
                  onPatchPrefs({ equipmentTier: opt.id });
                }}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 12,
                  alignItems: 'center',
                  gap: 3,
                  backgroundColor: active ? hexToRgba(c.constant, 0.16) : c.thirdBg,
                  borderWidth: 1,
                  borderColor: active ? c.constant : 'transparent',
                }}
              >
                <Ionicons name={opt.icon} size={16} color={active ? c.constant : c.subText} />
                <AppText size="xxsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                  {l(...opt.label)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Days / Week */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([2, 3, 4, 5] as const).map((d) => {
            const active = prefs.daysPerWeek === d;
            return (
              <Pressable
                key={d}
                onPress={() => {
                  selectionHaptic();
                  onPatchPrefs({ daysPerWeek: d });
                }}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: RADII.pill,
                  alignItems: 'center',
                  backgroundColor: active ? c.constant : c.thirdBg,
                }}
              >
                <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'} tabular>
                  {d}×/w
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Pillar Toggles: Nutrition & Supplements */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => {
              impactLight();
              onPatchPrefs({ includeNutrition: !prefs.includeNutrition });
            }}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 9,
              borderRadius: RADII.pill,
              backgroundColor: prefs.includeNutrition ? hexToRgba('#28CD41', 0.16) : c.thirdBg,
              borderWidth: 1,
              borderColor: prefs.includeNutrition ? hexToRgba('#28CD41', 0.45) : 'transparent',
            }}
          >
            <Ionicons
              name={prefs.includeNutrition ? 'checkmark-circle' : 'ellipse-outline'}
              size={15}
              color={prefs.includeNutrition ? '#28CD41' : c.subText}
            />
            <AppText
              size="xsm"
              weight="bold"
              style={{ color: prefs.includeNutrition ? '#28CD41' : c.subText }}
            >
              {l('Nutrition', 'Nutrition', 'التغذية')}
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => {
              impactLight();
              onPatchPrefs({ includeSupplements: !prefs.includeSupplements });
            }}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 9,
              borderRadius: RADII.pill,
              backgroundColor: prefs.includeSupplements ? hexToRgba('#FF9F0A', 0.16) : c.thirdBg,
              borderWidth: 1,
              borderColor: prefs.includeSupplements ? hexToRgba('#FF9F0A', 0.45) : 'transparent',
            }}
          >
            <Ionicons
              name={prefs.includeSupplements ? 'checkmark-circle' : 'ellipse-outline'}
              size={15}
              color={prefs.includeSupplements ? '#FF9F0A' : c.subText}
            />
            <AppText
              size="xsm"
              weight="bold"
              style={{ color: prefs.includeSupplements ? '#FF9F0A' : c.subText }}
            >
              {l('Supplements', 'Suppléments', 'المكملات')}
            </AppText>
          </Pressable>
        </View>

        {showBodyCompSelector && prefs.includeNutrition ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {BODY_COMP_OPTIONS.map((opt) => {
              const active = prefs.bodyCompGoal === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    selectionHaptic();
                    onPatchPrefs({ bodyCompGoal: opt.id });
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 7,
                    borderRadius: RADII.pill,
                    alignItems: 'center',
                    backgroundColor: active ? hexToRgba('#28CD41', 0.2) : c.thirdBg,
                  }}
                >
                  <AppText
                    size="xxsm"
                    weight="bold"
                    style={{ color: active ? '#28CD41' : c.subText }}
                  >
                    {l(...opt.label)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </AppCard>

      {/* 4 Evidence-Based Upgrade Pillars */}
      <LeverSection
        icon="barbell-outline"
        title={l('Training Levers', 'Leviers d’entraînement', 'محاور التدريب')}
        accent="#0A84FF"
        items={protocol.trainingLevers}
      />

      <LeverSection
        icon="nutrition-outline"
        title={l('Nutrition & Body Comp', 'Nutrition & composition', 'التغذية وتكوين الجسم')}
        accent="#28CD41"
        items={protocol.nutritionLevers}
      />

      <LeverSection
        icon="flask-outline"
        title={l('Evidence-Based Supplements', 'Suppléments prouvés', 'مكملات مدعومة بالأدلة')}
        accent="#FF9F0A"
        items={protocol.supplementLevers}
        footerNote={
          protocol.supplementLevers.length > 0
            ? l(
                'General evidence-based info only; check with a doctor if unsure.',
                'Information générale uniquement ; consulte un médecin si besoin.',
                'معلومات عامة مدعومة علمياً فقط وليست نصيحة طبية.'
              )
            : undefined
        }
      />

      <LeverSection
        icon="moon-outline"
        title={l('Recovery & Retest', 'Récupération & retest', 'التعافي وإعادة الاختبار')}
        accent="#64D2FF"
        items={protocol.recoveryLevers}
      />
    </View>
  );
}
