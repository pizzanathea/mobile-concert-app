import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  ImagePlus,
  QrCode,
  RefreshCw,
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
  fetchPaymentQrDataUri,
  initiatePayment,
  syncMidtransPayment,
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
  const [selectedMethod, setSelectedMethod] = useState<'midtrans' | 'qris' | 'bank_transfer'>('midtrans');
  const [qrisQrUri, setQrisQrUri] = useState<string | null>(null);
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
        if (existingPayment.method === 'midtrans') {
          setSelectedMethod('midtrans');
          setQrisQrUri(null);
        } else if (existingPayment.method === 'qris') {
          setSelectedMethod('qris');
          fetchPaymentQrDataUri(orderId).then(setQrisQrUri).catch(() => setQrisQrUri(null));
        } else {
          setSelectedMethod('bank_transfer');
          setQrisQrUri(null);
        }
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          throw err;
        }
        setPayment(null);
        setQrisQrUri(null);
        setSelectedMethod(methodsData.midtrans?.available ? 'midtrans' : 'qris');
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

  async function handleSyncMidtrans() {
    if (!orderId) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const updated = await syncMidtransPayment(orderId);
      setPayment(updated);
      if (updated.status === 'verified') {
        const refreshedOrder = await fetchOrderDetail(orderId).catch(() => null);
        if (refreshedOrder) setOrder(refreshedOrder);
        setSuccessMessage('Pembayaran Midtrans berhasil dikonfirmasi! E-Ticket kamu sudah terbit.');
      } else if (updated.status === 'rejected') {
        setErrorMessage(`Pembayaran dibatalkan/kedaluwarsa (${updated.rejection_reason ?? 'rejected'}). Kamu bisa ulangi pembayaran.`);
      } else {
        setSuccessMessage('Pembayaran masih menunggu penyelesaian di Midtrans.');
      }
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Gagal mengecek status Midtrans.');
    } finally {
      setBusy(false);
    }
  }

  async function openMidtransSnap(url: string) {
    if (Platform.OS === 'web') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    await WebBrowser.openBrowserAsync(url);
    await handleSyncMidtrans();
  }

  async function handleInitiatePayment() {
    if (!orderId) return;
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const created = await initiatePayment(orderId, selectedMethod);
      setPayment(created);
      if (selectedMethod === 'midtrans') {
        setQrisQrUri(null);
        setSuccessMessage('Halaman pembayaran Midtrans Snap siap! Selesaikan pembayaran lalu tekan Cek Status.');
        if (created.snap_redirect_url) {
          setBusy(false);
          await openMidtransSnap(created.snap_redirect_url);
          return;
        }
      } else if (selectedMethod === 'qris') {
        const qr = await fetchPaymentQrDataUri(orderId);
        setQrisQrUri(qr);
        setSuccessMessage('QRIS generated. Scan the QR code and upload your payment proof below.');
      } else {
        setQrisQrUri(null);
        setSuccessMessage('Bank transfer initiated. Upload your transfer proof below.');
      }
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
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      const inferMimeAndExt = (rawMime?: string | null, rawName?: string | null) => {
        const lowerMime = (rawMime ?? '').toLowerCase();
        const lowerName = (rawName ?? '').toLowerCase();
        if (lowerMime.includes('png') || lowerName.endsWith('.png')) {
          return { mime: 'image/png', ext: '.png' };
        }
        if (lowerMime.includes('webp') || lowerName.endsWith('.webp')) {
          return { mime: 'image/webp', ext: '.webp' };
        }
        return { mime: 'image/jpeg', ext: '.jpg' };
      };

      if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        const { ext } = inferMimeAndExt(asset.mimeType || blob.type, asset.fileName);
        const cleanName = `proof-${Date.now()}${ext}`;
        setSelectedFile({ kind: 'blob', blob, name: cleanName });
        setSelectedFileName(asset.fileName || cleanName);
      } else {
        const { mime, ext } = inferMimeAndExt(asset.mimeType, asset.fileName || asset.uri);
        const cleanName = `proof-${Date.now()}${ext}`;
        setSelectedFile({ kind: 'uri', uri: asset.uri, name: cleanName, type: mime });
        setSelectedFileName(asset.fileName || cleanName);
      }
      setPreviewUrl(asset.uri);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to open image picker.');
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
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Network error while uploading proof. Check backend connection.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to upload proof.');
      }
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

              {!methods?.midtrans?.available &&
              (selectedMethod === 'bank_transfer' || payment?.method === 'bank_transfer') ? (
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
              ) : null}

              {!payment || payment.status === 'rejected' ? (
                <View className="gap-4 rounded-2xl border border-[#282828] bg-[#171717] p-5">
                  <Text className="text-[10px] font-bold tracking-[2px] text-[#FBBF24]">
                    CHOOSE PAYMENT METHOD
                  </Text>
                  {methods?.midtrans?.available ? (
                    <View className="flex-row items-center justify-between rounded-xl border border-[#FBBF24] bg-[#211B0D] p-4">
                      <View className="flex-row flex-1 items-center">
                        <CreditCard color="#FBBF24" size={20} />
                        <View className="ml-3 flex-1">
                          <Text className="text-[13px] font-extrabold text-[#FBBF24]">
                            MIDTRANS PAYMENT
                          </Text>
                          <Text className="mt-0.5 text-[11px] text-[#A1A1AA]">
                            QRIS, GoPay, Virtual Account (BCA/BRI/BNI/Mandiri), E-Wallet — otomatis lunas
                          </Text>
                        </View>
                      </View>
                      <View className="rounded-full bg-[#FBBF24]/20 px-2.5 py-0.5">
                        <Text className="text-[9px] font-extrabold text-[#FBBF24]">INSTAN</Text>
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row gap-3">
                      <Pressable
                        className={`flex-1 items-center rounded-xl border p-3.5 ${
                          selectedMethod === 'qris'
                            ? 'border-[#FBBF24] bg-[#211B0D]'
                            : 'border-[#303030] bg-[#121212]'
                        }`}
                        onPress={() => setSelectedMethod('qris')}>
                        <QrCode color={selectedMethod === 'qris' ? '#FBBF24' : '#A1A1AA'} size={20} />
                        <Text
                          className={`mt-2 text-[12px] font-extrabold ${
                            selectedMethod === 'qris' ? 'text-[#FBBF24]' : 'text-white'
                          }`}>
                          QRIS MANUAL
                        </Text>
                      </Pressable>
                      <Pressable
                        className={`flex-1 items-center rounded-xl border p-3.5 ${
                          selectedMethod === 'bank_transfer'
                            ? 'border-[#FBBF24] bg-[#211B0D]'
                            : 'border-[#303030] bg-[#121212]'
                        }`}
                        onPress={() => setSelectedMethod('bank_transfer')}>
                        <Building2
                          color={selectedMethod === 'bank_transfer' ? '#FBBF24' : '#A1A1AA'}
                          size={20}
                        />
                        <Text
                          className={`mt-2 text-[12px] font-extrabold ${
                            selectedMethod === 'bank_transfer' ? 'text-[#FBBF24]' : 'text-white'
                          }`}>
                          BANK TRANSFER
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  {payment?.status === 'rejected' ? (
                    <View className="flex-row items-start rounded-xl border border-[#7F1D1D] bg-[#241111] p-3">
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
                    onPress={() => void handleInitiatePayment()}>
                    {busy ? (
                      <ActivityIndicator color="#0B0B0B" />
                    ) : (
                      <Text
                        className={`text-[12px] font-extrabold tracking-[1px] ${
                          busy || countdown?.expired ? 'text-[#71717A]' : 'text-[#0B0B0B]'
                        }`}>
                        {selectedMethod === 'midtrans'
                          ? 'PAY NOW WITH MIDTRANS'
                          : selectedMethod === 'qris'
                            ? payment?.status === 'rejected'
                              ? 'GENERATE NEW QRIS'
                              : 'PAY WITH QRIS'
                            : payment?.status === 'rejected'
                              ? 'RE-INITIATE BANK TRANSFER'
                              : 'PAY WITH BANK TRANSFER'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              ) : (
                <View className="gap-4 rounded-2xl border border-[#282828] bg-[#171717] p-5">
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center">
                      {payment.status === 'verified' ? (
                        <CheckCircle2 color="#4ADE80" size={18} />
                      ) : (
                        <Clock color="#FBBF24" size={18} />
                      )}
                      <Text className="ml-2 text-[13px] font-bold text-white">
                        {payment.method.toUpperCase()} · {payment.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  {payment.method === 'qris' && payment.status !== 'verified' ? (
                    <View className="items-center rounded-2xl border border-[#262626] bg-[#121212] p-5">
                      <Text className="mb-3 text-[10px] font-bold tracking-[2px] text-[#FBBF24]">
                        SCAN QRIS TO PAY
                      </Text>
                      <View className="rounded-2xl bg-white p-3">
                        {qrisQrUri ? (
                          <Image
                            contentFit="contain"
                            source={{ uri: qrisQrUri }}
                            style={{ width: 210, height: 210 }}
                          />
                        ) : (
                          <View className="h-[210px] w-[210px] items-center justify-center">
                            <ActivityIndicator color="#0B0B0B" />
                          </View>
                        )}
                      </View>
                      <Text className="mt-3 text-center text-[11px] text-[#A1A1AA]">
                        Scan QRIS menggunakan e-wallet/m-banking, lalu upload bukti bayar di bawah untuk verifikasi admin.
                      </Text>
                    </View>
                  ) : null}

                  {payment.method === 'midtrans' && payment.status !== 'verified' ? (
                    <View className="gap-3 rounded-2xl border border-[#262626] bg-[#121212] p-4">
                      <Text className="text-[11px] font-bold tracking-[1.5px] text-[#FBBF24]">
                        MIDTRANS SNAP CHECKOUT
                      </Text>
                      <Text className="text-[12px] leading-[18px] text-[#A1A1AA]">
                        Selesaikan pembayaran di halaman Midtrans. Setelah selesai, tekan tombol Cek Status di bawah untuk menerbitkan E-Ticket secara otomatis.
                      </Text>
                      {payment.provider_reference ? (
                        <Text className="font-mono text-[11px] text-[#71717A]">
                          Ref: {payment.provider_reference}
                        </Text>
                      ) : null}
                      {payment.snap_redirect_url ? (
                        <Pressable
                          className="h-[48px] flex-row items-center justify-center rounded-xl bg-[#FBBF24]"
                          onPress={() => void openMidtransSnap(payment.snap_redirect_url!)}>
                          <ExternalLink color="#0B0B0B" size={16} />
                          <Text className="ml-2 text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
                            OPEN MIDTRANS PAYMENT PAGE
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        disabled={busy}
                        className="h-[46px] flex-row items-center justify-center rounded-xl border border-[#FBBF24]/50 bg-[#211B0D]"
                        onPress={() => void handleSyncMidtrans()}>
                        {busy ? (
                          <ActivityIndicator color="#FBBF24" />
                        ) : (
                          <>
                            <RefreshCw color="#FBBF24" size={15} />
                            <Text className="ml-2 text-[12px] font-extrabold tracking-[0.8px] text-[#FBBF24]">
                              CHECK PAYMENT STATUS
                            </Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  ) : null}

                  {payment.status !== 'verified' && payment.method !== 'midtrans' ? (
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
