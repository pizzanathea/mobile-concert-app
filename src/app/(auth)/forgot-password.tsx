import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthFooter } from '@/components/auth/AuthFooter';
import { AuthInput, type AuthInputRef } from '@/components/auth/AuthInput';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PrimaryButton } from '@/components/auth/PrimaryButton';
import { getEmailError } from '@/components/auth/validation';
import {
  confirmPasswordReset,
  getAuthErrorMessage,
  requestPasswordReset,
} from '@/services/auth';

type Feedback = { type: 'error' | 'success'; message: string };

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const emailInput = useRef<AuthInputRef>(null);

  const emailError = getEmailError(email);
  const isEmailValid = !emailError;

  const onRequestCode = async () => {
    setSubmitted(true);
    if (!isEmailValid) return;

    setFeedback(null);
    setIsSubmitting(true);
    try {
      const res = await requestPasswordReset({ email: email.trim() });
      setDevCode(res.dev_reset_code ?? null);
      setStep('confirm');
      setFeedback({
        type: 'success',
        message: res.dev_reset_code
          ? 'Reset code generated! Enter the 6-digit code below along with your new password.'
          : 'If an account exists for this email, a 6-digit reset code has been issued.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: getAuthErrorMessage(error, 'send reset instructions'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onConfirmReset = async () => {
    setFeedback(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setFeedback({ type: 'error', message: 'Enter the 6-digit reset code.' });
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({ type: 'error', message: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', message: 'Password confirmation does not match.' });
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmPasswordReset({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      setStep('done');
      setDevCode(null);
      setFeedback({
        type: 'success',
        message: 'Your password has been reset. You can now sign in with your new password.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: getAuthErrorMessage(error, 'send reset instructions'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Reset Your Password"
      description={
        step === 'request'
          ? 'Enter the email address associated with your Z FEST account.'
          : step === 'confirm'
            ? `Enter the 6-digit code for ${email.trim()} and choose a new password.`
            : 'All set! Sign in using your new password.'
      }>
      <View
        className="rounded-[14px] border border-[#262626] bg-[#141414] px-5 py-[25px] sm:px-8"
        style={{
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 14,
          elevation: 4,
        }}>
        {step === 'request' ? (
          <View className="gap-2">
            <AuthInput
              label="Email Address"
              value={email}
              inputRef={emailInput}
              onChangeText={(value) => {
                setEmail(value);
                setFeedback(null);
              }}
              onBlur={() => setTouched(true)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              returnKeyType="done"
              onSubmitEditing={() => void onRequestCode()}
              error={touched || submitted ? emailError : undefined}
            />

            <PrimaryButton
              title="SEND RESET CODE"
              onPress={() => void onRequestCode()}
              loading={isSubmitting}
            />
          </View>
        ) : step === 'confirm' ? (
          <View className="gap-2">
            {devCode ? (
              <Pressable
                onPress={() => setCode(devCode)}
                className="mb-1 rounded-lg border border-[#FBBF24]/50 bg-[#241D0C] px-3.5 py-2.5">
                <Text className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
                  DEV RESET CODE (TAP TO FILL)
                </Text>
                <Text className="mt-0.5 font-mono text-[20px] font-black tracking-[5px] text-white">
                  {devCode}
                </Text>
              </Pressable>
            ) : null}

            <AuthInput
              label="6-Digit Code"
              value={code}
              onChangeText={(value) => {
                setCode(value.replace(/[^0-9]/g, '').slice(0, 6));
                setFeedback(null);
              }}
              keyboardType="number-pad"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <PasswordInput
              label="New Password"
              value={newPassword}
              onChangeText={(value) => {
                setNewPassword(value);
                setFeedback(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <PasswordInput
              label="Confirm Password"
              value={confirmPassword}
              onChangeText={(value) => {
                setConfirmPassword(value);
                setFeedback(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <PrimaryButton
              title="RESET PASSWORD"
              onPress={() => void onConfirmReset()}
              loading={isSubmitting}
            />

            <Pressable
              onPress={() => {
                setStep('request');
                setCode('');
                setDevCode(null);
                setFeedback(null);
              }}
              className="mt-1 items-center py-1.5">
              <Text className="text-[12px] font-semibold text-[#A1A1AA]">
                Use a different email
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-3">
            <PrimaryButton
              title="GO TO SIGN IN"
              onPress={() => router.replace('/(auth)/login')}
            />
          </View>
        )}

        {feedback ? (
          <View
            className={`mt-4 rounded-lg border px-3.5 py-2.5 ${
              feedback.type === 'error'
                ? 'border-[#7F1D1D] bg-[#241111]'
                : 'border-[#14532D] bg-[#0F2418]'
            }`}>
            <Text
              className={`text-center text-xs leading-[18px] ${
                feedback.type === 'error' ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'
              }`}
              accessibilityLiveRegion="polite">
              {feedback.message}
            </Text>
          </View>
        ) : null}
      </View>

      <AuthFooter prompt="Remembered your password?" linkText="Sign in" href="/(auth)/login" />
      <AuthFooter prompt="New to Z FEST?" linkText="Create an account" href="/(auth)/register" />
    </AuthScreen>
  );
}
