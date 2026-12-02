import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  CalendarDays,
  Compass,
  MapPin,
  Receipt,
  Sparkles,
  Ticket,
  User,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getCachedUser } from '@/services/auth';
import { fetchEvents, formatEventDate, formatIdr, getEventImage, type ApiEvent } from '@/services/events';

export default function HomeTabScreen() {
  const insets = useSafeAreaInsets();
  const user = getCachedUser();
  const [featured, setFeatured] = useState<ApiEvent | null>(null);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  const loadFeatured = useCallback(async () => {
    setLoadingFeatured(true);
    try {
      const list = await fetchEvents();
      setFeatured(list[0] ?? null);
    } catch {
      setFeatured(null);
    } finally {
      setLoadingFeatured(false);
    }
  }, []);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured]);

  const minPrice = featured?.ticket_categories?.length
    ? Math.min(...featured.ticket_categories.map((c) => Number(c.price)).filter((n) => Number.isFinite(n)))
    : 0;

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
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <View className="mb-8 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="mr-2 h-7 w-7 items-center justify-center rounded-full bg-[#FBBF24]">
                <Text className="text-[15px] font-black text-[#0B0B0B]">Z</Text>
              </View>
              <Text className="text-[17px] font-black tracking-[1.5px] text-white">FEST</Text>
              <View className="ml-3 h-4 w-px bg-[#343434]" />
              <Text className="ml-3 text-[10px] font-bold tracking-[2px] text-[#A1A1AA]">HOME</Text>
            </View>
            <Pressable
              className="flex-row items-center rounded-full border border-[#303030] bg-[#171717] px-3 py-1.5"
              onPress={() => router.push('/(tabs)/profile')}>
              <User color="#FBBF24" size={13} />
              <Text className="ml-1.5 text-[11px] font-semibold text-white">
                {user ? user.name.split(' ')[0] : 'GUEST'}
              </Text>
            </Pressable>
          </View>

          <Animated.View entering={FadeInDown.duration(380)}>
            <Text className="mb-2 text-[10px] font-bold tracking-[3px] text-[#FBBF24]">
              LIVE MUSIC PASS
            </Text>
            <Text className="text-[34px] font-black leading-[38px] tracking-[-1px] text-white">
              {user ? `READY FOR\nTHE STAGE, ${user.name.split(' ')[0].toUpperCase()}?` : 'EXPERIENCE\nTHE LIVE SOUND.'}
            </Text>
            <Text className="mt-2.5 text-[13px] leading-[20px] text-[#A1A1AA]">
              Book official concert passes, track your payments, and enter with your digital QR ticket.
            </Text>
          </Animated.View>

          <Animated.View className="mt-7" entering={FadeInDown.duration(400).delay(70)}>
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-[10px] font-bold tracking-[2px] text-[#FBBF24]">SPOTLIGHT SHOW</Text>
              <Pressable onPress={() => router.push('/(tabs)/explore')}>
                <Text className="text-[11px] font-bold text-[#A1A1AA]">SEE ALL</Text>
              </Pressable>
            </View>

            {loadingFeatured ? (
              <View className="h-[220px] items-center justify-center rounded-2xl border border-[#282828] bg-[#171717]">
                <ActivityIndicator color="#FBBF24" />
              </View>
            ) : featured ? (
              <Pressable
                className="overflow-hidden rounded-2xl border border-[#282828] bg-[#171717]"
                onPress={() => router.push(`/event/${featured.id}`)}>
                <View className="h-[220px]">
                  <Image
                    contentFit="cover"
                    source={{ uri: getEventImage(featured.image) }}
                    style={StyleSheet.absoluteFill}
                    transition={250}
                  />
                  <LinearGradient
                    colors={['rgba(11,11,11,0.1)', 'rgba(11,11,11,0.35)', '#171717']}
                    locations={[0, 0.5, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <View className="absolute left-4 top-4 flex-row items-center rounded-full border border-white/15 bg-black/60 px-3 py-1">
                    <Sparkles color="#FBBF24" size={12} />
                    <Text className="ml-1.5 text-[9px] font-bold tracking-[1.5px] text-white">
                      {featured.sales_status === 'open' ? 'ON SALE NOW' : 'UPCOMING'}
                    </Text>
                  </View>
                  <View className="absolute bottom-4 left-4 right-4">
                    <Text className="text-[22px] font-black leading-[26px] text-white">
                      {featured.title}
                    </Text>
                    <View className="mt-2 flex-row flex-wrap items-center gap-x-4 gap-y-1">
                      <View className="flex-row items-center">
                        <CalendarDays color="#FBBF24" size={13} />
                        <Text className="ml-1.5 text-[11px] font-semibold text-[#E4E4E7]">
                          {formatEventDate(featured.event_date).label}
                        </Text>
                      </View>
                      <View className="flex-row items-center">
                        <MapPin color="#FBBF24" size={13} />
                        <Text className="ml-1.5 text-[11px] text-[#A1A1AA]" numberOfLines={1}>
                          {featured.location}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
                <View className="flex-row items-center justify-between border-t border-[#262626] px-4 py-3.5">
                  <View>
                    <Text className="text-[9px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                      STARTING FROM
                    </Text>
                    <Text className="mt-0.5 text-[15px] font-black text-[#FBBF24]">
                      {minPrice > 0 ? formatIdr(minPrice) : 'View Categories'}
                    </Text>
                  </View>
                  <View className="flex-row items-center rounded-xl bg-[#FBBF24] px-3.5 py-2">
                    <Text className="text-[11px] font-extrabold tracking-[0.8px] text-[#0B0B0B]">
                      BOOK NOW
                    </Text>
                    <ArrowRight color="#0B0B0B" size={14} style={{ marginLeft: 6 }} />
                  </View>
                </View>
              </Pressable>
            ) : (
              <Pressable
                className="items-center rounded-2xl border border-[#282828] bg-[#171717] px-5 py-8"
                onPress={() => router.push('/(tabs)/explore')}>
                <Compass color="#FBBF24" size={26} />
                <Text className="mt-3 text-[15px] font-bold text-white">Browse Live Concerts</Text>
                <Text className="mt-1 text-center text-[12px] text-[#A1A1AA]">
                  Tap here to explore upcoming shows and available tickets.
                </Text>
              </Pressable>
            )}
          </Animated.View>

          <Animated.View className="mt-7" entering={FadeInDown.duration(400).delay(130)}>
            <Text className="mb-3 text-[10px] font-bold tracking-[2px] text-[#FBBF24]">
              QUICK ACCESS
            </Text>
            <View className="gap-3">
              <Pressable
                className="flex-row items-center rounded-2xl border border-[#282828] bg-[#171717] p-4"
                onPress={() => router.push('/(tabs)/explore')}>
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#FBBF24]/15">
                  <Compass color="#FBBF24" size={20} />
                </View>
                <View className="ml-3.5 flex-1">
                  <Text className="text-[14px] font-bold text-white">Explore Concerts</Text>
                  <Text className="mt-0.5 text-[12px] text-[#A1A1AA]">
                    Search shows, lineups, and ticket tiers
                  </Text>
                </View>
                <ArrowRight color="#71717A" size={16} />
              </Pressable>

              <Pressable
                className="flex-row items-center rounded-2xl border border-[#282828] bg-[#171717] p-4"
                onPress={() => router.push('/orders')}>
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#FBBF24]/15">
                  <Receipt color="#FBBF24" size={20} />
                </View>
                <View className="ml-3.5 flex-1">
                  <Text className="text-[14px] font-bold text-white">My Orders &amp; Payments</Text>
                  <Text className="mt-0.5 text-[12px] text-[#A1A1AA]">
                    Track bookings and upload transfer proofs
                  </Text>
                </View>
                <ArrowRight color="#71717A" size={16} />
              </Pressable>

              <Pressable
                className="flex-row items-center rounded-2xl border border-[#282828] bg-[#171717] p-4"
                onPress={() => router.push('/(tabs)/tickets')}>
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#FBBF24]/15">
                  <Ticket color="#FBBF24" size={20} />
                </View>
                <View className="ml-3.5 flex-1">
                  <Text className="text-[14px] font-bold text-white">My E-Tickets &amp; QR</Text>
                  <Text className="mt-0.5 text-[12px] text-[#A1A1AA]">
                    Access verified passes ready for gate scan
                  </Text>
                </View>
                <ArrowRight color="#71717A" size={16} />
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
