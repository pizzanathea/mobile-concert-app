import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getAuthErrorMessage, signInWithGoogle, type AuthUser } from '@/services/auth';

type GoogleAuthCallbackViewProps = {
  firebaseToken?: string | null;
  errorParam?: string | null;
};

const inFlightSignIns = new Map<string, Promise<AuthUser>>();

function runSignInOnce(token: string): Promise<AuthUser> {
  const existing = inFlightSignIns.get(token);
  if (existing) return existing;

  const request = signInWithGoogle(token).finally(() => {
    inFlightSignIns.delete(token);
  });
  inFlightSignIns.set(token, request);
  return request;
}

export function readWebAuthQueryParams(): { firebaseToken: string; errorParam: string } {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { firebaseToken: '', errorParam: '' };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    firebaseToken: (params.get('firebase_token') || '').trim(),
    errorParam: (params.get('error') || '').trim(),
  };
}

export function GoogleAuthCallbackView({
  firebaseToken,
  errorParam,
}: GoogleAuthCallbackViewProps) {
  const [resolved] = useState(() => {
    const webParams = readWebAuthQueryParams();
    return {
      token: (firebaseToken || '').trim() || webParams.firebaseToken,
      error: (errorParam || '').trim() || webParams.errorParam,
    };
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState(null, '', window.location.pathname || '/auth-callback');
    }

    if (resolved.error) {
      if (resolved.error === 'cancelled') {
        router.replace('/(auth)/login');
        return () => {
          active = false;
        };
      }
      setErrorMessage(`Google sign-in failed: ${resolved.error}`);
      return () => {
        active = false;
      };
    }

    if (!resolved.token) {
      setErrorMessage('Google sign-in session was not received. Please try signing in again.');
      return () => {
        active = false;
      };
    }

    void runSignInOnce(resolved.token)
      .then(() => {
        if (!active) return;
        router.replace('/(tabs)/explore');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setErrorMessage(getAuthErrorMessage(error, 'sign in'));
      });

    return () => {
      active = false;
    };
  }, [resolved.error, resolved.token]);

  return (
    <SafeAreaView className="flex-1 bg-[#080706]">
      <StatusBar style="light" />
      <View className="flex-1 items-center justify-center px-6">
        <View className="w-full max-w-[380px] rounded-xl border border-[#242424] bg-[#121212] p-6">
          <Text className="text-center font-mono text-[10px] font-bold uppercase tracking-[2.5px] text-[#FBBF24]">
            Z FEST AUTH
          </Text>

          {errorMessage ? (
            <View className="mt-4 items-center">
              <Text className="text-center text-[18px] font-extrabold tracking-[-0.3px] text-white">
                Google Sign-In Failed
              </Text>
              <View className="mt-3 w-full rounded-lg border border-[#7F1D1D] bg-[#241111] px-3.5 py-3">
                <Text className="text-center text-[12px] leading-[18px] text-[#FCA5A5]">
                  {errorMessage}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace('/(auth)/login')}
                className="mt-5 h-12 w-full items-center justify-center rounded-lg bg-[#FBBF24] active:opacity-85">
                <Text className="text-[12px] font-extrabold tracking-[1.2px] text-[#080706]">
                  BACK TO SIGN IN
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="mt-4 items-center">
              <ActivityIndicator color="#FBBF24" size="large" />
              <Text className="mt-4 text-center text-[18px] font-extrabold tracking-[-0.3px] text-white">
                Signing You In...
              </Text>
              <Text className="mt-1.5 text-center text-[12px] leading-[18px] text-[#A1A1AA]">
                Verifying your Google account with Z FEST.
              </Text>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
