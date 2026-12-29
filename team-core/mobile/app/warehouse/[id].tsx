import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { GyroCacaoCard } from '@/components/brand/GyroCacaoCard';
import {
  Bio01Icon,
  DoorMagneticIcon,
  EnvSensorIcon,
  HopperStockIcon,
  QuarantineSealIcon,
  VaultClimateIcon,
} from '@/components/icons/KakaoIcons';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import { sitesApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { useAuth } from '@/modules/auth/auth-context';
import { canUnblockDispatch } from '@/lib/rbac/permissions';
import { hapticError, hapticSuccess } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING, tabularStyle } from '@/theme/tokens';

function renderDeviceIcon(deviceType: string, color: string) {
  switch (deviceType) {
    case 'BIOMETRIC':
      return <Bio01Icon size={20} color={color} />;
    case 'CLIMATE':
      return <EnvSensorIcon size={20} color={color} />;
    case 'DOOR':
      return <DoorMagneticIcon size={20} color={color} />;
    case 'STOCK':
      return <HopperStockIcon size={20} color={color} />;
    default:
      return <VaultClimateIcon size={20} color={color} />;
  }
}

export default function WarehouseInspectorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { user, promptBiometricConfirmation } = useAuth();
  const { telemetryByWarehouse, deviceStatusById, dispatchBlockedByWarehouse } = useRealtime();

  const [unblocking, setUnblocking] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const sitesQuery = useQuery({
    queryKey: ['sites', user?.id],
    queryFn: () => sitesApi.listSites(),
    enabled: Boolean(user),
  });

  const warehouse = useMemo(() => {
    for (const s of sitesQuery.data ?? []) {
      const hit = s.warehouses.find((w) => w.id === id);
      if (hit) return { ...hit, siteName: s.name };
    }
    return null;
  }, [sitesQuery.data, id]);

  const warehousesDetailQuery = useQuery({
    queryKey: ['warehouses', warehouse?.siteId],
    queryFn: () => sitesApi.listWarehouses(warehouse!.siteId),
    enabled: Boolean(warehouse?.siteId),
  });

  const detailedWarehouse = useMemo(() => {
    const hit = warehousesDetailQuery.data?.find((w) => w.id === id);
    if (hit) return { ...hit, siteName: warehouse?.siteName ?? hit.siteId };
    return warehouse;
  }, [warehousesDetailQuery.data, id, warehouse]);

  const live = id ? telemetryByWarehouse[id] : undefined;
  const blocked = id ? (dispatchBlockedByWarehouse[id] ?? detailedWarehouse?.dispatchBlocked ?? false) : false;
  const allowUnblock = user ? canUnblockDispatch(user.role) : false;

  const handleUnblock = useCallback(async () => {
    if (!id) return;
    setFeedback(null);
    const confirmed = await promptBiometricConfirmation('Autorizar desbloqueo de despacho');
    if (!confirmed) return;

    setUnblocking(true);
    try {
      await sitesApi.unblockDispatch(id);
      hapticSuccess();
      setFeedback({ ok: true, text: `Despacho desbloqueado en ${id}. Registrado en auditoría.` });
      await queryClient.invalidateQueries({ queryKey: ['sites'] });
    } catch (err) {
      hapticError();
      setFeedback({
        ok: false,
        text: err instanceof ApiError ? err.message : 'No se pudo desbloquear la bóveda.',
      });
    } finally {
      setUnblocking(false);
    }
  }, [id, promptBiometricConfirmation, queryClient]);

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
          <Text style={[styles.headerCode, { color: colors.aurea }]}>{id}</Text>
          <StatusPill label={blocked ? 'Bloqueada' : 'Operativa'} tone={blocked ? 'critical' : 'optimal'} dot />
        </View>

        <GyroCacaoCard accentColor={blocked ? colors.critical : colors.aurea}>
          <View style={styles.heroRow}>
            {blocked ? (
              <QuarantineSealIcon size={32} color={colors.critical} />
            ) : (
              <VaultClimateIcon size={32} color={colors.aurea} />
            )}
            <View style={styles.heroText}>
              <Text style={[styles.heroTitle, { color: colors.text }]}>
                {warehouse?.name ?? 'Inspector de Bóveda'}
              </Text>
              <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                {warehouse?.siteName ?? 'Telemetría en vivo'}
              </Text>
            </View>
          </View>

          <View style={styles.telemetryGrid}>
            <View style={[styles.tBox, { backgroundColor: colors.inset, borderColor: colors.border }]}>
              <Text style={[styles.tLabel, { color: colors.textMuted }]}>Temperatura</Text>
              <Text style={[styles.tVal, tabularStyle, { color: colors.text }]}>
                {live?.temperatureC !== undefined ? `${live.temperatureC.toFixed(1)} °C` : '--.- °C'}
              </Text>
              <Text style={[styles.tRange, { color: colors.textSecondary }]}>
                Rango: {warehouse ? `${Number(warehouse.tempMinC)}–${Number(warehouse.tempMaxC)} °C` : '16–22 °C'}
              </Text>
            </View>
            <View style={[styles.tBox, { backgroundColor: colors.inset, borderColor: colors.border }]}>
              <Text style={[styles.tLabel, { color: colors.textMuted }]}>Humedad</Text>
              <Text style={[styles.tVal, tabularStyle, { color: colors.text }]}>
                {live?.humidityPct !== undefined ? `${live.humidityPct.toFixed(1)}%` : '--.-%'}
              </Text>
              <Text style={[styles.tRange, { color: colors.textSecondary }]}>
                Rango: {warehouse ? `${Number(warehouse.humidityMinPct)}–${Number(warehouse.humidityMaxPct)}%` : '50–65%'}
              </Text>
            </View>
          </View>
        </GyroCacaoCard>

        {blocked ? (
          <SurfaceCard variant="critical" style={styles.blockCard}>
            <Text style={[styles.blockTitle, { color: colors.critical }]}>
              Despacho bloqueado preventivamente (R-BIO-02)
            </Text>
            <Text style={[styles.blockDesc, { color: colors.text }]}>
              {warehouse?.blockedReason ?? 'Bloqueo disparado tras fallos biométricos consecutivos en bio-01.'}
            </Text>
            {allowUnblock ? (
              <TactileButton
                label="Levantar bloqueo de despacho"
                variant="danger"
                loading={unblocking}
                onPress={handleUnblock}
                style={{ marginTop: 12 }}
              />
            ) : (
              <Text style={[styles.blockHint, { color: colors.textSecondary }]}>
                Solo GERENTE_GENERAL o SUPER_ADMIN pueden levantar el bloqueo.
              </Text>
            )}
          </SurfaceCard>
        ) : null}

        {feedback ? (
          <SurfaceCard variant={feedback.ok ? 'optimal' : 'critical'} style={styles.blockCard}>
            <Text style={{ color: feedback.ok ? colors.optimal : colors.critical, fontFamily: FONTS.sansMedium, fontSize: 13 }}>
              {feedback.text}
            </Text>
          </SurfaceCard>
        ) : null}

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Dispositivos IoT asignados</Text>
        <View style={styles.deviceList}>
          {(detailedWarehouse?.iotDevices ?? []).map((dev) => {
            const status = deviceStatusById[dev.id] ?? dev.status ?? 'offline';
            const online = status === 'online';
            return (
              <SurfaceCard key={dev.id} style={styles.deviceRow}>
                <View style={styles.deviceLeft}>
                  {renderDeviceIcon(dev.deviceType, online ? colors.optimal : colors.textMuted)}
                  <View>
                    <Text style={[styles.deviceId, { color: colors.text }]}>
                      {dev.id} {dev.isPhysical ? '· Físico' : '· Simulado'}
                    </Text>
                    <Text style={[styles.deviceType, { color: colors.textSecondary }]}>{dev.deviceType}</Text>
                  </View>
                </View>
                <StatusPill label={online ? 'online' : 'offline'} tone={online ? 'optimal' : 'neutral'} dot mono />
              </SurfaceCard>
            );
          })}
          {(detailedWarehouse?.iotDevices?.length ?? 0) === 0 ? (
            <SurfaceCard variant="inset">
              <Text style={{ color: colors.textSecondary, fontFamily: FONTS.sans, fontSize: 13 }}>
                No se encontraron dispositivos reportados para esta bóveda.
              </Text>
            </SurfaceCard>
          ) : null}
        </View>
      </ScrollView>
    </View>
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
  headerCode: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroText: { flex: 1 },
  heroTitle: { fontFamily: FONTS.display, fontSize: 22 },
  heroSub: { fontFamily: FONTS.sans, fontSize: 13, marginTop: 2 },
  telemetryGrid: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tBox: { flex: 1, borderWidth: 1, borderRadius: RADII.md, padding: 12 },
  tLabel: { fontFamily: FONTS.sansSemiBold, fontSize: 11 },
  tVal: { fontFamily: FONTS.monoSemiBold, fontSize: 22, marginTop: 4 },
  tRange: { fontFamily: FONTS.mono, fontSize: 10, marginTop: 4 },
  blockCard: { marginTop: SPACING.lg },
  blockTitle: { fontFamily: FONTS.sansBold, fontSize: 14 },
  blockDesc: { fontFamily: FONTS.sans, fontSize: 13, marginTop: 4, lineHeight: 18 },
  blockHint: { fontFamily: FONTS.sansMedium, fontSize: 12, marginTop: 8 },
  sectionTitle: { fontFamily: FONTS.sansBold, fontSize: 16, marginTop: SPACING.xl, marginBottom: SPACING.md },
  deviceList: { gap: SPACING.sm },
  deviceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md },
  deviceLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  deviceId: { fontFamily: FONTS.monoSemiBold, fontSize: 13 },
  deviceType: { fontFamily: FONTS.sans, fontSize: 11, marginTop: 2 },
});
