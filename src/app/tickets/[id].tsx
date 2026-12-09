import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, CalendarDays, Check, Copy, MapPin, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { formatEventDate } from '@/services/events';
import { fetchTicketDetail, fetchTicketQrDataUri, type ApiTicket } from '@/services/tickets';

export default function TicketDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ticket, setTicket] = useState<ApiTicket | null>(null);
  const [qrUri, setQrUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCopyCode(code: string) {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const loadTicket = useCallback(async () => {
    if (!id) {
      setErrorMessage('Ticket ID is missing.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [detail, qr] = await Promise.all([
        fetchTicketDetail(id),
        fetchTicketQrDataUri(id),
      ]);
      setTicket(detail);
      setQrUri(qr);
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load ticket.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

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
            <Text className="text-[9px] font-bold tracking-[2px] text-[#FBBF24]">DIGITAL ENTRY</Text>
            <Text className="text-[16px] font-black tracking-[0.5px] text-white">TICKET PASS</Text>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[420px]">
          {loading ? (
            <View className="items-center py-14">
              <ActivityIndicator color="#FBBF24" size="large" />
            </View>
          ) : errorMessage || !ticket ? (
            <View className="rounded-2xl border border-[#7F1D1D] bg-[#241111] p-5">
              <Text className="text-[13px] text-[#FCA5A5]">
                {errorMessage ?? 'Ticket not found.'}
              </Text>
            </View>
          ) : (
            <Animated.View
              className="overflow-hidden rounded-3xl border border-[#2C2C2C] bg-[#171717]"
              entering={FadeInDown.duration(360)}>
              <View className="items-center bg-[#1C1C1C] px-6 pb-6 pt-7">
                <View className="flex-row items-center gap-2">
                  <View className="rounded-full border border-[#FBBF24]/50 bg-[#FBBF24]/15 px-3.5 py-1">
                    <Text className="text-[10px] font-extrabold tracking-[2px] text-[#FBBF24]">
                      {ticket.category_name ?? 'CONCERT PASS'}
                    </Text>
                  </View>
                  {ticket.seat_label ? (
                    <View className="rounded-full bg-[#FBBF24] px-3 py-1">
                      <Text className="font-mono text-[10px] font-black tracking-[1.5px] text-[#0B0B0B]">
                        SEAT {ticket.seat_label}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text className="mt-3 text-center text-[24px] font-black leading-[28px] text-white">
                  {ticket.event?.title ?? 'Concert Ticket'}
                </Text>

                {ticket.event ? (
                  <View className="mt-3.5 items-center gap-1.5">
                    <View className="flex-row items-center">
                      <CalendarDays color="#FBBF24" size={14} />
                      <Text className="ml-1.5 text-[12px] font-semibold text-[#E4E4E7]">
                        {formatEventDate(ticket.event.event_date).label}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <MapPin color="#A1A1AA" size={14} />
                      <Text className="ml-1.5 text-[12px] text-[#A1A1AA]">
                        {ticket.event.location}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>

              <View className="relative items-center border-y border-dashed border-[#363636] bg-[#171717] px-6 py-7">
                <View className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[#0B0B0B]" />
                <View className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-[#0B0B0B]" />
                <View className="rounded-2xl bg-white p-4 shadow-lg">
                  {qrUri ? (
                    <Image
                      contentFit="contain"
                      source={{ uri: qrUri }}
                      style={{ width: 220, height: 220 }}
                    />
                  ) : (
                    <View className="h-[220px] w-[220px] items-center justify-center">
                      <Text className="text-[12px] text-[#71717A]">QR unavailable</Text>
                    </View>
                  )}
                </View>
                <Pressable
                  className="mt-4 flex-row items-center rounded-full border border-[#303030] bg-[#121212] px-3.5 py-1.5"
                  onPress={() => void handleCopyCode(ticket.code)}>
                  <Text className="font-mono text-[12px] font-bold tracking-[1px] text-white">
                    {ticket.code}
                  </Text>
                  {copied ? (
                    <Check color="#4ADE80" size={14} style={{ marginLeft: 8 }} />
                  ) : (
                    <Copy color="#FBBF24" size={13} style={{ marginLeft: 8 }} />
                  )}
                </Pressable>
              </View>

              <View className="flex-row items-center justify-between bg-[#141414] px-6 py-4">
                <View className="flex-row items-center">
                  <ShieldCheck color="#4ADE80" size={15} />
                  <Text className="ml-1.5 text-[11px] font-bold uppercase text-[#4ADE80]">
                    {ticket.status}
                  </Text>
                </View>
                <Text className="font-mono text-[11px] text-[#A1A1AA]">
                  {ticket.order_code ?? '-'}
                </Text>
              </View>
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
