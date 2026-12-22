import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { impactLight } from '../../utils/haptics';
import { usePwaInstallStore } from '../../utils/pwaInstall';
import { AppButton } from './AppButton';
import { AppModal } from './AppModal';
import { AppText } from './AppText';

export interface PwaInstallControlProps {
  variant?: 'pill' | 'row';
}

/**
 * Mobile & Desktop PWA install button + Apple-style Add to Home Screen guide.
 * Automatically hides on native apps or once already launched as an installed standalone app.
 */
export function PwaInstallControl({ variant = 'pill' }: PwaInstallControlProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const isStandalone = usePwaInstallStore((s) => s.isStandalone);
  const isIosSafari = usePwaInstallStore((s) => s.isIosSafari);
  const promptInstall = usePwaInstallStore((s) => s.promptInstall);
  const [guideOpen, setGuideOpen] = useState(false);

  if (Platform.OS !== 'web' || isStandalone) return null;

  const handlePress = async () => {
    impactLight();
    const result = await promptInstall();
    if (result === 'ios_guide' || result === 'manual_guide') {
      setGuideOpen(true);
    }
  };

  return (
    <>
      {variant === 'row' ? (
        <Pressable
          onPress={() => void handlePress()}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 6,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: hexToRgba(c.constant, 0.16),
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="download-outline" size={18} color={c.constant} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText size="sm" weight="bold">
                {l('Install TOP1 App', 'Installer l’app TOP1', 'تثبيت تطبيق TOP1')}
              </AppText>
              <AppText size="xxsm" tone="sub">
                {l('Add to Home Screen for instant launch', 'Ajouter à l’écran d’accueil', 'أضف إلى الشاشة الرئيسية')}
              </AppText>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.subText} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => void handlePress()}
          accessibilityRole="button"
          accessibilityLabel={l('Install App', 'Installer', 'تثبيت')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: RADII.pill,
            backgroundColor: pressed ? hexToRgba(c.constant, 0.25) : hexToRgba(c.constant, 0.14),
            borderWidth: 1,
            borderColor: hexToRgba(c.constant, 0.35),
          })}
        >
          <Ionicons name="download-outline" size={13} color={c.constant} />
          <AppText size="xxsm" weight="bold" tone="constant">
            {l('Install', 'Installer', 'تثبيت')}
          </AppText>
        </Pressable>
      )}

      <AppModal
        visible={guideOpen}
        onClose={() => setGuideOpen(false)}
        title={l('Install TOP1', 'Installer TOP1', 'تثبيت TOP1')}
      >
        <View style={{ gap: 14 }}>
          <View style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: 14,
                backgroundColor: c.thirdBg,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: hexToRgba(c.constant, 0.18),
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name={isIosSafari ? 'share-outline' : 'ellipsis-vertical'}
                  size={18}
                  color={c.constant}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppText size="sm" weight="bold">
                  {isIosSafari
                    ? l('1. Tap Share in Safari', '1. Touche Partager dans Safari', '1. اضغط مشاركة في Safari')
                    : l('1. Open your browser menu', '1. Ouvre le menu du navigateur', '1. افتح قائمة المتصفح')}
                </AppText>
                <AppText size="xxsm" tone="sub">
                  {isIosSafari
                    ? l('Square icon with arrow at the bottom bar.', 'Icône carrée avec flèche en bas.', 'الأيقونة المربعة بالسهم أسفل الشاشة.')
                    : l('Tap the three dots or share button.', 'Touche les trois points ou partager.', 'اضغط على النقاط الثلاث أو مشاركة.')}
                </AppText>
              </View>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: 14,
                backgroundColor: c.thirdBg,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: hexToRgba(c.check, 0.18),
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="add-circle-outline" size={18} color={c.check} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText size="sm" weight="bold">
                  {l('2. Tap “Add to Home Screen”', '2. « Sur l’écran d’accueil »', '2. «إضافة إلى الشاشة الرئيسية»')}
                </AppText>
                <AppText size="xxsm" tone="sub">
                  {l('TOP1 launches full-screen like a native app.', 'TOP1 s’ouvre en plein écran.', 'يفتح TOP1 بملء الشاشة كتطبيق أصلي.')}
                </AppText>
              </View>
            </View>
          </View>

          <AppButton
            title={l('Got it', 'Compris', 'فهمت')}
            size="md"
            pill
            fullWidth
            onPress={() => setGuideOpen(false)}
          />
        </View>
      </AppModal>
    </>
  );
}
