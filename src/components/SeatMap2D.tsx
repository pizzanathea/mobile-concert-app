import { LinearGradient } from 'expo-linear-gradient';
import { Check, X } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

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

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E'];
const SEATS_PER_ROW = 8;

export function SeatMap2D({
  categories,
  selectedCategoryId,
  onSelectCategory,
  occupiedSeats,
  selectedSeats,
  onToggleSeat,
  maxSelectable = 6,
}: SeatMap2DProps) {
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );

  const occupiedSet = useMemo(() => new Set(occupiedSeats.map((s) => s.toUpperCase())), [occupiedSeats]);
  const selectedSet = useMemo(() => new Set(selectedSeats.map((s) => s.toUpperCase())), [selectedSeats]);

  const rows = useMemo(() => {
    const capacity = Math.min(Math.max(selectedCategory?.quota ?? 24, 8), ROW_LETTERS.length * SEATS_PER_ROW);
    const rowCount = Math.ceil(capacity / SEATS_PER_ROW);
    const out: Array<{ letter: string; seats: string[] }> = [];
    let built = 0;
    for (let r = 0; r < rowCount; r += 1) {
      const letter = ROW_LETTERS[r] ?? 'E';
      const seats: string[] = [];
      for (let c = 1; c <= SEATS_PER_ROW && built < capacity; c += 1) {
        seats.push(`${letter}${c}`);
        built += 1;
      }
      out.push({ letter, seats });
    }
    return out;
  }, [selectedCategory?.quota]);

  return (
    <View className="rounded-2xl border border-[#282828] bg-[#141414] p-4">
      <Text className="mb-3 text-center text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">
        2D STAGE &amp; SEAT MAP
      </Text>

      {/* Stage Banner */}
      <View className="mb-4 overflow-hidden rounded-b-3xl rounded-t-lg border border-[#FBBF24]/40">
        <LinearGradient
          colors={['rgba(251,191,36,0.32)', 'rgba(251,191,36,0.06)']}
          style={{ paddingVertical: 12, alignItems: 'center' }}>
          <Text className="text-[11px] font-black tracking-[5px] text-[#FBBF24]">MAIN STAGE</Text>
        </LinearGradient>
      </View>

      {/* Interactive 2D Zone Blocks */}
      {categories.length > 0 ? (
        <View className="mb-5 gap-2">
          {categories.map((cat, idx) => {
            const active = cat.id === selectedCategoryId;
            return (
              <Pressable
                key={cat.id}
                className={`flex-row items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                  active
                    ? 'border-[#FBBF24] bg-[#241D0C]'
                    : 'border-[#2C2C2C] bg-[#1B1B1B]'
                }`}
                onPress={() => onSelectCategory(cat.id)}>
                <View className="flex-row items-center">
                  <View
                    className={`mr-2.5 h-5 w-5 items-center justify-center rounded-full ${
                      active ? 'bg-[#FBBF24]' : 'bg-[#2C2C2C]'
                    }`}>
                    <Text
                      className={`text-[10px] font-black ${
                        active ? 'text-[#0B0B0B]' : 'text-[#A1A1AA]'
                      }`}>
                      {idx + 1}
                    </Text>
                  </View>
                  <Text className={`text-[12px] font-extrabold ${active ? 'text-[#FBBF24]' : 'text-white'}`}>
                    ZONE {cat.name.toUpperCase()}
                  </Text>
                </View>
                <Text className="text-[11px] font-bold text-[#A1A1AA]">
                  {formatIdr(cat.price)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* 2D Seat Grid */}
      {selectedCategory ? (
        <View>
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-[11px] font-bold text-white">
              Pick seats ({selectedSeats.length}/{maxSelectable})
            </Text>
            <Text className="text-[10px] text-[#A1A1AA]">
              Zone: {selectedCategory.name}
            </Text>
          </View>

          <View className="gap-2">
            {rows.map((row) => (
              <View key={row.letter} className="flex-row items-center justify-center gap-1.5">
                <Text className="w-4 text-center font-mono text-[10px] font-bold text-[#71717A]">
                  {row.letter}
                </Text>
                {row.seats.map((seat, idx) => {
                  const isOccupied = occupiedSet.has(seat);
                  const isSelected = selectedSet.has(seat);
                  const aisleGap = idx === 3 ? 'mr-2.5' : '';
                  return (
                    <Pressable
                      key={seat}
                      disabled={isOccupied}
                      accessibilityLabel={`Seat ${seat} ${isOccupied ? 'occupied' : isSelected ? 'selected' : 'available'}`}
                      className={`h-8 flex-1 items-center justify-center rounded-lg border ${aisleGap} ${
                        isOccupied
                          ? 'border-[#3F1D1D] bg-[#241111]'
                          : isSelected
                            ? 'border-[#FBBF24] bg-[#FBBF24]'
                            : 'border-[#333333] bg-[#1E1E1E]'
                      }`}
                      onPress={() => onToggleSeat(seat)}>
                      {isOccupied ? (
                        <X color="#7F1D1D" size={12} />
                      ) : isSelected ? (
                        <Check color="#0B0B0B" size={12} strokeWidth={3} />
                      ) : (
                        <Text className="font-mono text-[9px] font-bold text-[#D4D4D8]">{seat}</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Legend */}
          <View className="mt-4 flex-row items-center justify-center gap-5 border-t border-[#242424] pt-3">
            <View className="flex-row items-center">
              <View className="h-3.5 w-3.5 rounded border border-[#333333] bg-[#1E1E1E]" />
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

          {selectedSeats.length > 0 ? (
            <View className="mt-3 flex-row flex-wrap items-center gap-1.5 rounded-xl border border-[#FBBF24]/30 bg-[#211B0D] px-3 py-2">
              <Text className="text-[10px] font-bold text-[#FBBF24]">KURSI DIPILIH:</Text>
              {selectedSeats.map((s) => (
                <View key={s} className="rounded-md bg-[#FBBF24] px-2 py-0.5">
                  <Text className="font-mono text-[10px] font-black text-[#0B0B0B]">{s}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
