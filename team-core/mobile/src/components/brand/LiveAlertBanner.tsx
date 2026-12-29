import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII } from '@/theme/tokens';

export function LiveAlertBanner() {
  const { activeBanner, dismissBanner } = useRealtime();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  if (!activeBanner) return null;

  const isCritical = activeBanner.severity === 'CRITICA';
  const isInfo = activeBanner.severity === 'INFO';
  const accent = isCritical ? colors.critical : isInfo ? colors.optimal : colors.warning;
  const bg = isCritical ? '#2A1212' : isInfo ? '#10241C' : '#291E10';

  return (
    <Animated.View
      entering={SlideInUp.duration(220)}
      exiting={SlideOutUp.duration(180)}
      style={[
        styles.wrap,
        {
          top: Math.max(insets.top + 6, 12),
          backgroundColor: bg,
          borderColor: accent,
        },
      ]}
    >
      <Pressable
        style={styles.row}
        onPress={() => {
          dismissBanner();
          if (activeBanner.id.startsWith('apr-')) {
            router.push('/(tabs)/approvals');
          } else {
            router.push('/(tabs)/alerts');
          }
        }}
      >
        <Ionicons
          name={isCritical ? 'warning' : isInfo ? 'shield-checkmark' : 'notifications'}
          size={20}
          color={accent}
        />
        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: '#F4EDE2' }]} numberOfLines={1}>
            {activeBanner.title}
          </Text>
          <Text style={[styles.message, { color: '#CBBBAE' }]} numberOfLines={2}>
            {activeBanner.message}
          </Text>
        </View>
        <Pressable onPress={dismissBanner} hitSlop={10} accessibilityLabel="Cerrar notificación">
          <Ionicons name="close" size={18} color="#CBBBAE" />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 999,
    borderWidth: 1.25,
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    elevation: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textWrap: {
    flex: 1,
    marginHorizontal: 10,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  message: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    marginTop: 2,
  },
});
