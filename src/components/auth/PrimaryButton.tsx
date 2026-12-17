import { ActivityIndicator, Pressable, Text } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

type PrimaryButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

export function PrimaryButton({ title, onPress, disabled = false, loading = false }: PrimaryButtonProps) {
  const pressScale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.get() }],
  }));
  const unavailable = disabled || loading;

  return (
    <Animated.View className="mt-[18px]" style={animatedStyle}>
      <Pressable
        onPress={onPress}
        disabled={unavailable}
        onPressIn={() => {
          if (!unavailable) pressScale.set(withTiming(0.985, { duration: 110, easing: Easing.linear }));
        }}
        onPressOut={() => {
          pressScale.set(withTiming(1, { duration: 140, easing: Easing.linear }));
        }}
        accessibilityRole="button"
        accessibilityState={{ disabled: unavailable, busy: loading }}
        className={`h-12 items-center justify-center rounded-md border border-[#FBBF24] bg-[#FBBF24] ${
          unavailable ? 'opacity-60' : 'active:opacity-85'
        }`}>
        {loading ? (
          <ActivityIndicator color="#080706" />
        ) : (
          <Text
            className="text-[12px] font-bold tracking-[1px] text-[#080706]"
            style={{ fontFamily: 'Arial' }}>
            {title}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}
