import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  StackHeader,
  useAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';

type Props = NativeStackScreenProps<AuthStackParamList, 'NewPassword'>;

export function NewPasswordScreen({ navigation, route }: Props) {
  const { showAlert } = useAlert();
  const { l } = useLocale();
  const setPasswordResetMode = useAuthStore((s) => s.setPasswordResetMode);
  const [token, setToken] = useState(() => {
    if (route.params?.token) return route.params.token;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('token') ?? '';
    }
    return '';
  });
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.token) {
      setToken(route.params.token);
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.search.includes('token=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [route.params?.token]);

  const resetMutation = trpc.auth.resetPassword.useMutation({
    onSuccess: () => {
      // Exit reset mode BEFORE navigating so signing in within the same tab works immediately!
      setPasswordResetMode(false);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.pathname === '/new-password') {
        window.history.replaceState(null, '', '/login');
      }
      showAlert({
        title: l('Password Updated', 'Mot de passe mis à jour', 'تم تحديث كلمة المرور'),
        message: l(
          'You can now sign in with your new password.',
          'Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.',
          'يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.'
        ),
        actions: [
          {
            text: l('Go to Sign In', 'Se connecter', 'تسجيل الدخول'),
            onPress: () => navigation.navigate('SignIn'),
          },
        ],
      });
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSave = () => {
    if (!token.trim()) {
      setErrorMsg(l('Reset token is required.', 'Le jeton de réinitialisation est requis.', 'رمز إعادة التعيين مطلوب.'));
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg(
        l(
          'Password must be at least 6 characters.',
          'Le mot de passe doit contenir au moins 6 caractères.',
          'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
        )
      );
      return;
    }
    if (newPassword !== confirm) {
      setErrorMsg(l('Passwords do not match.', 'Les mots de passe ne correspondent pas.', 'كلمتا المرور غير متطابقتين.'));
      return;
    }
    setErrorMsg(null);
    resetMutation.mutate({ token: token.trim(), newPassword });
  };

  return (
    <View style={{ flex: 1 }}>
      <StackHeader
        title={l('New Password', 'Nouveau mot de passe', 'كلمة مرور جديدة')}
        onBack={() => {
          setPasswordResetMode(false);
          navigation.navigate('SignIn');
        }}
      />
      <ScreenContainer scroll safeTop={false} contentStyle={{ paddingTop: 20, maxWidth: 480, alignSelf: 'center', width: '100%' }}>
        <AppCard variant="second_outlined" style={{ gap: 14 }}>
          <AppInput
            label={l('Reset Token', 'Jeton de réinitialisation', 'رمز إعادة التعيين')}
            placeholder={l('Paste reset token', 'Collez le jeton', 'الصق الرمز')}
            value={token}
            onChangeText={setToken}
          />
          <AppInput
            label={l('New Password', 'Nouveau mot de passe', 'كلمة المرور الجديدة')}
            placeholder={l('At least 6 characters', 'Au moins 6 caractères', '6 أحرف على الأقل')}
            isPassword
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <AppInput
            label={l('Confirm Password', 'Confirmer le mot de passe', 'تأكيد كلمة المرور')}
            placeholder={l('Re-enter password', 'Ressaisir le mot de passe', 'أعد إدخال كلمة المرور')}
            isPassword
            value={confirm}
            onChangeText={setConfirm}
          />
          {errorMsg ? (
            <AppText size="sm" tone="negative">
              {errorMsg}
            </AppText>
          ) : null}
          <AppButton
            title={l('Update Password', 'Mettre à jour', 'تحديث كلمة المرور')}
            loading={resetMutation.isPending}
            onPress={handleSave}
          />
        </AppCard>
      </ScreenContainer>
    </View>
  );
}
