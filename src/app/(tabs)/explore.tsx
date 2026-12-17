import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  Compass,
  Heart,
  MapPin,
  Music2,
  Search,
  Ticket,
  X,
} from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { isSignedIn } from '@/services/auth';
import {
  fetchEvents,
  formatEventDate,
  formatIdr,
  getArtistPhoto,
  getEventImage,
  type ApiArtist,
  type ApiEvent,
} from '@/services/events';
import { addFavorite, fetchFavorites, removeFavorite } from '@/services/favorites';

type SortMode = 'soonest' | 'price';

type Concert = {
  id: string;
  title: string;
  artists: ApiArtist[];
  artistLine: string;
  genres: string[];
  date: string;
  rawDateMs: number;
  day: string;
  month: string;
  venue: string;
  city: string | null;
  price: number;
  image: string;
  salesStatus: ApiEvent['sales_status'];
  tag?: string;
  description: string;
};

function mapApiEvent(item: ApiEvent): Concert {
  const { label, day, month } = formatEventDate(item.event_date);
  const prices = (item.ticket_categories ?? [])
    .map((c) => Number(c.price))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const artists = item.artists ?? [];
  const artistLine = artists.map((a) => a.name).join(', ');
  const genres = Array.from(
    new Set(
      artists
        .map((a) => a.genre?.split(/[\/·,]/)[0]?.trim() || '')
        .filter(Boolean)
    )
  );
  const locParts = item.location.split(',').map((s) => s.trim()).filter(Boolean);
  const city = locParts.length > 1 ? locParts[locParts.length - 1] : null;
  const parsedMs = new Date(item.event_date).getTime();

  return {
    id: String(item.id),
    title: item.title,
    artists,
    artistLine: artistLine || 'Live Concert',
    genres,
    date: label,
    rawDateMs: Number.isNaN(parsedMs) ? Number.MAX_SAFE_INTEGER : parsedMs,
    day,
    month,
    venue: item.location,
    city,
    price: minPrice,
    image: getEventImage(item.image),
    salesStatus: item.sales_status,
    ...(item.sales_status === 'open' ? { tag: 'ON SALE' } : {}),
    description: item.description,
  };
}

const formatPrice = (price: number) => (price > 0 ? formatIdr(price) : 'TBA');

