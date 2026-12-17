import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type AppBrandHeaderProps = {
  section: string;
  rightSlot?: ReactNode;
};

export function AppBrandHeader({ section, rightSlot }: AppBrandHeaderProps) {
  return (
    <View className="mb-7 flex-row items-center justify-between border-b border-white/10 pb-4">
      <View className="flex-row items-baseline">
        <Text className="text-[19px] font-black tracking-[-0.6px] text-white">
          Z<Text className="text-[#FBBF24]">FEST</Text>
        </Text>
        <Text className="mx-2 text-[14px] text-white/25">/</Text>
        <Text className="font-mono text-[10px] font-bold uppercase tracking-[2.4px] text-[#A1A1AA]">
          {section}
        </Text>
      </View>
      {rightSlot ?? null}
    </View>
  );
}
