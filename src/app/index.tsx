import { Redirect, useLocalSearchParams } from 'expo-router';

import {
  GoogleAuthCallbackView,
  readWebAuthQueryParams,
} from '@/components/auth/GoogleAuthCallbackView';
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

  if (firebaseToken || errorParam) {
    return (
      <GoogleAuthCallbackView
        firebaseToken={firebaseToken}
        errorParam={errorParam}
      />
    );
  }

  return <Redirect href={isSignedIn() ? '/(tabs)/explore' : '/(auth)/login'} />;
}
