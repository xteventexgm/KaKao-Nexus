import React, { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { QrReticleHud } from '@/components/scanners/QrReticleHud';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import { hapticScan, hapticTap } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING } from '@/theme/tokens';

const CAMERA_PERM_IMG = require('../../assets/images/camera-permission.png');
const DEMO_QRS = ['QR-DEMO-CONC-001', 'QR-MCH-WEB-001', 'QR-MCH-QUAR-001', 'QR-GYE-COB-001'];

export default function QrScannerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();

  const [torch, setTorch] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [scanLocked, setScanLocked] = useState(false);
  const lastScanRef = useRef<number>(0);

  const openBatch = useCallback(
    (rawCode: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned) return;
      hapticScan();
      router.push(`/batch/${encodeURIComponent(cleaned)}`);
    },
    [router],
  );

  const handleBarCodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scanLocked) return;
      const now = Date.now();
      if (now - lastScanRef.current < 1600) return;
      lastScanRef.current = now;
      setScanLocked(true);
      openBatch(result.data);
      setTimeout(() => setScanLocked(false), 1800);
    },
    [openBatch, scanLocked],
  );

  const hasPermission = permission?.granted === true;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg }]}
      behavior="padding"
    >
      <View style={styles.cameraArea}>
        {hasPermission ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarCodeScanned}
          />
        ) : (
          <View style={[styles.permFallback, { backgroundColor: colors.bg, paddingTop: insets.top + 16 }]}>
            <EmptyState
              image={CAMERA_PERM_IMG}
              title="Activa la cámara QR"
              description="Permite acceso a la cámara para escanear códigos QR de lotes Finca-a-Barra en campo, o utiliza la búsqueda manual inferior."
              actionLabel="Conceder permiso de cámara"
              onAction={() => {
                requestPermission().catch(() => undefined);
              }}
            />
          </View>
        )}

        {hasPermission ? (
          <>
            <View style={[styles.topOverlay, { paddingTop: Math.max(insets.top + 10, 20) }]}>
              <StatusPill label="Escáner Finca-a-Barra" tone="aurea" dot />
              <Pressable
                onPress={() => {
                  hapticTap();
                  setTorch((prev) => !prev);
                }}
                style={[
                  styles.torchBtn,
                  {
                    backgroundColor: torch ? colors.aurea : 'rgba(18, 13, 10, 0.72)',
                    borderColor: colors.aurea,
                  },
                ]}
                accessibilityLabel={torch ? 'Apagar linterna' : 'Encender linterna'}
              >
                <Ionicons
                  name={torch ? 'flashlight' : 'flashlight-outline'}
                  size={20}
                  color={torch ? '#120D0A' : '#F4EDE2'}
                />
              </Pressable>
            </View>
            <View style={styles.reticleWrap} pointerEvents="none">
              <QrReticleHud />
              <Text style={styles.reticleHint}>Alinea el código QR del saco o certificado</Text>
            </View>
          </>
        ) : null}
      </View>

      <SurfaceCard
        variant="default"
        style={[styles.bottomSheet, { paddingBottom: Math.max(insets.bottom + 12, 18) }]}
      >
        <Text style={[styles.sheetTitle, { color: colors.text }]}>Consulta manual de lote</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
            ]}
            placeholder="QR-DEMO-CONC-001"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            value={manualCode}
            onChangeText={setManualCode}
            onSubmitEditing={() => openBatch(manualCode)}
          />
          <TactileButton
            label="Ver"
            compact
            onPress={() => openBatch(manualCode)}
            disabled={manualCode.trim().length === 0}
          />
        </View>

        <View style={styles.demoRow}>
          <Text style={[styles.demoLabel, { color: colors.textMuted }]}>Demo:</Text>
          {DEMO_QRS.map((qr) => (
            <Pressable
              key={qr}
              onPress={() => openBatch(qr)}
              style={[styles.demoChip, { backgroundColor: colors.aureaSoft, borderColor: colors.aurea }]}
            >
              <Text style={[styles.demoChipText, { color: colors.aurea }]}>{qr}</Text>
            </Pressable>
          ))}
        </View>
      </SurfaceCard>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cameraArea: { flex: 1, position: 'relative' },
  permFallback: { flex: 1, justifyContent: 'center' },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  torchBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleHint: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    color: '#F4EDE2',
    marginTop: 18,
    backgroundColor: 'rgba(18, 13, 10, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  bottomSheet: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
    paddingTop: SPACING.lg,
  },
  sheetTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
    marginBottom: SPACING.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.mono,
    fontSize: 13,
  },
  demoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.md,
  },
  demoLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  demoChip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  demoChipText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 11,
  },
});
