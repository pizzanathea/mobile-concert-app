import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { AuthCheckbox } from '@/components/auth/AuthCheckbox';
import { AuthFooter } from '@/components/auth/AuthFooter';
import { AuthInput, type AuthInputRef } from '@/components/auth/AuthInput';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PrimaryButton } from '@/components/auth/PrimaryButton';
import { getEmailError } from '@/components/auth/validation';
import { getAuthErrorMessage, register } from '@/services/auth';

type RegisterValues = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
};

type RegisterField = keyof RegisterValues;
type Feedback = { type: 'error' | 'success'; message: string };

function validate(values: RegisterValues) {
  const fullName = values.fullName.trim().length >= 2 ? undefined : 'Enter your full name.';
  const email = getEmailError(values.email);
  const password =
    values.password.length >= 8 ? undefined : 'Use at least 8 characters for your password.';
  const confirmPassword = !values.confirmPassword
    ? 'Confirm your password.'
    : values.password !== values.confirmPassword
      ? 'Your passwords do not match.'
      : undefined;
  const acceptedTerms = values.acceptedTerms
    ? undefined
    : 'You must accept the terms to continue.';

  return { fullName, email, password, confirmPassword, acceptedTerms };
}

export default function RegisterScreen() {
  const [values, setValues] = useState<RegisterValues>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [touched, setTouched] = useState<Partial<Record<RegisterField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const fullNameInput = useRef<AuthInputRef>(null);
  const emailInput = useRef<AuthInputRef>(null);
  const passwordInput = useRef<AuthInputRef>(null);
  const confirmPasswordInput = useRef<AuthInputRef>(null);

  const errors = validate(values);
  const isValid = Object.values(errors).every((error) => !error);
  const visibleError = (field: RegisterField) =>
    submitted || touched[field] ? errors[field] : undefined;

  const updateField = <Field extends RegisterField>(
    field: Field,
    value: RegisterValues[Field]
  ) => {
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
      await register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      router.replace('/(tabs)/explore');
    } catch (error) {
      setFeedback({ type: 'error', message: getAuthErrorMessage(error, 'create your account') });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreen title="Create Your Account">
      <View
        className="rounded-[14px] border border-[#262626] bg-[#141414] px-5 py-[25px] sm:px-8"
        style={{
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 14,
          elevation: 4,
        }}>
        <View className="gap-3">
          <AuthInput
            label="Full Name"
            value={values.fullName}
            inputRef={fullNameInput}
            onChangeText={(value) => updateField('fullName', value)}
            onBlur={() => setTouched((current) => ({ ...current, fullName: true }))}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
            onSubmitEditing={() => emailInput.current?.focus()}
            error={visibleError('fullName')}
          />

          <AuthInput
            label="Email Address"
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
            error={visibleError('email')}
          />

          <PasswordInput
            label="Password"
            value={values.password}
            inputRef={passwordInput}
            onChangeText={(value) => updateField('password', value)}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            returnKeyType="next"
            onSubmitEditing={() => confirmPasswordInput.current?.focus()}
            error={visibleError('password')}
          />

          <PasswordInput
            label="Confirm Password"
            value={values.confirmPassword}
            inputRef={confirmPasswordInput}
            onChangeText={(value) => updateField('confirmPassword', value)}
            onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={() => void onSubmit()}
            error={visibleError('confirmPassword')}
          />

          <AuthCheckbox
            checked={values.acceptedTerms}
            onPress={() => updateField('acceptedTerms', !values.acceptedTerms)}
            label="I agree to the Z FEST terms and privacy policy."
            error={visibleError('acceptedTerms')}
          />

          <PrimaryButton
            title="CREATE ACCOUNT"
            onPress={() => void onSubmit()}
            loading={isSubmitting}
          />
          <GoogleAuthButton
            onError={(message) => setFeedback({ type: 'error', message })}
          />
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
        prompt="Already have an account?"
        linkText="Sign in"
        href="/(auth)/login"
      />
    </AuthScreen>
  );
}
