import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import type { AiDegradedPayload } from '@/lib/api/types';
import { useTheme } from '@/theme/theme-context';
import { FONTS, SPACING, tabularStyle } from '@/theme/tokens';

export function AiDegradedCard({ payload }: { payload: AiDegradedPayload }) {
  const { colors } = useTheme();
  const cachedList = payload.cachedKpis?.kpis?.slice(0, 4) ?? [];

  return (
    <SurfaceCard variant="warning" style={styles.card}>
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: colors.warning }]}>Modo Contingencia IA (503)</Text>
        <StatusPill label={`Circuit ${payload.circuitState}`} tone="warning" mono />
      </View>

      <Text style={[styles.message, { color: colors.text }]}>{payload.message}</Text>

      <Text style={[styles.meta, { color: colors.textSecondary }]}>
        Motivo: {payload.reason} · trace_id: {payload.trace_id}
      </Text>

      {cachedList.length > 0 ? (
        <View style={[styles.kpiWrap, { borderTopColor: colors.borderStrong }]}>
          <Text style={[styles.kpiHeading, { color: colors.aurea }]}>
            Métricas cacheadas en Redis ({payload.cachedKpis?.scope ?? 'GLOBAL'})
          </Text>
          <View style={styles.kpiGrid}>
            {cachedList.map((k) => (
              <View key={k.code} style={[styles.kpiMini, { backgroundColor: colors.inset, borderColor: colors.border }]}>
                <Text style={[styles.kpiCode, { color: colors.textMuted }]}>{k.code}</Text>
                <Text style={[styles.kpiVal, tabularStyle, { color: colors.text }]}>
                  {k.value} {k.unit}
                </Text>
                <Text style={[styles.kpiName, { color: colors.textSecondary }]} numberOfLines={1}>
                  {k.name}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text style={[styles.meta, { color: colors.textMuted, marginTop: 8 }]}>
          Sin snapshot cachedKpis en Redis en este momento. Consulta la pestaña KPIs para refrescar caché.
        </Text>
      )}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: SPACING.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: FONTS.sansBold, fontSize: 14, flex: 1 },
  message: { fontFamily: FONTS.sans, fontSize: 13, lineHeight: 18, marginTop: 8 },
  meta: { fontFamily: FONTS.mono, fontSize: 10, marginTop: 6 },
  kpiWrap: { borderTopWidth: 1, marginTop: 12, paddingTop: 10 },
  kpiHeading: { fontFamily: FONTS.sansSemiBold, fontSize: 12, marginBottom: 8 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiMini: { width: '48%', borderWidth: 1, borderRadius: 10, padding: 8 },
  kpiCode: { fontFamily: FONTS.monoSemiBold, fontSize: 10 },
  kpiVal: { fontFamily: FONTS.monoSemiBold, fontSize: 15, marginTop: 2 },
  kpiName: { fontFamily: FONTS.sans, fontSize: 11, marginTop: 2 },
});
