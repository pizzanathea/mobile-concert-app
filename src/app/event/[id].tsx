import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock,
  Heart,
  MapPin,
  Minus,
  Music2,
  Plus,
  Sparkles,
  Ticket,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeatMap2D } from '@/components/SeatMap2D';
import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import { isSignedIn } from '@/services/auth';
import {
  fetchEventCategories,
  fetchEventDetail,
  fetchEventOccupiedSeats,
  formatEventDate,
  formatIdr,
  formatStartTime,
  getArtistPhoto,
  getEventImage,
  type ApiEvent,
  type ApiOccupiedSeats,
  type ApiTicketCategory,
} from '@/services/events';
import { addFavorite, fetchFavorites, removeFavorite } from '@/services/favorites';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [categories, setCategories] = useState<ApiTicketCategory[]>([]);
  const [occupiedByCategory, setOccupiedByCategory] = useState<ApiOccupiedSeats[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) {
      setErrorMessage('Event ID is missing.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [detail, cats, seatsData, favData] = await Promise.all([
        fetchEventDetail(id),
        fetchEventCategories(id),
        fetchEventOccupiedSeats(id).catch(() => [] as ApiOccupiedSeats[]),
        isSignedIn() ? fetchFavorites().catch(() => null) : Promise.resolve(null),
      ]);
      setEvent(detail);
      setOccupiedByCategory(seatsData);
      if (favData) {
        setIsFavorite(favData.event_ids.includes(detail.id));
      }
      const list = cats.length > 0 ? cats : (detail.ticket_categories ?? []);
      setCategories(list);
      setSelectedCategoryId((prev) =>
        prev !== null && list.some((c) => c.id === prev) ? prev : (list[0]?.id ?? null)
      );
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setErrorMessage('Cannot reach backend server. Check your connection.');
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load event details.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedCategory = useMemo(
    () => categories.find((cat) => cat.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );

  const occupiedSeatsForSelected = useMemo(() => {
    if (selectedCategoryId === null) return [];
    return occupiedByCategory.find((item) => item.ticket_category_id === selectedCategoryId)?.occupied_seats ?? [];
  }, [occupiedByCategory, selectedCategoryId]);

  const maxSelectable = Math.min(6, Math.max(1, selectedCategory?.quota ?? 1));

  function handleSelectCategory(catId: number) {
    setSelectedCategoryId(catId);
    setSelectedSeats([]);
    setQuantity(1);
  }

  function handleToggleSeat(seatLabel: string) {
    setSelectedSeats((prev) => {
      if (prev.includes(seatLabel)) {
        const next = prev.filter((s) => s !== seatLabel);
        setQuantity(Math.max(1, next.length));
        return next;
      }
      if (prev.length >= maxSelectable) {
        return prev;
      }
      const next = [...prev, seatLabel];
      setQuantity(next.length);
      return next;
    });
  }

  const totalAmount = useMemo(() => {
    if (!selectedCategory) return 0;
    return Number(selectedCategory.price) * quantity;
  }, [selectedCategory, quantity]);

  const canOrder =
    event?.status === 'published' &&
    event?.sales_status === 'open' &&
    selectedCategory !== null &&
    selectedCategory.quota > 0 &&
    quantity > 0;

  function handleProceedCheckout() {
    if (!event || !selectedCategory || !canOrder) return;
    router.push({
      pathname: '/checkout',
      params: {
        eventId: String(event.id),
        categoryId: String(selectedCategory.id),
        quantity: String(quantity),
        ...(selectedSeats.length > 0 ? { seats: selectedSeats.join(',') } : {}),
      },
    });
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#0B0B0B]">
        <StatusBar style="light" />
        <ActivityIndicator color="#FBBF24" size="large" />
        <Text className="mt-3 text-[13px] text-[#A1A1AA]">Loading concert details...</Text>
      </SafeAreaView>
    );
  }

  if (errorMessage || !event) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#0B0B0B] px-6">
        <StatusBar style="light" />
        <Text className="text-center text-[16px] font-bold text-white">
          {errorMessage ?? 'Concert not found.'}
        </Text>
        <View className="mt-5 flex-row gap-3">
          <Pressable
            className="rounded-xl border border-[#303030] px-5 py-3"
            onPress={() => router.back()}>
            <Text className="text-[12px] font-bold text-white">BACK</Text>
          </Pressable>
          <Pressable
            className="rounded-xl bg-[#FBBF24] px-5 py-3"
            onPress={() => void loadData()}>
            <Text className="text-[12px] font-extrabold text-[#0B0B0B]">RETRY</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const dateInfo = formatEventDate(event.event_date);
  const timeStr = formatStartTime(event.start_time);

  return (
    <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ alignItems: 'center' }}
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <View className="h-[290px]">
            <Image
              contentFit="cover"
              source={{ uri: getEventImage(event.image) }}
              style={StyleSheet.absoluteFill}
              transition={250}
            />
            <LinearGradient
              colors={['rgba(11,11,11,0.2)', 'rgba(11,11,11,0.45)', '#0B0B0B']}
              locations={[0, 0.55, 1]}
              style={StyleSheet.absoluteFill}
            />
            <Pressable
              accessibilityLabel="Go back"
              className="absolute left-5 top-4 h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60"
              onPress={() => router.back()}>
              <ArrowLeft color="#FFFFFF" size={18} />
            </Pressable>
            <Pressable
              accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className="absolute right-5 top-4 h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60"
              onPress={() => {
                if (!event) return;
                if (!isSignedIn()) {
                  router.push('/(auth)/login');
                  return;
                }
                const next = !isFavorite;
                setIsFavorite(next);
                const req = next ? addFavorite(event.id) : removeFavorite(event.id);
                void req.catch(() => setIsFavorite(!next));
              }}>
              <Heart
                color={isFavorite ? '#FBBF24' : '#FFFFFF'}
                fill={isFavorite ? '#FBBF24' : 'transparent'}
                size={18}
              />
            </Pressable>
            <View className="absolute bottom-5 left-5 right-5">
              <View className="mb-2.5 flex-row items-center self-start rounded-full border border-[#FBBF24]/50 bg-[#FBBF24]/15 px-3 py-1">
                <Sparkles color="#FBBF24" size={11} />
                <Text className="ml-1.5 text-[10px] font-extrabold tracking-[1.5px] text-[#FBBF24]">
                  {event.sales_status === 'open'
                    ? 'TICKETS ON SALE'
                    : event.sales_status === 'closed'
                      ? 'SALES CLOSED'
                      : 'COMING SOON'}
                </Text>
              </View>
              <Text className="text-[30px] font-black leading-[34px] tracking-[-0.8px] text-white">
                {event.title}
              </Text>
            </View>
          </View>

          <Animated.View className="px-5 pb-8 pt-2" entering={FadeInDown.duration(360)}>
            <View className="gap-3 rounded-2xl border border-[#282828] bg-[#171717] p-4">
              <View className="flex-row items-center">
                <CalendarDays color="#FBBF24" size={16} />
                <Text className="ml-3 text-[13px] font-semibold text-white">{dateInfo.label}</Text>
                {timeStr ? (
                  <>
                    <Clock color="#A1A1AA" size={15} style={{ marginLeft: 14 }} />
                    <Text className="ml-1.5 text-[13px] text-[#A1A1AA]">{timeStr} WIB</Text>
                  </>
                ) : null}
              </View>
              <View className="flex-row items-center border-t border-[#242424] pt-3">
                <MapPin color="#FBBF24" size={16} />
                <Text className="ml-3 flex-1 text-[13px] text-[#E4E4E7]">{event.location}</Text>
              </View>
            </View>

            <Text className="mt-5 text-[13px] leading-[21px] text-[#A1A1AA]">
              {event.description}
            </Text>

            {event.artists && event.artists.length > 0 ? (
              <View className="mt-6">
                <Text className="mb-3 text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">
                  LINEUP ARTISTS
                </Text>
                <View className="gap-2.5">
                  {event.artists.map((artist) => {
                    const photoUri = getArtistPhoto(artist.photo);
                    const meta = [artist.genre, artist.origin].filter(Boolean).join(' · ');
                    return (
                      <View
                        key={artist.id}
                        className="flex-row items-center rounded-xl border border-[#282828] bg-[#171717] p-3">
                        <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-[#303030] bg-[#0B0B0B]">
                          {photoUri ? (
                            <Image
                              contentFit="cover"
                              source={{ uri: photoUri }}
                              style={{ width: '100%', height: '100%' }}
                            />
                          ) : (
                            <Music2 color="#FBBF24" size={16} />
                          )}
                        </View>
                        <View className="ml-3 flex-1">
                          <Text className="text-[14px] font-bold text-white">{artist.name}</Text>
                          {meta ? (
                            <Text className="mt-0.5 text-[10px] font-semibold uppercase tracking-[1px] text-[#FBBF24]">
                              {meta}
                            </Text>
                          ) : null}
                          {artist.description ? (
                            <Text
                              className="mt-1 text-[11px] leading-[16px] text-[#A1A1AA]"
                              numberOfLines={2}>
                              {artist.description}
                            </Text>
                          ) : null}
                          {artist.instagram_url || artist.spotify_url ? (
                            <View className="mt-1.5 flex-row gap-3">
                              {artist.instagram_url ? (
                                <Pressable
                                  className="flex-row items-center"
                                  onPress={() => void Linking.openURL(artist.instagram_url!)}>
                                  <Text className="text-[10px] font-bold text-[#E4E4E7]">Instagram</Text>
                                  <ArrowUpRight color="#FBBF24" size={11} />
                                </Pressable>
                              ) : null}
                              {artist.spotify_url ? (
                                <Pressable
                                  className="flex-row items-center"
                                  onPress={() => void Linking.openURL(artist.spotify_url!)}>
                                  <Text className="text-[10px] font-bold text-[#E4E4E7]">Spotify</Text>
                                  <ArrowUpRight color="#34D399" size={11} />
                                </Pressable>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {categories.length > 0 ? (
              <View className="mt-7">
                <SeatMap2D
                  categories={categories}
                  maxSelectable={maxSelectable}
                  occupiedSeats={occupiedSeatsForSelected}
                  onSelectCategory={handleSelectCategory}
                  onToggleSeat={handleToggleSeat}
                  selectedCategoryId={selectedCategoryId}
                  selectedSeats={selectedSeats}
                />
              </View>
            ) : null}

            <View className="mt-7">
              <Text className="mb-3 text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">
                SELECT TICKET CATEGORY
              </Text>
              {categories.length === 0 ? (
                <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                  <Text className="text-[13px] text-[#A1A1AA]">
                    No ticket categories available for this concert yet.
                  </Text>
                </View>
              ) : (
                <View className="gap-3">
                  {categories.map((cat) => {
                    const selected = cat.id === selectedCategoryId;
                    return (
                      <Pressable
                        key={cat.id}
                        className={`rounded-2xl border p-4 ${
                          selected
                            ? 'border-[#FBBF24] bg-[#211B0D]'
                            : 'border-[#282828] bg-[#171717]'
                        }`}
                        onPress={() => handleSelectCategory(cat.id)}>
                        <View className="flex-row items-center justify-between">
                          <View className="flex-row flex-1 items-center pr-3">
                            <View
                              className={`mr-3 h-5 w-5 items-center justify-center rounded-full border ${
                                selected
                                  ? 'border-[#FBBF24] bg-[#FBBF24]'
                                  : 'border-[#52525B] bg-transparent'
                              }`}>
                              {selected ? <Check color="#0B0B0B" size={12} strokeWidth={3} /> : null}
                            </View>
                            <View className="flex-1">
                              <Text className="text-[15px] font-bold text-white">{cat.name}</Text>
                              <Text className="mt-0.5 text-[11px] text-[#A1A1AA]">
                                Quota: {cat.quota} tickets
                              </Text>
                            </View>
                          </View>
                          <Text className="text-[16px] font-black text-[#FBBF24]">
                            {formatIdr(cat.price)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {selectedCategory ? (
              <View className="mt-6 flex-row items-center justify-between rounded-2xl border border-[#282828] bg-[#171717] p-4">
                <View>
                  <Text className="text-[10px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                    {selectedSeats.length > 0
                      ? `QUANTITY (${selectedSeats.length} SEAT${selectedSeats.length > 1 ? 'S' : ''})`
                      : 'QUANTITY'}
                  </Text>
                  <Text className="mt-1 text-[17px] font-black text-white">
                    {formatIdr(totalAmount)}
                  </Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <Pressable
                    className="h-9 w-9 items-center justify-center rounded-full border border-[#383838] bg-[#242424]"
                    onPress={() => {
                      if (selectedSeats.length > 0) {
                        const next = selectedSeats.slice(0, -1);
                        setSelectedSeats(next);
                        setQuantity(Math.max(1, next.length));
                      } else {
                        setQuantity((q) => Math.max(1, q - 1));
                      }
                    }}>
                    <Minus color="#FFFFFF" size={16} />
                  </Pressable>
                  <Text className="min-w-[26px] text-center text-[16px] font-black text-white">
                    {quantity}
                  </Text>
                  <Pressable
                    disabled={selectedSeats.length > 0}
                    className={`h-9 w-9 items-center justify-center rounded-full border border-[#383838] bg-[#242424] ${
                      selectedSeats.length > 0 ? 'opacity-40' : ''
                    }`}
                    onPress={() =>
                      setQuantity((q) => Math.min(Math.max(1, selectedCategory.quota), q + 1))
                    }>
                    <Plus color="#FFFFFF" size={16} />
                  </Pressable>
                </View>
              </View>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>

      <View className="items-center border-t border-[#242424] bg-[#0B0B0B] px-5 py-4">
        <View className="w-full max-w-[640px]">
          <Pressable
            disabled={!canOrder}
            className={`h-[52px] flex-row items-center justify-center rounded-xl ${
              canOrder ? 'bg-[#FBBF24]' : 'bg-[#242424]'
            }`}
            onPress={handleProceedCheckout}>
            <Ticket color={canOrder ? '#0B0B0B' : '#71717A'} size={18} />
            <Text
              className={`ml-2 text-[12px] font-extrabold tracking-[1px] ${
                canOrder ? 'text-[#0B0B0B]' : 'text-[#71717A]'
              }`}>
              {event.sales_status !== 'open'
                ? 'SALES NOT OPEN'
                : !selectedCategory
                  ? 'NO CATEGORY SELECTED'
                  : `ORDER TICKETS · ${formatIdr(totalAmount)}`}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
