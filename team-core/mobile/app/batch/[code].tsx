import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Line, Polyline, Circle } from 'react-native-svg';
import { GyroCacaoCard } from '@/components/brand/GyroCacaoCard';
import { FarmToBarCertIcon, QuarantineSealIcon } from '@/components/icons/KakaoIcons';
import { StatusPill, type PillTone } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import { ApiError } from '@/lib/api/client';
import { erpApi } from '@/lib/api/endpoints';
import type { BatchStatus, ClimateReading } from '@/lib/api/types';
import { canRequestQuarantineRelease, canViewApprovals } from '@/lib/rbac/permissions';
import { hapticError, hapticSuccess } from '@/lib/haptics';
import { useAuth } from '@/modules/auth/auth-context';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING, tabularStyle } from '@/theme/tokens';

function statusTone(status: BatchStatus): PillTone {
  if (status === 'DISPONIBLE') return 'optimal';
  if (status === 'CUARENTENA_CALIDAD') return 'critical';
  return 'warning';
}

function ClimateSparkline({ readings, color }: { readings: ClimateReading[]; color: string }) {
  const { colors } = useTheme();
  const ordered = [...readings].reverse();
  const temps = ordered.map((r) => Number(r.temperature_c)).filter((n) => Number.isFinite(n));
  if (temps.length === 0) return null;

  const width = 290;
  const height = 84;
  const pad = 10;
  const min = Math.min(16, ...temps) - 1;
  const max = Math.max(24, ...temps) + 1;
  const span = Math.max(1, max - min);

  const pts = temps.map((t, idx) => {
    const x = temps.length === 1 ? width / 2 : pad + (idx / (temps.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (t - min) / span) * (height - pad * 2);
    return { x, y, t };
  });

  const maxLineY = pad + (1 - (22 - min) / span) * (height - pad * 2);

  return (
    <View style={styles.chartWrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line x1={pad} y1={maxLineY} x2={width - pad} y2={maxLineY} stroke={colors.critical} strokeWidth={1} strokeDasharray="4 4" />
        <Polyline
          points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, i) => (
          <Circle key={`${p.x}-${i}`} cx={p.x} cy={p.y} r={3} fill={color} />
        ))}
      </Svg>
      <View style={styles.chartLegend}>
        <Text style={[styles.legendText, { color: colors.textMuted }]}>Mín {Math.min(...temps).toFixed(1)} °C</Text>
        <Text style={[styles.legendText, { color: colors.critical }]}>Límite 22.0 °C</Text>
        <Text style={[styles.legendText, { color: colors.textMuted }]}>Máx {Math.max(...temps).toFixed(1)} °C</Text>
      </View>
    </View>
  );
}

