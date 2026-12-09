import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowRight, CalendarDays, MapPin, QrCode, RefreshCw, Ticket } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { formatEventDate } from '@/services/events';
import { fetchTickets, type ApiTicket } from '@/services/tickets';

export default function TicketsTabScreen() {
  const insets = useSafeAreaInsets();
  const [tickets, setTickets] = useState<ApiTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadTickets = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMessage(null);
    try {
      const list = await fetchTickets();
      setTickets(list);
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

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  return (
    <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 16,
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
          <View className="mb-7 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="mr-2 h-7 w-7 items-center justify-center rounded-full bg-[#FBBF24]">
                <Text className="text-[15px] font-black text-[#0B0B0B]">Z</Text>
              </View>
              <Text className="text-[17px] font-black tracking-[1.5px] text-white">FEST</Text>
              <View className="ml-3 h-4 w-px bg-[#343434]" />
              <Text className="ml-3 text-[10px] font-bold tracking-[2px] text-[#A1A1AA]">
                E-TICKETS
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Refresh tickets"
              className="h-9 w-9 items-center justify-center rounded-full border border-[#303030] bg-[#171717]"
              onPress={() => void loadTickets()}>
              <RefreshCw color="#FBBF24" size={15} />
            </Pressable>
          </View>

          <View className="mb-6">
            <Text className="text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">YOUR PASSES</Text>
            <Text className="mt-1 text-[28px] font-black tracking-[-0.8px] text-white">
              MY TICKETS
            </Text>
          </View>

          {loading ? (
            <View className="items-center rounded-2xl border border-[#282828] bg-[#171717] py-14">
              <ActivityIndicator color="#FBBF24" size="large" />
              <Text className="mt-3 text-[12px] text-[#A1A1AA]">Loading your passes...</Text>
            </View>
          ) : errorMessage ? (
            <View className="rounded-2xl border border-[#7F1D1D] bg-[#241111] p-5">
              <Text className="text-[13px] text-[#FCA5A5]">{errorMessage}</Text>
              <Pressable
                className="mt-4 self-start rounded-xl bg-[#FBBF24] px-4 py-2"
                onPress={() => void loadTickets()}>
                <Text className="text-[11px] font-extrabold text-[#0B0B0B]">RETRY</Text>
              </Pressable>
            </View>
          ) : tickets.length === 0 ? (
            <View className="items-center rounded-2xl border border-[#282828] bg-[#171717] px-6 py-12">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-[#FBBF24]/15">
                <Ticket color="#FBBF24" size={26} />
              </View>
              <Text className="mt-4 text-[16px] font-bold text-white">No tickets issued yet</Text>
              <Text className="mt-1.5 text-center text-[12px] leading-[18px] text-[#A1A1AA]">
                Your digital passes will appear here once your payment is verified by an admin.
              </Text>
              <View className="mt-5 flex-row gap-3">
                <Pressable
                  className="rounded-xl border border-[#303030] px-4 py-2.5"
                  onPress={() => router.push('/orders')}>
                  <Text className="text-[11px] font-bold text-white">MY ORDERS</Text>
                </Pressable>
                <Pressable
                  className="rounded-xl bg-[#FBBF24] px-4 py-2.5"
                  onPress={() => router.push('/(tabs)/explore')}>
                  <Text className="text-[11px] font-extrabold text-[#0B0B0B]">EXPLORE SHOWS</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Animated.View className="gap-4" entering={FadeInDown.duration(360)}>
              {tickets.map((ticket) => {
                const isValid = ticket.status === 'valid';
                return (
                  <Pressable
                    key={ticket.id}
                    className="overflow-hidden rounded-2xl border border-[#282828] bg-[#171717]"
                    onPress={() => router.push(`/tickets/${ticket.id}`)}>
                    <View className="p-5">
                      <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2">
                          <View className="rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/15 px-3 py-1">
                            <Text className="text-[10px] font-extrabold tracking-[1.5px] text-[#FBBF24]">
                              {ticket.category_name ?? 'CONCERT PASS'}
                            </Text>
                          </View>
                          {ticket.seat_label ? (
                            <View className="rounded-full bg-[#FBBF24] px-2.5 py-1">
                              <Text className="font-mono text-[10px] font-black tracking-[1px] text-[#0B0B0B]">
                                SEAT {ticket.seat_label}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <View
                          className={`rounded-full border px-2.5 py-0.5 ${
                            isValid
                              ? 'border-[#22C55E]/40 bg-[#22C55E]/15'
                              : 'border-[#383838] bg-[#242424]'
                          }`}>
                          <Text
                            className={`text-[10px] font-bold uppercase ${
                              isValid ? 'text-[#4ADE80]' : 'text-[#A1A1AA]'
                            }`}>
                            {ticket.status}
                          </Text>
                        </View>
                      </View>

                      <Text className="mt-3 text-[19px] font-black leading-[24px] text-white">
                        {ticket.event?.title ?? 'Concert Ticket'}
                      </Text>

                      {ticket.event ? (
                        <View className="mt-3 gap-1.5">
                          <View className="flex-row items-center">
                            <CalendarDays color="#FBBF24" size={13} />
                            <Text className="ml-2 text-[12px] font-medium text-[#E4E4E7]">
                              {formatEventDate(ticket.event.event_date).label}
                            </Text>
                          </View>
                          <View className="flex-row items-center">
                            <MapPin color="#A1A1AA" size={13} />
                            <Text className="ml-2 text-[12px] text-[#A1A1AA]">
                              {ticket.event.location}
                            </Text>
                          </View>
                        </View>
                      ) : null}
                    </View>

                    <View className="flex-row items-center justify-between border-t border-dashed border-[#303030] bg-[#141414] px-5 py-3.5">
                      <Text className="font-mono text-[11px] text-[#A1A1AA]">{ticket.code}</Text>
                      <View className="flex-row items-center">
                        <QrCode color="#FBBF24" size={15} />
                        <Text className="ml-1.5 text-[11px] font-extrabold tracking-[0.8px] text-[#FBBF24]">
                          OPEN QR
                        </Text>
                        <ArrowRight color="#FBBF24" size={13} style={{ marginLeft: 4 }} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
