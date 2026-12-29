import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  EnvSensorIcon,
  HopperStockIcon,
  QuarantineSealIcon,
  VaultClimateIcon,
} from '@/components/icons/KakaoIcons';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import { KpiTile } from '@/modules/kpis/KpiTile';
import { useAuth } from '@/modules/auth/auth-context';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { ApiError, generateUuid } from '@/lib/api/client';
import { crmApi, dashboardApi, erpApi, sitesApi } from '@/lib/api/endpoints';
import type { Site, Warehouse } from '@/lib/api/types';
import {
  canCreateSale,
  canReceiveScm,
  canViewCrm,
  canViewDashboardKpis,
  getAppMode,
  getModeLabel,
  getRoleShortLabel,
  isGlobalRole,
  type SiteId,
} from '@/lib/rbac/permissions';
import { hapticError, hapticSuccess, hapticTap } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING, tabularStyle } from '@/theme/tokens';

const CORRIDOR_MAP = require('../../assets/images/corridor-sedes-map.png');

const SITE_OPTIONS: Array<{ id: SiteId | 'GLOBAL'; label: string }> = [
  { id: 'GLOBAL', label: 'Global' },
  { id: 'SEDE-MCH', label: 'Machala' },
  { id: 'SEDE-GYE', label: 'Guayaquil' },
  { id: 'SEDE-UIO', label: 'Quito' },
];

