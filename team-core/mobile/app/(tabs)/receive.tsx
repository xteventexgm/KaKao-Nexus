import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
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
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import { ApiError } from '@/lib/api/client';
import { documentsApi, scmApi, sitesApi } from '@/lib/api/endpoints';
import type { CreateReceptionResponse, PurchaseOrder, UploadedDocument } from '@/lib/api/types';
import { canViewApprovals } from '@/lib/rbac/permissions';
import { hapticError, hapticPhoto, hapticSuccess, hapticTap } from '@/lib/haptics';
import { useAuth } from '@/modules/auth/auth-context';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING, tabularStyle } from '@/theme/tokens';

const MAX_BYTES = 5 * 1024 * 1024;

export default function ReceiveScmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { user } = useAuth();

  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('BOD-MCH-A');
  const [qtyByItem, setQtyByItem] = useState<Record<string, string>>({});
  const [batchByItem, setBatchByItem] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [showPendingTab, setShowPendingTab] = useState(false);

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<UploadedDocument | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<CreateReceptionResponse | null>(null);

  const poQuery = useQuery({
    queryKey: ['purchase-orders', user?.id],
    queryFn: () => scmApi.listPurchaseOrders(),
    enabled: Boolean(user),
  });

  const sitesQuery = useQuery({
    queryKey: ['sites', user?.id],
    queryFn: () => sitesApi.listSites(),
    enabled: Boolean(user),
  });

  const receivablePos = useMemo(
    () => (poQuery.data ?? []).filter((p) => p.status === 'APROBADA' || p.status === 'RECIBIDA_PARCIAL'),
    [poQuery.data],
  );

  const pendingPos = useMemo(
    () => (poQuery.data ?? []).filter((p) => p.status === 'PENDIENTE_APROBACION'),
    [poQuery.data],
  );

  const selectedPo: PurchaseOrder | null = useMemo(
    () => receivablePos.find((p) => p.id === selectedPoId) ?? null,
    [receivablePos, selectedPoId],
  );

  const warehousesForPo = useMemo(() => {
    const sites = sitesQuery.data ?? [];
    const targetSiteId = selectedPo?.siteId ?? user?.siteId;
    const matched = sites.filter((s) => !targetSiteId || s.id === targetSiteId);
    return matched.flatMap((s) => s.warehouses);
  }, [selectedPo?.siteId, sitesQuery.data, user?.siteId]);

  const handleSelectPo = useCallback(
    (po: PurchaseOrder) => {
      hapticTap();
      setSelectedPoId(po.id);
      setResult(null);
      setErrorMsg(null);
      setUploadedDoc(null);
      setPhotoUri(null);
      const initialQty: Record<string, string> = {};
      for (const item of po.items) {
        const pending = Math.max(0, Number(item.qtyOrdered) - Number(item.qtyReceived));
        initialQty[item.id] = String(pending > 0 ? pending : Number(item.qtyOrdered));
      }
      setQtyByItem(initialQty);
      setBatchByItem({});

      const sites = sitesQuery.data ?? [];
      const firstWh = sites.find((s) => s.id === po.siteId)?.warehouses[0];
      if (firstWh) setSelectedWarehouseId(firstWh.id);
    },
    [sitesQuery.data],
  );

  const processAndUploadImage = useCallback(
    async (assetUri: string) => {
      setErrorMsg(null);
      setUploadingDoc(true);
      try {
        const compressed = await manipulateAsync(
          assetUri,
          [{ resize: { width: 1400 } }],
          { compress: 0.72, format: SaveFormat.JPEG },
        );
        setPhotoUri(compressed.uri);

        const doc = await documentsApi.upload({
          uri: compressed.uri,
          fileName: `recepcion-${selectedPo?.poNumber ?? 'evidencia'}-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          siteId: selectedPo?.siteId ?? user?.siteId,
          entityType: 'receptions',
          entityId: selectedPo?.id,
        });
        if (doc.sizeBytes > MAX_BYTES) {
          throw new Error('La foto supera el máximo permitido de 5 MB.');
        }
        setUploadedDoc(doc);
        hapticSuccess();
      } catch (err) {
        hapticError();
        setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo subir la foto evidencia.');
      } finally {
        setUploadingDoc(false);
      }
    },
    [selectedPo, user?.siteId],
  );

  const handleCapturePhoto = useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Se requiere permiso de cámara para capturar evidencia fotográfica.');
      return;
    }
    const shot = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (shot.canceled || !shot.assets?.[0]) return;
    hapticPhoto();
    await processAndUploadImage(shot.assets[0].uri);
  }, [processAndUploadImage]);

  const handlePickGallery = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Se requiere permiso de galería para adjuntar evidencia.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    hapticPhoto();
    await processAndUploadImage(picked.assets[0].uri);
  }, [processAndUploadImage]);

  const handleConfirmReception = useCallback(async () => {
    if (!selectedPo) return;
    setErrorMsg(null);
    const items = selectedPo.items
      .map((item) => ({
        purchaseItemId: item.id,
        warehouseId: selectedWarehouseId,
        qtyReceived: Number(qtyByItem[item.id] ?? 0),
        batchId: batchByItem[item.id]?.trim() || undefined,
      }))
      .filter((i) => Number.isFinite(i.qtyReceived) && i.qtyReceived > 0);

    if (items.length === 0) {
      setErrorMsg('Ingresa al menos una cantidad recibida mayor a 0.');
      hapticError();
      return;
    }

    setSubmitting(true);
    try {
      const res = await scmApi.createReception({
        purchaseOrderId: selectedPo.id,
        documentId: uploadedDoc?.id,
        notes: notes.trim() || undefined,
        items,
      });
      setResult(res);
      hapticSuccess();
      await queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    } catch (err) {
      hapticError();
      setErrorMsg(err instanceof ApiError ? err.message : 'Error registrando la recepción SCM.');
    } finally {
      setSubmitting(false);
    }
  }, [batchByItem, notes, qtyByItem, queryClient, selectedPo, selectedWarehouseId, uploadedDoc?.id]);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg }]}
      behavior="padding"
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: Math.max(insets.top + 12, 20), paddingBottom: 36 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <SectionHeader
          display
          title="Recepción SCM"
          subtitle="Flujo en 3 pasos con evidencia fotográfica SHA-256 y cálculo OTIF"
        />

        {/* Step 1: Select PO */}
        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setShowPendingTab(false)}
            style={[
              styles.segBtn,
              {
                backgroundColor: !showPendingTab ? colors.aurea : colors.surface,
                borderColor: !showPendingTab ? colors.aurea : colors.border,
              },
            ]}
          >
            <Text style={[styles.segText, { color: !showPendingTab ? colors.onAccent : colors.textSecondary }]}>
              Aprobadas ({receivablePos.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowPendingTab(true)}
            style={[
              styles.segBtn,
              {
                backgroundColor: showPendingTab ? colors.elevated : colors.surface,
                borderColor: showPendingTab ? colors.warning : colors.border,
              },
            ]}
          >
            <Text style={[styles.segText, { color: showPendingTab ? colors.warning : colors.textSecondary }]}>
              Por aprobar ({pendingPos.length})
            </Text>
          </Pressable>
        </View>

        {showPendingTab ? (
          <View style={styles.stack}>
            {pendingPos.map((po) => (
              <SurfaceCard key={po.id} variant="warning">
                <View style={styles.poTop}>
                  <Text style={[styles.poNumber, { color: colors.text }]}>{po.poNumber}</Text>
                  <StatusPill label="PENDIENTE" tone="warning" mono />
                </View>
                <Text style={[styles.poMeta, { color: colors.textSecondary }]}>
                  {po.supplier.name} · {po.siteId}
                </Text>
                <Text style={[styles.poAmount, tabularStyle, { color: colors.text }]}>
                  ${Number(po.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </Text>
                {user && canViewApprovals(user.role) ? (
                  <TactileButton
                    label="Ir a Aprobaciones SoD"
                    variant="secondary"
                    compact
                    onPress={() => router.push('/(tabs)/approvals')}
                    style={{ marginTop: 10 }}
                  />
                ) : (
                  <Text style={[styles.hintText, { color: colors.textMuted }]}>
                    En espera de firma gerencial / bio-01 para habilitar recepción.
                  </Text>
                )}
              </SurfaceCard>
            ))}
            {pendingPos.length === 0 ? (
              <SurfaceCard variant="inset">
                <Text style={[styles.hintText, { color: colors.textSecondary }]}>No hay órdenes pendientes de aprobación.</Text>
              </SurfaceCard>
            ) : null}
          </View>
        ) : (
          <View style={styles.stack}>
            {receivablePos.map((po) => {
              const active = selectedPo?.id === po.id;
              return (
                <Pressable key={po.id} onPress={() => handleSelectPo(po)}>
                  <SurfaceCard variant={active ? 'aurea' : 'default'}>
                    <View style={styles.poTop}>
                      <Text style={[styles.poNumber, { color: colors.text }]}>{po.poNumber}</Text>
                      <StatusPill label={po.status} tone={po.status === 'APROBADA' ? 'optimal' : 'warning'} mono />
                    </View>
                    <Text style={[styles.poMeta, { color: colors.textSecondary }]}>
                      {po.supplier.name} · {po.siteId} · {po.items.length} ítem(s)
                    </Text>
                    <Text style={[styles.poAmount, tabularStyle, { color: colors.text }]}>
                      ${Number(po.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </Text>
                  </SurfaceCard>
                </Pressable>
              );
            })}
            {receivablePos.length === 0 ? (
              <SurfaceCard variant="inset">
                <Text style={[styles.hintText, { color: colors.textSecondary }]}>
                  No hay órdenes en estado APROBADA o RECIBIDA_PARCIAL. Aprueba una OC (ej. OC-2027-0042) para recibirla aquí.
                </Text>
              </SurfaceCard>
            ) : null}
          </View>
        )}

        {/* Steps 2 & 3 when a PO is selected */}
        {selectedPo && !showPendingTab ? (
          <View style={styles.flowSection}>
            <SurfaceCard style={styles.stepCard}>
              <Text style={[styles.stepTitle, { color: colors.aurea }]}>1. Cantidades y bóveda destino</Text>
              <View style={styles.whChips}>
                {warehousesForPo.map((wh) => {
                  const active = selectedWarehouseId === wh.id;
                  return (
                    <Pressable
                      key={wh.id}
                      onPress={() => setSelectedWarehouseId(wh.id)}
                      style={[
                        styles.whChip,
                        {
                          backgroundColor: active ? colors.aurea : colors.inset,
                          borderColor: active ? colors.aurea : colors.borderStrong,
                        },
                      ]}
                    >
                      <Text style={[styles.whChipText, { color: active ? colors.onAccent : colors.text }]}>
                        {wh.id}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {selectedPo.items.map((item) => (
                <View key={item.id} style={styles.itemBlock}>
                  <View style={styles.itemRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                        {item.product?.name ?? item.productId}
                      </Text>
                      <Text style={[styles.poMeta, { color: colors.textMuted }]}>
                        Pedida: {Number(item.qtyOrdered)} · Recibida: {Number(item.qtyReceived)}
                      </Text>
                    </View>
                    <TextInput
                      style={[
                        styles.qtyInput,
                        tabularStyle,
                        { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
                      ]}
                      keyboardType="numeric"
                      value={qtyByItem[item.id] ?? ''}
                      onChangeText={(val) => setQtyByItem((prev) => ({ ...prev, [item.id]: val }))}
                    />
                  </View>
                  <TextInput
                    style={[
                      styles.batchInput,
                      { backgroundColor: colors.inset, borderColor: colors.border, color: colors.text },
                    ]}
                    placeholder="QR lote existente (vacío = generar nuevo)"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    value={batchByItem[item.id] ?? ''}
                    onChangeText={(val) => setBatchByItem((prev) => ({ ...prev, [item.id]: val }))}
                  />
                </View>
              ))}
            </SurfaceCard>

            {/* Step 2: Camera Photo Evidence SHA-256 */}
            <SurfaceCard style={styles.stepCard}>
              <Text style={[styles.stepTitle, { color: colors.aurea }]}>2. Foto evidencia verificable (SHA-256)</Text>
              <View style={styles.photoBtnRow}>
                <TactileButton
                  label="Tomar foto"
                  compact
                  loading={uploadingDoc}
                  icon={<Ionicons name="camera" size={16} color={colors.onAccent} />}
                  onPress={handleCapturePhoto}
                  style={{ flex: 1 }}
                />
                <TactileButton
                  label="Galería"
                  variant="secondary"
                  compact
                  loading={uploadingDoc}
                  icon={<Ionicons name="images-outline" size={16} color={colors.text} />}
                  onPress={handlePickGallery}
                  style={{ flex: 1 }}
                />
              </View>

              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.previewImg} contentFit="cover" />
              ) : null}

              {uploadedDoc ? (
                <SurfaceCard variant="optimal" style={styles.hashCard}>
                  <Text style={[styles.hashTitle, { color: colors.optimal }]}>
                    Evidencia sellada en backend
                  </Text>
                  <Text style={[styles.hashValue, { color: colors.text }]} selectable>
                    SHA-256: {uploadedDoc.sha256Hash}
                  </Text>
                  <Text style={[styles.poMeta, { color: colors.textSecondary }]}>
                    ID: {uploadedDoc.id} · {(uploadedDoc.sizeBytes / 1024).toFixed(1)} KB
                  </Text>
                </SurfaceCard>
              ) : null}
            </SurfaceCard>

            {/* Step 3: Confirm */}
            <SurfaceCard style={styles.stepCard}>
              <Text style={[styles.stepTitle, { color: colors.aurea }]}>3. Confirmar ingreso y OTIF</Text>
              <TextInput
                style={[
                  styles.notesInput,
                  { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
                ]}
                placeholder="Notas de rampa / estado de sacos (opcional)"
                placeholderTextColor={colors.textMuted}
                value={notes}
                onChangeText={setNotes}
              />

              {errorMsg ? (
                <SurfaceCard variant="critical" style={{ marginTop: 10, padding: 10 }}>
                  <Text style={{ color: colors.critical, fontFamily: FONTS.sansMedium, fontSize: 12 }}>
                    {errorMsg}
                  </Text>
                </SurfaceCard>
              ) : null}

              {result ? (
                <SurfaceCard variant="optimal" style={{ marginTop: 10, padding: 12 }}>
                  <Text style={[styles.hashTitle, { color: colors.optimal }]}>
                    Recepción registrada ({result.purchaseOrderStatus})
                  </Text>
                  <Text style={[styles.poMeta, { color: colors.text, marginTop: 4 }]}>
                    OTIF: {result.isOnTime ? 'A tiempo' : 'Con retraso'} · {result.isComplete ? 'Completa' : 'Parcial'}
                  </Text>
                </SurfaceCard>
              ) : null}

              <TactileButton
                label="Confirmar recepción"
                variant="optimal"
                loading={submitting}
                onPress={handleConfirmReception}
                style={{ marginTop: 12 }}
              />
            </SurfaceCard>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: SPACING.lg },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: SPACING.md },
  segBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segText: { fontFamily: FONTS.sansSemiBold, fontSize: 13 },
  stack: { gap: SPACING.sm },
  poTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  poNumber: { fontFamily: FONTS.monoSemiBold, fontSize: 14 },
  poMeta: { fontFamily: FONTS.mono, fontSize: 11, marginTop: 4 },
  poAmount: { fontFamily: FONTS.monoSemiBold, fontSize: 18, marginTop: 6 },
  hintText: { fontFamily: FONTS.sans, fontSize: 12, lineHeight: 17, marginTop: 6 },
  flowSection: { marginTop: SPACING.lg, gap: SPACING.md },
  stepCard: { padding: SPACING.lg },
  stepTitle: { fontFamily: FONTS.sansBold, fontSize: 14, marginBottom: 10 },
  whChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  whChip: { borderWidth: 1, borderRadius: RADII.pill, paddingHorizontal: 12, paddingVertical: 6 },
  whChipText: { fontFamily: FONTS.monoSemiBold, fontSize: 11 },
  itemBlock: { marginTop: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemName: { fontFamily: FONTS.sansSemiBold, fontSize: 13 },
  batchInput: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  qtyInput: {
    width: 86,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlign: 'right',
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
  },
  photoBtnRow: { flexDirection: 'row', gap: 10 },
  previewImg: { width: '100%', height: 170, borderRadius: RADII.md, marginTop: 12 },
  hashCard: { marginTop: 10, padding: 10 },
  hashTitle: { fontFamily: FONTS.sansBold, fontSize: 13 },
  hashValue: { fontFamily: FONTS.mono, fontSize: 10, marginTop: 4 },
  notesInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
});
