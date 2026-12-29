import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AureaMarkIcon } from '@/components/icons/KakaoIcons';
import { FONTS, RADII } from '@/theme/tokens';

const INTRO_VIDEO = require('../../../assets/video/kakao-mobile-intro.mp4');
const INTRO_POSTER = require('../../../assets/video/intro-poster.png');

interface SplashIntroProps {
  onFinish: () => void;
}

export function SplashIntro({ onFinish }: SplashIntroProps) {
  const reducedMotion = useReducedMotion();
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.88);
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const player = useVideoPlayer(INTRO_VIDEO, (instance) => {
    instance.loop = false;
    instance.muted = true;
    if (!reducedMotion) {
      instance.play();
    }
  });

  useEffect(() => {
    if (reducedMotion) {
      const quickTimer = setTimeout(onFinish, 450);
      return () => clearTimeout(quickTimer);
    }

    logoScale.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
    logoOpacity.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });

    const doneTimer = setTimeout(onFinish, 3600);
    return () => clearTimeout(doneTimer);
  }, [logoOpacity, logoScale, onFinish, reducedMotion]);

  const emblemStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  return (
    <Pressable style={styles.root} onPress={onFinish} accessibilityRole="button" accessibilityLabel="Omitir introducción">
      <Image source={INTRO_POSTER} style={StyleSheet.absoluteFill} contentFit="cover" />
      {reducedMotion ? null : (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
        />
      )}
      <View style={styles.scrim} />

      <Animated.View style={[styles.center, emblemStyle]}>
        <AureaMarkIcon size={76} />
        <Text style={styles.title}>KAKAO NEXUS</Text>
        <Text style={styles.subtitle}>Aurea Kakao S.A. · Machala · Guayaquil · Quito</Text>
      </Animated.View>

      <View style={styles.footer}>
        <View style={styles.skipPill}>
          <Text style={styles.skipText}>Toca para omitir</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#120D0A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 13, 10, 0.42)',
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 30,
    color: '#F4EDE2',
    letterSpacing: 1.2,
    marginTop: 18,
  },
  subtitle: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 11,
    color: '#C99438',
    textAlign: 'center',
    marginTop: 8,
    letterSpacing: 0.4,
  },
  footer: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  skipPill: {
    borderWidth: 1,
    borderColor: 'rgba(201, 148, 56, 0.5)',
    backgroundColor: 'rgba(18, 13, 10, 0.72)',
    borderRadius: RADII.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  skipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: '#F4EDE2',
  },
});
