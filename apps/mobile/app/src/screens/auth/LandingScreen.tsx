import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { getTop1ApiOrigin } from '../../api/top1Cloud';
import { AppButton, AppCard, AppText, ScreenContainer } from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { useWorkoutStore } from '../../stores/workoutStore';
import { hexToRgba, RADII } from '../../theme/tokens';
import { playSound } from '../../utils/soundscape';

type Props = NativeStackScreenProps<AuthStackParamList, 'Landing'>;

export function LandingScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const layout = useResponsiveLayout();
  const c = theme.colors;
  const { locale, setLocale, l } = useLocale();
  const session = useWorkoutStore((s) => s.session);
  const isSheetOpen = useWorkoutStore((s) => s.isSheetOpen);
  const openSheet = useWorkoutStore((s) => s.openSheet);
  const activeCompletedSets = session
    ? session.exercises.reduce((sum, ex) => sum + ex.sets.filter((st) => st.isCompleted).length, 0)
    : 0;

  const pillars = [
    {
      icon: 'flag-outline' as const,
      title: l(
        'Test one movement in 60 seconds',
        'Teste un mouvement en 60 secondes',
        'اختبر تمريناً واحداً في 60 ثانية'
      ),
      desc: l(
        'See your exact tier and what it takes to hit the next one.',
        'Découvre ton palier exact et ce qu’il manque pour le suivant.',
        'اعرف مستواك بدقة وما يفصلك عن المستوى التالي.'
      ),
    },
    {
      icon: 'barbell-outline' as const,
      title: l(
        'Train Day 1 without an account',
        'Lance ta séance Jour 1 sans compte',
        'ابدأ تمرين اليوم الأول بدون حساب'
      ),
      desc: l(
        'Tailored to your gear — bodyweight, dumbbells, or full gym.',
        'Adaptée à ton matériel : poids du corps, haltères ou salle.',
        'مخصص لمعداتك: وزن الجسم أو الدمبل أو النادي.'
      ),
    },
    {
      icon: 'shield-checkmark-outline' as const,
      title: l(
        'Private by default, honest standards',
        'Privé par défaut, repères honnêtes',
        'خاص افتراضياً ومعايير واضحة'
      ),
      desc: l(
        'Only checked sets count. Study norms labeled separately.',
        'Seules les séries cochées comptent. Normes publiées à part.',
        'تُحتسب المجموعات المؤكدة فقط، مع فصل المراجع العلمية.'
      ),
    },
  ];

  const loopSteps = [
    l('1. Test', '1. Tester', '1. اختبر'),
    l('2. Train', '2. Entraîner', '2. تدرّب'),
    l('3. Retest', '3. Re-tester', '3. أعد الاختبار'),
    l('4. Advance', '4. Progresser', '4. تقدّم'),
  ];

  return (
    <ScreenContainer
      scroll
      contentStyle={{
        justifyContent: 'space-between',
        paddingVertical: layout.isDesktop ? 36 : 20,
        gap: layout.isDesktop ? 32 : 24,
        maxWidth: layout.isDesktop ? 920 : 520,
        alignSelf: 'center',
        width: '100%',
      }}
    >
      {/* Header */}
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

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: c.constant,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="flash" size={18} color={c.constantText} />
          </View>
          <AppText size="lg" weight="black" style={{ letterSpacing: 0.5 }}>
            TOP1.Fit
          </AppText>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(['en', 'fr', 'ar'] as const).map((code) => {
            const active = locale === code;
            return (
              <Pressable
                key={code}
                onPress={() => void setLocale(code)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: RADII.pill,
                  backgroundColor: active ? c.constant : c.secondBg,
                  borderWidth: 1,
                  borderColor: active ? c.constant : c.thirdBg,
                }}
              >
                <AppText size="xxsm" weight="black" tone={active ? 'constantT' : 'sub'}>
                  {code.toUpperCase()}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Hero */}
      <View
        style={
          layout.isDesktop
            ? { flexDirection: 'row', alignItems: 'center', gap: 40, paddingVertical: 12 }
            : { gap: 22 }
        }
      >
        <View style={{ flex: 1.15, gap: 16 }}>
          <View
            style={{
              alignSelf: 'flex-start',
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: RADII.pill,
              backgroundColor: hexToRgba(c.constant, 0.14),
              borderWidth: 1,
              borderColor: hexToRgba(c.constant, 0.35),
            }}
          >
            <AppText size="xxsm" weight="xbold" tone="constant" style={{ letterSpacing: 1 }}>
              {l('60-SECOND BENCHMARK · FREE', 'BILAN EN 60 SECONDES · GRATUIT', 'تقييم في 60 ثانية · مجاني')}
            </AppText>
          </View>

          <AppText
            size="xxl"
            weight="black"
            style={{
              fontSize: layout.isDesktop ? 42 : 30,
              lineHeight: layout.isDesktop ? 48 : 36,
              letterSpacing: -0.5,
            }}
          >
            {l(
              'Know where you stand. Get the exact workout for your next tier.',
              'Sache où tu en es. Obtiens la séance exacte pour le palier suivant.',
              'اعرف مستواك بدقة. واحصل على التمرين المناسب لمستواك القادم.'
            )}
          </AppText>

          <AppText size="md" tone="sub" style={{ lineHeight: 23 }}>
            {l(
              'Pick one challenge, see your exact milestone gap, and start a tailored Day-1 session right away — no signup wall.',
              'Choisis un défi, vois l’écart exact vers le palier suivant et lance ta séance Jour 1 tout de suite — sans inscription.',
              'اختر تحدياً واحداً، اعرف ما يفصلك عن المستوى التالي، وابدأ تمرين اليوم الأول فوراً بدون تسجيل.'
            )}
          </AppText>

          {/* Primary CTAs */}
          <View style={{ gap: 10, paddingTop: 4 }}>
            <AppButton
              title={l('Check My Level (60s · Free)', 'Tester mon niveau (60 s)', 'اختبر مستواي (60 ثانية)')}
              size="lg"
              fullWidth
              onPress={() => {
                playSound('next_step');
                navigation.navigate('OnboardingRankDemo');
              }}
              rightIcon={<Ionicons name="arrow-forward" size={18} color={c.constantText} />}
            />
            <AppButton
              title={l('Sign In', 'Se connecter', 'تسجيل الدخول')}
              variant="secondary"
              fullWidth
              onPress={() => navigation.navigate('SignIn')}
            />
          </View>
        </View>

        {/* Clean 4-step Loop & 3-line Value Card */}
        <AppCard style={{ flex: 0.9, gap: 16, padding: 20 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {loopSteps.map((st, idx) => (
              <View
                key={st}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: RADII.pill,
                  backgroundColor: idx === 0 ? hexToRgba(c.constant, 0.18) : c.thirdBg,
                }}
              >
                <AppText size="xxsm" weight="bold" tone={idx === 0 ? 'constant' : 'sub'}>
                  {st}
                </AppText>
              </View>
            ))}
          </View>

          <View style={{ gap: 14 }}>
            {pillars.map((p) => (
              <View key={p.title} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: hexToRgba(c.constant, 0.14),
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 2,
                  }}
                >
                  <Ionicons name={p.icon} size={18} color={c.constant} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText size="sm" weight="bold">
                    {p.title}
                  </AppText>
                  <AppText size="xsm" tone="sub" style={{ lineHeight: 18 }}>
                    {p.desc}
                  </AppText>
                </View>
              </View>
            ))}
          </View>
        </AppCard>
      </View>

      {/* Footer */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 14,
          paddingTop: 4,
        }}
      >
        <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/about`)}>
          <AppText size="xsm" tone="sub">
            {l('Methodology', 'Méthodologie', 'المنهجية')}
          </AppText>
        </Pressable>
        <AppText size="xsm" tone="sub">
          ·
        </AppText>
        <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/privacy`)}>
          <AppText size="xsm" tone="sub">
            {l('Privacy', 'Confidentialité', 'الخصوصية')}
          </AppText>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