function hapticSelection() {
  if (Platform.OS !== 'web') {
    void Haptics.selectionAsync();
  }
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [soundFilter, setSoundFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('ALL DATES');
  const [sortMode, setSortMode] = useState<SortMode>('soonest');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selectedConcert, setSelectedConcert] = useState<Concert | null>(null);
  const hasLoadedRef = useRef(false);

  const loadFavorites = useCallback(async () => {
    if (!isSignedIn()) {
      setFavorites([]);
      return;
    }
    try {
      const data = await fetchFavorites();
      setFavorites(data.event_ids.map(String));
    } catch {
      // Keep current favorites state if offline momentarily.
    }
  }, []);

  const loadConcerts = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!hasLoadedRef.current) setLoading(true);
      setLoadError(null);
      try {
        const [items] = await Promise.all([fetchEvents(), loadFavorites()]);
        setConcerts(items.map(mapApiEvent));
        hasLoadedRef.current = true;
      } catch (error) {
        if (error instanceof ApiNetworkError) {
          setLoadError('Unable to reach backend server. Check your EXPO_PUBLIC_API_URL.');
        } else if (error instanceof ApiError) {
          setLoadError(error.message);
        } else {
          setLoadError('Failed to load concerts.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loadFavorites]
  );

  useFocusEffect(
    useCallback(() => {
      void loadConcerts(false);
    }, [loadConcerts])
  );

  const soundFilters = useMemo(() => {
    const genreSet = new Set<string>();
    for (const c of concerts) {
      for (const g of c.genres) genreSet.add(g);
    }
    return ['All', 'On Sale', ...Array.from(genreSet).slice(0, 5)];
  }, [concerts]);

  const months = useMemo(
    () => [
      'ALL DATES',
      ...Array.from(new Set(concerts.map((c) => c.month).filter((m) => m !== 'ALL'))),
    ],
    [concerts]
  );

  const filteredConcerts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const matched = concerts.filter((concert) => {
      const matchesQuery =
        !normalizedQuery ||
        `${concert.title} ${concert.artistLine} ${concert.genres.join(' ')} ${concert.venue}`
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesSound =
        soundFilter === 'All' ||
        (soundFilter === 'On Sale'
          ? concert.salesStatus === 'open'
          : concert.genres.some((g) => g.toLowerCase() === soundFilter.toLowerCase()));
      const matchesMonth = monthFilter === 'ALL DATES' || concert.month === monthFilter;

      return matchesQuery && matchesSound && matchesMonth;
    });

    return [...matched].sort((a, b) => {
      if (sortMode === 'price') {
        const pa = a.price > 0 ? a.price : Number.MAX_SAFE_INTEGER;
        const pb = b.price > 0 ? b.price : Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }
      return a.rawDateMs - b.rawDateMs;
    });
  }, [concerts, monthFilter, query, sortMode, soundFilter]);

  const hasActiveFilters = Boolean(query.trim()) || soundFilter !== 'All' || monthFilter !== 'ALL DATES';
  const featuredConcert = filteredConcerts[0] ?? null;
  const remainingConcerts = featuredConcert
    ? filteredConcerts.filter((concert) => concert.id !== featuredConcert.id)
    : [];

  function resetFilters() {
    hapticSelection();
    setQuery('');
    setSoundFilter('All');
    setMonthFilter('ALL DATES');
  }

  function toggleFavorite(concertId: string) {
    hapticSelection();
    if (!isSignedIn()) {
      setSelectedConcert(null);
      router.push('/(auth)/login');
      return;
    }
    const alreadySaved = favorites.includes(concertId);
    setFavorites((current) =>
      alreadySaved
        ? current.filter((favoriteId) => favoriteId !== concertId)
        : [...current, concertId]
    );
    const request = alreadySaved ? removeFavorite(concertId) : addFavorite(concertId);
    void request.catch(() => {
      setFavorites((current) =>
        alreadySaved
          ? current.includes(concertId)
            ? current
            : [...current, concertId]
          : current.filter((favoriteId) => favoriteId !== concertId)
      );
    });
  }

  function openConcert(concert: Concert) {
    hapticSelection();
    setSelectedConcert(concert);
  }

  return (
    <SafeAreaView className="flex-1 bg-[#080706]" edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom + 104, 124),
        }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadConcerts(true)}
            tintColor="#FBBF24"
          />
        }
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          {/* Dribbble Top Header */}
          <Animated.View entering={FadeInDown.duration(320)}>
            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <View className="flex-row items-center">
                  <Text className="text-[13px] font-black tracking-[-0.4px] text-white">
                    Z<Text className="text-[#FBBF24]">FEST</Text>
                  </Text>
                  <View className="mx-2 h-1 w-1 rounded-full bg-[#FBBF24]/60" />
                  <Text className="font-mono text-[10px] font-bold uppercase tracking-[1.8px] text-[#A1A1AA]">
                    DISCOVER
                  </Text>
                </View>
                <Text className="mt-1 text-[24px] font-black tracking-[-0.6px] text-white">
                  Explore Concerts
                </Text>
              </View>

              <View className="flex-row items-center gap-2">
                <Pressable
                  accessibilityLabel={`Sort by ${sortMode === 'soonest' ? 'lowest price' : 'soonest date'}`}
                  accessibilityRole="button"
                  onPress={() => {
                    hapticSelection();
                    setSortMode((prev) => (prev === 'soonest' ? 'price' : 'soonest'));
                  }}
                  className="h-10 flex-row items-center rounded-full bg-white/[0.06] px-3.5 active:opacity-75">
                  <ArrowUpDown color="#FBBF24" size={13} strokeWidth={2.2} />
                  <Text className="ml-1.5 text-[11px] font-bold text-[#E4E4E7]">
                    {sortMode === 'soonest' ? 'Date' : 'Price'}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityLabel="Open saved favorite concerts"
                  accessibilityRole="button"
                  onPress={() => router.push('/favorites' as never)}
                  className="h-10 flex-row items-center rounded-full bg-white/[0.06] px-3.5 active:opacity-75">
                  <Heart
                    color={favorites.length > 0 ? '#FBBF24' : '#E4E4E7'}
                    fill={favorites.length > 0 ? '#FBBF24' : 'transparent'}
                    size={14}
                    strokeWidth={2}
                  />
                  {favorites.length > 0 ? (
                    <Text className="ml-1.5 font-mono text-[11px] font-bold text-[#FBBF24]">
                      {favorites.length}
                    </Text>
                  ) : null}
                </Pressable>
              </View>
            </View>
          </Animated.View>

          {/* Sleek Search Bar */}
          <Animated.View entering={FadeInDown.duration(340).delay(30)}>
            <View className="h-[50px] flex-row items-center rounded-2xl border border-white/[0.08] bg-[#141311] px-4">
              <Search color="#8E8E93" size={17} strokeWidth={2} />
              <TextInput
                accessibilityLabel="Search concerts, artists, genres, or venues"
                autoCapitalize="none"
                autoCorrect={false}
                className="ml-3 flex-1 text-[13.5px] text-white"
                onChangeText={setQuery}
                placeholder="Search concerts, artists, or venues..."
                placeholderTextColor="#71717A"
                returnKeyType="search"
                selectionColor="#FBBF24"
                value={query}
              />
              {query ? (
                <Pressable
                  accessibilityLabel="Clear search"
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setQuery('')}
                  className="p-1">
                  <X color="#A1A1AA" size={16} />
                </Pressable>
              ) : null}
            </View>
          </Animated.View>

          {/* Dynamic Sound / Genre Chips */}
          <Animated.View entering={FadeInDown.duration(360).delay(55)}>
            <View className="mt-4">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
                {soundFilters.map((filter) => {
                  const isSelected = soundFilter === filter;
                  return (
                    <Pressable
                      key={filter}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      className={`rounded-full px-4 py-2 ${
                        isSelected
                          ? 'bg-[#FBBF24]'
                          : 'border border-white/[0.08] bg-[#141311]'
                      }`}
                      onPress={() => {
                        hapticSelection();
                        setSoundFilter(filter);
                      }}>
                      <Text
                        className={`text-[12px] font-bold ${
                          isSelected ? 'text-[#080706]' : 'text-[#A1A1AA]'
                        }`}>
                        {filter}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </Animated.View>

          {/* Compact Month Filter Row */}
          {months.length > 1 ? (
            <Animated.View entering={FadeInDown.duration(360).delay(75)}>
              <View className="mt-3 flex-row items-center">
                <CalendarDays color="#71717A" size={13} style={{ marginRight: 8 }} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}>
                  {months.map((month) => {
                    const isSelected = monthFilter === month;
                    return (
                      <Pressable
                        key={month}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        className={`rounded-full px-3 py-1.5 ${
                          isSelected
                            ? 'border border-[#FBBF24]/50 bg-[#1F1A0D]'
                            : 'bg-white/[0.04]'
                        }`}
                        onPress={() => {
                          hapticSelection();
                          setMonthFilter(month);
                        }}>
                        <Text
                          className={`font-mono text-[10px] font-bold tracking-[1px] ${
                            isSelected ? 'text-[#FBBF24]' : 'text-[#8E8E93]'
                          }`}>
                          {month}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </Animated.View>
          ) : null}

          {/* Main Content */}
          {loading ? (
            <View className="mt-6 h-[290px] items-center justify-center rounded-[24px] bg-[#141311]">
              <ActivityIndicator color="#FBBF24" size="large" />
              <Text className="mt-3 text-[13px] text-[#A1A1AA]">Loading concerts...</Text>
            </View>
          ) : loadError ? (
            <View className="mt-6 items-center justify-center rounded-[24px] border border-red-500/25 bg-red-500/10 px-6 py-10">
              <Text className="text-center text-[14px] font-semibold text-[#FCA5A5]">
                {loadError}
              </Text>
              <Pressable
                className="mt-4 rounded-full bg-[#FBBF24] px-6 py-2.5"
                onPress={() => void loadConcerts(true)}>
                <Text className="text-[12px] font-black text-[#080706]">RETRY</Text>
              </Pressable>
            </View>
          ) : featuredConcert ? (
            <Animated.View entering={FadeInDown.duration(380).delay(90)}>
              <View className="mt-6">
                {/* Section Header */}
                <View className="mb-3.5 flex-row items-end justify-between">
                  <View>
                    <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#FBBF24]">
                      TOP PICK
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black tracking-[-0.5px] text-white">
                      Featured Show
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-3">
                    {hasActiveFilters ? (
                      <Pressable onPress={resetFilters} className="active:opacity-75">
                        <Text className="text-[11px] font-bold text-[#FBBF24]">Reset</Text>
                      </Pressable>
                    ) : null}
                    <Text className="font-mono text-[10px] text-[#71717A]">
                      {String(filteredConcerts.length).padStart(2, '0')} SHOWS
                    </Text>
                  </View>
                </View>

                {/* Dribbble Cinematic Featured Poster Card */}
                <View
                  className="relative overflow-hidden rounded-[24px] bg-[#141311]"
                  style={{ height: 326 }}>
                  <Pressable
                    accessibilityLabel={`View ${featuredConcert.title}`}
                    accessibilityRole="button"
                    onPress={() => openConcert(featuredConcert)}
                    className="flex-1 active:opacity-95">
                    <Image
                      accessibilityLabel="Live concert stage"
                      contentFit="cover"
                      source={{ uri: featuredConcert.image }}
                      style={StyleSheet.absoluteFill}
                      transition={260}
                    />
                    <LinearGradient
                      colors={['rgba(8,7,6,0.12)', 'rgba(8,7,6,0.38)', 'rgba(8,7,6,0.96)']}
                      locations={[0, 0.48, 1]}
                      style={StyleSheet.absoluteFill}
                    />

                    {/* Top Glass Date Tile */}
                    <View className="flex-row items-start justify-between p-4">
                      <View className="items-center rounded-2xl border border-white/15 bg-black/60 px-3 py-1.5">
                        <Text className="text-[16px] font-black leading-[19px] text-white">
                          {featuredConcert.day}
                        </Text>
                        <Text className="font-mono text-[9px] font-bold tracking-[1.2px] text-[#FBBF24]">
                          {featuredConcert.month}
                        </Text>
                      </View>
                    </View>

                    {/* Bottom Poster Details */}
                    <View className="mt-auto px-5 pb-5">
                      <View className="flex-row items-center">
                        <Text className="font-mono text-[10px] font-bold uppercase tracking-[1.8px] text-[#FBBF24]">
                          {featuredConcert.tag ?? featuredConcert.salesStatus.replace('_', ' ')}
                        </Text>
                        {featuredConcert.city ? (
                          <>
                            <View className="mx-2 h-1 w-1 rounded-full bg-white/40" />
                            <Text className="font-mono text-[10px] font-semibold uppercase tracking-[1.2px] text-white/80">
                              {featuredConcert.city}
                            </Text>
                          </>
                        ) : null}
                      </View>

                      <Text
                        className="mt-1.5 text-[25px] font-black leading-[28px] tracking-[-0.6px] text-white"
                        numberOfLines={2}>
                        {featuredConcert.title}
                      </Text>

                      <View className="mt-2 flex-row items-center">
                        {featuredConcert.artists.length > 0 ? (
                          <View className="mr-2.5 flex-row items-center">
                            {featuredConcert.artists.slice(0, 3).map((artist, idx) => {
                              const uri = getArtistPhoto(artist.photo);
                              return (
                                <View
                                  key={artist.id}
                                  style={{ marginLeft: idx === 0 ? 0 : -8 }}
                                  className="h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-[#080706] bg-[#262626]">
                                  {uri ? (
                                    <Image
                                      contentFit="cover"
                                      source={{ uri }}
                                      style={{ width: '100%', height: '100%' }}
                                    />
                                  ) : (
                                    <Music2 color="#FBBF24" size={10} />
                                  )}
                                </View>
                              );
                            })}
                          </View>
                        ) : (
                          <MapPin color="#A1A1AA" size={12} style={{ marginRight: 5 }} />
                        )}
                        <Text className="flex-1 text-[12px] text-[#D4D4D8]" numberOfLines={1}>
                          {featuredConcert.venue}
                        </Text>
                      </View>

                      <View className="mt-4 flex-row items-center justify-between border-t border-white/15 pt-3.5">
                        <View>
                          <Text className="text-[10px] text-white/60">Tickets from</Text>
                          <Text className="text-[16px] font-black text-white">
                            {formatPrice(featuredConcert.price)}
                          </Text>
                        </View>
                        <View className="flex-row items-center rounded-full bg-[#FBBF24] px-4 py-2.5">
                          <Text className="text-[11px] font-black tracking-[0.5px] text-[#080706]">
                            Get Tickets
                          </Text>
                          <ArrowRight color="#080706" size={13} style={{ marginLeft: 5 }} />
                        </View>
                      </View>
                    </View>
                  </Pressable>

                  <Pressable
                    accessibilityLabel={
                      favorites.includes(featuredConcert.id)
                        ? 'Remove featured concert from favorites'
                        : 'Save featured concert'
                    }
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => toggleFavorite(featuredConcert.id)}
                    className="absolute right-4 top-4 z-10 h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/55 active:opacity-80">
                    <Heart
                      color={favorites.includes(featuredConcert.id) ? '#FBBF24' : '#FFFFFF'}
                      fill={favorites.includes(featuredConcert.id) ? '#FBBF24' : 'transparent'}
                      size={17}
                    />
                  </Pressable>
                </View>
              </View>
            </Animated.View>
          ) : (
            <View className="mt-6 items-center rounded-[24px] bg-[#141311] px-6 py-12">
              <Compass color="#FBBF24" size={30} strokeWidth={1.7} />
              <Text className="mt-3.5 text-[17px] font-bold text-white">No shows found</Text>
              <Text className="mt-1 text-center text-[13px] leading-5 text-[#A1A1AA]">
                Try another keyword or clear a filter to see all live concerts.
              </Text>
              <Pressable
                className="mt-5 rounded-full bg-[#FBBF24] px-5 py-2.5 active:opacity-85"
                onPress={resetFilters}>
                <Text className="text-[11px] font-black tracking-[0.8px] text-[#080706]">
                  CLEAR FILTERS
                </Text>
              </Pressable>
            </View>
          )}

          {/* More Concerts Clean List */}
          {remainingConcerts.length > 0 ? (
            <Animated.View entering={FadeInDown.duration(380).delay(130)}>
              <View className="mt-7">
                <View className="mb-3.5 flex-row items-end justify-between">
                  <View>
                    <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#FBBF24]">
                      ALL SHOWS
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black tracking-[-0.5px] text-white">
                      Coming Up
                    </Text>
                  </View>
                  {hasActiveFilters ? (
                    <Pressable onPress={resetFilters} className="active:opacity-75">
                      <Text className="text-[12px] font-semibold text-[#FBBF24]">Show all</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View className="gap-3">
                  {remainingConcerts.map((concert) => {
                    const isFavorite = favorites.includes(concert.id);
                    return (
                      <View
                        key={concert.id}
                        className="flex-row items-center rounded-2xl bg-[#131210] p-3">
                        <Pressable
                          accessibilityLabel={`View ${concert.title}`}
                          accessibilityRole="button"
                          onPress={() => openConcert(concert)}
                          className="flex-1 flex-row items-center pr-1 active:opacity-85">
                          <Image
                            accessibilityLabel={`${concert.title} poster`}
                            contentFit="cover"
                            source={{ uri: concert.image }}
                            style={styles.listImage}
                            transition={220}
                          />
                          <View className="ml-3.5 flex-1">
                            <View className="flex-row items-center">
                              <Text className="font-mono text-[10px] font-bold tracking-[1px] text-[#FBBF24]">
                                {concert.date}
                              </Text>
                              {concert.genres[0] ? (
                                <>
                                  <View className="mx-1.5 h-1 w-1 rounded-full bg-[#52525B]" />
                                  <Text
                                    className="text-[10px] font-semibold text-[#8E8E93]"
                                    numberOfLines={1}>
                                    {concert.genres[0]}
                                  </Text>
                                </>
                              ) : null}
                            </View>

                            <Text
                              className="mt-1 text-[16px] font-extrabold leading-[20px] text-white"
                              numberOfLines={1}>
                              {concert.title}
                            </Text>

                            <View className="mt-1 flex-row items-center">
                              <MapPin color="#71717A" size={11} />
                              <Text className="ml-1 flex-1 text-[11px] text-[#8E8E93]" numberOfLines={1}>
                                {concert.venue}
                              </Text>
                            </View>

                            <View className="mt-2 flex-row items-center justify-between">
                              <Text className="text-[13px] font-bold text-white">
                                {formatPrice(concert.price)}
                              </Text>
                              {concert.tag ? (
                                <Text className="font-mono text-[9px] font-bold tracking-[1px] text-[#4ADE80]">
                                  {concert.tag}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        </Pressable>

                        <Pressable
                          accessibilityLabel={
                            isFavorite ? `Unsave ${concert.title}` : `Save ${concert.title}`
                          }
                          accessibilityRole="button"
                          hitSlop={8}
                          onPress={() => toggleFavorite(concert.id)}
                          className="self-start p-2 active:opacity-75">
                          <Heart
                            color={isFavorite ? '#FBBF24' : '#71717A'}
                            fill={isFavorite ? '#FBBF24' : 'transparent'}
                            size={17}
                          />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          ) : null}

          <View className="mt-6 flex-row items-center justify-center">
            <Ticket color="#52525B" size={13} />
            <Text className="ml-1.5 text-[10px] text-[#71717A]">
              Official Z FEST live schedule · Real-time ticket availability
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Refined Quick-Preview Bottom Sheet Modal */}
      <Modal
        animationType="slide"
        onRequestClose={() => setSelectedConcert(null)}
        transparent
        visible={selectedConcert !== null}>
        <View className="flex-1 justify-end bg-black/75">
          <Pressable
            accessibilityLabel="Dismiss event preview"
            accessibilityRole="button"
            className="flex-1"
            onPress={() => setSelectedConcert(null)}
          />
          {selectedConcert ? (
            <View
              className="w-full max-w-[640px] self-center overflow-hidden rounded-t-[28px] border-t border-white/10 bg-[#141311]"
              style={{ maxHeight: '88%', paddingBottom: Math.max(insets.bottom, 20) }}>
              <ScrollView
                contentContainerStyle={{ flexGrow: 0 }}
                showsVerticalScrollIndicator={false}
                style={{ flexShrink: 1 }}>
                <View className="h-[220px]">
                  <Image
                    accessibilityLabel="Concert preview"
                    contentFit="cover"
                    source={{ uri: selectedConcert.image }}
                    style={StyleSheet.absoluteFill}
                    transition={220}
                  />
                  <LinearGradient
                    colors={['rgba(8,7,6,0.15)', 'rgba(20,19,17,0.96)']}
                    locations={[0.2, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <View className="mt-2.5 h-1 w-10 self-center rounded-full bg-white/30" />
                  <Pressable
                    accessibilityLabel="Close event details"
                    accessibilityRole="button"
                    className="absolute right-4 top-4 h-9 w-9 items-center justify-center rounded-full bg-black/60"
                    onPress={() => setSelectedConcert(null)}>
                    <X color="#FFFFFF" size={17} />
                  </Pressable>
                  <View className="absolute bottom-4 left-5 right-5">
                    <Text className="font-mono text-[10px] font-bold tracking-[1.8px] text-[#FBBF24]">
                      {selectedConcert.date}
                      {selectedConcert.tag ? ` · ${selectedConcert.tag}` : ''}
                    </Text>
                    <Text className="mt-1 text-[26px] font-black leading-[29px] tracking-[-0.6px] text-white">
                      {selectedConcert.title}
                    </Text>
                  </View>
                </View>

                <View className="px-5 pb-3 pt-3">
                  <Text className="text-[13px] leading-[20px] text-[#A1A1AA]">
                    {selectedConcert.description}
                  </Text>

                  {selectedConcert.artists.length > 0 ? (
                    <View className="mt-4 flex-row flex-wrap gap-2">
                      {selectedConcert.artists.map((artist) => {
                        const uri = getArtistPhoto(artist.photo);
                        return (
                          <View
                            key={artist.id}
                            className="flex-row items-center rounded-full bg-white/[0.06] py-1 pl-1 pr-3">
                            <View className="h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-[#242424]">
                              {uri ? (
                                <Image
                                  contentFit="cover"
                                  source={{ uri }}
                                  style={{ width: '100%', height: '100%' }}
                                />
                              ) : (
                                <Music2 color="#FBBF24" size={11} />
                              )}
                            </View>
                            <Text className="ml-2 text-[11px] font-bold text-white">
                              {artist.name}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  <View className="mt-4 flex-row items-center border-t border-white/[0.08] py-4">
                    <MapPin color="#FBBF24" size={16} />
                    <View className="ml-3 flex-1">
                      <Text className="font-mono text-[9px] font-bold tracking-[1.6px] text-[#71717A]">
                        VENUE
                      </Text>
                      <Text className="mt-0.5 text-[13px] font-semibold text-white">
                        {selectedConcert.venue}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between border-t border-white/[0.08] py-3.5">
                    <Text className="font-mono text-[10px] font-semibold tracking-[1.2px] text-[#8E8E93]">
                      TICKETS FROM
                    </Text>
                    <Text className="text-[18px] font-black text-white">
                      {formatPrice(selectedConcert.price)}
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    className="mt-2 h-[50px] flex-row items-center justify-center rounded-full bg-[#FBBF24] active:opacity-85"
                    onPress={() => {
                      const targetId = selectedConcert.id;
                      setSelectedConcert(null);
                      router.push(`/event/${targetId}`);
                    }}>
                    <Ticket color="#080706" size={17} />
                    <Text className="ml-2 text-[12px] font-black tracking-[1px] text-[#080706]">
                      SELECT TICKETS &amp; SEATS
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    className={`mt-2.5 h-[46px] flex-row items-center justify-center rounded-full border ${
                      favorites.includes(selectedConcert.id)
                        ? 'border-[#FBBF24]/60 bg-[#1F1A0D]'
                        : 'border-white/15 bg-white/[0.03]'
                    }`}
                    onPress={() => toggleFavorite(selectedConcert.id)}>
                    <Heart
                      color={favorites.includes(selectedConcert.id) ? '#FBBF24' : '#FFFFFF'}
                      fill={favorites.includes(selectedConcert.id) ? '#FBBF24' : 'transparent'}
                      size={16}
                    />
                    <Text
                      className={`ml-2 text-[12px] font-bold tracking-[0.8px] ${
                        favorites.includes(selectedConcert.id) ? 'text-[#FBBF24]' : 'text-white'
                      }`}>
                      {favorites.includes(selectedConcert.id)
                        ? 'Saved to Favorites'
                        : 'Save to Favorites'}
                    </Text>
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  listImage: {
    width: 84,
    height: 84,
    borderRadius: 14,
    backgroundColor: '#1F1E1C',
  },
});
