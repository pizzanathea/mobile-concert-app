import { Link, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthFooter } from '@/components/auth/AuthFooter';
import { AuthInput, type AuthInputRef } from '@/components/auth/AuthInput';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PrimaryButton } from '@/components/auth/PrimaryButton';
import { getEmailError } from '@/components/auth/validation';
import { getAuthErrorMessage, signIn } from '@/services/auth';

type LoginValues = {
  email: string;
  password: string;
};

type LoginField = keyof LoginValues;
type Feedback = { type: 'error' | 'success'; message: string };

export default function LoginScreen() {
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [touched, setTouched] = useState<Partial<Record<LoginField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const emailInput = useRef<AuthInputRef>(null);
  const passwordInput = useRef<AuthInputRef>(null);

  const errors = {
    email: getEmailError(values.email),
    password: values.password ? undefined : 'Enter your password.',
  };
  const isValid = !errors.email && !errors.password;

  const updateField = (field: LoginField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFeedback(null);
  };

  const onSubmit = async () => {
    setSubmitted(true);
    if (!isValid) {
      return;
    }

    setFeedback(null);
    setIsSubmitting(true);

    try {
      await signIn({ email: values.email.trim(), password: values.password });
      router.replace('/(tabs)/explore');
    } catch (error) {
      setFeedback({ type: 'error', message: getAuthErrorMessage(error, 'sign in') });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreen title="Login to Your Account">
      <View
        className="rounded-[14px] border border-[#262626] bg-[#141414] px-5 py-[25px] sm:px-8"
        style={{
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 14,
          elevation: 4,
        }}>
        <View className="gap-2">
          <AuthInput
            label="Email"
            value={values.email}
            inputRef={emailInput}
            onChangeText={(value) => updateField('email', value)}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={() => passwordInput.current?.focus()}
            error={(touched.email || submitted) ? errors.email : undefined}
          />

          <PasswordInput
            label="Password"
            value={values.password}
            inputRef={passwordInput}
            onChangeText={(value) => updateField('password', value)}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={() => void onSubmit()}
            error={(touched.password || submitted) ? errors.password : undefined}
          />

          <PrimaryButton
            title="LOGIN"
            onPress={() => void onSubmit()}
            loading={isSubmitting}
          />
          <GoogleAuthButton
            onError={(message) => setFeedback({ type: 'error', message })}
          />
          <View className="mt-[14px] items-center">
            <Link href="/(auth)/forgot-password" asChild>
              <Pressable accessibilityRole="link" hitSlop={8}>
                <Text
                  className="text-[12px] font-medium text-[#FBBF24]"
                  style={{ fontFamily: 'Arial' }}>
                  Forgot Password?
                </Text>
              </Pressable>
            </Link>
          </View>

          {feedback ? (
            <View
              className={`mt-2 rounded-lg border px-3.5 py-2.5 ${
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
      </View>

      <AuthFooter
        prompt="Don't have an account?"
        linkText="Sign up"
        href="/(auth)/register"
      />
    </AuthScreen>
  );
}
