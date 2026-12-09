import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, CalendarDays, MapPin, ShieldCheck, Ticket } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { isSignedIn } from '@/services/auth';
import {
  fetchEventCategories,
  fetchEventDetail,
  formatEventDate,
  formatIdr,
  type ApiEvent,
  type ApiTicketCategory,
} from '@/services/events';
import { createOrder } from '@/services/orders';

export default function CheckoutScreen() {
  const { eventId, categoryId, quantity, seats } = useLocalSearchParams<{
    eventId: string;
    categoryId: string;
    quantity: string;
    seats?: string;
  }>();

  const seatLabels = useMemo(
    () =>
      (seats ?? '')
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    [seats]
  );

  const parsedQty = Math.max(1, seatLabels.length > 0 ? seatLabels.length : (Number(quantity ?? 1) || 1));
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [category, setCategory] = useState<ApiTicketCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    if (!eventId || !categoryId) {
      setErrorMessage('Missing concert or category selection.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [detail, cats] = await Promise.all([
        fetchEventDetail(eventId),
        fetchEventCategories(eventId),
      ]);
      const list = cats.length > 0 ? cats : (detail.ticket_categories ?? []);
      const matched = list.find((item) => String(item.id) === String(categoryId)) ?? null;
      setEvent(detail);
      setCategory(matched);
      if (!matched) {
        setErrorMessage('Selected ticket category was not found.');
      }
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load checkout summary.');
      }
    } finally {
      setLoading(false);
    }
  }, [categoryId, eventId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const totalAmount = useMemo(() => {
    if (!category) return 0;
    return Number(category.price) * parsedQty;
  }, [category, parsedQty]);

  async function handleConfirmOrder() {
    if (!event || !category) return;
    if (!isSignedIn()) {
      setErrorMessage('Please sign in first before placing an order.');
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const order = await createOrder(
        event.id,
        category.id,
        parsedQty,
        seatLabels.length > 0 ? seatLabels : undefined
      );
      router.replace({
        pathname: '/checkout/payment',
        params: { orderId: String(order.id) },
      });
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to create order.');
      }
    } finally {
      setSubmitting(false);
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
            onPress={() => router.back()}>
            <ArrowLeft color="#FFFFFF" size={16} />
          </Pressable>
          <View>
            <Text className="text-[9px] font-bold tracking-[2px] text-[#FBBF24]">STEP 1 OF 2</Text>
            <Text className="text-[16px] font-black tracking-[0.5px] text-white">
              ORDER SUMMARY
            </Text>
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
              {!isSignedIn() ? (
                <Pressable
                  className="mt-3 self-start rounded-xl bg-[#FBBF24] px-4 py-2"
                  onPress={() => router.push('/(auth)/login')}>
                  <Text className="text-[11px] font-extrabold text-[#0B0B0B]">GO TO LOGIN</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {event && category ? (
            <Animated.View className="gap-4 pb-8" entering={FadeInDown.duration(340)}>
              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <Text className="text-[10px] font-bold tracking-[2px] text-[#FBBF24]">CONCERT</Text>
                <Text className="mt-1.5 text-[22px] font-black leading-[26px] text-white">
                  {event.title}
                </Text>
                <View className="mt-3 flex-row items-center">
                  <CalendarDays color="#FBBF24" size={14} />
                  <Text className="ml-2 text-[12px] font-medium text-[#E4E4E7]">
                    {formatEventDate(event.event_date).label}
                  </Text>
                </View>
                <View className="mt-1.5 flex-row items-center">
                  <MapPin color="#A1A1AA" size={14} />
                  <Text className="ml-2 text-[12px] text-[#A1A1AA]">{event.location}</Text>
                </View>
              </View>

              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <Text className="text-[10px] font-bold tracking-[2px] text-[#FBBF24]">
                  TICKET BREAKDOWN
                </Text>
                <View className="mt-3 flex-row items-center justify-between">
                  <View>
                    <Text className="text-[15px] font-bold text-white">{category.name}</Text>
                    <Text className="mt-0.5 text-[12px] text-[#A1A1AA]">
                      {formatIdr(category.price)} × {parsedQty} ticket{parsedQty > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <Text className="text-[15px] font-bold text-white">{formatIdr(totalAmount)}</Text>
                </View>
                {seatLabels.length > 0 ? (
                  <View className="mt-3 flex-row flex-wrap items-center gap-1.5 rounded-xl border border-[#FBBF24]/30 bg-[#211B0D] px-3 py-2">
                    <Text className="text-[10px] font-bold tracking-[1px] text-[#FBBF24]">SEATS:</Text>
                    {seatLabels.map((seat) => (
                      <View key={seat} className="rounded-md bg-[#FBBF24] px-2 py-0.5">
                        <Text className="font-mono text-[10px] font-black text-[#0B0B0B]">{seat}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                <View className="mt-4 flex-row items-center justify-between border-t border-dashed border-[#303030] pt-4">
                  <Text className="text-[11px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                    TOTAL PAYMENT
                  </Text>
                  <Text className="text-[22px] font-black text-[#FBBF24]">
                    {formatIdr(totalAmount)}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center rounded-2xl border border-[#282828] bg-[#171717] p-4">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#FBBF24]/15">
                  <ShieldCheck color="#FBBF24" size={18} />
                </View>
                <Text className="ml-3 flex-1 text-[12px] leading-[18px] text-[#A1A1AA]">
                  Your ticket quota will be reserved temporarily while you upload your payment proof.
                </Text>
              </View>
            </Animated.View>
          ) : null}
        </View>
      </ScrollView>

      <View className="items-center border-t border-[#222222] bg-[#0B0B0B] px-5 py-4">
        <View className="w-full max-w-[640px]">
          <Pressable
            disabled={!event || !category || submitting}
            className={`h-[52px] flex-row items-center justify-center rounded-xl ${
              event && category && !submitting ? 'bg-[#FBBF24]' : 'bg-[#242424]'
            }`}
            onPress={() => void handleConfirmOrder()}>
            {submitting ? (
              <ActivityIndicator color="#0B0B0B" />
            ) : (
              <>
                <Ticket color={event && category ? '#0B0B0B' : '#71717A'} size={18} />
                <Text
                  className={`ml-2 text-[12px] font-extrabold tracking-[1px] ${
                    event && category ? 'text-[#0B0B0B]' : 'text-[#71717A]'
                  }`}>
                  CONFIRM &amp; CREATE ORDER
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
