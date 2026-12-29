import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Bio01Icon, SodShieldIcon } from '@/components/icons/KakaoIcons';
import { StatusPill, type PillTone } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import type { ApprovalRequest, ApprovalStatus } from '@/lib/api/types';
import type { LiveApprovalOverride } from '@/lib/realtime/realtime-provider';
import { useTheme } from '@/theme/theme-context';
import { FONTS, SPACING, tabularStyle } from '@/theme/tokens';

function statusTone(status: ApprovalStatus): PillTone {
  if (status === 'APROBADA') return 'optimal';
  if (status === 'RECHAZADA') return 'critical';
  return 'warning';
}

export interface ApprovalCardProps {
  item: ApprovalRequest;
  liveOverride?: LiveApprovalOverride;
  currentUserId?: string;
  canDecide: boolean;
  onPressApprove: (item: ApprovalRequest) => void;
  onPressReject: (item: ApprovalRequest) => void;
}

export const ApprovalCard = React.memo(function ApprovalCard({
  item,
  liveOverride,
  currentUserId,
  canDecide,
  onPressApprove,
  onPressReject,
}: ApprovalCardProps) {
  const { colors } = useTheme();
  const effectiveStatus = liveOverride?.status ?? item.status;
  const effectiveMethod = liveOverride?.verificationMethod ?? item.verificationMethod;
  const isBioSigned = effectiveStatus === 'APROBADA' && effectiveMethod === 'BIOMETRIC_PHYSICAL';
  const isPending = effectiveStatus === 'PENDIENTE';
  const isSameCreator = Boolean(currentUserId && item.requestedBy === currentUserId);

  return (
    <SurfaceCard
      variant={isBioSigned ? 'optimal' : isPending ? 'warning' : 'default'}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.code, { color: colors.aurea }]}>{item.approvalCode}</Text>
          <Text style={[styles.typeText, { color: colors.textSecondary }]}>
            {item.approvalType} · {item.siteId}
          </Text>
        </View>
        <StatusPill
          label={isBioSigned ? 'HUELLA VERIFICADA' : effectiveStatus}
          tone={isBioSigned ? 'optimal' : statusTone(effectiveStatus)}
          mono
        />
      </View>

      {item.amountUsd !== null && item.amountUsd !== undefined ? (
        <Text style={[styles.amount, tabularStyle, { color: colors.text }]}>
          USD ${Number(item.amountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </Text>
      ) : null}

      <Text style={[styles.reason, { color: colors.textSecondary }]}>{item.reason}</Text>

      <View style={[styles.metaRow, { borderTopColor: colors.border }]}>
        <SodShieldIcon size={15} color={isSameCreator ? colors.critical : colors.optimal} />
        <Text style={[styles.metaText, { color: colors.textMuted }]}>
          Solicitó: {item.requester?.fullName ?? item.requestedBy}
        </Text>
      </View>

      {isPending ? (
        <View style={[styles.bioStrip, { backgroundColor: colors.inset, borderColor: colors.border }]}>
          <Bio01Icon size={18} color={colors.aurea} />
          <Text style={[styles.bioText, { color: colors.aurea }]}>
            Esperando firma física en bio-01 o decisión móvil
          </Text>
        </View>
      ) : null}

      {isBioSigned ? (
        <View style={[styles.bioStrip, { backgroundColor: colors.optimalSoft, borderColor: colors.optimal }]}>
          <Bio01Icon size={18} color={colors.optimal} />
          <Text style={[styles.bioText, { color: colors.optimal }]}>
            APROBADA (HUELLA VERIFICADA · bio-01)
          </Text>
        </View>
      ) : null}

      {isPending && canDecide ? (
        isSameCreator ? (
          <SurfaceCard variant="critical" style={styles.sodBox}>
            <Text style={[styles.sodText, { color: colors.critical }]}>
              SoD activa: no puedes aprobar ni rechazar una solicitud creada por ti.
            </Text>
          </SurfaceCard>
        ) : (
          <View style={styles.actionRow}>
            <TactileButton
              label="Rechazar"
              variant="danger"
              compact
              onPress={() => onPressReject(item)}
              style={{ flex: 1 }}
            />
            <TactileButton
              label="Aprobar (Móvil)"
              variant="optimal"
              compact
              onPress={() => onPressApprove(item)}
              style={{ flex: 1 }}
            />
          </View>
        )
      ) : null}
    </SurfaceCard>
  );
});

const styles = StyleSheet.create({
  card: { marginBottom: SPACING.sm },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  code: { fontFamily: FONTS.monoSemiBold, fontSize: 13 },
  typeText: { fontFamily: FONTS.mono, fontSize: 10, marginTop: 2 },
  amount: { fontFamily: FONTS.monoSemiBold, fontSize: 22, marginTop: 8 },
  reason: { fontFamily: FONTS.sans, fontSize: 13, lineHeight: 18, marginTop: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, marginTop: 10, paddingTop: 8 },
  metaText: { fontFamily: FONTS.sansMedium, fontSize: 12 },
  bioStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
  },
  bioText: { flex: 1, fontFamily: FONTS.monoSemiBold, fontSize: 11 },
  sodBox: { marginTop: 10, padding: 10 },
  sodText: { fontFamily: FONTS.sansSemiBold, fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
