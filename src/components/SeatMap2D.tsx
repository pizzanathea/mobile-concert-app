import { LinearGradient } from 'expo-linear-gradient';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MoveHorizontal,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatIdr, type ApiTicketCategory } from '@/services/events';

type SeatMap2DProps = {
  categories: ApiTicketCategory[];
  selectedCategoryId: number | null;
  onSelectCategory: (categoryId: number) => void;
  occupiedSeats: string[];
  selectedSeats: string[];
  onToggleSeat: (seatLabel: string) => void;
  maxSelectable?: number;
};

type StadiumSeat = {
  fullLabel: string;
  shortLabel: string;
  legacyLabel: string | null;
};

type StadiumRow = {
  letter: string;
  seats: StadiumSeat[];
};

type StadiumSection = {
  code: string;
  position: 'Kiri' | 'Tengah' | 'Kanan';
  area: 'Depan' | 'Belakang';
  fullTitle: string;
  rows: StadiumRow[];
  totalSeats: number;
};

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const SEATS_PER_ROW = 12;

const STADIUM_LAYOUT: Array<{
  code: string;
  position: 'Kiri' | 'Tengah' | 'Kanan';
  area: 'Depan' | 'Belakang';
  fullTitle: string;
}> = [
  { code: 'S1', position: 'Kiri', area: 'Depan', fullTitle: 'Depan · Kiri' },
  { code: 'S2', position: 'Tengah', area: 'Depan', fullTitle: 'Depan · Tengah' },
  { code: 'S3', position: 'Kanan', area: 'Depan', fullTitle: 'Depan · Kanan' },
  { code: 'S4', position: 'Kiri', area: 'Belakang', fullTitle: 'Belakang · Kiri' },
  { code: 'S5', position: 'Tengah', area: 'Belakang', fullTitle: 'Belakang · Tengah' },
  { code: 'S6', position: 'Kanan', area: 'Belakang', fullTitle: 'Belakang · Kanan' },
];

function buildStadiumSections(): StadiumSection[] {
  return STADIUM_LAYOUT.map((sec, secIdx) => {
    const rows: StadiumRow[] = ROW_LETTERS.map((letter) => ({
      letter,
      seats: Array.from({ length: SEATS_PER_ROW }, (_, idx) => {
        const shortLabel = `${letter}${idx + 1}`;
        return {
          fullLabel: `${sec.code}-${shortLabel}`,
          shortLabel,
          legacyLabel: secIdx === 0 ? shortLabel : null,
        };
      }),
    }));
    return {
      ...sec,
      rows,
      totalSeats: ROW_LETTERS.length * SEATS_PER_ROW,
    };
  });
}

const STADIUM_SECTIONS = buildStadiumSections();

