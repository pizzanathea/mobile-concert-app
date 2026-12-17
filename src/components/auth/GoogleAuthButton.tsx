import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';

import { getAuthErrorMessage, signInWithGoogle } from '@/services/auth';

WebBrowser.maybeCompleteAuthSession();

type GoogleAuthButtonProps = {
  onError?: (message: string) => void;
};

const firebaseBridgeUrl = process.env.EXPO_PUBLIC_FIREBASE_AUTH_BRIDGE_URL?.trim() || '';
const CLIPBOARD_TOKEN_PREFIX = 'ZFEST_FB:';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildNativeReturnUrl(): string {
  const created = Linking.createURL('auth-callback');
  if (created.startsWith('exp:///')) {
    const hostUri =
      Constants.expoConfig?.hostUri ??
      (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
        .manifest2?.extra?.expoGo?.debuggerHost;
    if (hostUri) {
      return `exp://${hostUri}/--/auth-callback`;
    }
  }
  return created;
}

export function GoogleAuthButton({ onError }: GoogleAuthButtonProps) {
  const [busy, setBusy] = useState(false);
  const [pendingClipboard, setPendingClipboard] = useState(false);

  if (!firebaseBridgeUrl) {
    return null;
  }

  async function tryCompleteFromClipboard(withRetry = false): Promise<boolean> {
    const delays = withRetry ? [250, 450, 650] : [0];
    for (const delay of delays) {
      if (delay > 0) await sleep(delay);
      try {
        const text = (await Clipboard.getStringAsync()).trim();
        if (!text.startsWith(CLIPBOARD_TOKEN_PREFIX)) continue;
        const firebaseToken = text.slice(CLIPBOARD_TOKEN_PREFIX.length).trim();
        if (!firebaseToken) continue;
        await Clipboard.setStringAsync('');
        setPendingClipboard(false);
        await signInWithGoogle(firebaseToken);
        router.replace('/(tabs)/explore');
        return true;
      } catch (error) {
        setPendingClipboard(false);
        onError?.(getAuthErrorMessage(error, 'sign in'));
        return true;
      }
    }
    return false;
  }

  async function handleFinishPending() {
    setBusy(true);
    try {
      const ok = await tryCompleteFromClipboard(false);
      if (!ok) {
        setPendingClipboard(false);
        onError?.(
          'Token Google tidak ditemukan di clipboard. Pastikan kamu sudah menekan tombol kuning "MASUK KE APLIKASI Z FEST" sebelum menutup browser.'
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePress() {
    setBusy(true);
    setPendingClipboard(false);
    let navigatingAway = false;
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const returnUrl = `${window.location.origin}/auth-callback`;
        const sep = firebaseBridgeUrl.includes('?') ? '&' : '?';
        const startUrl = `${firebaseBridgeUrl}${sep}redirect=${encodeURIComponent(returnUrl)}`;
        navigatingAway = true;
        window.location.assign(startUrl);
        return;
      }

      const returnUrl = buildNativeReturnUrl();
      const sep = firebaseBridgeUrl.includes('?') ? '&' : '?';
      const startUrl = `${firebaseBridgeUrl}${sep}redirect=${encodeURIComponent(returnUrl)}`;

      const result = await WebBrowser.openAuthSessionAsync(startUrl, returnUrl, {
        createTask: false,
      });

      if (result.type !== 'success' || !result.url) {
        const ok = await tryCompleteFromClipboard(true);
        if (!ok) {
          setPendingClipboard(true);
        }
        return;
      }

      const parsed = Linking.parse(result.url);
      const errParam = parsed.queryParams?.error;
      if (typeof errParam === 'string' && errParam.length > 0) {
        if (errParam !== 'cancelled') {
          onError?.(`Google login gagal: ${errParam}`);
        }
        return;
      }

      const firebaseToken = parsed.queryParams?.firebase_token;
      if (typeof firebaseToken === 'string' && firebaseToken.length > 0) {
        await signInWithGoogle(firebaseToken);
        router.replace('/(tabs)/explore');
        return;
      }

      const handled = await tryCompleteFromClipboard(true);
      if (!handled) {
        setPendingClipboard(true);
      }
    } catch (error) {
      onError?.(getAuthErrorMessage(error, 'sign in'));
    } finally {
      if (!navigatingAway) {
        setBusy(false);
      }
    }
  }

  return (
    <View className="mt-3">
      <View className="mb-3 flex-row items-center">
        <View className="h-px flex-1 bg-[#2A2A2A]" />
        <Text className="mx-3 text-[10px] font-bold tracking-[1.2px] text-[#71717A]">OR</Text>
        <View className="h-px flex-1 bg-[#2A2A2A]" />
      </View>

      <View className="gap-2">
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          hitSlop={8}
          onPress={() => void handlePress()}
          className="h-12 flex-row items-center justify-center rounded-md border border-[#2E2E2E] bg-[#1A1A1A] px-4 active:opacity-80">
          {busy ? (
            <ActivityIndicator color="#FBBF24" size="small" />
          ) : (
            <>
              <View className="mr-2.5 h-5 w-5 items-center justify-center rounded-full bg-white">
                <Text className="text-[12px] font-black text-[#EA4335]">G</Text>
              </View>
              <Text
                className="text-[12px] font-bold tracking-[0.8px] text-white"
                style={{ fontFamily: 'Arial' }}>
                CONTINUE WITH GOOGLE
              </Text>
            </>
          )}
        </Pressable>

        {pendingClipboard ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            hitSlop={8}
            onPress={() => void handleFinishPending()}
            className="h-11 items-center justify-center rounded-md bg-[#FBBF24] px-4 active:opacity-80">
            <Text className="text-[11px] font-extrabold tracking-[0.8px] text-[#080706]">
              TAP TO FINISH GOOGLE SIGN IN
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
