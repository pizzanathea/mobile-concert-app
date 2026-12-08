import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AuthColors } from './theme';

export type AuthInputRef = ComponentRef<typeof TextInput>;

type AuthInputProps = Omit<TextInputProps, 'ref' | 'style' | 'value'> & {
  label: string;
  value: string;
  error?: string;
  rightElement?: ReactNode;
  inputRef?: Ref<AuthInputRef>;
};

export function AuthInput({
  label,
  value,
  error,
  rightElement,
  inputRef,
  onFocus,
  onBlur,
  ...inputProps
}: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  const focusProgress = useSharedValue(0);
  const animatedBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      focusProgress.get(),
      [0, 1],
      [error ? AuthColors.error : AuthColors.border, AuthColors.primary]
    ),
  }));

  const handleFocus: TextInputProps['onFocus'] = (event) => {
    setFocused(true);
    focusProgress.set(withTiming(1, { duration: 180, easing: Easing.linear }));
    onFocus?.(event);
  };

  const handleBlur: TextInputProps['onBlur'] = (event) => {
    setFocused(false);
    focusProgress.set(withTiming(0, { duration: 180, easing: Easing.linear }));
    onBlur?.(event);
  };

  return (
    <View>
      <Animated.View
        className="relative h-12 flex-row items-center border-b bg-transparent"
        style={[animatedBorderStyle, error && !focused && { borderColor: AuthColors.error }]}>
        <Text
          className="w-[74px] shrink-0 text-[12px] leading-4 text-[#777777]"
          style={{ fontFamily: 'Arial' }}>
          {label}
        </Text>
        <View className="relative h-12 flex-1 justify-center">
          <TextInput
            {...inputProps}
            ref={inputRef}
            value={value}
            onFocus={handleFocus}
            onBlur={handleBlur}
            style={{
              width: '100%',
              height: 48,
              paddingVertical: 10,
              paddingLeft: 4,
              paddingRight: rightElement ? 40 : 4,
              color: AuthColors.text,
              fontSize: 14,
              fontFamily: 'Arial',
            }}
            placeholderTextColor={AuthColors.muted}
            accessibilityLabel={label}
            selectionColor={AuthColors.primary}
          />
          {rightElement ? (
            <View className="absolute right-0 top-0 h-12 items-center justify-center">
              {rightElement}
            </View>
          ) : null}
        </View>
      </Animated.View>
      {error ? (
        <Text className="mt-1 text-xs text-[#DC2626]" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
