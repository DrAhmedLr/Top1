import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Share, Switch, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { signOutAndRevokeSession, trpc } from '../../api/trpc';
import { getTop1ApiOrigin } from '../../api/top1Cloud';
import { DuelModal } from '../../components/social/DuelModal';
import { ProfileQrCodeModal } from '../../components/social/ProfileQrCodeModal';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  AppText,
  AvatarView,
  ScreenContainer,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutPhotosStore } from '../../stores/workoutPhotosStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { getFunnelConsent, setFunnelConsent } from '../../utils/funnelTelemetry';

export function ProfileTabScreen() {
  const { theme, setThemeById } = useTheme();
  const c = theme.colors;
  const { locale, setLocale, l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const clearSession = useAuthStore((s) => s.clearSession);
  const resetOnboardingDraft = useAuthStore((s) => s.resetOnboardingDraft);
  const resetSession = useWorkoutStore((s) => s.resetSession);
  const clearPhotos = useWorkoutPhotosStore((s) => s.clearPhotos);

  const [qrOpen, setQrOpen] = useState(false);
  const [duelOpen, setDuelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [funnelOptIn, setFunnelOptIn] = useState(Boolean(user?.analyticsConsent));
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    void getFunnelConsent().then((local) => {
      if (local || user?.analyticsConsent) setFunnelOptIn(local || Boolean(user?.analyticsConsent));
    });
  }, [user?.analyticsConsent]);

  const updateProfile = trpc.user.updateProfile.useMutation();
  const setAccountConsent = trpc.analytics.setAccountConsent.useMutation();
  const deleteAccount = trpc.auth.deleteAccount.useMutation({
    onSuccess: async () => {
      setDeleteOpen(false);
      setDeletePassword('');
      resetSession();
      clearPhotos();
      resetOnboardingDraft();
      await clearSession();
      showAlert({
        title: l('Account Deleted', 'Compte supprimé', 'تم حذف الحساب'),
        message: l(
          'Your account and records have been permanently deleted.',
          'Ton compte et tes données ont été supprimés définitivement.',
          'تم حذف حسابك وجميع بياناتك نهائياً.'
        ),
      });
    },
    onError: (err) => {
      showAlert({
        title: l('Could not delete account', 'Suppression impossible', 'تعذر حذف الحساب'),
        message: err.message,
      });
    },
  });

  const handleSignOut = async () => {
    resetSession();
    clearPhotos();
    await signOutAndRevokeSession();
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const archive = await utils.user.exportData.fetch();
      const jsonText = JSON.stringify(archive, null, 2);
      if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
        const blob = new Blob([jsonText], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `TOP1-${user?.username ?? 'athlete'}-export.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showAlert({
          title: l('Export Downloaded', 'Archive téléchargée', 'تم تنزيل البيانات'),
          message: l('Your JSON archive was saved.', 'Ton archive JSON a été enregistrée.', 'تم حفظ ملف JSON بنجاح.'),
        });
      } else {
        await Share.share({ title: 'TOP1.Fit Export', message: jsonText });
      }
    } catch (err) {
      showAlert({
        title: l('Export Failed', 'Échec de l’export', 'فشل التصدير'),
        message: err instanceof Error ? err.message : 'Error',
      });
    } finally {
      setExporting(false);
    }
  };

  const switchTheme = async (id: 'theme_dark' | 'theme_light') => {
    await setThemeById(id);
    updateUser({ themeId: id });
    updateProfile.mutate({ themeId: id });
  };

  return (
    <ScreenContainer scroll contentStyle={{ maxWidth: 640, alignSelf: 'center', width: '100%' }}>
      <StackHeader
        title={l('Profile & Settings', 'Profil & réglages', 'الملف والإعدادات')}
        onBack={() => navigation.goBack()}
      />

      {/* Minimalist Athlete Identity Card */}
      <AppCard style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <AvatarView config={user?.avatarConfig} name={user?.displayName} size={58} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText size="xl" weight="black">
            {user?.displayName ?? l('Athlete', 'Athlète', 'رياضي')}
          </AppText>
          <AppText size="xsm" tone="sub">
            @{user?.username} · {user?.overallTierLabel && user.overallTierLabel !== 'Unranked' ? user.overallTierLabel : l('Getting started', 'En cours', 'بداية')} ·{' '}
            {user?.totalWorkouts ?? 0} {l('workouts', 'séances', 'تمارين')}
          </AppText>
        </View>
      </AppCard>

      {/* Appearance (Dark / Light Only) */}
      <AppCard style={{ gap: 10 }}>
        <AppText size="sm" weight="black">
          {l('Appearance', 'Apparence', 'المظهر')}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { id: 'theme_dark' as const, label: l('Dark', 'Sombre', 'داكن'), icon: 'moon-outline' as const },
              { id: 'theme_light' as const, label: l('Light', 'Clair', 'فاتح'), icon: 'sunny-outline' as const },
            ]
          ).map((item) => {
            const active = theme.id === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => void switchTheme(item.id)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: RADII.input,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                  borderWidth: 1,
                  borderColor: active ? c.constant : 'transparent',
                }}
              >
                <Ionicons name={item.icon} size={16} color={active ? c.constant : c.subText} />
                <AppText size="sm" weight="bold" tone={active ? 'constant' : 'default'}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      {/* Language Switcher */}
      <AppCard style={{ gap: 10 }}>
        <AppText size="sm" weight="black">
          {l('Language', 'Langue', 'اللغة')}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { code: 'en' as const, label: 'English' },
              { code: 'fr' as const, label: 'Français' },
              { code: 'ar' as const, label: 'العربية' },
            ]
          ).map((item) => {
            const active = locale === item.code;
            return (
              <Pressable
                key={item.code}
                onPress={() => {
                  void setLocale(item.code);
                  updateUser({ language: item.code });
                  updateProfile.mutate({ language: item.code });
                }}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: RADII.input,
                  alignItems: 'center',
                  backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                  borderWidth: 1,
                  borderColor: active ? c.constant : 'transparent',
                }}
              >
                <AppText size="sm" weight="bold" tone={active ? 'constant' : 'default'}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      {/* Core Settings Rows */}
      <View style={{ gap: 8 }}>
        {[
          {
            icon: 'person-outline' as const,
            label: l('Profile, Units & Equipment', 'Profil, unités & matériel', 'الملف والوحدات والمعدات'),
            sub: `${user?.unitWeight ?? 'kg'} · ${user?.weeklyWorkoutGoal ?? 4}×/${l('week', 'sem.', 'أسبوع')}`,
            onPress: () => navigation.navigate('EditProfile'),
          },
          {
            icon: 'trophy-outline' as const,
            label: l('Private Friend Duels', 'Duels privés entre amis', 'تحديات الأصدقاء الخاصة'),
            sub: l('Create or join a 1-on-1 improvement duel', 'Créer ou rejoindre un duel 1v1', 'أنشئ أو انضم إلى تحدي واحد لواحد'),
            onPress: () => setDuelOpen(true),
          },
          {
            icon: 'qr-code-outline' as const,
            label: l('Shareable Athlete Card (Opt-In)', 'Carte athlète partageable', 'بطاقة الرياضي (اختياري)'),
            sub: user?.publicProfileEnabled
              ? l('Active revocable link', 'Lien actif révocable', 'رابط نشط قابل للإلغاء')
              : l('Private (off by default)', 'Privée par défaut', 'خاصة افتراضياً'),
            onPress: () => setQrOpen(true),
          },
        ].map((row) => (
          <AppCard
            key={row.label}
            onPress={row.onPress}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: c.thirdBg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={row.icon} size={18} color={c.constant} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText size="sm" weight="bold">
                {row.label}
              </AppText>
              <AppText size="xsm" tone="sub">
                {row.sub}
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.subText} />
          </AppCard>
        ))}
      </View>

      {/* Privacy & Data Ownership */}
      <AppCard style={{ gap: 12 }}>
        <AppText size="xxsm" weight="xbold" tone="constant">
          {l('PRIVACY & DATA', 'CONFIDENTIALITÉ & DONNÉES', 'الخصوصية والبيانات')}
        </AppText>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <AppText size="sm" weight="bold">
              {l('Anonymous Product Analytics', 'Mesures anonymes produit', 'إحصائيات استخدام مجهولة')}
            </AppText>
            <AppText size="xsm" tone="sub">
              {l('Off by default. Zero personal data.', 'Désactivé par défaut. Zéro donnée perso.', 'مُعطّل افتراضياً. بدون بيانات شخصية.')}
            </AppText>
          </View>
          <Switch
            value={funnelOptIn}
            onValueChange={(next) => {
              setFunnelOptIn(next);
              updateUser({ analyticsConsent: next });
              void setFunnelConsent(next).then((anonId) => {
                setAccountConsent.mutate({ analyticsConsent: next, anonId });
              });
            }}
          />
        </View>

        <AppButton
          title={l('Download My Data (JSON)', 'Télécharger mes données (JSON)', 'تنزيل بياناتي (JSON)')}
          size="sm"
          variant="secondary"
          loading={exporting}
          onPress={() => void handleExportData()}
          fullWidth
        />

        <AppButton
          title={l('Delete My Account', 'Supprimer mon compte', 'حذف حسابي')}
          size="sm"
          variant="danger"
          onPress={() => {
            setDeletePassword('');
            setDeleteOpen(true);
          }}
          fullWidth
        />

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 2 }}>
          <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/about`)}>
            <AppText size="xsm" tone="sub">
              {l('Methodology', 'Méthodologie', 'المنهجية')}
            </AppText>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/privacy`)}>
            <AppText size="xsm" tone="sub">
              {l('Privacy Policy', 'Confidentialité', 'سياسة الخصوصية')}
            </AppText>
          </Pressable>
        </View>
      </AppCard>

      <AppButton
        title={l('Sign Out', 'Se déconnecter', 'تسجيل الخروج')}
        variant="secondary"
        onPress={() =>
          showAlert({
            title: l('Sign out?', 'Se déconnecter ?', 'تسجيل الخروج؟'),
            message: l('Your data remains safely synced.', 'Tes données restent synchronisées.', 'ستبقى بياناتك محفوظة بأمان.'),
            actions: [
              { label: l('Cancel', 'Annuler', 'إلغاء'), variant: 'secondary' },
              { label: l('Sign Out', 'Déconnexion', 'خروج'), variant: 'danger', onPress: handleSignOut },
            ],
          })
        }
        fullWidth
      />

      <DuelModal visible={duelOpen} onClose={() => setDuelOpen(false)} />

      <ProfileQrCodeModal
        visible={qrOpen}
        onClose={() => setQrOpen(false)}
        username={user?.username ?? 'athlete'}
        displayName={user?.displayName ?? 'Athlete'}
        standingLabel={user?.overallTierLabel ?? 'Unranked'}
        referralCode={user?.referralCode}
      />

      <AppModal
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={l('Delete My Account', 'Supprimer mon compte', 'حذف حسابي')}
        subtitle={l('Permanent. Enter your password to confirm.', 'Définitif. Entre ton mot de passe pour confirmer.', 'إجراء نهائي. أدخل كلمة المرور للتأكيد.')}
      >
        <AppInput
          label={l('Current Password', 'Mot de passe actuel', 'كلمة المرور الحالية')}
          secureTextEntry
          value={deletePassword}
          onChangeText={setDeletePassword}
        />
        <AppButton
          title={l('Permanently Delete', 'Supprimer définitivement', 'حذف نهائي')}
          variant="danger"
          loading={deleteAccount.isPending}
          onPress={() => {
            if (!deletePassword.trim()) return;
            deleteAccount.mutate({ password: deletePassword });
          }}
          fullWidth
        />
      </AppModal>
    </ScreenContainer>
  );
}
