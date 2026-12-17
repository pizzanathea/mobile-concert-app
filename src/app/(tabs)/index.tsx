import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Heart,
  MapPin,
  Music2,
  QrCode,
  Search,
  SlidersHorizontal,
} from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  estimateReadMinutes,
  fetchArticles,
  formatArticleDate,
  getArticleCover,
  type ApiArticle,
} from '@/services/articles';
import { fetchCurrentUser, getCachedUser, isSignedIn, type AuthUser } from '@/services/auth';
import {
  fetchArtists,
  fetchEvents,
  formatEventDate,
  formatIdr,
  getArtistPhoto,
  getEventImage,
  type ApiArtist,
  type ApiEvent,
} from '@/services/events';
import { addFavorite, fetchFavorites, removeFavorite } from '@/services/favorites';
import { fetchTickets, type ApiTicket } from '@/services/tickets';

function getMinPrice(ev: ApiEvent): number {
  const prices = (ev.ticket_categories ?? [])
    .map((c) => Number(c.price))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ZF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function extractCity(location: string): string | null {
  const parts = location.split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : null;
}

export default function HomeTabScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(() => getCachedUser());
  const [signedIn, setSignedIn] = useState(() => isSignedIn());
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [artists, setArtists] = useState<ApiArtist[]>([]);
  const [articles, setArticles] = useState<ApiArticle[]>([]);
  const [activeTickets, setActiveTickets] = useState<ApiTicket[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [activeChip, setActiveChip] = useState('All Shows');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadHomeData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else if (!hasLoadedRef.current) setLoading(true);
    const hasSession = isSignedIn();
    setSignedIn(hasSession);
    const cached = getCachedUser();
    if (cached) setUser(cached);

    try {
      const [eventsRes, artistsRes, articlesRes] = await Promise.allSettled([
        fetchEvents(),
        fetchArtists(),
        fetchArticles(),
      ]);
      if (eventsRes.status === 'fulfilled') setEvents(eventsRes.value);
      if (artistsRes.status === 'fulfilled') setArtists(artistsRes.value);
      if (articlesRes.status === 'fulfilled') setArticles(articlesRes.value.slice(0, 5));

      if (hasSession) {
        const [userRes, ticketsRes, favRes] = await Promise.allSettled([
          fetchCurrentUser(),
          fetchTickets(),
          fetchFavorites(),
        ]);
        if (userRes.status === 'fulfilled') setUser(userRes.value);
        if (ticketsRes.status === 'fulfilled') setActiveTickets(ticketsRes.value);
        if (favRes.status === 'fulfilled') setFavoriteIds(favRes.value.event_ids);
      } else {
        setUser(null);
        setActiveTickets([]);
        setFavoriteIds([]);
      }
      hasLoadedRef.current = true;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHomeData(false);
    }, [loadHomeData])
  );

  const filterChips = useMemo(() => {
    const genreSet = new Set<string>();
    for (const ev of events) {
      for (const artist of ev.artists ?? []) {
        const firstGenre = artist.genre?.split(/[\/·,]/)[0]?.trim();
        if (firstGenre) genreSet.add(firstGenre);
      }
    }
    return ['All Shows', 'On Sale', ...Array.from(genreSet).slice(0, 5)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (activeChip === 'All Shows') return events;
    if (activeChip === 'On Sale') {
      return events.filter((ev) => ev.sales_status === 'open');
    }
    return events.filter((ev) =>
      (ev.artists ?? []).some((a) =>
        (a.genre ?? '').toLowerCase().includes(activeChip.toLowerCase())
      )
    );
  }, [activeChip, events]);

  const featuredList = filteredEvents.slice(0, 4);
  const upcomingList = filteredEvents.length > 1 ? filteredEvents.slice(1) : [];
  const nextValidPass = activeTickets.find((t) => t.status === 'valid') ?? null;

  function handleToggleFavorite(eventId: number) {
    if (!isSignedIn()) {
      router.push('/(auth)/login');
      return;
    }
    const alreadySaved = favoriteIds.includes(eventId);
    setFavoriteIds((prev) =>
      alreadySaved ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
    const req = alreadySaved ? removeFavorite(eventId) : addFavorite(eventId);
    void req.catch(() => {
      setFavoriteIds((prev) =>
        alreadySaved
          ? prev.includes(eventId)
            ? prev
            : [...prev, eventId]
          : prev.filter((id) => id !== eventId)
      );
    });
  }

  function handleArtistPress(artist: ApiArtist) {
    const linkedEvent =
      artist.events?.find((e) => e.status === 'published' || !e.status) ??
      events.find((ev) => (ev.artists ?? []).some((a) => a.id === artist.id));
    if (linkedEvent) {
      router.push(`/event/${linkedEvent.id}`);
      return;
    }
    router.push('/(tabs)/explore');
  }

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? '';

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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadHomeData(true)}
            tintColor="#FBBF24"
          />
        }
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          {/* Dribbble-style Personal Header */}
          <Animated.View entering={FadeInDown.duration(320)}>
            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <View className="flex-row items-center">
                  <Text className="text-[13px] font-black tracking-[-0.4px] text-white">
                    Z<Text className="text-[#FBBF24]">FEST</Text>
                  </Text>
                  <View className="mx-2 h-1 w-1 rounded-full bg-[#FBBF24]/60" />
                  <Text className="font-mono text-[10px] font-bold uppercase tracking-[1.8px] text-[#A1A1AA]">
                    LIVE 2026
                  </Text>
                </View>
                <Text
                  className="mt-1 text-[24px] font-black tracking-[-0.6px] text-white"
                  numberOfLines={1}>
                  {firstName ? `Hey, ${firstName}` : 'Discover Live Music'}
                </Text>
              </View>

              <View className="flex-row items-center gap-2.5">
                <Pressable
                  accessibilityLabel="Saved favorites"
                  onPress={() => router.push('/favorites' as never)}
                  className="relative h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] active:opacity-75">
                  <Heart
                    color={favoriteIds.length > 0 ? '#FBBF24' : '#E4E4E7'}
                    fill={favoriteIds.length > 0 ? '#FBBF24' : 'transparent'}
                    size={17}
                    strokeWidth={1.9}
                  />
                </Pressable>

                <Pressable
                  accessibilityLabel={signedIn ? 'Open profile' : 'Sign in'}
                  onPress={() => router.push(signedIn ? '/(tabs)/profile' : '/(auth)/login')}
                  className="h-10 w-10 items-center justify-center rounded-full border border-[#FBBF24]/45 bg-[#1B160B] active:opacity-80">
                  <Text className="text-[12px] font-black tracking-[-0.3px] text-[#FBBF24]">
                    {user ? getInitials(user.name) : 'ZF'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>

          {/* Sleek Search Pill Trigger */}
          <Animated.View entering={FadeInDown.duration(340).delay(30)}>
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search concerts, artists, or venues"
                onPress={() => router.push('/(tabs)/explore')}
                className="h-[50px] flex-row items-center rounded-2xl border border-white/[0.08] bg-[#141311] px-4 active:opacity-85">
                <Search color="#8E8E93" size={17} strokeWidth={2} />
                <Text className="ml-3 flex-1 text-[13px] text-[#71717A]">
                  Search concerts, artists, or venues...
                </Text>
                <SlidersHorizontal color="#FBBF24" size={16} strokeWidth={2} />
              </Pressable>
            </View>
          </Animated.View>

          {/* Interactive Genre & Vibe Pills */}
          <Animated.View entering={FadeInDown.duration(360).delay(55)}>
            <View className="mt-4">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
                {filterChips.map((chip) => {
                  const selected = activeChip === chip;
                  return (
                    <Pressable
                      key={chip}
                      onPress={() => setActiveChip(chip)}
                      className={`rounded-full px-4 py-2 ${
                        selected
                          ? 'bg-[#FBBF24]'
                          : 'border border-white/[0.08] bg-[#141311]'
                      }`}>
                      <Text
                        className={`text-[12px] font-bold ${
                          selected ? 'text-[#080706]' : 'text-[#A1A1AA]'
                        }`}>
                        {chip}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </Animated.View>

          {/* Compact Live Boarding Pass (only shown when user has an active pass) */}
          {nextValidPass ? (
            <Animated.View entering={FadeInDown.duration(360).delay(75)}>
              <View className="mt-5">
                <Pressable
                  onPress={() => router.push(`/tickets/${nextValidPass.id}`)}
                  className="flex-row items-center justify-between rounded-2xl border border-[#FBBF24]/30 bg-[#17130A] px-4 py-3.5 active:opacity-85">
                  <View className="flex-1 pr-3">
                    <View className="flex-row items-center gap-2">
                      <View className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
                      <Text className="font-mono text-[9px] font-bold uppercase tracking-[1.6px] text-[#4ADE80]">
                        UPCOMING PASS
                      </Text>
                      {nextValidPass.seat_label ? (
                        <Text className="font-mono text-[10px] font-black text-[#FBBF24]">
                          · SEAT {nextValidPass.seat_label}
                        </Text>
                      ) : null}
                    </View>
                    <Text className="mt-1 text-[15px] font-black text-white" numberOfLines={1}>
                      {nextValidPass.event?.title ?? 'Concert Pass'}
                    </Text>
                  </View>
                  <View className="flex-row items-center rounded-full bg-[#FBBF24] px-3.5 py-2">
                    <QrCode color="#080706" size={14} strokeWidth={2.3} />
                    <Text className="ml-1.5 text-[11px] font-black tracking-[0.5px] text-[#080706]">
                      QR
                    </Text>
                  </View>
                </Pressable>
              </View>
            </Animated.View>
          ) : null}

          {/* Immersive Dribbble Hero Poster Carousel */}
          <Animated.View entering={FadeInDown.duration(380).delay(90)}>
            <View className="mt-6">
              <View className="mb-3.5 flex-row items-end justify-between">
                <View>
                  <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#FBBF24]">
                    TRENDING NOW
                  </Text>
                  <Text className="mt-0.5 text-[20px] font-black tracking-[-0.5px] text-white">
                    Featured Concerts
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push('/(tabs)/explore')}
                  className="flex-row items-center py-1 active:opacity-75">
                  <Text className="text-[12px] font-semibold text-[#A1A1AA]">See all</Text>
                  <ArrowRight color="#FBBF24" size={13} style={{ marginLeft: 4 }} />
                </Pressable>
              </View>

              {loading ? (
                <View className="h-[440px] items-center justify-center rounded-[26px] bg-[#141311]">
                  <ActivityIndicator color="#FBBF24" />
                </View>
              ) : featuredList.length > 0 ? (
                <ScrollView
                  horizontal={featuredList.length > 1}
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  contentContainerStyle={
                    featuredList.length > 1 ? { gap: 14, paddingRight: 6 } : undefined
                  }>
                  {featuredList.map((ev) => {
                    const dateInfo = formatEventDate(ev.event_date);
                    const minPrice = getMinPrice(ev);
                    const saved = favoriteIds.includes(ev.id);
                    const evArtists = (ev.artists ?? []).slice(0, 3);
                    const city = extractCity(ev.location);

                    return (
                      <View
                        key={ev.id}
                        className={`relative overflow-hidden rounded-[26px] bg-[#141311] ${
                          featuredList.length > 1 ? 'w-[336px]' : 'w-full'
                        }`}
                        style={{ height: 440 }}>
                        <Pressable
                          accessibilityLabel={`View ${ev.title}`}
                          onPress={() => router.push(`/event/${ev.id}`)}
                          className="flex-1 active:opacity-95">
                          <Image
                            contentFit="cover"
                            source={{ uri: getEventImage(ev.image) }}
                            style={StyleSheet.absoluteFill}
                            transition={260}
                          />
                          <LinearGradient
                            colors={['rgba(8,7,6,0.02)', 'rgba(8,7,6,0.22)', 'rgba(8,7,6,0.96)']}
                            locations={[0, 0.56, 1]}
                            style={StyleSheet.absoluteFill}
                          />

                          {/* Floating Top Glass Date Tile */}
                          <View className="flex-row items-start justify-between p-4">
                            <View className="items-center rounded-2xl border border-white/15 bg-black/60 px-3 py-1.5">
                              <Text className="text-[16px] font-black leading-[19px] text-white">
                                {dateInfo.day}
                              </Text>
                              <Text className="font-mono text-[9px] font-bold tracking-[1.2px] text-[#FBBF24]">
                                {dateInfo.month}
                              </Text>
                            </View>
                          </View>

                          {/* Bottom Poster Editorial Content */}
                          <View className="mt-auto px-5 pb-5">
                            <View className="flex-row items-center">
                              <Text className="font-mono text-[10px] font-bold uppercase tracking-[1.8px] text-[#FBBF24]">
                                {ev.sales_status === 'open' ? 'ON SALE' : ev.sales_status.replace('_', ' ')}
                              </Text>
                              {city ? (
                                <>
                                  <View className="mx-2 h-1 w-1 rounded-full bg-white/40" />
                                  <Text className="font-mono text-[10px] font-semibold uppercase tracking-[1.2px] text-white/80">
                                    {city}
                                  </Text>
                                </>
                              ) : null}
                            </View>

                            <Text
                              className="mt-1.5 text-[24px] font-black leading-[27px] tracking-[-0.6px] text-white"
                              numberOfLines={2}>
                              {ev.title}
                            </Text>

                            <View className="mt-2 flex-row items-center">
                              {evArtists.length > 0 ? (
                                <View className="mr-2.5 flex-row items-center">
                                  {evArtists.map((artist, idx) => {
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
                                {ev.location}
                              </Text>
                            </View>

                            <View className="mt-4 flex-row items-center justify-between border-t border-white/15 pt-3.5">
                              <View>
                                <Text className="text-[10px] text-white/60">Starting from</Text>
                                <Text className="text-[16px] font-black text-white">
                                  {minPrice > 0 ? formatIdr(minPrice) : 'TBA'}
                                </Text>
                              </View>
                              <View className="flex-row items-center rounded-full bg-[#FBBF24] px-4 py-2.5">
                                <Text className="text-[11px] font-black tracking-[0.6px] text-[#080706]">
                                  Book Now
                                </Text>
                                <ArrowRight color="#080706" size={13} style={{ marginLeft: 5 }} />
                              </View>
                            </View>
                          </View>
                        </Pressable>

                        <Pressable
                          accessibilityLabel={saved ? 'Remove from favorites' : 'Save concert'}
                          hitSlop={8}
                          onPress={() => handleToggleFavorite(ev.id)}
                          className="absolute right-4 top-4 z-10 h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/55 active:opacity-80">
                          <Heart
                            color={saved ? '#FBBF24' : '#FFFFFF'}
                            fill={saved ? '#FBBF24' : 'transparent'}
                            size={17}
                          />
                        </Pressable>
                      </View>
                    );
                  })}
                </ScrollView>
              ) : (
                <View className="items-center rounded-[24px] bg-[#141311] px-6 py-10">
                  <Compass color="#FBBF24" size={28} strokeWidth={1.7} />
                  <Text className="mt-3 text-[16px] font-bold text-white">
                    No shows match &ldquo;{activeChip}&rdquo;
                  </Text>
                  <Text className="mt-1 text-center text-[12px] text-[#A1A1AA]">
                    Switch filter or browse all live concerts in Explore.
                  </Text>
                  <Pressable
                    className="mt-4 rounded-full bg-[#FBBF24] px-5 py-2.5"
                    onPress={() => setActiveChip('All Shows')}>
                    <Text className="text-[11px] font-black text-[#080706]">SHOW ALL</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </Animated.View>

          {/* Featured Artists Circular Spotlight Rail */}
          {artists.length > 0 ? (
            <Animated.View entering={FadeInDown.duration(380).delay(120)}>
              <View className="mt-7">
                <View className="mb-3.5 flex-row items-end justify-between">
                  <View>
                    <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#FBBF24]">
                      HEADLINERS
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black tracking-[-0.5px] text-white">
                      Featured Artists
                    </Text>
                  </View>
                  <Text className="font-mono text-[10px] text-[#71717A]">
                    {artists.length} ARTISTS
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14, paddingRight: 6 }}>
                  {artists.map((artist) => {
                    const photoUri = getArtistPhoto(artist.photo);
                    const shortGenre = artist.genre?.split(/[\/·,]/)[0]?.trim() || 'Live Act';
                    return (
                      <Pressable
                        key={artist.id}
                        onPress={() => handleArtistPress(artist)}
                        className="w-[144px] active:opacity-85">
                        <View className="h-[176px] w-[144px] items-center justify-center overflow-hidden rounded-2xl border border-[#FBBF24]/35 bg-[#181612]">
                          {photoUri ? (
                            <Image
                              contentFit="cover"
                              source={{ uri: photoUri }}
                              style={{ width: '100%', height: '100%' }}
                              transition={220}
                            />
                          ) : (
                            <Music2 color="#FBBF24" size={32} />
                          )}
                        </View>
                        <Text
                          className="mt-2.5 text-[13px] font-extrabold text-white"
                          numberOfLines={1}>
                          {artist.name}
                        </Text>
                        <Text
                          className="mt-0.5 text-[11px] text-[#8E8E93]"
                          numberOfLines={1}>
                          {shortGenre}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </Animated.View>
          ) : null}

          {/* More Live Shows Compact List */}
          {upcomingList.length > 0 ? (
            <Animated.View entering={FadeInDown.duration(380).delay(150)}>
              <View className="mt-7">
                <View className="mb-3.5 flex-row items-end justify-between">
                  <View>
                    <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#FBBF24]">
                      ON THE SCHEDULE
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black tracking-[-0.5px] text-white">
                      Upcoming Shows
                    </Text>
                  </View>
                </View>

                <View className="gap-4">
                  {upcomingList.map((ev) => {
                    const price = getMinPrice(ev);
                    const saved = favoriteIds.includes(ev.id);
                    return (
                      <View
                        key={ev.id}
                        className="relative overflow-hidden rounded-[22px] bg-[#131210]">
                        <Pressable
                          accessibilityLabel={`View ${ev.title}`}
                          onPress={() => router.push(`/event/${ev.id}`)}
                          className="active:opacity-90">
                          <View className="h-[192px] w-full bg-[#1F1E1C]">
                            <Image
                              contentFit="cover"
                              source={{ uri: getEventImage(ev.image) }}
                              style={StyleSheet.absoluteFill}
                              transition={200}
                            />
                            <LinearGradient
                              colors={['rgba(8,7,6,0.0)', 'rgba(19,18,16,0.9)']}
                              locations={[0.45, 1]}
                              style={StyleSheet.absoluteFill}
                            />
                            <View className="absolute bottom-3 left-4">
                              <Text className="font-mono text-[10px] font-bold tracking-[1.4px] text-[#FBBF24]">
                                {formatEventDate(ev.event_date).label}
                              </Text>
                            </View>
                          </View>
                          <View className="p-4">
                            <Text
                              className="text-[17px] font-black text-white"
                              numberOfLines={1}>
                              {ev.title}
                            </Text>
                            <View className="mt-1.5 flex-row items-center justify-between">
                              <Text className="flex-1 pr-3 text-[12px] text-[#8E8E93]" numberOfLines={1}>
                                {ev.location}
                              </Text>
                              <Text className="text-[14px] font-black text-white">
                                {price > 0 ? formatIdr(price) : 'TBA'}
                              </Text>
                            </View>
                          </View>
                        </Pressable>
                        <Pressable
                          accessibilityLabel={saved ? `Remove ${ev.title} from favorites` : `Save ${ev.title}`}
                          hitSlop={8}
                          onPress={() => handleToggleFavorite(ev.id)}
                          className="absolute right-3.5 top-3.5 z-10 h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/55 active:opacity-80">
                          <Heart
                            color={saved ? '#FBBF24' : '#FFFFFF'}
                            fill={saved ? '#FBBF24' : 'transparent'}
                            size={16}
                          />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          ) : null}

          {/* Z FEST Journal Editorial Carousel */}
          {articles.length > 0 ? (
            <Animated.View entering={FadeInDown.duration(380).delay(180)}>
              <View className="mt-7">
                <View className="mb-3.5 flex-row items-end justify-between">
                  <View>
                    <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#FBBF24]">
                      EDITORIAL
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black tracking-[-0.5px] text-white">
                      Z FEST Journal
                    </Text>
                  </View>
                  <Text className="font-mono text-[10px] text-[#71717A]">
                    {articles.length} STORIES
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14, paddingRight: 6 }}>
                  {articles.map((article) => (
                    <Pressable
                      key={article.id}
                      className="w-[292px] overflow-hidden rounded-[22px] bg-[#131210] active:opacity-90"
                      onPress={() =>
                        router.push({
                          pathname: '/articles/[slug]',
                          params: { slug: article.slug },
                        })
                      }>
                      <View className="h-[184px] w-full bg-[#1C1C1C]">
                        <Image
                          contentFit="cover"
                          source={{ uri: getArticleCover(article.cover_image) }}
                          style={StyleSheet.absoluteFill}
                          transition={200}
                        />
                        <LinearGradient
                          colors={['rgba(8,7,6,0.05)', 'rgba(19,18,16,0.92)']}
                          locations={[0.35, 1]}
                          style={StyleSheet.absoluteFill}
                        />
                        <View className="absolute left-3.5 top-3.5 rounded-full bg-black/65 px-2.5 py-1">
                          <Text className="font-mono text-[9px] font-bold uppercase tracking-[1.4px] text-[#FBBF24]">
                            {article.category}
                          </Text>
                        </View>
                      </View>
                      <View className="px-4 pb-4 pt-2">
                        <Text className="font-mono text-[10px] text-[#8E8E93]">
                          {formatArticleDate(article.published_at ?? article.created_at)} ·{' '}
                          {estimateReadMinutes(article.content)} min read
                        </Text>
                        <Text
                          className="mt-1.5 text-[15px] font-black leading-[20px] text-white"
                          numberOfLines={2}>
                          {article.title}
                        </Text>
                        <View className="mt-3 flex-row items-center">
                          <Text className="text-[11px] font-bold text-[#FBBF24]">Read story</Text>
                          <ArrowUpRight color="#FBBF24" size={13} style={{ marginLeft: 4 }} />
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </Animated.View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
