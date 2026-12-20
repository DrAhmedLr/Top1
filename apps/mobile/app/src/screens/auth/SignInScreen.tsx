import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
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
import { useAuthStore } from '../../stores/authStore';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

const DEMO_AUTH_ENABLED =
  (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_ENABLE_DEMO_AUTH === 'true';

export function SignInScreen({ navigation }: Props) {
  const { l } = useLocale();
  const setSession = useAuthStore((s) => s.setSession);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const signInMutation = trpc.auth.signIn.useMutation({
    onSuccess: async (data) => {
      setErrorMsg(null);
      await setSession(data);
    },
    onError: (err) => {
      setErrorMsg(err.message);
    },
  });

  const handleSubmit = () => {
    if (!identifier.trim() || !password) {
      setErrorMsg(
        l(
          'Please enter your email/username and password.',
          'Veuillez saisir votre courriel/identifiant et mot de passe.',
          'يرجى إدخال البريد الإلكتروني أو اسم المستخدم وكلمة المرور.'
        )
      );
      return;
    }
    setErrorMsg(null);
    signInMutation.mutate({ identifier: identifier.trim(), password });
  };

  return (
    <View style={{ flex: 1 }}>
      <StackHeader title={l('Sign In', 'Connexion', 'تسجيل الدخول')} onBack={() => navigation.goBack()} />
      <ScreenContainer scroll safeTop={false} contentStyle={{ paddingTop: 28, maxWidth: 480, alignSelf: 'center', width: '100%' }}>
        <View style={{ gap: 6 }}>
          <AppText size="lg" weight="black">
            {l('Welcome back', 'Bon retour', 'مرحباً بعودتك')}
          </AppText>
          <AppText size="sm" tone="sub">
            {l(
              'Sign in to continue your challenge progression and workout logs.',
              'Connecte-toi pour retrouver tes séances et ta progression.',
              'سجل دخولك لمتابعة تمارينك وتقدمك.'
            )}
          </AppText>
        </View>

        <AppCard variant="second_outlined" style={{ gap: 14 }}>
          <AppInput
            label={l('Email or Username', 'Courriel ou nom d’utilisateur', 'البريد أو اسم المستخدم')}
            placeholder="athlete@top1.fit"
            autoCapitalize="none"
            autoCorrect={false}
            leftIconName="person-outline"
            value={identifier}
            onChangeText={setIdentifier}
          />

          <AppInput
            label={l('Password', 'Mot de passe', 'كلمة المرور')}
            placeholder={l('Enter password', 'Saisir le mot de passe', 'أدخل كلمة المرور')}
            isPassword
            leftIconName="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={handleSubmit}
          />

          {errorMsg ? (
            <AppText size="sm" weight="semibold" tone="negative">
              {errorMsg}
            </AppText>
          ) : null}

          <Pressable
            onPress={() => navigation.navigate('ResetPassword')}
            style={{ alignSelf: 'flex-end' }}
          >
            <AppText size="sm" weight="bold" tone="constant">
              {l('Forgot Password?', 'Mot de passe oublié ?', 'نسيت كلمة المرور؟')}
            </AppText>
          </Pressable>

          <AppButton
            title={l('Sign In', 'Se connecter', 'تسجيل الدخول')}
            size="lg"
            loading={signInMutation.isPending}
            onPress={handleSubmit}
          />
        </AppCard>

        {DEMO_AUTH_ENABLED ? (
          <AppCard variant="third" style={{ gap: 8 }}>
            <AppText size="sm" weight="bold">
              Local Seed Account
            </AppText>
            <AppText size="xsm" tone="sub">
              Email: demo@apexlift.app • Password: demo1234
            </AppText>
            <AppButton
              title="Fill Demo Credentials"
              size="sm"
              variant="outline"
              onPress={() => {
                setIdentifier('demo@apexlift.app');
                setPassword('demo1234');
              }}
            />
          </AppCard>
        ) : null}
      </ScreenContainer>
    </View>
  );
}
