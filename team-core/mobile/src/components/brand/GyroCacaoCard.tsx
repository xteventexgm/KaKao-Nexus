import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { DeviceMotion } from 'expo-sensors';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/theme-context';
import { RADII, SPRINGS } from '@/theme/tokens';

interface GyroCacaoCardProps {
  children: React.ReactNode;
  accentColor?: string;
}

/**
 * Tarjeta interactiva con inclinación 3D ligera (giroscopio DeviceMotion + arrastre táctil)
 * con fallback estático 2D garantizado si el dispositivo no posee sensor o tiene Reducir Movimiento.
 * Solo anima propiedades GPU (`transform` y `opacity`).
 */
export function GyroCacaoCard({ children, accentColor }: GyroCacaoCardProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    let subscription: { remove: () => void } | null = null;
    let active = true;

    DeviceMotion.isAvailableAsync()
      .then((available) => {
        if (!available || !active) return;
        DeviceMotion.setUpdateInterval(60);
        subscription = DeviceMotion.addListener((motion) => {
          const beta = motion.rotation?.beta ?? 0;
          const gamma = motion.rotation?.gamma ?? 0;
          tiltX.value = withSpring(Math.max(-1, Math.min(1, beta * 0.8)), SPRINGS.gentle);
          tiltY.value = withSpring(Math.max(-1, Math.min(1, gamma * 0.8)), SPRINGS.gentle);
        });
      })
      .catch(() => undefined);

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [reducedMotion, tiltX, tiltY]);

  const panGesture = Gesture.Pan()
    .minDistance(4)
    .onUpdate((evt) => {
      if (reducedMotion) return;
      tiltY.value = Math.max(-1, Math.min(1, evt.translationX / 120));
      tiltX.value = Math.max(-1, Math.min(1, -evt.translationY / 120));
    })
    .onEnd(() => {
      if (reducedMotion) return;
      tiltX.value = withSpring(0, SPRINGS.gentle);
      tiltY.value = withSpring(0, SPRINGS.gentle);
    });

  const sheenShift = useDerivedValue(() => interpolate(tiltY.value, [-1, 1], [-80, 80], Extrapolation.CLAMP));
  const sheenOpacity = useDerivedValue(() =>
    interpolate(Math.abs(tiltY.value) + Math.abs(tiltX.value), [0, 1.2], [0.06, 0.24], Extrapolation.CLAMP),
  );

  const cardStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      transform: [
        { perspective: 900 },
        { rotateX: `${interpolate(tiltX.value, [-1, 1], [-7, 7], Extrapolation.CLAMP)}deg` },
        { rotateY: `${interpolate(tiltY.value, [-1, 1], [-9, 9], Extrapolation.CLAMP)}deg` },
      ],
    };
  });

  const sheenStyle = useAnimatedStyle(() => ({
    opacity: sheenOpacity.value,
    transform: [{ translateX: sheenShift.value }, { rotate: '18deg' }],
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.outer,
          {
            backgroundColor: colors.elevated,
            borderColor: accentColor ?? colors.aurea,
          },
          cardStyle,
        ]}
      >
        {reducedMotion ? null : (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.sheen,
              { backgroundColor: accentColor ?? colors.aureaBright },
              sheenStyle,
            ]}
          />
        )}
        <View style={styles.inner}>{children}</View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 1.25,
    borderRadius: RADII.xl,
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: -60,
    bottom: -60,
    left: '40%',
    width: 90,
    borderRadius: 45,
  },
  inner: {
    padding: 18,
  },
});
