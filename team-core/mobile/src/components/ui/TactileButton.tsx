import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPRINGS } from '@/theme/tokens';
import { hapticTap } from '@/lib/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'optimal';

interface TactileButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  accessibilityHint?: string;
}

export function TactileButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
  compact = false,
  accessibilityHint,
}: TactileButtonProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.035 }],
    opacity: disabled ? 0.48 : 1 - pressed.value * 0.08,
  }));

  const handlePressIn = useCallback(() => {
    if (disabled || loading) return;
    if (!reducedMotion) {
      pressed.value = withSpring(1, SPRINGS.snappy);
    }
  }, [disabled, loading, pressed, reducedMotion]);

  const handlePressOut = useCallback(() => {
    if (!reducedMotion) {
      pressed.value = withSpring(0, SPRINGS.snappy);
    }
  }, [pressed, reducedMotion]);

  const handlePress = useCallback(() => {
    if (disabled || loading) return;
    hapticTap();
    onPress();
  }, [disabled, loading, onPress]);

  const paletteMap: Record<ButtonVariant, { bg: string; border: string; text: string }> = {
    primary: { bg: colors.aurea, border: colors.aurea, text: colors.onAccent },
    optimal: { bg: colors.optimal, border: colors.optimal, text: '#FFFFFF' },
    secondary: { bg: colors.elevated, border: colors.borderStrong, text: colors.text },
    danger: { bg: colors.critical, border: colors.critical, text: '#FFFFFF' },
    ghost: { bg: 'transparent', border: colors.border, text: colors.textSecondary },
  };

  const token = paletteMap[variant];

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        { backgroundColor: token.bg, borderColor: token.border },
        animatedStyle,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={token.text} />
      ) : (
        <View style={styles.content}>
          {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
          <Text style={[styles.label, compact ? styles.labelCompact : null, { color: token.text }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regular: {
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  compact: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: 8,
  },
  label: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
    letterSpacing: 0.1,
  },
  labelCompact: {
    fontSize: 13,
  },
});
