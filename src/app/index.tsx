import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  GoogleAuthCallbackView,
  readWebAuthQueryParams,
} from '@/components/auth/GoogleAuthCallbackView';
import { hydrateAuthToken, isAuthTokenHydrated } from '@/hooks/services/api';
import { isSignedIn } from '@/services/auth';

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default function IndexScreen() {
  const params = useLocalSearchParams<{ firebase_token?: string | string[]; error?: string | string[] }>();
  const webParams = readWebAuthQueryParams();
  const firebaseToken = firstParam(params.firebase_token).trim() || webParams.firebaseToken;
  const errorParam = firstParam(params.error).trim() || webParams.errorParam;
  const [ready, setReady] = useState(() => isAuthTokenHydrated());

  useEffect(() => {
    if (ready) return;
    let active = true;
    void hydrateAuthToken().finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [ready]);

  if (firebaseToken || errorParam) {
    return (
      <GoogleAuthCallbackView
        firebaseToken={firebaseToken}
        errorParam={errorParam}
      />
    );
  }

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-[#080706]">
        <ActivityIndicator color="#FBBF24" />
      </View>
    );
  }

  return <Redirect href={isSignedIn() ? '/(tabs)/explore' : '/(auth)/login'} />;
}
