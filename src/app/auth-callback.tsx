import { useLocalSearchParams } from 'expo-router';

import { GoogleAuthCallbackView } from '@/components/auth/GoogleAuthCallbackView';

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ firebase_token?: string | string[]; error?: string | string[] }>();
  return (
    <GoogleAuthCallbackView
      firebaseToken={firstParam(params.firebase_token)}
      errorParam={firstParam(params.error)}
    />
  );
}
