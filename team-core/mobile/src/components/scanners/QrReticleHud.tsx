import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/theme-context';

const RETICLE_SIZE = 244;

export function QrReticleHud() {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0.5);

  useEffect(() => {
    if (reducedMotion) return;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [progress, reducedMotion]);

  const laserTranslateY = useDerivedValue(() => progress.value * (RETICLE_SIZE - 24));
  const laserStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: laserTranslateY.value }],
    opacity: reducedMotion ? 0.85 : 0.72 + Math.sin(progress.value * Math.PI) * 0.28,
  }));

  return (
    <View style={styles.container} pointerEvents="none">
      <View style={[styles.corner, styles.topLeft, { borderColor: colors.aurea }]} />
      <View style={[styles.corner, styles.topRight, { borderColor: colors.aurea }]} />
      <View style={[styles.corner, styles.bottomLeft, { borderColor: colors.aurea }]} />
      <View style={[styles.corner, styles.bottomRight, { borderColor: colors.aurea }]} />
      <Animated.View style={[styles.laser, { backgroundColor: colors.optimal }, laserStyle]} />
    </View>
  );
}

const CORNER_LEN = 34;

const styles = StyleSheet.create({
  container: {
    width: RETICLE_SIZE,
    height: RETICLE_SIZE,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_LEN,
    height: CORNER_LEN,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 14,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 14,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 14,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 14,
  },
  laser: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 12,
    height: 2.5,
    borderRadius: 2,
  },
});
