import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

export function ResetPasswordScreen({ navigation }: Props) {
  const { l } = useLocale();
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reqMutation = trpc.auth.requestPasswordReset.useMutation({
    onSuccess: (res) => {
      setErrorMsg(null);
      setSubmitted(true);
      setDevToken(res.devResetToken);
    },
    onError: (err) => {
      setSubmitted(false);
      setErrorMsg(err.message || 'Unable to send reset email right now.');
    },
  });

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={l('Forgot Password', 'Mot de passe oublié', 'نسيت كلمة المرور')} onBack={() => navigation.goBack()} />
      <ScreenContainer scroll safeTop={false} contentStyle={{ paddingTop: 28, maxWidth: 480, alignSelf: 'center', width: '100%' }}>
        <View style={{ gap: 6 }}>
          <AppText size="lg" weight="black">
            {l('Reset your password', 'Réinitialiser ton mot de passe', 'إعادة تعيين كلمة المرور')}
          </AppText>
          <AppText size="sm" tone="sub">
            {l(
              'Enter your account email and we will send you a password reset link.',
              'Saisis l’adresse de ton compte pour recevoir un lien de réinitialisation.',
              'أدخل بريدك الإلكتروني لإرسال رابط إعادة التعيين.'
            )}
          </AppText>
        </View>

        <AppCard variant="second_outlined" style={{ gap: 14 }}>
          <AppInput
            label={l('Account Email', 'Courriel du compte', 'البريد الإلكتروني')}
            placeholder="athlete@top1.fit"
            autoCapitalize="none"
            keyboardType="email-address"
            leftIconName="mail-outline"
            value={email}
            onChangeText={setEmail}
          />
          {errorMsg ? (
            <AppText size="sm" weight="semibold" tone="negative">
              {errorMsg}
            </AppText>
          ) : null}
          <AppButton
            title={l('Send Reset Link', 'Envoyer le lien', 'إرسال الرابط')}
            loading={reqMutation.isPending}
            onPress={() => {
              if (!email.trim()) {
                setErrorMsg(
                  l(
                    'Please enter your email address.',
                    'Veuillez saisir votre adresse courriel.',
                    'يرجى إدخال بريدك الإلكتروني.'
                  )
                );
                return;
              }
              setErrorMsg(null);
              reqMutation.mutate({ email: email.trim() });
            }}
          />
        </AppCard>

        {submitted ? (
          <AppCard variant="third" style={{ gap: 10 }}>
            <AppText size="sm" weight="bold" tone="check">
              {l('Check your email', 'Vérifie ta boîte mail', 'تحقق من بريدك الإلكتروني')}
            </AppText>
            <AppText size="sm" tone="sub">
              {devToken
                ? l(
                    'Local dev token generated! Continue directly to set a new password.',
                    'Jeton local généré ! Continue directement pour définir un nouveau mot de passe.',
                    'تم إنشاء رمز محلي! تابع مباشرة لتعيين كلمة مرور جديدة.'
                  )
                : l(
                    'If an account matches that email, we sent a password reset link and code. Check your inbox and spam folder.',
                    'Si un compte correspond à cette adresse, nous avons envoyé un lien et un code de réinitialisation. Vérifie ta boîte de réception et tes spams.',
                    'إذا كان هناك حساب مرتبط بهذا البريد فقد أرسلنا رابط ورمز إعادة التعيين. تحقق من صندوق الوارد والرسائل غير المرغوب فيها.'
                  )}
            </AppText>
            {devToken ? (
              <AppButton
                title={l('Set New Password', 'Nouveau mot de passe', 'تعيين كلمة مرور جديدة')}
                variant="primary"
                size="sm"
                onPress={() => navigation.navigate('NewPassword', { token: devToken })}
              />
            ) : (
              <AppButton
                title={l('Have a Reset Code? Enter It', 'Saisir un code de réinitialisation', 'لديك رمز؟ أدخله')}
                variant="outline"
                size="sm"
                onPress={() => navigation.navigate('NewPassword', {})}
              />
            )}
          </AppCard>
        ) : null}
      </ScreenContainer>
    </View>
  );
}
