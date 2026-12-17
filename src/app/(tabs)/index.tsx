import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Compass,
  MapPin,
  QrCode,
  Receipt,
  Ticket,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBrandHeader } from '@/components/AppBrandHeader';
import {
  estimateReadMinutes,
  fetchArticles,
  formatArticleDate,
  getArticleCover,
  type ApiArticle,
} from '@/services/articles';
import { fetchCurrentUser, getCachedUser, isSignedIn, type AuthUser } from '@/services/auth';
import { fetchEvents, formatEventDate, formatIdr, getEventImage, type ApiEvent } from '@/services/events';
import { fetchOrders } from '@/services/orders';
import { fetchTickets, type ApiTicket } from '@/services/tickets';

function getMinPrice(ev: ApiEvent): number {
  const prices = (ev.ticket_categories ?? [])
    .map((c) => Number(c.price))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

export default function HomeTabScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [articles, setArticles] = useState<ApiArticle[]>([]);
  const [activeTickets, setActiveTickets] = useState<ApiTicket[]>([]);
  const [orderCount, setOrderCount] = useState<number>(0);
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
      const [eventsRes, articlesRes] = await Promise.allSettled([fetchEvents(), fetchArticles()]);
      setEvents(eventsRes.status === 'fulfilled' ? eventsRes.value : []);
      setArticles(articlesRes.status === 'fulfilled' ? articlesRes.value.slice(0, 5) : []);
      if (hasSession) {
        const [userRes, ordersRes, ticketsRes] = await Promise.allSettled([
          fetchCurrentUser(),
          fetchOrders(),
          fetchTickets(),
        ]);
        if (userRes.status === 'fulfilled') setUser(userRes.value);
        if (ordersRes.status === 'fulfilled') setOrderCount(ordersRes.value.length);
        if (ticketsRes.status === 'fulfilled') setActiveTickets(ticketsRes.value);
      } else {
        setUser(null);
        setOrderCount(0);
        setActiveTickets([]);
      }
      hasLoadedRef.current = true;
    } catch {
      setEvents([]);
      setArticles([]);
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

  const featured = events[0] ?? null;
  const upcoming = events.slice(1);
  const nextValidPass = activeTickets.find((t) => t.status === 'valid') ?? activeTickets[0] ?? null;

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
            onRefresh={() => void loadHomeData(true)}
            tintColor="#FBBF24"
          />
        }
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <AppBrandHeader
            section="HOME"
            rightSlot={
              <Pressable
                onPress={() => router.push(signedIn ? '/(tabs)/profile' : '/(auth)/login')}
                className="flex-row items-center border border-white/15 bg-[#121212] px-3 py-1.5">
                <Text className="font-mono text-[10px] font-bold uppercase tracking-[1.2px] text-white">
                  {user ? user.name.split(' ')[0] : signedIn ? 'ACCOUNT' : 'SIGN IN'}
                </Text>
                <ArrowUpRight color="#FBBF24" size={12} style={{ marginLeft: 4 }} />
              </Pressable>
            }
          />

          {/* Editorial Headline */}
          <Animated.View entering={FadeInDown.duration(360)}>
            <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.8px] text-[#FBBF24]">
              Z FEST 2026 · LIVE PASS
            </Text>
            <Text className="mt-2 text-[32px] font-black leading-[35px] tracking-[-1px] text-white">
              {user
                ? `READY FOR THE STAGE,\n${user.name.split(' ')[0].toUpperCase()}?`
                : 'EXPERIENCE THE\nSTADIUM SOUND.'}
            </Text>
          </Animated.View>

          {/* Compact Member Pass & Orders Bar */}
          {signedIn ? (
            <Animated.View className="mt-5 gap-3" entering={FadeInDown.duration(380).delay(40)}>
              <View className="flex-row gap-2.5">
                <Pressable
                  className="flex-1 flex-row items-center justify-between rounded-xl border border-[#242424] bg-[#121212] px-4 py-3"
                  onPress={() => router.push('/(tabs)/tickets')}>
                  <View>
                    <Text className="font-mono text-[9px] font-bold uppercase tracking-[1.6px] text-[#71717A]">
                      E-TICKETS
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black text-[#FBBF24]">
                      {String(activeTickets.length).padStart(2, '0')}
                    </Text>
                  </View>
                  <Ticket color="#FBBF24" size={18} />
                </Pressable>

                <Pressable
                  className="flex-1 flex-row items-center justify-between rounded-xl border border-[#242424] bg-[#121212] px-4 py-3"
                  onPress={() => router.push('/orders')}>
                  <View>
                    <Text className="font-mono text-[9px] font-bold uppercase tracking-[1.6px] text-[#71717A]">
                      ORDERS
                    </Text>
                    <Text className="mt-0.5 text-[20px] font-black text-white">
                      {String(orderCount).padStart(2, '0')}
                    </Text>
                  </View>
                  <Receipt color="#A1A1AA" size={18} />
                </Pressable>
              </View>

              {/* Quick Active Boarding Stub Preview */}
              {nextValidPass ? (
                <Pressable
                  onPress={() => router.push(`/tickets/${nextValidPass.id}`)}
                  className="overflow-hidden rounded-xl border border-[#FBBF24]/40 bg-[#14120C]">
                  <View className="flex-row items-center justify-between px-4 py-3.5">
                    <View className="flex-1 pr-3">
                      <View className="flex-row items-center gap-2">
                        <Text className="font-mono text-[9px] font-bold uppercase tracking-[1.8px] text-[#4ADE80]">
                          {nextValidPass.status === 'valid' ? '● READY TO SCAN' : nextValidPass.status.toUpperCase()}
                        </Text>
                        {nextValidPass.seat_label ? (
                          <Text className="font-mono text-[10px] font-black text-[#FBBF24]">
                            SEAT {nextValidPass.seat_label}
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={1}
                        className="mt-1 text-[15px] font-black text-white">
                        {nextValidPass.event?.title ?? 'Your Concert Pass'}
                      </Text>
                      <Text className="mt-0.5 font-mono text-[10px] text-[#A1A1AA]">
                        {nextValidPass.category_name ?? 'PASS'} · {nextValidPass.code}
                      </Text>
                    </View>
                    <View className="items-center justify-center rounded-lg bg-[#FBBF24] px-3 py-2.5">
                      <QrCode color="#080706" size={18} />
                      <Text className="mt-1 text-[9px] font-black tracking-[1px] text-[#080706]">
                        QR
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ) : null}
            </Animated.View>
          ) : null}

          {/* Featured Concert Poster Hero */}
          <Animated.View className="mt-7" entering={FadeInDown.duration(400).delay(80)}>
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#FBBF24]">
                FEATURED CONCERT
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/explore')}
                className="flex-row items-center">
                <Text className="text-[11px] font-bold text-[#A1A1AA]">See All</Text>
                <ArrowRight color="#A1A1AA" size={12} style={{ marginLeft: 4 }} />
              </Pressable>
            </View>

            {loading ? (
              <View className="h-[260px] items-center justify-center rounded-xl border border-[#242424] bg-[#121212]">
                <ActivityIndicator color="#FBBF24" />
              </View>
            ) : featured ? (
              <Pressable
                className="overflow-hidden rounded-xl border border-[#2C2C2C] bg-[#121212]"
                onPress={() => router.push(`/event/${featured.id}`)}>
                <View className="h-[230px]">
                  <Image
                    contentFit="cover"
                    source={{ uri: getEventImage(featured.image) }}
                    style={StyleSheet.absoluteFill}
                    transition={240}
                  />
                  <LinearGradient
                    colors={['rgba(8,7,6,0.12)', 'rgba(8,7,6,0.52)', '#121212']}
                    locations={[0, 0.58, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <View className="absolute left-4 top-4 bg-[#080706]/90 px-2.5 py-1">
                    <Text className="font-mono text-[9px] font-black uppercase tracking-[1.8px] text-[#FBBF24]">
                      {featured.sales_status === 'open' ? 'TICKETS ON SALE' : featured.sales_status.toUpperCase()}
                    </Text>
                  </View>
                  <View className="absolute bottom-3 left-4 right-4">
                    <Text className="text-[23px] font-black leading-[26px] tracking-[-0.5px] text-white">
                      {featured.title}
                    </Text>
                    <View className="mt-2 flex-row flex-wrap items-center gap-3">
                      <View className="flex-row items-center">
                        <CalendarDays color="#FBBF24" size={12} />
                        <Text className="ml-1.5 font-mono text-[11px] font-bold text-[#E4E4E7]">
                          {formatEventDate(featured.event_date).label}
                        </Text>
                      </View>
                      <View className="flex-row items-center">
                        <MapPin color="#A1A1AA" size={12} />
                        <Text className="ml-1 text-[11px] text-[#A1A1AA]" numberOfLines={1}>
                          {featured.location}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View className="flex-row items-center justify-between border-t border-white/10 px-4 py-3.5">
                  <View>
                    <Text className="font-mono text-[9px] uppercase tracking-[1.4px] text-[#71717A]">
                      STARTING FROM
                    </Text>
                    <Text className="mt-0.5 text-[16px] font-black text-white">
                      {getMinPrice(featured) > 0 ? formatIdr(getMinPrice(featured)) : 'TBA'}
                    </Text>
                  </View>
                  <View className="flex-row items-center rounded-lg bg-[#FBBF24] px-4 py-2.5">
                    <Text className="text-[11px] font-black tracking-[1.2px] text-[#080706]">
                      GET TICKETS
                    </Text>
                    <ArrowRight color="#080706" size={13} style={{ marginLeft: 5 }} />
                  </View>
                </View>
              </Pressable>
            ) : (
              <Pressable
                className="items-center rounded-xl border border-[#242424] bg-[#121212] px-5 py-9"
                onPress={() => router.push('/(tabs)/explore')}>
                <Compass color="#FBBF24" size={24} />
                <Text className="mt-3 text-[15px] font-bold text-white">Browse Live Concerts</Text>
                <Text className="mt-1 text-center text-[12px] text-[#A1A1AA]">
                  Explore upcoming shows, stadium seat maps, and official passes.
                </Text>
              </Pressable>
            )}
          </Animated.View>

          {/* Upcoming Shows */}
          {upcoming.length > 0 ? (
            <Animated.View className="mt-8" entering={FadeInDown.duration(400).delay(110)}>
              <Text className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#FBBF24]">
                UPCOMING SHOWS
              </Text>
              <View className="gap-3">
                {upcoming.map((ev) => {
                  const price = getMinPrice(ev);
                  return (
                    <Pressable
                      key={ev.id}
                      className="flex-row overflow-hidden rounded-xl border border-[#242424] bg-[#121212]"
                      onPress={() => router.push(`/event/${ev.id}`)}>
                      <Image
                        contentFit="cover"
                        source={{ uri: getEventImage(ev.image) }}
                        style={{ width: 96, height: 106, backgroundColor: '#1C1C1C' }}
                        transition={200}
                      />
                      <View className="flex-1 justify-between p-3.5">
                        <View>
                          <Text className="font-mono text-[10px] font-bold tracking-[1.4px] text-[#FBBF24]">
                            {formatEventDate(ev.event_date).label}
                          </Text>
                          <Text className="mt-0.5 text-[15px] font-black text-white" numberOfLines={1}>
                            {ev.title}
                          </Text>
                          <Text className="mt-0.5 text-[11px] text-[#A1A1AA]" numberOfLines={1}>
                            {ev.location}
                          </Text>
                        </View>
                        <View className="mt-2 flex-row items-center justify-between border-t border-white/5 pt-2">
                          <Text className="text-[12px] font-extrabold text-white">
                            {price > 0 ? formatIdr(price) : 'TBA'}
                          </Text>
                          <ArrowUpRight color="#FBBF24" size={14} />
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </Animated.View>
          ) : null}

          {/* Festival Articles */}
          {articles.length > 0 ? (
            <Animated.View className="mt-8" entering={FadeInDown.duration(400).delay(140)}>
              <View className="mb-3 flex-row items-center justify-between">
                <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#FBBF24]">
                  FESTIVAL ARTICLES
                </Text>
                <Text className="font-mono text-[10px] text-[#71717A]">
                  {String(articles.length).padStart(2, '0')} STORIES
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12 }}>
                {articles.map((article) => (
                  <Pressable
                    key={article.id}
                    className="w-[252px] overflow-hidden rounded-xl border border-[#242424] bg-[#121212]"
                    onPress={() =>
                      router.push({
                        pathname: '/articles/[slug]',
                        params: { slug: article.slug },
                      })
                    }>
                    <View className="h-[126px] w-full bg-[#1C1C1C]">
                      <Image
                        contentFit="cover"
                        source={{ uri: getArticleCover(article.cover_image) }}
                        style={StyleSheet.absoluteFill}
                        transition={200}
                      />
                      <View className="absolute left-3 top-3 bg-[#080706]/90 px-2 py-0.5">
                        <Text className="font-mono text-[9px] font-bold uppercase tracking-[1.5px] text-[#FBBF24]">
                          {article.category}
                        </Text>
                      </View>
                    </View>
                    <View className="p-3.5">
                      <Text className="font-mono text-[9px] text-[#A1A1AA]">
                        {formatArticleDate(article.published_at ?? article.created_at)} ·{' '}
                        {estimateReadMinutes(article.content)} min read
                      </Text>
                      <Text
                        className="mt-1.5 text-[14px] font-black leading-[19px] text-white"
                        numberOfLines={2}>
                        {article.title}
                      </Text>
                      <View className="mt-3 flex-row items-center justify-between border-t border-white/5 pt-2.5">
                        <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#FBBF24]">
                          READ STORY
                        </Text>
                        <ArrowUpRight color="#FBBF24" size={13} />
                      </View>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </Animated.View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
