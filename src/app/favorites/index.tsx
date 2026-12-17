import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, CalendarDays, Compass, Heart, MapPin, RefreshCw } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { isSignedIn } from '@/services/auth';
import {
  formatEventDate,
  formatIdr,
  getEventImage,
  type ApiEvent,
} from '@/services/events';
import { fetchFavorites, removeFavorite } from '@/services/favorites';

function getMinPrice(event: ApiEvent): number {
  const prices = (event.ticket_categories ?? [])
    .map((c) => Number(c.price))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

export default function FavoritesScreen() {
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(() => isSignedIn());

  const loadFavorites = useCallback(async (isRefresh = false) => {
    const authed = isSignedIn();
    setSignedIn(authed);
    if (!authed) {
      setEvents([]);
      setLoading(false);
      setRefreshing(false);
      setErrorMessage(null);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMessage(null);

    try {
      const data = await fetchFavorites();
      setEvents(data.events);
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Unable to reach backend server.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load favorite concerts.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFavorites(false);
    }, [loadFavorites])
  );

  async function handleRemove(eventId: number) {
    const previous = events;
    setEvents((current) => current.filter((item) => item.id !== eventId));
    try {
      await removeFavorite(eventId);
    } catch {
      setEvents(previous);
      setErrorMessage('Failed to remove favorite. Please try again.');
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-[#080706]" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View className="items-center border-b border-white/10 px-5 py-4">
        <View className="w-full max-w-[640px] flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Pressable
              accessibilityLabel="Back"
              className="mr-3 h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#141414]"
              onPress={() => router.back()}>
              <ArrowLeft color="#FFFFFF" size={16} />
            </Pressable>
            <View>
              <Text className="font-mono text-[9px] font-bold tracking-[2px] text-[#FBBF24]">
                SAVED SHOWS
              </Text>
              <Text className="text-[16px] font-black tracking-[0.4px] text-white">FAVORITES</Text>
            </View>
          </View>
          <Pressable
            accessibilityLabel="Refresh favorites"
            className="h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#141414]"
            onPress={() => void loadFavorites(true)}>
            <RefreshCw color="#FBBF24" size={15} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadFavorites(true)}
            tintColor="#FBBF24"
          />
        }
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          {!signedIn ? (
            <View className="items-center rounded-2xl border border-white/10 bg-[#121110] px-6 py-12">
              <Heart color="#FBBF24" size={28} strokeWidth={1.8} />
              <Text className="mt-4 text-[17px] font-bold text-white">Sign in to save concerts</Text>
              <Text className="mt-1.5 text-center text-[13px] leading-5 text-[#A1A1AA]">
                Your favorite concerts sync across devices once you sign in to Z FEST.
              </Text>
              <Pressable
                className="mt-5 h-11 items-center justify-center rounded-xl bg-[#FBBF24] px-6"
                onPress={() => router.replace('/(auth)/login')}>
                <Text className="text-[12px] font-black tracking-[1.2px] text-[#080706]">
                  SIGN IN
                </Text>
              </Pressable>
            </View>
          ) : loading ? (
            <View className="items-center py-16">
              <ActivityIndicator color="#FBBF24" size="large" />
            </View>
          ) : errorMessage ? (
            <View className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5">
              <Text className="text-[13px] text-[#FCA5A5]">{errorMessage}</Text>
            </View>
          ) : events.length === 0 ? (
            <View className="items-center rounded-2xl border border-white/10 bg-[#121110] px-6 py-12">
              <Heart color="#FBBF24" size={28} strokeWidth={1.8} />
              <Text className="mt-4 text-[17px] font-bold text-white">No favorites yet</Text>
              <Text className="mt-1.5 text-center text-[13px] leading-5 text-[#A1A1AA]">
                Tap the heart icon on any concert in Explore to keep it in your shortlist.
              </Text>
              <Pressable
                className="mt-5 h-11 flex-row items-center justify-center rounded-xl bg-[#FBBF24] px-5"
                onPress={() => router.replace('/(tabs)/explore')}>
                <Compass color="#080706" size={15} />
                <Text className="ml-2 text-[12px] font-black tracking-[1.2px] text-[#080706]">
                  EXPLORE CONCERTS
                </Text>
              </Pressable>
            </View>
          ) : (
            <Animated.View entering={FadeInDown.duration(320)}>
              <View className="gap-3.5">
              {events.map((event) => {
                const dateInfo = formatEventDate(event.event_date);
                const minPrice = getMinPrice(event);
                const artistLine = (event.artists ?? []).map((a) => a.name).join(', ');
                return (
                  <View
                    key={event.id}
                    className="flex-row overflow-hidden rounded-2xl border border-white/10 bg-[#141311]">
                    <Pressable
                      className="flex-1 flex-row active:opacity-85"
                      onPress={() => router.push(`/event/${event.id}`)}>
                      <Image
                        contentFit="cover"
                        source={{ uri: getEventImage(event.image) }}
                        style={{ width: 108, minHeight: 132, backgroundColor: '#1E1E1E' }}
                        transition={250}
                      />
                      <View className="flex-1 justify-between px-3.5 py-3 pr-11">
                        <View>
                          <View className="flex-row items-center">
                            <CalendarDays color="#FBBF24" size={11} />
                            <Text className="ml-1.5 font-mono text-[10px] font-bold tracking-[1px] text-[#FBBF24]">
                              {dateInfo.label}
                            </Text>
                          </View>
                          <Text
                            className="mt-1.5 text-[16px] font-black leading-[20px] text-white"
                            numberOfLines={2}>
                            {event.title}
                          </Text>
                          {artistLine ? (
                            <Text className="mt-1 text-[11px] text-[#A1A1AA]" numberOfLines={1}>
                              {artistLine}
                            </Text>
                          ) : null}
                          <View className="mt-1.5 flex-row items-center">
                            <MapPin color="#71717A" size={11} />
                            <Text className="ml-1 text-[11px] text-[#8E8E93]" numberOfLines={1}>
                              {event.location}
                            </Text>
                          </View>
                        </View>
                        <View className="mt-2.5 flex-row items-center justify-between">
                          <Text className="text-[13px] font-bold text-white">
                            {minPrice > 0 ? formatIdr(minPrice) : 'TBA'}
                          </Text>
                          <Text className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#FBBF24]">
                            {event.sales_status === 'open' ? 'ON SALE' : event.sales_status.replace('_', ' ')}
                          </Text>
                        </View>
                      </View>
                    </Pressable>

                    <Pressable
                      accessibilityLabel={`Remove ${event.title} from favorites`}
                      accessibilityRole="button"
                      hitSlop={8}
                      className="absolute right-3 top-3 p-1.5 active:opacity-70"
                      onPress={() => void handleRemove(event.id)}>
                      <Heart color="#FBBF24" fill="#FBBF24" size={18} />
                    </Pressable>
                  </View>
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
