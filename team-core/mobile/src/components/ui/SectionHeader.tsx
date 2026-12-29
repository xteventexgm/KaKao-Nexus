import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/theme-context';
import { FONTS, SPACING } from '@/theme/tokens';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  display?: boolean;
}

export function SectionHeader({ title, subtitle, right, display = false }: SectionHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.textWrap}>
        <Text
          style={[
            display ? styles.displayTitle : styles.title,
            { color: colors.text },
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  textWrap: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  displayTitle: {
    fontFamily: FONTS.display,
    fontSize: 26,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
  },
});
