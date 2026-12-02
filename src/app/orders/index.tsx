import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, ArrowRight, Receipt, RefreshCw } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { formatIdr } from '@/services/events';
import { fetchOrders, type ApiOrder } from '@/services/orders';

function statusBadgeStyle(status: ApiOrder['status']) {
  if (status === 'paid') return { box: 'border-[#22C55E]/40 bg-[#22C55E]/15', text: 'text-[#4ADE80]' };
  if (status === 'pending') return { box: 'border-[#FBBF24]/40 bg-[#FBBF24]/15', text: 'text-[#FBBF24]' };
  return { box: 'border-[#7F1D1D] bg-[#241111]', text: 'text-[#FCA5A5]' };
}

export default function OrdersScreen() {
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await fetchOrders();
      setOrders(list);
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load orders.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View className="items-center border-b border-[#222222] px-5 py-4">
        <View className="w-full max-w-[640px] flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Pressable
              accessibilityLabel="Back"
              className="mr-3 h-9 w-9 items-center justify-center rounded-full border border-[#303030] bg-[#171717]"
              onPress={() => router.back()}>
              <ArrowLeft color="#FFFFFF" size={16} />
            </Pressable>
            <View>
              <Text className="text-[9px] font-bold tracking-[2px] text-[#FBBF24]">HISTORY</Text>
              <Text className="text-[16px] font-black tracking-[0.5px] text-white">MY ORDERS</Text>
            </View>
          </View>
          <Pressable
            accessibilityLabel="Refresh orders"
            className="h-9 w-9 items-center justify-center rounded-full border border-[#303030] bg-[#171717]"
            onPress={() => void loadOrders()}>
            <RefreshCw color="#FBBF24" size={15} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingTop: 20 }}
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          {loading ? (
            <View className="items-center py-14">
              <ActivityIndicator color="#FBBF24" size="large" />
            </View>
          ) : errorMessage ? (
            <View className="rounded-2xl border border-[#7F1D1D] bg-[#241111] p-5">
              <Text className="text-[13px] text-[#FCA5A5]">{errorMessage}</Text>
            </View>
          ) : orders.length === 0 ? (
            <View className="items-center rounded-2xl border border-[#282828] bg-[#171717] px-5 py-12">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-[#FBBF24]/15">
                <Receipt color="#FBBF24" size={26} />
              </View>
              <Text className="mt-4 text-[16px] font-bold text-white">No orders yet</Text>
              <Text className="mt-1 text-center text-[12px] text-[#A1A1AA]">
                Explore concerts and book your first pass.
              </Text>
              <Pressable
                className="mt-5 rounded-xl bg-[#FBBF24] px-5 py-2.5"
                onPress={() => router.replace('/(tabs)/explore')}>
                <Text className="text-[12px] font-extrabold text-[#0B0B0B]">EXPLORE CONCERTS</Text>
              </Pressable>
            </View>
          ) : (
            <Animated.View className="gap-3.5 pb-8" entering={FadeInDown.duration(340)}>
              {orders.map((order) => {
                const badge = statusBadgeStyle(order.status);
                return (
                  <View
                    key={order.id}
                    className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                    <View className="flex-row items-center justify-between">
                      <Text className="font-mono text-[11px] font-bold tracking-[1.2px] text-[#FBBF24]">
                        {order.order_code}
                      </Text>
                      <View className={`rounded-full border px-2.5 py-0.5 ${badge.box}`}>
                        <Text className={`text-[10px] font-bold uppercase ${badge.text}`}>
                          {order.status}
                        </Text>
                      </View>
                    </View>
                    <Text className="mt-2.5 text-[18px] font-black text-white">
                      {order.event?.title ?? 'Concert Order'}
                    </Text>
                    <Text className="mt-1 text-[12px] text-[#A1A1AA]">
                      {order.items
                        .map((i) => `${i.category_name ?? 'Ticket'} × ${i.quantity}`)
                        .join(' · ')}
                    </Text>
                    <View className="mt-3.5 flex-row items-center justify-between border-t border-[#262626] pt-3.5">
                      <Text className="text-[15px] font-black text-white">
                        {formatIdr(order.total_amount)}
                      </Text>
                      {order.status === 'pending' ? (
                        <Pressable
                          className="flex-row items-center rounded-xl bg-[#FBBF24] px-4 py-2"
                          onPress={() =>
                            router.push({
                              pathname: '/checkout/payment',
                              params: { orderId: String(order.id) },
                            })
                          }>
                          <Text className="text-[11px] font-extrabold text-[#0B0B0B]">
                            PAY / UPLOAD PROOF
                          </Text>
                          <ArrowRight color="#0B0B0B" size={13} style={{ marginLeft: 4 }} />
                        </Pressable>
                      ) : order.status === 'paid' ? (
                        <Pressable
                          className="flex-row items-center rounded-xl bg-[#FBBF24] px-4 py-2"
                          onPress={() => router.push('/(tabs)/tickets')}>
                          <Text className="text-[11px] font-extrabold text-[#0B0B0B]">
                            VIEW TICKETS
                          </Text>
                          <ArrowRight color="#0B0B0B" size={13} style={{ marginLeft: 4 }} />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
