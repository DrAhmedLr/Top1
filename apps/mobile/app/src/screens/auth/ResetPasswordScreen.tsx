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
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

export function ResetPasswordScreen({ navigation }: Props) {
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
      <StackHeader title="Forgot Password" onBack={() => navigation.goBack()} />
      <ScreenContainer scroll safeTop={false} contentStyle={{ paddingTop: 28, maxWidth: 480, alignSelf: 'center', width: '100%' }}>
        <View style={{ gap: 6 }}>
          <AppText size="lg" weight="black">
            Reset your password
          </AppText>
          <AppText size="sm" tone="sub">
            Enter your account email and we will send you a password reset link.
          </AppText>
        </View>

        <AppCard variant="second_outlined" style={{ gap: 14 }}>
          <AppInput
            label="Account Email"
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
            title="Send Reset Link"
            loading={reqMutation.isPending}
            onPress={() => {
              if (!email.trim()) {
                setErrorMsg('Please enter your email address.');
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
              Check your email
            </AppText>
            <AppText size="sm" tone="sub">
              {devToken
                ? 'Local dev token generated! Continue directly to set a new password.'
                : 'If an account matches that email, we sent a password reset link and code. Check your inbox and spam folder.'}
            </AppText>
            {devToken ? (
              <AppButton
                title="Set New Password"
                variant="primary"
                size="sm"
                onPress={() => navigation.navigate('NewPassword', { token: devToken })}
              />
            ) : (
              <AppButton
                title="Have a Reset Code? Enter It"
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
