import React, { useMemo, useState } from 'react';
import { Linking, Platform, Share, Switch, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { trpc } from '../../api/trpc';
import { useLocale } from '../../i18n/LocaleProvider';
import { encodeQrMatrix } from '../../lib/qrEncoder';
import { useAuthStore } from '../../stores/authStore';
import { AppButton, AppModal, AppText, useAppAlert } from '../ui';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';

/**
 * Opt-in, revocable shareable athlete card backed by `/share/card/<token>`.
 * Never leaks profile details unless explicitly enabled by the user.
 */
export function ProfileQrCodeModal({
  visible,
  onClose,
  username,
  displayName,
  standingLabel,
  referralCode,
}: {
  visible: boolean;
  onClose: () => void;
  username: string;
  displayName: string;
  standingLabel: string;
  referralCode?: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const { showAlert } = useAppAlert();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const [copied, setCopied] = useState(false);

  const enabled = Boolean(user?.publicProfileEnabled && user?.publicProfileToken);
  const token = user?.publicProfileToken ?? null;
  const fields = user?.publicProfileFields ?? {
    showStanding: true,
    showCoverage: true,
    showStreak: false,
  };

  const origin =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://top1.fit';
  const shareUrl = enabled && token ? `${origin}/share/card/${token}` : '';

  const matrix = useMemo(() => (shareUrl ? encodeQrMatrix(shareUrl) : []), [shareUrl]);
  const quiet = 2;
  const cell = matrix.length > 0 ? Math.max(4, Math.floor(184 / (matrix.length + quiet * 2))) : 4;
  const svgSize = matrix.length > 0 ? (matrix.length + quiet * 2) * cell : 0;

  const updatePublic = trpc.user.updatePublicProfile.useMutation({
    onSuccess: (res) => {
      updateUser({
        publicProfileEnabled: res.enabled,
        publicProfileToken: res.token,
        publicProfileFields: res.fields,
      });
    },
    onError: (err) => {
      showAlert({
        title: l('Could not update card', 'Mise à jour impossible', 'تعذر تحديث البطاقة'),
        message: err.message,
      });
    },
  });

  const handleShare = async () => {
    if (!shareUrl) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } else {
        await Share.share({
          title: `${displayName} on TOP1%`,
          message: `My TOP1% athlete card (${standingLabel}): ${shareUrl}`,
          url: shareUrl,
        });
      }
    } catch {
      // cancelled
    }
  };

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      title={l('Shareable Athlete Card', 'Carte athlète partageable', 'بطاقة رياضي قابلة للمشاركة')}
      subtitle={l(
        'Opt-in, minimal, revocable link — off by default',
        'Lien minimal, sur choix et révocable — désactivé par défaut',
        'رابط اختياري وبسيط وقابل للإلغاء — متوقف افتراضياً'
      )}
    >
      <View style={{ gap: 12 }}>
        <View style={{ gap: 8, padding: 10, borderRadius: RADII.input, backgroundColor: c.thirdBg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText size="sm" weight="bold">
              {l('Show challenge tier', 'Afficher le palier défi', 'إظهار مستوى التحدي')}
            </AppText>
            <Switch
              value={fields.showStanding}
              onValueChange={(showStanding) =>
                updatePublic.mutate({
                  enabled,
                  fields: { ...fields, showStanding },
                })
              }
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText size="sm" weight="bold">
              {l('Show axis coverage (x/4)', 'Afficher les axes couverts (x/4)', 'إظهار المحاور المغطاة (x/4)')}
            </AppText>
            <Switch
              value={fields.showCoverage}
              onValueChange={(showCoverage) =>
                updatePublic.mutate({
                  enabled,
                  fields: { ...fields, showCoverage },
                })
              }
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText size="sm" weight="bold">
              {l('Show streak', 'Afficher la série', 'إظهار السلسلة')}
            </AppText>
            <Switch
              value={fields.showStreak}
              onValueChange={(showStreak) =>
                updatePublic.mutate({
                  enabled,
                  fields: { ...fields, showStreak },
                })
              }
            />
          </View>
        </View>

        {enabled && shareUrl ? (
          <View style={{ alignItems: 'center', gap: 10 }}>
            <View
              style={{
                padding: 12,
                borderRadius: RADII.card,
                backgroundColor: '#FFFFFF',
                borderWidth: 2,
                borderColor: hexToRgba(c.constant, 0.7),
              }}
            >
              <Svg width={svgSize} height={svgSize}>
                <Rect width={svgSize} height={svgSize} fill="#FFFFFF" />
                {matrix.map((row, r) =>
                  row.map((on, col) =>
                    on ? (
                      <Rect
                        key={`${r}-${col}`}
                        x={(col + quiet) * cell}
                        y={(r + quiet) * cell}
                        width={cell}
                        height={cell}
                        fill="#0F0A18"
                      />
                    ) : null
                  )
                )}
              </Svg>
            </View>
            <AppText size="sm" weight="bold" tone="constant">
              {displayName} (@{username || 'athlete'})
            </AppText>
            <AppText size="xxsm" tone="sub">
              {shareUrl}
            </AppText>
            <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
              <AppButton
                label={copied ? l('Copied ✓', 'Copié ✓', 'تم النسخ ✓') : l('Copy Link', 'Copier le lien', 'نسخ الرابط')}
                variant={copied ? 'check' : 'primary'}
                onPress={() => void handleShare()}
                style={{ flex: 1 }}
              />
              <AppButton
                label={l('Open', 'Ouvrir', 'فتح')}
                variant="secondary"
                onPress={() => void Linking.openURL(shareUrl)}
                style={{ flex: 0.7 }}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
              <AppButton
                label={l('Rotate Link', 'Nouveau lien', 'تدوير الرابط')}
                variant="secondary"
                size="sm"
                loading={updatePublic.isPending}
                onPress={() => updatePublic.mutate({ enabled: true, rotateToken: true, fields })}
                style={{ flex: 1 }}
              />
              <AppButton
                label={l('Revoke Card', 'Révoquer', 'إلغاء البطاقة')}
                variant="danger"
                size="sm"
                loading={updatePublic.isPending}
                onPress={() => updatePublic.mutate({ enabled: false, fields })}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: 10, alignItems: 'center' }}>
            <AppText size="xsm" tone="sub" align="center">
              {l(
                'Your athlete card is currently private. Publishing only creates a minimal revocable link — workouts, notes, body weight, and labs are never shared.',
                'Ta carte athlète est privée. La publication crée uniquement un lien minimal et révocable — séances, notes et poids ne sont jamais partagés.',
                'بطاقتك خاصة حالياً. النشر ينشئ رابطاً بسيطاً قابلاً للإلغاء فقط دون مشاركة التمارين أو الملاحظات أو الوزن.'
              )}
            </AppText>
            {referralCode ? (
              <AppText size="xsm" weight="bold" tone="sub">
                {l('Invite Code', 'Code d’invitation', 'رمز الدعوة')}: {referralCode}
              </AppText>
            ) : null}
            <AppButton
              label={l('Publish Opt-In Card', 'Publier la carte', 'نشر البطاقة')}
              loading={updatePublic.isPending}
              onPress={() => updatePublic.mutate({ enabled: true, fields })}
              fullWidth
            />
          </View>
        )}
      </View>
    </AppModal>
  );
}
