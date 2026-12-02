import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Building2, CheckCircle2, Clock, Upload, XCircle } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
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
  const [nativeUri, setNativeUri] = useState('');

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

  function handlePickWebFile() {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      setSelectedFile({ kind: 'blob', blob: file, name: file.name });
      setSelectedFileName(file.name);
      setPreviewUrl(URL.createObjectURL(file));
      setErrorMessage(null);
    };
    input.click();
  }

  async function handleUploadProof() {
    if (!orderId) return;
    let fileToUpload: ProofFileInput | null = selectedFile;
    if (Platform.OS !== 'web') {
      const trimmed = nativeUri.trim();
      if (!trimmed) {
        setErrorMessage('Enter a local image URI (e.g., file://...) to upload.');
        return;
      }
      const fileName = trimmed.split('/').pop() || 'proof.jpg';
      const mime = fileName.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      fileToUpload = { kind: 'uri', uri: trimmed, name: fileName, type: mime };
    }

    if (!fileToUpload) {
      setErrorMessage('Please choose an image proof file first.');
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await uploadPaymentProof(orderId, fileToUpload);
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
                  <Text className="font-mono text-[11px] font-bold tracking-[1.5px] text-[#FBBF24]">
                    {order.order_code}
                  </Text>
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
              </View>

              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <View className="flex-row items-center">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#FBBF24]/15">
                    <Building2 color="#FBBF24" size={18} />
                  </View>
                  <Text className="ml-3 text-[14px] font-bold text-white">BANK TRANSFER</Text>
                </View>
                {methods?.bank_transfer.available ? (
                  <View className="mt-4 gap-1.5 rounded-xl border border-[#262626] bg-[#121212] p-3.5">
                    <Text className="text-[13px] font-bold text-white">
                      {methods.bank_transfer.bank_name}
                    </Text>
                    <Text className="font-mono text-[15px] font-black text-[#FBBF24]">
                      {methods.bank_transfer.account_number}
                    </Text>
                    <Text className="text-[12px] text-[#A1A1AA]">
                      a.n. {methods.bank_transfer.account_holder}
                    </Text>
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
                    disabled={busy}
                    className="h-[50px] items-center justify-center rounded-xl bg-[#FBBF24]"
                    onPress={() => void handleInitiateBankTransfer()}>
                    <Text className="text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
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
                      {Platform.OS === 'web' ? (
                        <Pressable
                          className="h-[48px] flex-row items-center justify-center rounded-xl border border-dashed border-[#404040] bg-[#121212]"
                          onPress={handlePickWebFile}>
                          <Upload color="#FBBF24" size={16} />
                          <Text className="ml-2 text-[12px] font-bold text-white">
                            {selectedFileName ?? 'CHOOSE PROOF IMAGE (PNG / JPG)'}
                          </Text>
                        </Pressable>
                      ) : (
                        <TextInput
                          className="h-[46px] rounded-xl border border-[#383838] bg-[#121212] px-3 text-[12px] text-white"
                          onChangeText={setNativeUri}
                          placeholder="Paste image file:// URI..."
                          placeholderTextColor="#71717A"
                          value={nativeUri}
                        />
                      )}

                      {previewUrl ? (
                        <View className="overflow-hidden rounded-xl border border-[#282828] bg-[#121212] p-2">
                          <Image
                            contentFit="contain"
                            source={{ uri: previewUrl }}
                            style={{ width: '100%', height: 180 }}
                          />
                        </View>
                      ) : null}

                      <Pressable
                        disabled={busy}
                        className="h-[50px] items-center justify-center rounded-xl bg-[#FBBF24]"
                        onPress={() => void handleUploadProof()}>
                        {busy ? (
                          <ActivityIndicator color="#0B0B0B" />
                        ) : (
                          <Text className="text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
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
