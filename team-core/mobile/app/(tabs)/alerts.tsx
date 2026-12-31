import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bio01Icon,
  DoorMagneticIcon,
  EnvSensorIcon,
} from '@/components/icons/KakaoIcons';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusPill, type PillTone } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import {
  useRealtime,
  type LiveAlertItem,
  type RealtimeAlertCategory,
} from '@/lib/realtime/realtime-provider';
import { canAcknowledgeAlert } from '@/lib/rbac/permissions';
import { useAuth } from '@/modules/auth/auth-context';
import type { AlertSeverity } from '@/lib/api/types';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING } from '@/theme/tokens';

const EMPTY_ALERTS_IMG = require('../../assets/images/empty-alerts.png');

type SeverityFilter = 'ALL' | AlertSeverity;
type CategoryFilter = 'ALL' | RealtimeAlertCategory;

function formatRelative(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `hace ${diffSec}s`;
  if (diffSec < 3600) return `hace ${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `hace ${Math.floor(diffSec / 3600)}h`;
  return `hace ${Math.floor(diffSec / 86400)}d`;
}

function severityTone(sev: AlertSeverity): PillTone {
  if (sev === 'CRITICA') return 'critical';
  if (sev === 'ALTA') return 'warning';
  if (sev === 'MEDIA') return 'aurea';
  return 'info';
}

interface AlertRowProps {
  item: LiveAlertItem;
  canAck: boolean;
  onAcknowledge: (id: string) => void;
}

const AlertRow = React.memo(function AlertRow({ item, canAck, onAcknowledge }: AlertRowProps) {
  const { colors } = useTheme();
  const handleAck = useCallback(() => {
    hapticSuccess();
    onAcknowledge(item.id);
  }, [item.id, onAcknowledge]);

  const iconColor =
    item.severity === 'CRITICA'
      ? colors.critical
      : item.severity === 'ALTA'
        ? colors.warning
        : colors.aurea;

  return (
    <SurfaceCard
      variant={item.acknowledged ? 'default' : item.severity === 'CRITICA' ? 'critical' : 'warning'}
      style={styles.alertCard}
    >
      <View style={styles.cardTop}>
        <View style={styles.iconTitle}>
          {item.category === 'BIOMETRIA' ? (
            <Bio01Icon size={20} color={iconColor} />
          ) : item.category === 'CLIMA' ? (
            <EnvSensorIcon size={20} color={iconColor} />
          ) : (
            <DoorMagneticIcon size={20} color={iconColor} />
          )}
          <View style={styles.titleWrap}>
            <Text style={[styles.alertTitle, { color: colors.text }]} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={[styles.alertMeta, { color: colors.textSecondary }]}>
              {item.ruleCode} · {item.siteId}
              {item.warehouseId ? ` · ${item.warehouseId}` : ''}
              {item.deviceId ? ` · ${item.deviceId}` : ''}
            </Text>
          </View>
        </View>
        <StatusPill label={item.severity} tone={severityTone(item.severity)} mono />
      </View>

      <Text style={[styles.alertMsg, { color: colors.textSecondary }]}>{item.message}</Text>

      <View style={[styles.cardBottom, { borderTopColor: colors.border }]}>
        <View style={styles.bottomLeft}>
          <Text style={[styles.timeText, { color: colors.textMuted }]}>
            {formatRelative(item.timestamp)} · {item.source === 'WS' ? 'Tiempo real' : 'Historial'}
          </Text>
        </View>
        {item.acknowledged ? (
          <StatusPill
            label={item.syncedWithBackend ? 'Reconocida' : 'Reconocida (local)'}
            tone="optimal"
          />
        ) : canAck ? (
          <TactileButton label="Reconocer" variant="secondary" compact onPress={handleAck} />
        ) : (
          <StatusPill label="Solo lectura" tone="neutral" />
        )}
      </View>
    </SurfaceCard>
  );
});

const SEV_FILTERS: Array<{ id: SeverityFilter; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'CRITICA', label: 'Crítica' },
  { id: 'ALTA', label: 'Alta' },
  { id: 'MEDIA', label: 'Media' },
];

const CAT_FILTERS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'ALL', label: 'Todos' },
  { id: 'CLIMA', label: 'Clima' },
  { id: 'BIOMETRIA', label: 'Biometría' },
  { id: 'OPERACION', label: 'Operación' },
];

export default function AlertsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();
  const {
    alerts,
    connectionState,
    acknowledgeAlert,
    refreshAlerts,
    isHydratingAlerts,
  } = useRealtime();

  const canAck = user ? canAcknowledgeAlert(user.role) : false;

  const [sevFilter, setSevFilter] = useState<SeverityFilter>('ALL');
  const [catFilter, setCatFilter] = useState<CategoryFilter>('ALL');

  const filtered = useMemo(
    () =>
      alerts.filter(
        (item) =>
          (sevFilter === 'ALL' || item.severity === sevFilter) &&
          (catFilter === 'ALL' || item.category === catFilter),
      ),
    [alerts, sevFilter, catFilter],
  );

  const renderItem = useCallback(
    ({ item }: { item: LiveAlertItem }) => (
      <AlertRow item={item} canAck={canAck} onAcknowledge={acknowledgeAlert} />
    ),
    [acknowledgeAlert, canAck],
  );

  const keyExtractor = useCallback((item: LiveAlertItem) => item.id, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: Math.max(insets.top + 12, 20) }]}>
      <View style={styles.headerPad}>
        <SectionHeader
          display
          title="Alertas en vivo"
          subtitle="IoT térmico, accesos bio-01 y eventos operativos"
          right={
            <StatusPill
              label={connectionState === 'connected' ? 'WS Live' : 'Reconectando'}
              tone={connectionState === 'connected' ? 'optimal' : 'warning'}
              dot
              mono
            />
          }
        />

        <SurfaceCard variant="inset" style={styles.noticeCard}>
          <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
            Sincronizado en tiempo real con GET /api/v1/alerts, PATCH /acknowledge y Socket.IO alert.acknowledged.
          </Text>
        </SurfaceCard>

        <View style={styles.filterRow}>
          {SEV_FILTERS.map((f) => {
            const active = sevFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  hapticTap();
                  setSevFilter(f.id);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.aurea : colors.surface,
                    borderColor: active ? colors.aurea : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.onAccent : colors.textSecondary }]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.filterRow, { marginTop: 6 }]}>
          {CAT_FILTERS.map((f) => {
            const active = catFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  hapticTap();
                  setCatFilter(f.id);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.elevated : 'transparent',
                    borderColor: active ? colors.aurea : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.aurea : colors.textMuted }]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlashList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        onRefresh={refreshAlerts}
        refreshing={isHydratingAlerts}
        ListEmptyComponent={
          <EmptyState
            image={EMPTY_ALERTS_IMG}
            title="Bóvedas en calma"
            description="No hay alertas activas para el filtro seleccionado. Las excursiones IoT y eventos de bio-01 aparecerán al instante."
            actionLabel="Actualizar historial"
            onAction={refreshAlerts}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerPad: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  noticeCard: {
    padding: 10,
    marginBottom: SPACING.sm,
  },
  noticeText: {
    fontFamily: FONTS.sans,
    fontSize: 11,
    lineHeight: 15,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: 32,
  },
  alertCard: {
    marginBottom: SPACING.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  iconTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleWrap: { flex: 1 },
  alertTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
    lineHeight: 19,
  },
  alertMeta: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    marginTop: 2,
  },
  alertMsg: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  bottomLeft: { flex: 1, paddingRight: 8 },
  timeText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
});