export default function KpisHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user, logout, biometricAvailable, biometricEnabled, toggleBiometricPreference } = useAuth();
  const {
    connectionState,
    telemetryByWarehouse,
    dispatchBlockedByWarehouse,
    refreshAlerts,
  } = useRealtime();
  const { colors, isDark, toggleMode } = useTheme();

  const role = user?.role ?? 'OPERADOR_BODEGA';
  const mode = getAppMode(role);
  const globalUser = isGlobalRole(role);
  const showKpis = canViewDashboardKpis(role);
  const showCrm = canViewCrm(role) && mode === 'COMMERCIAL';
  const allowQuickSale = canCreateSale(role) && mode === 'COMMERCIAL';

  const [selectedScope, setSelectedScope] = useState<SiteId | 'GLOBAL'>(
    globalUser ? 'GLOBAL' : (user?.siteId ?? 'SEDE-MCH'),
  );
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Quick Sale modal (VENDEDOR_CRM)
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [saleCustomerId, setSaleCustomerId] = useState('');
  const [saleWarehouseId, setSaleWarehouseId] = useState('BOD-MCH-A');
  const [saleBatchQr, setSaleBatchQr] = useState('QR-DEMO-CONC-001');
  const [saleQty, setSaleQty] = useState('1');
  const [saleSubmitting, setSaleSubmitting] = useState(false);
  const [saleResult, setSaleResult] = useState<string | null>(null);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [lastIdempotencyKey, setLastIdempotencyKey] = useState<string | null>(null);

  const effectiveSiteId = globalUser
    ? (selectedScope === 'GLOBAL' ? null : selectedScope)
    : (user?.siteId ?? null);

  const sitesQuery = useQuery({
    queryKey: ['sites', user?.id],
    queryFn: () => sitesApi.listSites(),
    enabled: Boolean(user),
  });

  const kpisQuery = useQuery({
    queryKey: ['dashboard-kpis', effectiveSiteId ?? 'GLOBAL'],
    queryFn: () => dashboardApi.getKpis(effectiveSiteId),
    enabled: Boolean(user && showKpis),
  });

  const crmCustomersQuery = useQuery({
    queryKey: ['crm-customers', user?.id],
    queryFn: () => crmApi.listCustomers(),
    enabled: Boolean(user && showCrm),
  });

  const crmAlertsQuery = useQuery({
    queryKey: ['crm-alerts', user?.id],
    queryFn: () => crmApi.listAlerts(),
    enabled: Boolean(user && showCrm),
  });

  const warehouses = useMemo<Array<Warehouse & { siteName: string }>>(() => {
    const sites: Site[] = sitesQuery.data ?? [];
    const list: Array<Warehouse & { siteName: string }> = [];
    for (const s of sites) {
      if (effectiveSiteId && s.id !== effectiveSiteId) continue;
      for (const w of s.warehouses ?? []) {
        list.push({ ...w, siteName: s.city });
      }
    }
    return list;
  }, [sitesQuery.data, effectiveSiteId]);

  const highlightedKpis = useMemo(() => {
    const all = kpisQuery.data?.kpis ?? [];
    const iot = all.filter((k) => k.code === 'KPI-09' || k.code === 'KPI-10');
    const rest = all.filter((k) => k.code !== 'KPI-09' && k.code !== 'KPI-10');
    return { iot, rest };
  }, [kpisQuery.data]);

  const refreshing = sitesQuery.isRefetching || kpisQuery.isRefetching || crmCustomersQuery.isRefetching;

  const handleRefresh = useCallback(async () => {
    hapticTap();
    await Promise.all([
      sitesQuery.refetch(),
      showKpis ? kpisQuery.refetch() : Promise.resolve(),
      showCrm ? crmCustomersQuery.refetch() : Promise.resolve(),
      showCrm ? crmAlertsQuery.refetch() : Promise.resolve(),
      refreshAlerts(),
    ]);
  }, [sitesQuery, showKpis, kpisQuery, showCrm, crmCustomersQuery, crmAlertsQuery, refreshAlerts]);

  const handleQuickSale = useCallback(async (reuseKey = false) => {
    setSaleError(null);
    setSaleResult(null);
    const qtyNum = Number(saleQty);
    if (!saleCustomerId.trim() || !saleBatchQr.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      setSaleError('Completa cliente, código QR de lote y cantidad mayor a 0.');
      hapticError();
      return;
    }
    const idempKey = reuseKey && lastIdempotencyKey ? lastIdempotencyKey : generateUuid();
    setLastIdempotencyKey(idempKey);
    setSaleSubmitting(true);
    try {
      const res = await erpApi.createSale(
        {
          siteId: user?.siteId ?? 'SEDE-MCH',
          customerId: saleCustomerId.trim(),
          items: [{ warehouseId: saleWarehouseId, batchId: saleBatchQr.trim(), qty: qtyNum }],
        },
        idempKey,
      );
      hapticSuccess();
      setSaleResult(
        `${res.orderNumber} · $${res.totalAmount.toFixed(2)}${res.__idempotencyReplayed ? ' (Replay idempotente)' : ''}`,
      );
      queryClient.invalidateQueries({ queryKey: ['crm-customers'] }).catch(() => undefined);
    } catch (err) {
      hapticError();
      setSaleError(err instanceof ApiError ? err.message : 'No se pudo emitir la venta.');
    } finally {
      setSaleSubmitting(false);
    }
  }, [lastIdempotencyKey, queryClient, saleBatchQr, saleCustomerId, saleQty, saleWarehouseId, user?.siteId]);

  const handleLogout = useCallback(async () => {
    setProfileModalOpen(false);
    await logout();
    router.replace('/login');
  }, [logout, router]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: Math.max(insets.top + 12, 20), paddingBottom: 32 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.aurea}
          />
        }
      >
        {/* Top bar */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={[styles.greeting, { color: colors.text }]} numberOfLines={1}>
              {user?.fullName ?? 'Operación'}
            </Text>
            <View style={styles.metaRow}>
              <StatusPill label={getModeLabel(mode)} tone="aurea" />
              <StatusPill
                label={connectionState === 'connected' ? 'WS Live' : connectionState === 'connecting' ? 'Conectando' : 'Offline'}
                tone={connectionState === 'connected' ? 'optimal' : connectionState === 'connecting' ? 'warning' : 'critical'}
                dot
                mono
              />
            </View>
          </View>
          <Pressable
            onPress={() => {
              hapticTap();
              setProfileModalOpen(true);
            }}
            style={[styles.avatarBtn, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
            accessibilityLabel="Perfil y configuración"
          >
            <Ionicons name="person-outline" size={20} color={colors.aurea} />
          </Pressable>
        </View>

        {/* Corridor visual banner */}
        <SurfaceCard noPadding style={styles.mapCard}>
          <Image source={CORRIDOR_MAP} style={styles.mapImage} contentFit="cover" />
          <View style={styles.mapOverlay}>
            <Text style={styles.mapTitle}>Corredor Aurea Kakao</Text>
            <Text style={styles.mapSubtitle}>
              {effectiveSiteId ? `Alcance activo: ${effectiveSiteId}` : 'Machala · Guayaquil · Quito'}
            </Text>
          </View>
        </SurfaceCard>

        {/* Site filter pills for global roles */}
        {globalUser && showKpis ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopeRow}>
            {SITE_OPTIONS.map((opt) => {
              const active = selectedScope === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    hapticTap();
                    setSelectedScope(opt.id);
                  }}
                  style={[
                    styles.scopeChip,
                    {
                      backgroundColor: active ? colors.aurea : colors.surface,
                      borderColor: active ? colors.aurea : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.scopeText,
                      { color: active ? colors.onAccent : colors.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Operator quick actions */}
        {mode === 'OPERATOR' ? (
          <View style={styles.quickRow}>
            <TactileButton
              label="Escanear Lote QR"
              onPress={() => router.push('/(tabs)/qr')}
              icon={<Ionicons name="qr-code-outline" size={18} color={colors.onAccent} />}
              style={styles.quickBtn}
            />
            {canReceiveScm(role) ? (
              <TactileButton
                label="Recibir OC"
                variant="secondary"
                onPress={() => router.push('/(tabs)/receive')}
                icon={<Ionicons name="camera-outline" size={18} color={colors.text} />}
                style={styles.quickBtn}
              />
            ) : null}
          </View>
        ) : null}

        {/* Executive/Auditor KPIs */}
        {showKpis ? (
          <View style={styles.section}>
            <SectionHeader
              title="Indicadores clave"
              subtitle={
                kpisQuery.data
                  ? `Actualizado · ${kpisQuery.data.cached ? 'Caché Redis' : 'Cálculo en vivo'}`
                  : 'Cargando métricas verificadas...'
              }
              right={
                kpisQuery.data ? (
                  <StatusPill label={kpisQuery.data.scope} tone="neutral" mono />
                ) : null
              }
            />

            {kpisQuery.isError ? (
              <SurfaceCard variant="critical">
                <Text style={[styles.errText, { color: colors.critical }]}>
                  {kpisQuery.error instanceof Error ? kpisQuery.error.message : 'Error cargando KPIs.'}
                </Text>
              </SurfaceCard>
            ) : null}

            {/* Highlighted IoT KPIs (KPI-09 & KPI-10) */}
            {highlightedKpis.iot.length > 0 ? (
              <View style={styles.kpiGrid}>
                {highlightedKpis.iot.map((k) => (
                  <KpiTile key={k.code} kpi={k} highlighted />
                ))}
              </View>
            ) : null}

            {highlightedKpis.rest.length > 0 ? (
              <View style={[styles.kpiGrid, { marginTop: SPACING.sm }]}>
                {highlightedKpis.rest.map((k) => (
                  <KpiTile key={k.code} kpi={k} />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Commercial Mode (VENDEDOR_CRM) */}
        {showCrm ? (
          <View style={styles.section}>
            <SectionHeader
              title="Clientes y ventas rápidas"
              subtitle="CRM aislado a tu sede sin llamadas a KPIs restringidos"
              right={
                allowQuickSale ? (
                  <TactileButton
                    label="Venta rápida"
                    compact
                    onPress={() => {
                      const first = crmCustomersQuery.data?.[0];
                      if (first) setSaleCustomerId(first.code);
                      setSaleResult(null);
                      setSaleError(null);
                      setSaleModalOpen(true);
                    }}
                  />
                ) : null
              }
            />
            {(crmAlertsQuery.data?.length ?? 0) > 0 ? (
              <SurfaceCard variant="warning" style={styles.crmAlertCard}>
                <Text style={[styles.crmAlertTitle, { color: colors.warning }]}>
                  {crmAlertsQuery.data?.length} cliente(s) en riesgo comercial o sin orden reciente
                </Text>
              </SurfaceCard>
            ) : null}
            <View style={styles.stack}>
              {(crmCustomersQuery.data ?? []).map((cust) => (
                <SurfaceCard key={cust.id} style={styles.crmCard}>
                  <View style={styles.crmRow}>
                    <View style={styles.flex}>
                      <Text style={[styles.whName, { color: colors.text }]}>{cust.name}</Text>
                      <Text style={[styles.whMeta, { color: colors.textSecondary }]}>
                        {cust.code} · {cust.customerType} · {cust.siteId}
                      </Text>
                    </View>
                    <StatusPill
                      label={cust.segment}
                      tone={cust.segment === 'ORO' ? 'aurea' : cust.segment === 'RIESGO' ? 'critical' : 'neutral'}
                    />
                  </View>
                </SurfaceCard>
              ))}
            </View>
          </View>
        ) : null}

        {/* Live Vaults */}
        <View style={styles.section}>
          <SectionHeader
            title="Estado live de bóvedas"
            subtitle="Telemetría actualizada al vuelo vía Socket.IO /realtime"
            right={<StatusPill label={`${warehouses.length} bóvedas`} tone="neutral" mono />}
          />

          <View style={styles.stack}>
            {warehouses.map((wh) => {
              const live = telemetryByWarehouse[wh.id];
              const blocked = dispatchBlockedByWarehouse[wh.id] ?? wh.dispatchBlocked;
              const isTolva = wh.type === 'TOLVA';

              return (
                <Pressable
                  key={wh.id}
                  onPress={() => {
                    hapticTap();
                    router.push(`/warehouse/${encodeURIComponent(wh.id)}`);
                  }}
                >
                  <SurfaceCard variant={blocked ? 'critical' : 'default'}>
                    <View style={styles.whHeader}>
                      <View style={styles.whTitleRow}>
                        {blocked ? (
                          <QuarantineSealIcon size={20} color={colors.critical} />
                        ) : isTolva ? (
                          <HopperStockIcon size={20} color={colors.aurea} />
                        ) : (
                          <VaultClimateIcon size={20} color={colors.aurea} />
                        )}
                        <View style={styles.whTextWrap}>
                          <Text style={[styles.whName, { color: colors.text }]} numberOfLines={1}>
                            {wh.name}
                          </Text>
                          <Text style={[styles.whMeta, { color: colors.textSecondary }]}>
                            {wh.id} · {wh.siteName}
                          </Text>
                        </View>
                      </View>
                      <StatusPill
                        label={blocked ? 'Bloqueada' : 'Operativa'}
                        tone={blocked ? 'critical' : 'optimal'}
                        dot
                      />
                    </View>

                    <View style={[styles.metricsRow, { borderTopColor: colors.border }]}>
                      <View style={styles.metricItem}>
                        <EnvSensorIcon size={15} color={colors.optimal} />
                        <Text style={[styles.metricValue, tabularStyle, { color: colors.text }]}>
                          {live?.temperatureC !== undefined ? `${live.temperatureC.toFixed(1)} °C` : `${Number(wh.tempMinC)}–${Number(wh.tempMaxC)} °C`}
                        </Text>
                      </View>
                      <View style={styles.metricItem}>
                        <Text style={[styles.metricLabel, { color: colors.textMuted }]}>HR</Text>
                        <Text style={[styles.metricValue, tabularStyle, { color: colors.text }]}>
                          {live?.humidityPct !== undefined ? `${live.humidityPct.toFixed(0)}%` : `${Number(wh.humidityMinPct)}–${Number(wh.humidityMaxPct)}%`}
                        </Text>
                      </View>
                      {live?.hopperLevelPct !== undefined ? (
                        <View style={styles.metricItem}>
                          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Tolva</Text>
                          <Text style={[styles.metricValue, tabularStyle, { color: colors.aurea }]}>
                            {live.hopperLevelPct.toFixed(0)}%
                          </Text>
                        </View>
                      ) : null}
                      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </View>
                  </SurfaceCard>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Profile & Preferences Modal */}
      <Modal
        visible={profileModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <SurfaceCard variant="elevated" style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{user?.fullName}</Text>
            <Text style={[styles.modalMeta, { color: colors.textSecondary }]}>
              {user?.email} · {getRoleShortLabel(role)}
            </Text>
            <Text style={[styles.modalMeta, { color: colors.aurea, fontFamily: FONTS.mono, marginTop: 4 }]}>
              Alcance: {user?.siteId ?? 'GLOBAL'}
            </Text>

            <View style={styles.modalActions}>
              <TactileButton
                label={isDark ? 'Cambiar a modo claro (Parchment)' : 'Cambiar a modo oscuro (Cacao Vault)'}
                variant="secondary"
                onPress={toggleMode}
              />
              {biometricAvailable ? (
                <TactileButton
                  label={biometricEnabled ? 'Desactivar acceso biométrico' : 'Activar acceso biométrico'}
                  variant="secondary"
                  onPress={() => {
                    toggleBiometricPreference(!biometricEnabled).catch(() => undefined);
                  }}
                />
              ) : null}
              <TactileButton label="Cerrar sesión" variant="danger" onPress={handleLogout} />
              <TactileButton label="Volver" variant="ghost" onPress={() => setProfileModalOpen(false)} />
            </View>
          </SurfaceCard>
        </View>
      </Modal>

      {/* Quick Sale Modal (VENDEDOR_CRM) */}
      <Modal
        visible={saleModalOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSaleModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <KeyboardAvoidingView style={styles.flex} behavior="padding">
            <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <SurfaceCard variant="elevated" style={styles.modalCard}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Venta rápida idempotente</Text>
                <Text style={[styles.modalMeta, { color: colors.textSecondary, marginBottom: 10 }]}>
                  Usa POST /erp/sales con Idempotency-Key única para prevenir duplicados.
                </Text>

                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Cliente (ID o código)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text }]}
                  value={saleCustomerId}
                  onChangeText={setSaleCustomerId}
                  placeholder="CLI-B2B-001"
                  placeholderTextColor={colors.textMuted}
                />
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Bóveda origen</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text }]}
                  value={saleWarehouseId}
                  onChangeText={setSaleWarehouseId}
                  placeholder="BOD-MCH-A"
                  placeholderTextColor={colors.textMuted}
                />
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Código QR lote</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text }]}
                  value={saleBatchQr}
                  onChangeText={setSaleBatchQr}
                  placeholder="QR-DEMO-CONC-001"
                  placeholderTextColor={colors.textMuted}
                />
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Cantidad</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text }]}
                  value={saleQty}
                  onChangeText={setSaleQty}
                  keyboardType="numeric"
                />

                {saleResult ? (
                  <SurfaceCard variant="optimal" style={styles.feedbackCard}>
                    <Text style={[styles.feedbackText, { color: colors.optimal }]}>{saleResult}</Text>
                  </SurfaceCard>
                ) : null}
                {saleError ? (
                  <SurfaceCard variant="critical" style={styles.feedbackCard}>
                    <Text style={[styles.feedbackText, { color: colors.critical }]}>{saleError}</Text>
                  </SurfaceCard>
                ) : null}

                <View style={styles.modalActions}>
                  <TactileButton label="Emitir venta" loading={saleSubmitting} onPress={() => handleQuickSale(false)} />
                  {lastIdempotencyKey ? (
                    <TactileButton
                      label="Reintentar con misma key"
                      variant="secondary"
                      compact
                      onPress={() => handleQuickSale(true)}
                    />
                  ) : null}
                  <TactileButton label="Cerrar" variant="ghost" onPress={() => setSaleModalOpen(false)} />
                </View>
              </SurfaceCard>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: SPACING.lg },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  headerLeft: { flex: 1, paddingRight: 10 },
  greeting: {
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    letterSpacing: -0.3,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapCard: {
    overflow: 'hidden',
    height: 112,
    marginBottom: SPACING.lg,
    position: 'relative',
  },
  mapImage: { width: '100%', height: '100%' },
  mapOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 13, 10, 0.36)',
    justifyContent: 'flex-end',
    padding: SPACING.md,
  },
  mapTitle: {
    fontFamily: FONTS.display,
    fontSize: 18,
    color: '#F4EDE2',
  },
  mapSubtitle: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: '#E8BC66',
    marginTop: 2,
  },
  scopeRow: {
    gap: 8,
    paddingBottom: SPACING.md,
  },
  scopeChip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  scopeText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: SPACING.lg,
  },
  quickBtn: { flex: 1 },
  section: { marginBottom: SPACING.xl },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  stack: { gap: SPACING.sm },
  whHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  whTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  whTextWrap: { flex: 1 },
  whName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  whMeta: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  metricValue: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 13,
  },
  crmCard: { padding: SPACING.md },
  crmRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  crmAlertCard: { marginBottom: SPACING.sm, padding: SPACING.md },
  crmAlertTitle: { fontFamily: FONTS.sansSemiBold, fontSize: 13 },
  errText: { fontFamily: FONTS.sansMedium, fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: { padding: SPACING.xl },
  modalTitle: { fontFamily: FONTS.display, fontSize: 22 },
  modalMeta: { fontFamily: FONTS.sans, fontSize: 13, marginTop: 4 },
  modalActions: { gap: 10, marginTop: SPACING.lg },
  inputLabel: { fontFamily: FONTS.sansSemiBold, fontSize: 12, marginTop: 8, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.mono,
    fontSize: 13,
  },
  feedbackCard: { marginTop: 12, padding: 10 },
  feedbackText: { fontFamily: FONTS.sansSemiBold, fontSize: 12 },
});
