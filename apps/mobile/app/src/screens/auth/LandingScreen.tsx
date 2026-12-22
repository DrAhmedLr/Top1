import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { getTop1ApiOrigin } from '../../api/top1Cloud';
import {
  AppButton,
  AppCard,
  AppText,
  PercentageBadge,
  PwaInstallControl,
  ScreenContainer,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { playSound } from '../../utils/soundscape';
import { formatTopPercent } from '../../utils/tierPresentation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Landing'>;

const DEMO_MILESTONES = [25, 10, 3, 1, 0.5];
const LOCALES: ReadonlyArray<'en' | 'fr' | 'ar'> = ['en', 'fr', 'ar'];

export function LandingScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { locale, setLocale, l } = useLocale();
  const draft = useAuthStore((s) => s.onboardingDraft);
  const session = useWorkoutStore((s) => s.session);
  const isSheetOpen = useWorkoutStore((s) => s.isSheetOpen);
  const openSheet = useWorkoutStore((s) => s.openSheet);
  const activeCompletedSets = session
    ? session.exercises.reduce((sum, ex) => sum + ex.sets.filter((st) => st.isCompleted).length, 0)
    : 0;

  const savedChecksArr = Object.values(draft.savedChecks ?? {});
  const hasSavedChecks = savedChecksArr.length > 0;
  const savedOverallPct = hasSavedChecks
    ? Number(
        (
          10 **
          (savedChecksArr.reduce((s, ch) => s + Math.log10(Math.max(0.01, Math.min(100, ch.topPercent))), 0) /
            savedChecksArr.length)
        ).toFixed(1)
      )
    : null;

  const [milestoneIdx, setMilestoneIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setMilestoneIdx((i) => (i + 1) % DEMO_MILESTONES.length);
    }, 2400);
    return () => clearInterval(id);
  }, []);

  const cycleLocale = () => {
    const next = LOCALES[(LOCALES.indexOf(locale) + 1) % LOCALES.length];
    void setLocale(next);
  };

  return (
    <ScreenContainer
      scroll
      contentStyle={{
        justifyContent: 'space-between',
        paddingVertical: 20,
        minHeight: '100%',
        maxWidth: 460,
        alignSelf: 'center',
        width: '100%',
      }}
    >
      {/* Minimal Header with PWA Install Pill */}
      <View style={{ gap: 12 }}>
        {session && !isSheetOpen ? (
          <Pressable onPress={openSheet}>
            <AppCard
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingVertical: 12,
                borderColor: hexToRgba(c.check, 0.45),
                backgroundColor: hexToRgba(c.check, 0.12),
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Ionicons name="barbell-outline" size={18} color={c.check} />
                <View style={{ flex: 1 }}>
                  <AppText size="sm" weight="bold" numberOfLines={1}>
                    {session.title || l('Active Workout', 'Séance en cours', 'تمرين نشط')}
                  </AppText>
                  <AppText size="xxsm" tone="sub">
                    {activeCompletedSets} {l('sets', 'séries', 'مجموعات')}
                  </AppText>
                </View>
              </View>
              <AppText size="xsm" weight="bold" tone="check">
                {l('Resume', 'Reprendre', 'متابعة')}
              </AppText>
            </AppCard>
          </Pressable>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                backgroundColor: c.constant,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="flash" size={16} color="#FFFFFF" />
            </View>
            <AppText size="lg" weight="black" style={{ letterSpacing: -0.4 }}>
              TOP1
            </AppText>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PwaInstallControl variant="pill" />
            <Pressable
              onPress={cycleLocale}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: RADII.pill,
                backgroundColor: c.secondBg,
                borderWidth: 1,
                borderColor: theme.dark ? hexToRgba('#FFFFFF', 0.08) : hexToRgba('#000000', 0.06),
              }}
            >
              <AppText size="xxsm" weight="bold" tone="sub">
                {locale.toUpperCase()}
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Centerpiece Apple Hero — Crystal-Clear Value Prop */}
      <View style={{ alignItems: 'center', gap: 22, paddingVertical: 24 }}>
        <PercentageBadge
          topPercent={savedOverallPct ?? DEMO_MILESTONES[milestoneIdx]}
          size={156}
          showShine
          floating
        />

        <View style={{ alignItems: 'center', gap: 10 }}>
          <AppText
            weight="black"
            align="center"
            style={{
              fontSize: 36,
              lineHeight: 40,
              letterSpacing: -1,
              maxWidth: 330,
            }}
          >
            {l(
              'Upgrade your Top %.',
              'Optimise ton Top %.',
              'طوّر نسبتك إلى القمة.'
            )}
          </AppText>

          <AppText
            size="sm"
            tone="sub"
            align="center"
            style={{ maxWidth: 300, lineHeight: 20 }}
          >
            {l(
              'Measure your level. Map your muscles. Get your highest-probability upgrade protocol.',
              'Mesure ton niveau. Cartographie tes muscles. Reçois ton plan le plus probable.',
              'قس مستواك، ارسم خريطة عضلاتك، واحصل على أفضل خطة لرفع نسبتك.'
            )}
          </AppText>
        </View>
      </View>

      {/* Bottom Actions */}
      <View style={{ gap: 14, paddingBottom: 8 }}>
        <View style={{ gap: 10 }}>
          <AppButton
            title={
              savedOverallPct !== null
                ? l(
                    `Continue · ${formatTopPercent(savedOverallPct)}`,
                    `Continuer · ${formatTopPercent(savedOverallPct)}`,
                    `متابعة · ${formatTopPercent(savedOverallPct)}`
                  )
                : l('Find My Top %', 'Trouver mon Top %', 'اكتشف مستواي %')
            }
            size="lg"
            fullWidth
            pill
            onPress={() => {
              playSound('next_step', 0.45);
              navigation.navigate('OnboardingRankDemo');
            }}
          />
          <AppButton
            title={l('Sign In', 'Se connecter', 'تسجيل الدخول')}
            variant="ghost"
            size="md"
            fullWidth
            onPress={() => navigation.navigate('SignIn')}
          />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/about`)}>
            <AppText size="xxsm" tone="sub">
              {l('About', 'À propos', 'عن التطبيق')}
            </AppText>
          </Pressable>
          <AppText size="xxsm" tone="ghost">·</AppText>
          <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/privacy`)}>
            <AppText size="xxsm" tone="sub">
              {l('Privacy', 'Confidentialité', 'الخصوصية')}
            </AppText>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}
