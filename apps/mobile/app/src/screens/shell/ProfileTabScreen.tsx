import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Share, Switch, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { signOutAndRevokeSession, trpc } from '../../api/trpc';
import { getTop1ApiOrigin } from '../../api/top1Cloud';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  AppText,
  AvatarView,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutPhotosStore } from '../../stores/workoutPhotosStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { getFunnelConsent, setFunnelConsent } from '../../utils/funnelTelemetry';
import { useHapticsStore } from '../../utils/haptics';
import { useSoundscape } from '../../utils/soundscape';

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

  const { muted, toggleMute } = useSoundscape();
  const hapticsEnabled = useHapticsStore((s) => s.enabled);
  const toggleHaptics = useHapticsStore((s) => s.toggleHaptics);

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
    },
    onError: (err) => {
      showAlert({
        title: l('Error', 'Erreur', 'خطأ'),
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
        link.download = `TOP1-export.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: 'TOP1 Export', message: jsonText });
      }
    } catch (err) {
      showAlert({
        title: l('Error', 'Erreur', 'خطأ'),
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
    <ScreenContainer scroll contentStyle={{ maxWidth: 560, alignSelf: 'center', width: '100%' }}>
      <StackHeader
        title={l('Settings', 'Réglages', 'الإعدادات')}
        onBack={() => navigation.goBack()}
      />

      {/* Minimal Athlete Identity */}
      <AppCard
        onPress={() => navigation.navigate('EditProfile')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}
      >
        <AvatarView config={user?.avatarConfig} name={user?.displayName} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText size="lg" weight="black">
            {user?.displayName ?? l('Athlete', 'Athlète', 'رياضي')}
          </AppText>
          <AppText size="xsm" tone="sub" tabular>
            {user?.unitWeight ?? 'kg'} · {user?.bodyweightKg ? `${Math.round(user.bodyweightKg)} kg` : '—'} · {user?.totalWorkouts ?? 0} {l('workouts', 'séances', 'تمارين')}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.subText} />
      </AppCard>

      {/* Appearance & Language */}
      <AppCard style={{ gap: 14 }}>
        <SegmentedControl
          value={theme.id === 'theme_light' ? 'theme_light' : 'theme_dark'}
          onChange={(id) => void switchTheme(id)}
          options={[
            { label: l('Dark', 'Sombre', 'داكن'), value: 'theme_dark' },
            { label: l('Light', 'Clair', 'فاتح'), value: 'theme_light' },
          ]}
        />

        <SegmentedControl
          value={locale}
          onChange={(code) => {
            void setLocale(code);
            updateUser({ language: code });
            updateProfile.mutate({ language: code });
          }}
          options={[
            { label: 'EN', value: 'en' },
            { label: 'FR', value: 'fr' },
            { label: 'AR', value: 'ar' },
          ]}
        />
      </AppCard>

      {/* Sound & Haptics */}
      <AppCard style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={muted ? 'volume-mute-outline' : 'volume-high-outline'} size={19} color={c.constant} />
            <AppText size="sm" weight="bold">
              {l('Sound', 'Sons', 'الأصوات')}
            </AppText>
          </View>
          <Switch value={!muted} onValueChange={() => toggleMute()} />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="phone-portrait-outline" size={19} color={c.constant} />
            <AppText size="sm" weight="bold">
              {l('Haptics', 'Vibrations', 'الاهتزاز')}
            </AppText>
          </View>
          <Switch value={hapticsEnabled} onValueChange={() => toggleHaptics()} />
        </View>
      </AppCard>

      {/* Data & Privacy */}
      <AppCard style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText size="sm" weight="bold">
            {l('Anonymous Analytics', 'Mesures anonymes', 'إحصائيات مجهولة')}
          </AppText>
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
          title={l('Export Data (JSON)', 'Exporter (JSON)', 'تصدير البيانات')}
          size="sm"
          variant="secondary"
          pill
          loading={exporting}
          onPress={() => void handleExportData()}
          fullWidth
        />

        <AppButton
          title={l('Delete Account', 'Supprimer le compte', 'حذف الحساب')}
          size="sm"
          variant="danger"
          pill
          onPress={() => {
            setDeletePassword('');
            setDeleteOpen(true);
          }}
          fullWidth
        />

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 2 }}>
          <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/about`)}>
            <AppText size="xsm" tone="sub">
              {l('About', 'À propos', 'عن التطبيق')}
            </AppText>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(`${getTop1ApiOrigin()}/privacy`)}>
            <AppText size="xsm" tone="sub">
              {l('Privacy', 'Confidentialité', 'الخصوصية')}
            </AppText>
          </Pressable>
        </View>
      </AppCard>

      <AppButton
        title={l('Sign Out', 'Se déconnecter', 'تسجيل الخروج')}
        variant="secondary"
        pill
        onPress={() =>
          showAlert({
            title: l('Sign out?', 'Se déconnecter ?', 'تسجيل الخروج؟'),
            actions: [
              { label: l('Cancel', 'Annuler', 'إلغاء'), variant: 'secondary' },
              { label: l('Sign Out', 'Déconnexion', 'خروج'), variant: 'danger', onPress: handleSignOut },
            ],
          })
        }
        fullWidth
      />

      <AppModal
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={l('Delete Account', 'Supprimer le compte', 'حذف الحساب')}
      >
        <AppInput
          label={l('Password', 'Mot de passe', 'كلمة المرور')}
          secureTextEntry
          value={deletePassword}
          onChangeText={setDeletePassword}
        />
        <AppButton
          title={l('Delete', 'Supprimer', 'حذف')}
          variant="danger"
          pill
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
