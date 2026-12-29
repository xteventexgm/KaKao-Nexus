import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/theme-context';
import { RADII, SPACING } from '@/theme/tokens';

export type SurfaceVariant = 'default' | 'elevated' | 'inset' | 'critical' | 'warning' | 'optimal' | 'aurea';

interface SurfaceCardProps {
  children: React.ReactNode;
  variant?: SurfaceVariant;
  style?: StyleProp<ViewStyle>;
  noPadding?: boolean;
}

export function SurfaceCard({ children, variant = 'default', style, noPadding = false }: SurfaceCardProps) {
  const { colors } = useTheme();

  const surfaceStyles: Record<SurfaceVariant, { backgroundColor: string; borderColor: string }> = {
    default: { backgroundColor: colors.surface, borderColor: colors.border },
    elevated: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
    inset: { backgroundColor: colors.inset, borderColor: colors.border },
    critical: { backgroundColor: colors.criticalSoft, borderColor: colors.critical },
    warning: { backgroundColor: colors.warningSoft, borderColor: colors.warning },
    optimal: { backgroundColor: colors.optimalSoft, borderColor: colors.optimal },
    aurea: { backgroundColor: colors.aureaSoft, borderColor: colors.aurea },
  };

  return (
    <View
      style={[
        styles.card,
        noPadding ? null : styles.padded,
        surfaceStyles[variant],
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
  },
  padded: {
    padding: SPACING.lg,
  },
});
