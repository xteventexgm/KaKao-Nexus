import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { StatusPill, type PillTone } from '@/components/ui/StatusPill';
import type { KpiCard } from '@/lib/api/types';
import { useTheme } from '@/theme/theme-context';
import { FONTS, SPACING, tabularStyle } from '@/theme/tokens';

function formatKpiValue(value: number, unit: string): string {
  if (unit === 'USD') {
    return `$${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }
  if (unit === '%') return `${value.toFixed(1)}%`;
  if (unit === 'h') return `${value.toFixed(1)}h`;
  if (unit === 'x') return `${value.toFixed(2)}x`;
  return String(value);
}

function mapStatusTone(status: KpiCard['status']): PillTone {
  if (status === 'VERDE') return 'optimal';
  if (status === 'AMBAR') return 'warning';
  return 'critical';
}

export const KpiTile = React.memo(function KpiTile({ kpi, highlighted = false }: { kpi: KpiCard; highlighted?: boolean }) {
  const { colors } = useTheme();
  const hasData = kpi.hasData !== false;
  const tone: PillTone = hasData ? mapStatusTone(kpi.status) : 'warning';
  const badgeLabel = hasData ? kpi.status : 'SIN DATOS';

  return (
    <SurfaceCard
      variant={highlighted ? 'aurea' : 'default'}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <Text style={[styles.code, { color: highlighted ? colors.aurea : colors.textMuted }]}>
          {kpi.code}
        </Text>
        <StatusPill label={badgeLabel} tone={tone} />
      </View>
      <Text
        style={[
          hasData ? styles.value : styles.noDataValue,
          tabularStyle,
          { color: hasData ? colors.text : colors.textSecondary },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {hasData ? formatKpiValue(kpi.value, kpi.unit) : 'Sin datos'}
      </Text>
      <Text style={[styles.name, { color: colors.textSecondary }]} numberOfLines={2}>
        {kpi.name}
      </Text>
      <Text style={[styles.origin, { color: hasData ? colors.textMuted : colors.warning }]} numberOfLines={2}>
        {hasData
          ? `Meta ${formatKpiValue(kpi.target, kpi.unit)} · ${kpi.origin}`
          : (kpi.note ?? `Sin registros en ${kpi.origin}`)}
      </Text>
    </SurfaceCard>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '47%',
    padding: SPACING.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  code: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 11,
  },
  value: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  noDataValue: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 18,
    letterSpacing: -0.2,
  },
  name: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
    minHeight: 32,
  },
  origin: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    marginTop: 6,
  },
});
