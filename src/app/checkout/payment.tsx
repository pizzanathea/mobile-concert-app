import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  Timer,
  XCircle,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { formatIdr } from '@/services/events';
import {
  fetchOrderDetail,
  fetchOrderPayment,
  fetchPaymentMethods,
  initiatePayment,
  uploadPaymentProof,
  type ApiOrder,
  type ApiPayment,
  type ApiPaymentMethods,
  type ProofFileInput,
} from '@/services/orders';

function formatCountdown(expiresAt: string | null, nowMs: number): { label: string; expired: boolean } | null {
  if (!expiresAt) return null;
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) return null;
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) return { label: '00:00 · EXPIRED', expired: true };
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} remaining`,
    expired: false,
  };
}

export default function PaymentScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [order, setOrder] = useState<ApiOrder | null>(null);
  const [methods, setMethods] = useState<ApiPaymentMethods | null>(null);
  const [payment, setPayment] = useState<ApiPayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<ProofFileInput | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'order' | 'account' | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  const loadData = useCallback(async () => {
    if (!orderId) {
      setErrorMessage('Order ID is missing.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [orderData, methodsData] = await Promise.all([
        fetchOrderDetail(orderId),
        fetchPaymentMethods(),
      ]);
      setOrder(orderData);
      setMethods(methodsData);
      try {
        const existingPayment = await fetchOrderPayment(orderId);
        setPayment(existingPayment);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          throw err;
        }
        setPayment(null);
      }
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load payment info.');
      }
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setNowMs(Date.now());
    if (!order || order.status !== 'pending' || !order.expires_at) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [order]);

  async function handleCopy(text: string, key: 'order' | 'account') {
    await Clipboard.setStringAsync(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
  }

  async function handleInitiateBankTransfer() {
    if (!orderId) return;
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const created = await initiatePayment(orderId, 'bank_transfer');
      setPayment(created);
      setSuccessMessage('Payment initiated. Upload your transfer proof below.');
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Failed to initiate payment.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePickImage() {
    setErrorMessage(null);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrorMessage('Gallery permission is required to choose a payment proof image.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const fileName =
        asset.fileName ||
        asset.uri.split('/').pop() ||
        `proof-${Date.now()}.jpg`;
      const mimeType =
        asset.mimeType ||
        (fileName.toLowerCase().endsWith('.png')
          ? 'image/png'
          : fileName.toLowerCase().endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg');

      if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        setSelectedFile({ kind: 'blob', blob, name: fileName });
      } else {
        setSelectedFile({ kind: 'uri', uri: asset.uri, name: fileName, type: mimeType });
      }
      setSelectedFileName(fileName);
      setPreviewUrl(asset.uri);
    } catch {
      setErrorMessage('Failed to open image picker.');
    }
  }

  async function handleUploadProof() {
    if (!orderId) return;
    if (!selectedFile) {
      setErrorMessage('Please choose an image proof file first.');
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await uploadPaymentProof(orderId, selectedFile);
      setPayment(updated);
      setSuccessMessage('Payment proof uploaded! Waiting for admin verification.');
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Failed to upload proof.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#0B0B0B]">
        <StatusBar style="light" />
        <ActivityIndicator color="#FBBF24" size="large" />
      </SafeAreaView>
    );
  }

  const countdown =
    nowMs > 0 && order?.status === 'pending' ? formatCountdown(order.expires_at, nowMs) : null;

  return (
    <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View className="items-center border-b border-[#222222] px-5 py-4">
        <View className="w-full max-w-[640px] flex-row items-center">
          <Pressable
            accessibilityLabel="Back"
            className="mr-3 h-9 w-9 items-center justify-center rounded-full border border-[#303030] bg-[#171717]"
            onPress={() => router.replace('/orders')}>
            <ArrowLeft color="#FFFFFF" size={16} />
          </Pressable>
          <View>
            <Text className="text-[9px] font-bold tracking-[2px] text-[#FBBF24]">STEP 2 OF 2</Text>
            <Text className="text-[16px] font-black tracking-[0.5px] text-white">PAYMENT</Text>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingTop: 20 }}
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          {errorMessage ? (
            <View className="mb-4 rounded-2xl border border-[#7F1D1D] bg-[#241111] p-4">
              <Text className="text-[13px] text-[#FCA5A5]">{errorMessage}</Text>
            </View>
          ) : null}

          {successMessage ? (
            <View className="mb-4 rounded-2xl border border-[#14532D] bg-[#0F2418] p-4">
              <Text className="text-[13px] text-[#86EFAC]">{successMessage}</Text>
            </View>
          ) : null}

          {order ? (
            <Animated.View className="gap-4 pb-8" entering={FadeInDown.duration(340)}>
              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <View className="flex-row items-center justify-between">
                  <Pressable
                    className="flex-row items-center"
                    onPress={() => void handleCopy(order.order_code, 'order')}>
                    <Text className="font-mono text-[11px] font-bold tracking-[1.5px] text-[#FBBF24]">
                      {order.order_code}
                    </Text>
                    {copiedKey === 'order' ? (
                      <Check color="#4ADE80" size={13} style={{ marginLeft: 6 }} />
                    ) : (
                      <Copy color="#A1A1AA" size={12} style={{ marginLeft: 6 }} />
                    )}
                  </Pressable>
                  <View className="rounded-full border border-[#383838] bg-[#242424] px-3 py-0.5">
                    <Text className="text-[10px] font-bold uppercase text-white">
                      {order.status}
                    </Text>
                  </View>
                </View>

                <Text className="mt-2 text-[26px] font-black text-white">
                  {formatIdr(order.total_amount)}
                </Text>
                <Text className="mt-1 text-[12px] text-[#A1A1AA]">
                  {order.event?.title ?? 'Concert Order'}
                </Text>

                {countdown ? (
                  <View
                    className={`mt-3.5 flex-row items-center self-start rounded-full border px-3 py-1 ${
                      countdown.expired
                        ? 'border-[#7F1D1D] bg-[#241111]'
                        : 'border-[#FBBF24]/40 bg-[#FBBF24]/10'
                    }`}>
                    <Timer color={countdown.expired ? '#FCA5A5' : '#FBBF24'} size={13} />
                    <Text
                      className={`ml-1.5 font-mono text-[11px] font-bold ${
                        countdown.expired ? 'text-[#FCA5A5]' : 'text-[#FBBF24]'
                      }`}>
                      {countdown.label}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <View className="flex-row items-center">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#FBBF24]/15">
                    <Building2 color="#FBBF24" size={18} />
                  </View>
                  <Text className="ml-3 text-[14px] font-bold text-white">BANK TRANSFER</Text>
                </View>
                {methods?.bank_transfer.available ? (
                  <View className="mt-4 flex-row items-center justify-between rounded-xl border border-[#262626] bg-[#121212] p-3.5">
                    <View className="flex-1 pr-3">
                      <Text className="text-[13px] font-bold text-white">
                        {methods.bank_transfer.bank_name}
                      </Text>
                      <Text className="mt-0.5 font-mono text-[16px] font-black text-[#FBBF24]">
                        {methods.bank_transfer.account_number}
                      </Text>
                      <Text className="mt-0.5 text-[12px] text-[#A1A1AA]">
                        a.n. {methods.bank_transfer.account_holder}
                      </Text>
                    </View>
                    <Pressable
                      className="flex-row items-center rounded-xl border border-[#383838] bg-[#1C1C1C] px-3 py-2"
                      onPress={() => void handleCopy(methods.bank_transfer.account_number, 'account')}>
                      {copiedKey === 'account' ? (
                        <>
                          <Check color="#4ADE80" size={13} />
                          <Text className="ml-1 text-[10px] font-bold text-[#4ADE80]">COPIED</Text>
                        </>
                      ) : (
                        <>
                          <Copy color="#FBBF24" size={13} />
                          <Text className="ml-1 text-[10px] font-bold text-white">COPY</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                ) : (
                  <Text className="mt-3 text-[12px] leading-[18px] text-[#A1A1AA]">
                    Bank account details are not configured in backend .env yet, but transfer initiation is enabled.
                  </Text>
                )}
              </View>

              {!payment || payment.status === 'rejected' ? (
                <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                  {payment?.status === 'rejected' ? (
                    <View className="mb-4 flex-row items-start rounded-xl border border-[#7F1D1D] bg-[#241111] p-3">
                      <XCircle color="#FCA5A5" size={16} style={{ marginTop: 1 }} />
                      <Text className="ml-2 flex-1 text-[12px] text-[#FCA5A5]">
                        Previous payment rejected: {payment.rejection_reason ?? 'No reason provided'}
                      </Text>
                    </View>
                  ) : null}
                  <Pressable
                    disabled={busy || Boolean(countdown?.expired)}
                    className={`h-[50px] items-center justify-center rounded-xl ${
                      busy || countdown?.expired ? 'bg-[#2A2A2A]' : 'bg-[#FBBF24]'
                    }`}
                    onPress={() => void handleInitiateBankTransfer()}>
                    <Text
                      className={`text-[12px] font-extrabold tracking-[1px] ${
                        busy || countdown?.expired ? 'text-[#71717A]' : 'text-[#0B0B0B]'
                      }`}>
                      {payment?.status === 'rejected'
                        ? 'RE-INITIATE BANK TRANSFER'
                        : 'PAY WITH BANK TRANSFER'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View className="gap-3 rounded-2xl border border-[#282828] bg-[#171717] p-5">
                  <View className="flex-row items-center">
                    {payment.status === 'verified' ? (
                      <CheckCircle2 color="#4ADE80" size={18} />
                    ) : (
                      <Clock color="#FBBF24" size={18} />
                    )}
                    <Text className="ml-2 text-[13px] font-bold text-white">
                      PAYMENT STATUS: {payment.status.toUpperCase()}
                    </Text>
                  </View>

                  {payment.status !== 'verified' ? (
                    <>
                      <Pressable
                        className="h-[48px] flex-row items-center justify-center rounded-xl border border-dashed border-[#404040] bg-[#121212]"
                        onPress={() => void handlePickImage()}>
                        <ImagePlus color="#FBBF24" size={16} />
                        <Text className="ml-2 text-[12px] font-bold text-white" numberOfLines={1}>
                          {selectedFileName ?? 'CHOOSE PROOF FROM GALLERY'}
                        </Text>
                      </Pressable>

                      {previewUrl ? (
                        <View className="overflow-hidden rounded-xl border border-[#282828] bg-[#121212] p-2">
                          <Image
                            contentFit="contain"
                            source={{ uri: previewUrl }}
                            style={{ width: '100%', height: 190 }}
                          />
                        </View>
                      ) : null}

                      <Pressable
                        disabled={busy || !selectedFile}
                        className={`h-[50px] items-center justify-center rounded-xl ${
                          busy || !selectedFile ? 'bg-[#2A2A2A]' : 'bg-[#FBBF24]'
                        }`}
                        onPress={() => void handleUploadProof()}>
                        {busy ? (
                          <ActivityIndicator color="#0B0B0B" />
                        ) : (
                          <Text
                            className={`text-[12px] font-extrabold tracking-[1px] ${
                              busy || !selectedFile ? 'text-[#71717A]' : 'text-[#0B0B0B]'
                            }`}>
                            UPLOAD PAYMENT PROOF
                          </Text>
                        )}
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      className="h-[50px] items-center justify-center rounded-xl bg-[#FBBF24]"
                      onPress={() => router.replace('/(tabs)/tickets')}>
                      <Text className="text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
                        VIEW MY TICKETS
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}

              <Pressable
                className="h-[48px] items-center justify-center rounded-xl border border-[#303030] bg-[#171717]"
                onPress={() => router.replace('/orders')}>
                <Text className="text-[12px] font-bold text-white">GO TO ORDER HISTORY</Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