export default function BatchCertificateScreen() {
  const { code, public: publicFlag } = useLocalSearchParams<{ code: string; public?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { user } = useAuth();

  const isPublicMode = publicFlag === '1' || !user;

  const [releaseReason, setReleaseReason] = useState('');
  const [releaseSubmitting, setReleaseSubmitting] = useState(false);
  const [releaseResult, setReleaseResult] = useState<string | null>(null);
  const [releaseError, setReleaseError] = useState<string | null>(null);

  const batchQuery = useQuery({
    queryKey: ['batch-qr', code],
    queryFn: () => erpApi.getBatchByQr(String(code)),
    enabled: Boolean(code && !isPublicMode),
  });

  const publicBatchQuery = useQuery({
    queryKey: ['public-batch-qr', code],
    queryFn: () => erpApi.getPublicBatchByQr(String(code)),
    enabled: Boolean(code && isPublicMode),
  });

  const handleRequestRelease = useCallback(async () => {
    if (!batchQuery.data) return;
    setReleaseError(null);
    setReleaseResult(null);
    const reason = releaseReason.trim() || 'Inspección de calidad conforme tras estabilización térmica';
    setReleaseSubmitting(true);
    try {
      const approval = await erpApi.requestQuarantineRelease(batchQuery.data.qrCode, reason);
      hapticSuccess();
      setReleaseResult(`Solicitud creada: ${approval.approvalCode}`);
      setReleaseReason('');
      await queryClient.invalidateQueries({ queryKey: ['approvals'] });
    } catch (err) {
      hapticError();
      setReleaseError(
        err instanceof ApiError ? err.message : 'No se pudo solicitar la liberación.',
      );
    } finally {
      setReleaseSubmitting(false);
    }
  }, [batchQuery.data, queryClient, releaseReason]);

  const activeError = isPublicMode ? publicBatchQuery.error : batchQuery.error;
  const activeErrorTrace = activeError instanceof ApiError ? activeError.trace_id : undefined;

  if (isPublicMode) {
    const pub = publicBatchQuery.data;
    const isQuarantine = pub?.status === 'CUARENTENA_CALIDAD';
    const accent = isQuarantine ? colors.critical : pub?.status === 'DISPONIBLE' ? colors.optimal : colors.aurea;

    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: Math.max(insets.top + 12, 20), paddingBottom: Math.max(insets.bottom + 24, 32) },
          ]}
        >
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
            <Text style={[styles.headerCode, { color: colors.aurea }]}>QR Público</Text>
            <StatusPill label="Sin JWT" tone="info" mono />
          </View>

          {publicBatchQuery.isLoading ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color={colors.aurea} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                Verificando certificado público {code}...
              </Text>
            </View>
          ) : publicBatchQuery.isError || !pub ? (
            <SurfaceCard variant="critical">
              <Text style={[styles.errTitle, { color: colors.critical }]}>Lote no encontrado</Text>
              <Text style={[styles.errDesc, { color: colors.textSecondary }]}>
                {activeError instanceof Error ? activeError.message : `No existe el código ${code}.`}
              </Text>
              <TactileButton label="Volver" variant="secondary" onPress={() => router.back()} style={{ marginTop: 14 }} />
            </SurfaceCard>
          ) : (
            <>
              <GyroCacaoCard accentColor={accent}>
                <View style={styles.certHeader}>
                  {isQuarantine ? (
                    <QuarantineSealIcon size={30} color={colors.critical} />
                  ) : (
                    <FarmToBarCertIcon size={30} color={colors.aurea} />
                  )}
                  <StatusPill label={pub.status} tone={statusTone(pub.status)} dot mono />
                </View>

                <Text style={[styles.productName, { color: colors.text }]}>{pub.productName}</Text>
                <Text style={[styles.qrMono, { color: colors.aurea }]}>{pub.qrCode}</Text>

                <View style={[styles.certGrid, { borderTopColor: colors.border }]}>
                  <View style={styles.certField}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Finca de origen</Text>
                    <Text style={[styles.fieldValue, { color: colors.text }]}>{pub.originFarm}</Text>
                  </View>
                  <View style={styles.certField}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>SKU</Text>
                    <Text style={[styles.fieldValueMono, { color: colors.text }]}>{pub.sku}</Text>
                  </View>
                  <View style={styles.certField}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Cosecha</Text>
                    <Text style={[styles.fieldValueMono, { color: colors.text }]}>
                      {new Date(pub.harvestDate).toISOString().slice(0, 10)}
                    </Text>
                  </View>
                  <View style={styles.certField}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Vencimiento</Text>
                    <Text style={[styles.fieldValueMono, { color: colors.text }]}>
                      {pub.expiryDate ? new Date(pub.expiryDate).toISOString().slice(0, 10) : 'N/A'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.gyroHint, { color: colors.textMuted }]}>
                  Certificado público Finca-a-Barra · sin datos financieros internos
                </Text>
              </GyroCacaoCard>

              <Text style={[styles.sectionTitle, { color: colors.text }]}>Resumen térmico verificado</Text>
              <SurfaceCard>
                {pub.climateSummary.samplesCount > 0 ? (
                  <View style={styles.summaryRow}>
                    <View style={styles.summaryItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Temp. promedio</Text>
                      <Text style={[styles.stockQty, tabularStyle, { color: colors.text }]}>
                        {pub.climateSummary.avgTempC !== null ? `${pub.climateSummary.avgTempC.toFixed(1)} °C` : 'N/A'}
                      </Text>
                    </View>
                    <View style={styles.summaryItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Humedad prom.</Text>
                      <Text style={[styles.stockQty, tabularStyle, { color: colors.text }]}>
                        {pub.climateSummary.avgHumidityPct !== null ? `${pub.climateSummary.avgHumidityPct.toFixed(1)}%` : 'N/A'}
                      </Text>
                    </View>
                    <View style={styles.summaryItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Muestras</Text>
                      <Text style={[styles.stockQty, tabularStyle, { color: colors.aurea }]}>
                        {pub.climateSummary.samplesCount}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={[styles.emptyNote, { color: colors.textSecondary }]}>
                    Sin lecturas registradas todavía en iot.telemetry_climate para este lote.
                  </Text>
                )}
              </SurfaceCard>
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  const batch = batchQuery.data;
  const isQuarantine = batch?.status === 'CUARENTENA_CALIDAD';
  const accent = isQuarantine ? colors.critical : batch?.status === 'DISPONIBLE' ? colors.optimal : colors.aurea;
  const allowReleaseRequest = Boolean(user && isQuarantine && canRequestQuarantineRelease(user.role));

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: colors.bg }]} behavior="padding">
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: Math.max(insets.top + 12, 20), paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerCode, { color: colors.aurea }]} numberOfLines={1}>
            Certificado QR
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {batchQuery.isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.aurea} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
              Verificando trazabilidad de {code}...
            </Text>
          </View>
        ) : batchQuery.isError || !batch ? (
          <SurfaceCard variant="critical">
            <Text style={[styles.errTitle, { color: colors.critical }]}>
              {activeError instanceof ApiError && activeError.status === 403
                ? 'Acceso cross-sede denegado (403)'
                : 'Lote no encontrado'}
            </Text>
            <Text style={[styles.errDesc, { color: colors.textSecondary }]}>
              {activeError instanceof Error ? activeError.message : `No existe el código ${code}.`}
            </Text>
            {activeErrorTrace ? (
              <Text style={[styles.stockMeta, { color: colors.textMuted, marginTop: 6 }]}>
                trace_id: {activeErrorTrace}
              </Text>
            ) : null}
            <TactileButton label="Volver al escáner" variant="secondary" onPress={() => router.back()} style={{ marginTop: 14 }} />
          </SurfaceCard>
        ) : (
          <>
            {/* Interactive 3D Gyro Certificate Card */}
            <GyroCacaoCard accentColor={accent}>
              <View style={styles.certHeader}>
                {isQuarantine ? (
                  <QuarantineSealIcon size={30} color={colors.critical} />
                ) : (
                  <FarmToBarCertIcon size={30} color={colors.aurea} />
                )}
                <StatusPill label={batch.status} tone={statusTone(batch.status)} dot mono />
              </View>

              <Text style={[styles.productName, { color: colors.text }]}>{batch.product.name}</Text>
              <Text style={[styles.qrMono, { color: colors.aurea }]}>{batch.qrCode}</Text>

              <View style={[styles.certGrid, { borderTopColor: colors.border }]}>
                <View style={styles.certField}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Finca de origen</Text>
                  <Text style={[styles.fieldValue, { color: colors.text }]}>{batch.originFarm}</Text>
                </View>
                <View style={styles.certField}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>SKU</Text>
                  <Text style={[styles.fieldValueMono, { color: colors.text }]}>{batch.product.sku}</Text>
                </View>
                <View style={styles.certField}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Cosecha</Text>
                  <Text style={[styles.fieldValueMono, { color: colors.text }]}>
                    {new Date(batch.harvestDate).toISOString().slice(0, 10)}
                  </Text>
                </View>
                <View style={styles.certField}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Vencimiento</Text>
                  <Text style={[styles.fieldValueMono, { color: colors.text }]}>
                    {batch.expiryDate ? new Date(batch.expiryDate).toISOString().slice(0, 10) : 'N/A'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.gyroHint, { color: colors.textMuted }]}>
                Inclina o arrastra la tarjeta para inspeccionar el sello Finca-a-Barra
              </Text>
            </GyroCacaoCard>

            {isQuarantine && batch.quarantineNote ? (
              <SurfaceCard variant="critical" style={styles.sectionGap}>
                <Text style={[styles.errTitle, { color: colors.critical }]}>Motivo de cuarentena sanitaria</Text>
                <Text style={[styles.errDesc, { color: colors.text }]}>{batch.quarantineNote}</Text>
              </SurfaceCard>
            ) : null}

            {/* H-06: Explicit quarantine release request */}
            {allowReleaseRequest ? (
              <SurfaceCard variant="warning" style={styles.sectionGap}>
                <Text style={[styles.errTitle, { color: colors.warning }]}>
                  Solicitar liberación de cuarentena (H-06)
                </Text>
                <Text style={[styles.errDesc, { color: colors.textSecondary }]}>
                  Crea una solicitud LIBERACION_CUARENTENA sujeta a SoD (creador ≠ aprobador) para decisión móvil o firma bio-01.
                </Text>
                <TextInput
                  style={[
                    styles.reasonInput,
                    { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
                  ]}
                  placeholder="Motivo de inspección / estabilización térmica"
                  placeholderTextColor={colors.textMuted}
                  value={releaseReason}
                  onChangeText={setReleaseReason}
                />
                {releaseResult ? (
                  <SurfaceCard variant="optimal" style={{ marginTop: 10, padding: 10 }}>
                    <Text style={{ color: colors.optimal, fontFamily: FONTS.sansBold, fontSize: 12 }}>
                      {releaseResult}
                    </Text>
                    {user && canViewApprovals(user.role) ? (
                      <TactileButton
                        label="Abrir bandeja de aprobaciones"
                        variant="secondary"
                        compact
                        onPress={() => router.push('/(tabs)/approvals')}
                        style={{ marginTop: 8 }}
                      />
                    ) : null}
                  </SurfaceCard>
                ) : null}
                {releaseError ? (
                  <SurfaceCard variant="critical" style={{ marginTop: 10, padding: 10 }}>
                    <Text style={{ color: colors.critical, fontFamily: FONTS.sansMedium, fontSize: 12 }}>
                      {releaseError}
                    </Text>
                  </SurfaceCard>
                ) : null}
                <TactileButton
                  label="Solicitar liberación"
                  variant="primary"
                  loading={releaseSubmitting}
                  onPress={handleRequestRelease}
                  style={{ marginTop: 10 }}
                />
              </SurfaceCard>
            ) : null}

            {/* Stock per warehouse */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Stock actual por bóveda</Text>
            <View style={styles.stack}>
              {batch.inventoryStocks.map((st) => (
                <SurfaceCard key={st.id} style={styles.stockRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stockName, { color: colors.text }]}>{st.warehouse.name}</Text>
                    <Text style={[styles.stockMeta, { color: colors.textSecondary }]}>
                      {st.warehouse.id} · {st.warehouse.siteId}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.stockQty, tabularStyle, { color: colors.text }]}>
                      {Number(st.qtyOnHand).toFixed(1)} {batch.product.unit}
                    </Text>
                    {st.warehouse.dispatchBlocked ? (
                      <StatusPill label="Bloqueada" tone="critical" />
                    ) : null}
                  </View>
                </SurfaceCard>
              ))}
            </View>

            {/* Thermal history */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Historial térmico (TimescaleDB)</Text>
            <SurfaceCard>
              {batch.climateHistory.length > 0 ? (
                <ClimateSparkline readings={batch.climateHistory} color={accent} />
              ) : (
                <Text style={[styles.emptyNote, { color: colors.textSecondary }]}>
                  Aún no existen lecturas en iot.telemetry_climate para esta bóveda. El gráfico aparecerá tan pronto iot-ingestion-svc comience la ingesta.
                </Text>
              )}
            </SurfaceCard>

            {/* Kardex trace */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Últimos movimientos (Kardex)</Text>
            <View style={styles.stack}>
              {batch.stockMovements.slice(0, 8).map((mv) => {
                const delta = Number(mv.qtyDelta);
                return (
                  <SurfaceCard key={mv.id} style={styles.moveRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.moveType, { color: colors.text }]}>{mv.movementType}</Text>
                      <Text style={[styles.stockMeta, { color: colors.textMuted }]}>
                        {mv.warehouseId} · {new Date(mv.createdAt).toLocaleString()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.moveDelta,
                        tabularStyle,
                        { color: delta >= 0 ? colors.optimal : colors.warning },
                      ]}
                    >
                      {delta >= 0 ? `+${delta}` : String(delta)}
                    </Text>
                  </SurfaceCard>
                );
              })}
              {batch.stockMovements.length === 0 ? (
                <SurfaceCard variant="inset">
                  <Text style={[styles.emptyNote, { color: colors.textMuted }]}>Sin movimientos registrados aún.</Text>
                </SurfaceCard>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: SPACING.lg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCode: { fontFamily: FONTS.sansBold, fontSize: 16 },
  centerState: { alignItems: 'center', paddingVertical: 64 },
  loadingText: { fontFamily: FONTS.sansMedium, fontSize: 14, marginTop: 12 },
  errTitle: { fontFamily: FONTS.sansBold, fontSize: 15 },
  errDesc: { fontFamily: FONTS.sans, fontSize: 13, marginTop: 6, lineHeight: 18 },
  certHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  productName: { fontFamily: FONTS.displayBold, fontSize: 22, marginTop: 12 },
  qrMono: { fontFamily: FONTS.monoSemiBold, fontSize: 13, marginTop: 4 },
  certGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
    gap: 12,
  },
  certField: { width: '46%' },
  fieldLabel: { fontFamily: FONTS.sansSemiBold, fontSize: 11 },
  fieldValue: { fontFamily: FONTS.sansMedium, fontSize: 13, marginTop: 2 },
  fieldValueMono: { fontFamily: FONTS.mono, fontSize: 12, marginTop: 2 },
  gyroHint: { fontFamily: FONTS.mono, fontSize: 10, marginTop: 14, textAlign: 'center' },
  sectionGap: { marginTop: SPACING.md },
  reasonInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 13,
    marginTop: 10,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  summaryItem: { flex: 1 },
  sectionTitle: { fontFamily: FONTS.sansBold, fontSize: 16, marginTop: SPACING.xl, marginBottom: SPACING.sm },
  stack: { gap: SPACING.sm },
  stockRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md },
  stockName: { fontFamily: FONTS.sansSemiBold, fontSize: 13 },
  stockMeta: { fontFamily: FONTS.mono, fontSize: 10, marginTop: 2 },
  stockQty: { fontFamily: FONTS.monoSemiBold, fontSize: 15, marginBottom: 4 },
  chartWrap: { paddingVertical: 4 },
  chartLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  legendText: { fontFamily: FONTS.mono, fontSize: 10 },
  emptyNote: { fontFamily: FONTS.sans, fontSize: 13, lineHeight: 18 },
  moveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md },
  moveType: { fontFamily: FONTS.monoSemiBold, fontSize: 12 },
  moveDelta: { fontFamily: FONTS.monoSemiBold, fontSize: 15 },
});
