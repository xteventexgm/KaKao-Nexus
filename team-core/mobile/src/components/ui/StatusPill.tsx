import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII } from '@/theme/tokens';

export type PillTone = 'optimal' | 'warning' | 'critical' | 'aurea' | 'info' | 'neutral';

interface StatusPillProps {
  label: string;
  tone?: PillTone;
  mono?: boolean;
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function StatusPill({
  label,
  tone = 'neutral',
  mono = false,
  dot = false,
  style,
}: StatusPillProps) {
  const { colors } = useTheme();

  const toneMap: Record<PillTone, { bg: string; fg: string; border: string }> = {
    optimal: { bg: colors.optimalSoft, fg: colors.optimal, border: colors.optimal },
    warning: { bg: colors.warningSoft, fg: colors.warning, border: colors.warning },
    critical: { bg: colors.criticalSoft, fg: colors.critical, border: colors.critical },
    aurea: { bg: colors.aureaSoft, fg: colors.aurea, border: colors.aurea },
    info: { bg: colors.infoSoft, fg: colors.info, border: colors.info },
    neutral: { bg: colors.elevated, fg: colors.textSecondary, border: colors.borderStrong },
  };

  const t = toneMap[tone];

  return (
    <View style={[styles.pill, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      {dot ? <View style={[styles.dot, { backgroundColor: t.fg }]} /> : null}
      <Text
        style={[
          styles.text,
          mono ? styles.monoText : styles.sansText,
          { color: t.fg },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontSize: 11,
    lineHeight: 14,
  },
  sansText: {
    fontFamily: FONTS.sansSemiBold,
  },
  monoText: {
    fontFamily: FONTS.monoSemiBold,
  },
});
