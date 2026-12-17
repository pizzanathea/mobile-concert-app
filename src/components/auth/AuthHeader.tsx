import { Text, View } from 'react-native';

export function AuthHeader() {
  return (
    <View className="h-16 w-full justify-center border-b border-white/10 bg-[#080706] px-6 md:px-[4.25%]">
      <View className="w-full max-w-[1464px] self-center">
        <Text
          accessibilityLabel="Z FEST"
          className="text-[26px] font-black leading-[32px] tracking-[-1.2px] text-white"
          style={{ fontFamily: 'Arial' }}>
          Z<Text className="text-[#FBBF24]">FEST</Text>
        </Text>
      </View>
    </View>
  );
}
