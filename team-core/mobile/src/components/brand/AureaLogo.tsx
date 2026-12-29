import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AureaMarkIcon } from '@/components/icons/KakaoIcons';
import { useTheme } from '@/theme/theme-context';
import { FONTS } from '@/theme/tokens';

interface AureaLogoProps {
  compact?: boolean;
  subtitle?: string;
}

export function AureaLogo({ compact = false, subtitle = 'Aurea Kakao S.A.' }: AureaLogoProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <AureaMarkIcon size={compact ? 32 : 42} />
      <View style={styles.textWrap}>
        <Text
          style={[
            styles.wordmark,
            compact ? styles.wordmarkCompact : null,
            { color: colors.text },
          ]}
        >
          KAKAO NEXUS
        </Text>
        <Text style={[styles.subtitle, { color: colors.aurea }]}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textWrap: {
    marginLeft: 12,
  },
  wordmark: {
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    letterSpacing: 0.4,
    lineHeight: 24,
  },
  wordmarkCompact: {
    fontSize: 17,
    lineHeight: 20,
  },
  subtitle: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 10,
    letterSpacing: 1.1,
    marginTop: 2,
  },
});