export function SeatMap2D({
  categories,
  selectedCategoryId,
  onSelectCategory,
  occupiedSeats,
  selectedSeats,
  onToggleSeat,
  maxSelectable = 6,
}: SeatMap2DProps) {
  // Start on "Depan · Tengah" (S2) as the natural focal point of the stadium
  const [activeSectionIdx, setActiveSectionIdx] = useState(1);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );

  const occupiedSet = useMemo(
    () => new Set(occupiedSeats.map((s) => s.toUpperCase())),
    [occupiedSeats]
  );
  const selectedSet = useMemo(
    () => new Set(selectedSeats.map((s) => s.toUpperCase())),
    [selectedSeats]
  );

  useEffect(() => {
    setActiveSectionIdx(1);
  }, [selectedCategoryId]);

  const activeSection = STADIUM_SECTIONS[activeSectionIdx] ?? STADIUM_SECTIONS[1];

  const isSeatOccupied = (seat: StadiumSeat) =>
    occupiedSet.has(seat.fullLabel) ||
    (seat.legacyLabel !== null && occupiedSet.has(seat.legacyLabel));

  const sectionSelectedCounts = useMemo(() => {
    return STADIUM_SECTIONS.map((sec) => {
      let count = 0;
      for (const row of sec.rows) {
        for (const seat of row.seats) {
          if (selectedSet.has(seat.fullLabel)) count += 1;
        }
      }
      return count;
    });
  }, [selectedSet]);

  const sectionOccupiedCounts = useMemo(() => {
    return STADIUM_SECTIONS.map((sec) => {
      let count = 0;
      for (const row of sec.rows) {
        for (const seat of row.seats) {
          if (
            occupiedSet.has(seat.fullLabel) ||
            (seat.legacyLabel !== null && occupiedSet.has(seat.legacyLabel))
          ) {
            count += 1;
          }
        }
      }
      return count;
    });
  }, [occupiedSet]);

  function renderPositionSelector(compact: boolean) {
    const frontIndices = [0, 1, 2];
    const backIndices = [3, 4, 5];

    const renderRow = (label: string, indices: number[]) => (
      <View className="mt-2.5">
        <Text className="mb-1.5 text-center text-[9px] font-bold uppercase tracking-[2px] text-[#71717A]">
          {label}
        </Text>
        <View className="flex-row gap-2">
          {indices.map((idx) => {
            const sec = STADIUM_SECTIONS[idx];
            const active = idx === activeSectionIdx;
            const picked = sectionSelectedCounts[idx] ?? 0;
            return (
              <Pressable
                key={sec.code}
                onPress={() => setActiveSectionIdx(idx)}
                className={`flex-1 items-center rounded-xl border py-2.5 ${
                  active
                    ? 'border-[#FBBF24] bg-[#FBBF24]'
                    : 'border-[#2E2E2E] bg-[#181818]'
                }`}>
                <View className="flex-row items-center gap-1">
                  <Text
                    className={`text-[12px] font-black ${
                      active ? 'text-[#0B0B0B]' : 'text-white'
                    }`}>
                    {sec.position}
                  </Text>
                  {picked > 0 ? (
                    <View
                      className={`rounded px-1.5 py-0.5 ${
                        active ? 'bg-[#0B0B0B]' : 'bg-[#FBBF24]'
                      }`}>
                      <Text
                        className={`font-mono text-[9px] font-black ${
                          active ? 'text-[#FBBF24]' : 'text-[#0B0B0B]'
                        }`}>
                        {picked}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  className={`mt-0.5 font-mono text-[9px] font-bold ${
                    active ? 'text-[#0B0B0B]/70' : 'text-[#71717A]'
                  }`}>
                  Blok {sec.code}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );

    return (
      <View className="mb-4 rounded-xl border border-[#242424] bg-[#0F0F0F] p-3">
        {/* Stage + Catwalk */}
        <View className="items-center">
          <View className="w-[82%] overflow-hidden rounded-b-2xl rounded-t-md border border-[#FBBF24]/50">
            <LinearGradient
              colors={['rgba(251,191,36,0.34)', 'rgba(251,191,36,0.08)']}
              style={{ paddingVertical: compact ? 8 : 10, alignItems: 'center' }}>
              <Text className="text-[10px] font-black tracking-[4px] text-[#FBBF24]">
                PANGGUNG UTAMA
              </Text>
            </LinearGradient>
          </View>
          <View className="h-3 w-12 rounded-b-md border-x border-b border-[#FBBF24]/35 bg-[#FBBF24]/15" />
        </View>

        {renderRow('Depan · Dekat Panggung', frontIndices)}
        {renderRow('Belakang · Tribun', backIndices)}
      </View>
    );
  }

  function renderSeatGrid(isFullscreen: boolean) {
    const seatWidth = isFullscreen ? 46 : 42;
    const seatHeight = isFullscreen ? 40 : 36;
    const availableInBlock =
      activeSection.totalSeats - (sectionOccupiedCounts[activeSectionIdx] ?? 0);

    return (
      <View>
        {/* Clean Active Block Header with Prev/Next Switcher */}
        <View className="mb-2.5 flex-row items-center justify-between rounded-xl border border-[#262626] bg-[#181818] px-3 py-2">
          <Pressable
            disabled={activeSectionIdx === 0}
            onPress={() => setActiveSectionIdx((i) => Math.max(0, i - 1))}
            className={`h-8 w-8 items-center justify-center rounded-lg border ${
              activeSectionIdx === 0
                ? 'border-[#242424] bg-[#121212] opacity-35'
                : 'border-[#383838] bg-[#222222]'
            }`}>
            <ChevronLeft color="#FFFFFF" size={16} />
          </Pressable>

          <View className="items-center px-2">
            <Text className="text-[12px] font-black tracking-wide text-white">
              {activeSection.fullTitle.toUpperCase()} ({activeSection.code})
            </Text>
            <Text className="mt-0.5 text-[10px] text-[#A1A1AA]">
              {availableInBlock} kursi kosong · Baris A–H (12 kursi/baris)
            </Text>
          </View>

          <Pressable
            disabled={activeSectionIdx >= STADIUM_SECTIONS.length - 1}
            onPress={() =>
              setActiveSectionIdx((i) => Math.min(STADIUM_SECTIONS.length - 1, i + 1))
            }
            className={`h-8 w-8 items-center justify-center rounded-lg border ${
              activeSectionIdx >= STADIUM_SECTIONS.length - 1
                ? 'border-[#242424] bg-[#121212] opacity-35'
                : 'border-[#383838] bg-[#222222]'
            }`}>
            <ChevronRight color="#FFFFFF" size={16} />
          </Pressable>
        </View>

        <View className="mb-2 flex-row items-center justify-center gap-1.5">
          <MoveHorizontal color="#FBBF24" size={12} />
          <Text className="text-[10px] font-semibold text-[#A1A1AA]">
            Geser kiri / kanan untuk kursi 1–12 di blok ini
          </Text>
        </View>

        {/* Wide Scrollable Stadium Grid (8 Rows x 12 Seats = 96 Seats per Block) */}
        <View className="rounded-xl border border-[#262626] bg-[#0D0D0D] py-3">
          <Text className="mb-2.5 text-center text-[9px] font-extrabold tracking-[3px] text-[#FBBF24]/80">
            ▲ ARAH PANGGUNG ▲
          </Text>

          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8 }}>
            <View className="gap-2">
              {activeSection.rows.map((row) => (
                <View key={row.letter} className="flex-row items-center">
                  <Text className="mr-2 w-5 text-center font-mono text-[11px] font-black text-[#71717A]">
                    {row.letter}
                  </Text>

                  <View className="flex-row items-center gap-1.5">
                    {row.seats.map((seat, idx) => {
                      const occupied = isSeatOccupied(seat);
                      const selected = selectedSet.has(seat.fullLabel);
                      // Center walkway aisle between seat 6 and 7
                      const aisleSpacer = idx === 5 ? 20 : 0;

                      return (
                        <View
                          key={seat.fullLabel}
                          style={aisleSpacer > 0 ? { marginRight: aisleSpacer } : undefined}>
                          <Pressable
                            disabled={occupied}
                            accessibilityLabel={`Kursi ${seat.fullLabel} ${
                              occupied ? 'terisi' : selected ? 'dipilih' : 'tersedia'
                            }`}
                            onPress={() => onToggleSeat(seat.fullLabel)}
                            style={{ width: seatWidth, height: seatHeight }}
                            className={`items-center justify-center overflow-hidden rounded-lg border ${
                              occupied
                                ? 'border-[#3F1D1D] bg-[#241111]'
                                : selected
                                  ? 'border-[#FBBF24] bg-[#FBBF24]'
                                  : 'border-[#343434] bg-[#1C1C1C]'
                            }`}>
                            <View
                              className={`absolute left-1.5 right-1.5 top-0.5 h-1 rounded-full ${
                                occupied
                                  ? 'bg-[#451A1A]'
                                  : selected
                                    ? 'bg-[#92400E]/45'
                                    : 'bg-[#3F3F46]'
                              }`}
                            />
                            {occupied ? (
                              <X color="#991B1B" size={14} />
                            ) : selected ? (
                              <View className="items-center">
                                <Check color="#0B0B0B" size={12} strokeWidth={3} />
                                <Text className="font-mono text-[8px] font-black text-[#0B0B0B]">
                                  {seat.shortLabel}
                                </Text>
                              </View>
                            ) : (
                              <Text className="mt-0.5 font-mono text-[10px] font-bold text-[#E4E4E7]">
                                {seat.shortLabel}
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>

                  <Text className="ml-2 w-5 text-center font-mono text-[11px] font-black text-[#71717A]">
                    {row.letter}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* Legend */}
        <View className="mt-3.5 flex-row items-center justify-center gap-5 border-t border-[#242424] pt-3">
          <View className="flex-row items-center">
            <View className="h-3.5 w-3.5 rounded border border-[#343434] bg-[#1C1C1C]" />
            <Text className="ml-1.5 text-[10px] text-[#A1A1AA]">Tersedia</Text>
          </View>
          <View className="flex-row items-center">
            <View className="h-3.5 w-3.5 rounded bg-[#FBBF24]" />
            <Text className="ml-1.5 text-[10px] text-[#A1A1AA]">Dipilih</Text>
          </View>
          <View className="flex-row items-center">
            <View className="h-3.5 w-3.5 rounded border border-[#3F1D1D] bg-[#241111]" />
            <Text className="ml-1.5 text-[10px] text-[#A1A1AA]">Terisi</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View className="rounded-2xl border border-[#282828] bg-[#141414] p-4">
      <View className="mb-3 flex-row items-center justify-between">
        <View>
          <Text className="text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">
            PILIH TEMPAT DUDUK
          </Text>
          <Text className="mt-0.5 text-[11px] text-[#A1A1AA]">
            6 Blok Stadion · 576 kursi (geser untuk jelajah)
          </Text>
        </View>
        <Pressable
          onPress={() => setFullscreenOpen(true)}
          className="flex-row items-center rounded-lg border border-[#FBBF24]/50 bg-[#241D0C] px-2.5 py-1.5">
          <Maximize2 color="#FBBF24" size={12} />
          <Text className="ml-1.5 text-[10px] font-extrabold text-[#FBBF24]">PERBESAR</Text>
        </Pressable>
      </View>

      {/* Ticket Zone Selector */}
      {categories.length > 0 ? (
        <View className="mb-4 flex-row flex-wrap gap-2">
          {categories.map((cat) => {
            const active = cat.id === selectedCategoryId;
            return (
              <Pressable
                key={cat.id}
                className={`min-w-[47%] flex-1 rounded-xl border px-3 py-2.5 ${
                  active
                    ? 'border-[#FBBF24] bg-[#241D0C]'
                    : 'border-[#2C2C2C] bg-[#1B1B1B]'
                }`}
                onPress={() => onSelectCategory(cat.id)}>
                <Text
                  numberOfLines={1}
                  className={`text-[12px] font-black ${
                    active ? 'text-[#FBBF24]' : 'text-white'
                  }`}>
                  {cat.name.toUpperCase()}
                </Text>
                <Text className="mt-0.5 text-[11px] font-bold text-[#D4D4D8]">
                  {formatIdr(cat.price)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Simple 6-Block Position Picker + Spacious Stadium Grid */}
      {selectedCategory ? (
        <View>
          {renderPositionSelector(true)}
          {renderSeatGrid(false)}

          {selectedSeats.length > 0 ? (
            <View className="mt-3.5 rounded-xl border border-[#FBBF24]/35 bg-[#211B0D] p-3">
              <View className="mb-1.5 flex-row items-center justify-between">
                <Text className="text-[10px] font-extrabold tracking-wider text-[#FBBF24]">
                  KURSI DIPILIH ({selectedSeats.length}/{maxSelectable})
                </Text>
                <Text className="text-[10px] text-[#A1A1AA]">Tap untuk batal</Text>
              </View>
              <View className="flex-row flex-wrap gap-1.5">
                {selectedSeats.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => onToggleSeat(s)}
                    className="flex-row items-center rounded-md bg-[#FBBF24] px-2.5 py-1">
                    <Text className="font-mono text-[10px] font-black text-[#0B0B0B]">{s}</Text>
                    <X color="#0B0B0B" size={11} style={{ marginLeft: 4 }} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Fullscreen Stadium Map Modal */}
      <Modal
        visible={fullscreenOpen}
        animationType="slide"
        onRequestClose={() => setFullscreenOpen(false)}>
        <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'bottom']}>
          <View className="flex-row items-center justify-between border-b border-[#242424] px-5 py-3.5">
            <View>
              <Text className="text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">
                PETA STADION LAYAR PENUH
              </Text>
              <Text className="mt-0.5 text-[15px] font-black text-white">
                {selectedCategory
                  ? `${selectedCategory.name} · ${formatIdr(selectedCategory.price)}/kursi`
                  : 'Pilih Kursi'}
              </Text>
            </View>
            <Pressable
              onPress={() => setFullscreenOpen(false)}
              className="h-9 w-9 items-center justify-center rounded-lg border border-[#303030] bg-[#181818]">
              <X color="#FFFFFF" size={18} />
            </Pressable>
          </View>

          <ScrollView
            className="flex-1 px-4 pt-4"
            contentContainerStyle={{ paddingBottom: 28 }}
            showsVerticalScrollIndicator={false}>
            {renderPositionSelector(false)}
            {renderSeatGrid(true)}
          </ScrollView>

          <View className="border-t border-[#242424] bg-[#121212] px-5 py-4">
            <View className="mb-3 flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                  Kursi Dipilih ({selectedSeats.length}/{maxSelectable})
                </Text>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 font-mono text-[12px] font-bold text-[#FBBF24]">
                  {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Belum ada kursi dipilih'}
                </Text>
              </View>
              {selectedCategory ? (
                <Text className="text-[16px] font-black text-white">
                  {formatIdr(Number(selectedCategory.price) * Math.max(1, selectedSeats.length))}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => setFullscreenOpen(false)}
              className="items-center rounded-xl bg-[#FBBF24] py-3.5">
              <Text className="text-[12px] font-black tracking-[1.5px] text-[#0B0B0B]">
                {selectedSeats.length > 0
                  ? `GUNAKAN ${selectedSeats.length} KURSI INI`
                  : 'KEMBALI KE DETAIL KONSER'}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
