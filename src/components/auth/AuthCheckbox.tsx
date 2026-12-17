import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

type AuthCheckboxProps = {
  checked: boolean;
  onPress: () => void;
  label: string;
  error?: string;
};

export function AuthCheckbox({ checked, onPress, label, error }: AuthCheckboxProps) {
  return (
    <View className="mt-1 gap-1.5">
      <Pressable
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        className="flex-row items-center gap-3 py-1">
        <View
          className={`h-5 w-5 items-center justify-center rounded border ${
            checked
              ? 'border-[#FBBF24] bg-[#FBBF24]'
              : error
                ? 'border-[#F87171] bg-[#0B0B0B]'
                : 'border-[#3F3F46] bg-[#0B0B0B]'
          }`}>
          {checked ? <Check color="#080706" size={13} strokeWidth={3} /> : null}
        </View>
        <Text className="flex-1 text-[12px] leading-[18px] text-[#A1A1AA]">{label}</Text>
      </Pressable>
      {error ? (
        <Text className="text-[11px] font-medium text-[#F87171]" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
