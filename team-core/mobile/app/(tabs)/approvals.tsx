import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import { ApprovalCard } from '@/modules/approvals/ApprovalCard';
import { useAuth } from '@/modules/auth/auth-context';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { ApiError } from '@/lib/api/client';
import { approvalsApi } from '@/lib/api/endpoints';
import type { ApprovalRequest, ApprovalStatus } from '@/lib/api/types';
import { canDecideApprovals } from '@/lib/rbac/permissions';
import { hapticError, hapticSuccess, hapticTap } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING } from '@/theme/tokens';

const EMPTY_APPROVALS_IMG = require('../../assets/images/empty-approvals.png');

type FilterKey = 'ALL' | ApprovalStatus;

const FILTERS: Array<{ id: FilterKey; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'PENDIENTE', label: 'Pendientes' },
  { id: 'APROBADA', label: 'Aprobadas' },
  { id: 'RECHAZADA', label: 'Rechazadas' },
];

export default function ApprovalsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { user, promptBiometricConfirmation } = useAuth();
  const { approvalUpdates, connectionState } = useRealtime();

  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [modalTarget, setModalTarget] = useState<{ item: ApprovalRequest; decision: 'APROBADA' | 'RECHAZADA' } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const canDecide = user ? canDecideApprovals(user.role) : false;

  const approvalsQuery = useQuery({
    queryKey: ['approvals', user?.id],
    queryFn: () => approvalsApi.list(),
    enabled: Boolean(user),
  });

  const filtered = useMemo(() => {
    const items = approvalsQuery.data ?? [];
    if (filter === 'ALL') return items;
    return items.filter((i) => {
      const live = approvalUpdates[i.approvalCode] ?? approvalUpdates[i.id];
      return (live?.status ?? i.status) === filter;
    });
  }, [approvalsQuery.data, approvalUpdates, filter]);

  const handleOpenDecision = useCallback((item: ApprovalRequest, decision: 'APROBADA' | 'RECHAZADA') => {
    setBannerError(null);
    setDecisionNote('');
    setModalTarget({ item, decision });
  }, []);

  const handleApprovePress = useCallback(
    (item: ApprovalRequest) => handleOpenDecision(item, 'APROBADA'),
    [handleOpenDecision],
  );

  const handleRejectPress = useCallback(
    (item: ApprovalRequest) => handleOpenDecision(item, 'RECHAZADA'),
    [handleOpenDecision],
  );

  const handleConfirmDecision = useCallback(async () => {
    if (!modalTarget) return;
    const confirmed = await promptBiometricConfirmation(
      modalTarget.decision === 'APROBADA'
        ? `Confirmar aprobación ${modalTarget.item.approvalCode}`
        : `Confirmar rechazo ${modalTarget.item.approvalCode}`,
    );
    if (!confirmed) return;

    setSubmitting(true);
    setBannerError(null);
    try {
      await approvalsApi.decide(modalTarget.item.id, {
        decision: modalTarget.decision,
        verificationMethod: 'MOBILE',
        decisionNote: decisionNote.trim() || undefined,
      });
      hapticSuccess();
      setModalTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['approvals'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    } catch (err) {
      hapticError();
      setBannerError(err instanceof ApiError ? err.message : 'Error enviando la decisión.');
      setModalTarget(null);
    } finally {
      setSubmitting(false);
    }
  }, [decisionNote, modalTarget, promptBiometricConfirmation, queryClient]);

  const renderItem = useCallback(
    ({ item }: { item: ApprovalRequest }) => (
      <ApprovalCard
        item={item}
        liveOverride={approvalUpdates[item.approvalCode] ?? approvalUpdates[item.id]}
        currentUserId={user?.id}
        canDecide={canDecide}
        onPressApprove={handleApprovePress}
        onPressReject={handleRejectPress}
      />
    ),
    [approvalUpdates, canDecide, handleApprovePress, handleRejectPress, user?.id],
  );

  const keyExtractor = useCallback((item: ApprovalRequest) => item.id, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: Math.max(insets.top + 12, 20) }]}>
      <View style={styles.headerPad}>
        <SectionHeader
          display
          title="Aprobaciones SoD"
          subtitle={canDecide ? 'Decisión móvil o firma física bio-01 en vivo' : 'Modo inspección (solo lectura para tu rol)'}
          right={
            <StatusPill
              label={connectionState === 'connected' ? 'bio-01 Live' : 'Offline'}
              tone={connectionState === 'connected' ? 'optimal' : 'warning'}
              dot
              mono
            />
          }
        />

        {bannerError ? (
          <SurfaceCard variant="critical" style={{ marginBottom: SPACING.sm, padding: 10 }}>
            <Text style={{ color: colors.critical, fontFamily: FONTS.sansMedium, fontSize: 12 }}>
              {bannerError}
            </Text>
          </SurfaceCard>
        ) : null}

        <View style={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  hapticTap();
                  setFilter(f.id);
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
      </View>

      <FlashList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        onRefresh={() => approvalsQuery.refetch()}
        refreshing={approvalsQuery.isRefetching}
        ListEmptyComponent={
          <EmptyState
            image={EMPTY_APPROVALS_IMG}
            title="Bandeja al día"
            description="No hay solicitudes críticas pendientes para tu alcance de sede."
            actionLabel="Refrescar"
            onAction={() => approvalsQuery.refetch()}
          />
        }
      />

      <Modal
        visible={Boolean(modalTarget)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModalTarget(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <KeyboardAvoidingView style={styles.flex} behavior="padding">
            <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <SurfaceCard variant="elevated" style={styles.modalCard}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {modalTarget?.decision === 'APROBADA' ? 'Aprobar solicitud' : 'Rechazar solicitud'}
                </Text>
                <Text style={[styles.modalSub, { color: colors.aurea }]}>
                  {modalTarget?.item.approvalCode} · verificationMethod: MOBILE
                </Text>

                <TextInput
                  style={[
                    styles.noteInput,
                    { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
                  ]}
                  placeholder="Nota de decisión gerencial (opcional)"
                  placeholderTextColor={colors.textMuted}
                  multiline
                  value={decisionNote}
                  onChangeText={setDecisionNote}
                />

                <View style={styles.modalActions}>
                  <TactileButton
                    label={modalTarget?.decision === 'APROBADA' ? 'Confirmar aprobación' : 'Confirmar rechazo'}
                    variant={modalTarget?.decision === 'APROBADA' ? 'optimal' : 'danger'}
                    loading={submitting}
                    onPress={handleConfirmDecision}
                  />
                  <TactileButton label="Cancelar" variant="ghost" onPress={() => setModalTarget(null)} />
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
  headerPad: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: RADII.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: FONTS.sansSemiBold, fontSize: 12 },
  listContent: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: 32 },
  flex: { flex: 1 },
  modalBackdrop: { flex: 1 },
  modalScroll: { flexGrow: 1, justifyContent: 'center', padding: SPACING.lg },
  modalCard: { padding: SPACING.xl },
  modalTitle: { fontFamily: FONTS.display, fontSize: 22 },
  modalSub: { fontFamily: FONTS.mono, fontSize: 11, marginTop: 4 },
  noteInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontFamily: FONTS.sans,
    fontSize: 14,
    marginTop: SPACING.md,
  },
  modalActions: { gap: 10, marginTop: SPACING.lg },
});
