import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowUpRight, CalendarDays, MapPin, QrCode, RefreshCw, Ticket } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBrandHeader } from '@/components/AppBrandHeader';
import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { formatEventDate } from '@/services/events';
import { fetchTickets, type ApiTicket } from '@/services/tickets';

export default function TicketsTabScreen() {
  const insets = useSafeAreaInsets();
  const [tickets, setTickets] = useState<ApiTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const loadTickets = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else if (!hasLoadedRef.current) setLoading(true);
    setErrorMessage(null);
    try {
      const list = await fetchTickets();
      setTickets(list);
      hasLoadedRef.current = true;
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load tickets.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTickets(false);
    }, [loadTickets])
  );

  const validCount = tickets.filter((t) => t.status === 'valid').length;

  return (
    <SafeAreaView className="flex-1 bg-[#080706]" edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom + 104, 120),
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadTickets(true)}
            tintColor="#FBBF24"
          />
        }
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <AppBrandHeader
            section="PASSES"
            rightSlot={
              <Pressable
                accessibilityLabel="Refresh tickets"
                onPress={() => void loadTickets(true)}
                className="h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#141311] active:opacity-75">
                <RefreshCw color="#FBBF24" size={14} />
              </Pressable>
            }
          />

          <View className="mb-6 flex-row items-end justify-between">
            <View>
              <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.6px] text-[#FBBF24]">
                WALLET · {validCount} ACTIVE
              </Text>
              <Text className="mt-1 text-[30px] font-black tracking-[-0.8px] text-white">
                MY PASSES
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/orders')}
              className="border-b border-white/25 pb-0.5">
              <Text className="font-mono text-[10px] font-bold uppercase tracking-[1.4px] text-[#A1A1AA]">
                ORDER HISTORY ↗
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View className="items-center rounded-xl border border-[#242424] bg-[#121212] py-14">
              <ActivityIndicator color="#FBBF24" size="large" />
              <Text className="mt-3 text-[12px] text-[#A1A1AA]">Loading your passes...</Text>
            </View>
          ) : errorMessage ? (
            <View className="rounded-xl border border-[#7F1D1D] bg-[#241111] p-5">
              <Text className="text-[13px] text-[#FCA5A5]">{errorMessage}</Text>
              <Pressable
                className="mt-4 self-start rounded-lg bg-[#FBBF24] px-4 py-2"
                onPress={() => void loadTickets()}>
                <Text className="text-[11px] font-black text-[#080706]">RETRY</Text>
              </Pressable>
            </View>
          ) : tickets.length === 0 ? (
            <View className="items-center rounded-2xl bg-[#121110] px-6 py-14">
              <Ticket color="#FBBF24" size={34} strokeWidth={1.6} />
              <Text className="mt-4 text-[17px] font-black tracking-[-0.3px] text-white">
                No active passes yet
              </Text>
              <Text className="mt-1.5 max-w-[280px] text-center text-[13px] leading-[19px] text-[#A1A1AA]">
                Your digital concert passes appear here immediately once payment settles.
              </Text>
              <View className="mt-6 flex-row gap-3">
                <Pressable
                  className="h-11 items-center justify-center rounded-xl border border-white/15 px-5 active:opacity-80"
                  onPress={() => router.push('/orders')}>
                  <Text className="text-[11px] font-bold tracking-[0.8px] text-white">MY ORDERS</Text>
                </Pressable>
                <Pressable
                  className="h-11 items-center justify-center rounded-xl bg-[#FBBF24] px-5 active:opacity-85"
                  onPress={() => router.push('/(tabs)/explore')}>
                  <Text className="text-[11px] font-black tracking-[0.8px] text-[#080706]">
                    EXPLORE SHOWS
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Animated.View entering={FadeInDown.duration(360)}>
              <View className="gap-4">
              {tickets.map((ticket) => {
                const isValid = ticket.status === 'valid';
                return (
                  <Pressable
                    key={ticket.id}
                    onPress={() => router.push(`/tickets/${ticket.id}`)}
                    className={`overflow-hidden rounded-xl border bg-[#121212] ${
                      isValid ? 'border-[#2E2A1E]' : 'border-[#242424] opacity-75'
                    }`}>
                    {/* Top Accent Rail */}
                    <View className={`h-1 w-full ${isValid ? 'bg-[#FBBF24]' : 'bg-[#3F3F46]'}`} />

                    {/* Pass Upper Body */}
                    <View className="p-5">
                      <View className="flex-row items-center justify-between">
                        <View className="border border-[#FBBF24]/45 bg-[#211B0D] px-2.5 py-1">
                          <Text className="font-mono text-[10px] font-black uppercase tracking-[1.6px] text-[#FBBF24]">
                            {ticket.category_name ?? 'CONCERT PASS'}
                          </Text>
                        </View>
                        <Text
                          className={`font-mono text-[10px] font-bold uppercase tracking-[1.5px] ${
                            isValid ? 'text-[#4ADE80]' : 'text-[#71717A]'
                          }`}>
                          {isValid ? '● READY TO SCAN' : ticket.status.toUpperCase()}
                        </Text>
                      </View>

                      <View className="mt-4 flex-row items-start justify-between gap-3">
                        <View className="flex-1">
                          <Text className="text-[19px] font-black leading-[23px] tracking-[-0.3px] text-white">
                            {ticket.event?.title ?? 'Concert Ticket'}
                          </Text>
                          {ticket.event ? (
                            <View className="mt-2.5 gap-1.5">
                              <View className="flex-row items-center">
                                <CalendarDays color="#FBBF24" size={12} />
                                <Text className="ml-2 font-mono text-[11px] font-semibold text-[#E4E4E7]">
                                  {formatEventDate(ticket.event.event_date).label}
                                </Text>
                              </View>
                              <View className="flex-row items-center">
                                <MapPin color="#71717A" size={12} />
                                <Text className="ml-2 text-[11px] text-[#A1A1AA]" numberOfLines={1}>
                                  {ticket.event.location}
                                </Text>
                              </View>
                            </View>
                          ) : null}
                        </View>

                        {/* Prominent Stadium Seat Stub Box */}
                        {ticket.seat_label ? (
                          <View className="items-center border border-[#FBBF24]/40 bg-[#080706] px-3 py-2">
                            <Text className="font-mono text-[8px] font-bold uppercase tracking-[1.8px] text-[#A1A1AA]">
                              SEAT
                            </Text>
                            <Text className="mt-0.5 font-mono text-[15px] font-black tracking-[0.5px] text-[#FBBF24]">
                              {ticket.seat_label}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {/* Perforated Tear Line with Side Ticket Notches */}
                    <View className="relative justify-center">
                      <View className="border-t border-dashed border-[#303030]" />
                      <View className="absolute -left-2.5 h-5 w-5 rounded-full border border-[#242424] bg-[#080706]" />
                      <View className="absolute -right-2.5 h-5 w-5 rounded-full border border-[#242424] bg-[#080706]" />
                    </View>

                    {/* Lower Stub Action Strip */}
                    <View className="flex-row items-center justify-between bg-[#0E0D0B] px-5 py-3.5">
                      <Text className="font-mono text-[11px] tracking-[0.5px] text-[#71717A]">
                        {ticket.code}
                      </Text>
                      <View className="flex-row items-center">
                        <QrCode color="#FBBF24" size={14} />
                        <Text className="ml-1.5 font-mono text-[10px] font-black uppercase tracking-[1.4px] text-[#FBBF24]">
                          OPEN QR PASS
                        </Text>
                        <ArrowUpRight color="#FBBF24" size={13} style={{ marginLeft: 4 }} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
              </View>
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
