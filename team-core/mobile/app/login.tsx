import React, { useCallback, useEffect, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { AureaLogo } from '@/components/brand/AureaLogo';
import { Bio01Icon } from '@/components/icons/KakaoIcons';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TactileButton } from '@/components/ui/TactileButton';
import {
  ApiError,
  getApiBaseUrl,
  normalizeApiUrl,
  setRuntimeApiBaseUrl,
  testBackendHealth,
} from '@/lib/api/client';
import { setApiUrlOverride } from '@/lib/api/preferences';
import type { HealthReadyResponse } from '@/lib/api/types';
import { hapticError, hapticSuccess, hapticTap } from '@/lib/haptics';
import { DEMO_ACCOUNTS, DEMO_PASSWORD_HINT, useAuth } from '@/modules/auth/auth-context';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING } from '@/theme/tokens';

const LOGIN_HERO = require('../assets/images/login-cacao-hero.png');

const ENABLE_DEMO_SWITCHER =
  Constants.expoConfig?.extra?.enableDemoSwitcher !== false &&
  process.env.EXPO_PUBLIC_ENABLE_DEMO_SWITCHER !== 'false';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleMode } = useTheme();
  const {
    login,
    user,
    requiresBiometricUnlock,
    biometricAvailable,
    unlockWithBiometrics,
    toggleBiometricPreference,
    lastEmail,
  } = useAuth();

  const [email, setEmail] = useState(lastEmail ?? 'gerencia@aureakakao.ec');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Server URL Modal
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState('');
  const [currentServerUrl, setCurrentServerUrl] = useState('');
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthResult, setHealthResult] = useState<HealthReadyResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      router.replace('/(tabs)/kpis');
    }
  }, [router, user]);

  useEffect(() => {
    getApiBaseUrl()
      .then((url) => {
        setCurrentServerUrl(url);
        setServerUrlInput(url);
      })
      .catch(() => undefined);
  }, []);

  const handleLogin = useCallback(async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Ingresa correo corporativo y contraseña.');
      hapticError();
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      hapticSuccess();
      if (biometricAvailable) {
        toggleBiometricPreference(true).catch(() => undefined);
      }
      router.replace('/(tabs)/kpis');
    } catch (err) {
      hapticError();
      if (err instanceof ApiError) {
        setErrorMsg(
          err.trace_id
            ? `${err.message} (trace: ${err.trace_id.slice(0, 8)})`
            : err.message,
        );
      } else {
        setErrorMsg('No se pudo iniciar sesión. Revisa la conexión al backend.');
      }
    } finally {
      setSubmitting(false);
    }
  }, [biometricAvailable, email, login, password, router, toggleBiometricPreference]);

  const handleBiometricUnlock = useCallback(async () => {
    setErrorMsg(null);
    const ok = await unlockWithBiometrics();
    if (ok) {
      hapticSuccess();
      router.replace('/(tabs)/kpis');
    } else {
      hapticError();
      setErrorMsg('No se pudo validar biometría. Inicia sesión con contraseña.');
    }
  }, [router, unlockWithBiometrics]);

  const handleSelectDemo = useCallback((demoEmail: string) => {
    hapticTap();
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD_HINT);
    setErrorMsg(null);
  }, []);

  const handleTestAndSaveServer = useCallback(async () => {
    setHealthError(null);
    setHealthResult(null);
    const target = normalizeApiUrl(serverUrlInput);
    setHealthLoading(true);
    try {
      const res = await testBackendHealth(target);
      setHealthResult(res);
      await setApiUrlOverride(target);
      setRuntimeApiBaseUrl(target);
      setCurrentServerUrl(target);
      setServerUrlInput(target);
      hapticSuccess();
    } catch (err) {
      hapticError();
      setHealthError(err instanceof Error ? err.message : 'Servidor no alcanzable.');
    } finally {
      setHealthLoading(false);
    }
  }, [serverUrlInput]);

  const handleResetServer = useCallback(async () => {
    await setApiUrlOverride(null);
    setRuntimeApiBaseUrl(null);
    const def = await getApiBaseUrl();
    setCurrentServerUrl(def);
    setServerUrlInput(def);
    setHealthResult(null);
    setHealthError(null);
    hapticTap();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Image source={LOGIN_HERO} style={styles.heroBg} contentFit="cover" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: Math.max(insets.top + 14, 24), paddingBottom: Math.max(insets.bottom + 24, 32) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top toolbar */}
          <View style={styles.topBar}>
            <AureaLogo compact subtitle="SIG MÓVIL · ECUADOR" />
            <View style={styles.topActions}>
              <Pressable
                style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={toggleMode}
                accessibilityLabel="Cambiar tema"
              >
                <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={18} color={colors.aurea} />
              </Pressable>
              <Pressable
                style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => {
                  hapticTap();
                  setServerModalOpen(true);
                }}
                accessibilityLabel="Configurar URL del servidor"
              >
                <Ionicons name="settings-outline" size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <Text style={[styles.headline, { color: colors.text }]}>
              Bóvedas, trazabilidad QR y firmas críticas en campo.
            </Text>
            <Text style={[styles.lead, { color: colors.textSecondary }]}>
              Acceso unificado para operadores de bodega, gerencia ejecutiva, comercial y auditoría.
            </Text>
          </View>

          <SurfaceCard variant="default" style={styles.formCard}>
            <View style={styles.serverStrip}>
              <StatusPill label={currentServerUrl ? 'API configurada' : 'API por defecto'} tone="aurea" dot />
              <Text style={[styles.serverText, { color: colors.textMuted }]} numberOfLines={1}>
                {currentServerUrl}
              </Text>
            </View>

            {requiresBiometricUnlock && biometricAvailable ? (
              <View style={styles.bioBox}>
                <TactileButton
                  label="Desbloquear con Huella / Face ID"
                  variant="optimal"
                  icon={<Bio01Icon size={18} color="#FFFFFF" />}
                  onPress={handleBiometricUnlock}
                />
                <Text style={[styles.bioHint, { color: colors.textSecondary }]}>
                  Sesión segura detectada en SecureStore para {lastEmail ?? 'tu usuario'}.
                </Text>
              </View>
            ) : null}

            <Text style={[styles.label, { color: colors.textSecondary }]}>Correo corporativo</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
              ]}
              placeholder="gerencia@aureakakao.ec"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={[styles.label, { color: colors.textSecondary }]}>Contraseña</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={[
                  styles.input,
                  styles.passwordInput,
                  { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
                ]}
                placeholder="••••••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable
                style={styles.eyeBtn}
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
                accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            {errorMsg ? (
              <SurfaceCard variant="critical" style={styles.errorBox}>
                <Text style={[styles.errorText, { color: colors.critical }]}>{errorMsg}</Text>
              </SurfaceCard>
            ) : null}

            <TactileButton
              label="Iniciar sesión"
              onPress={handleLogin}
              loading={submitting}
              style={styles.submitBtn}
            />

            <View style={styles.publicQrWrap}>
              <Text style={[styles.publicQrLabel, { color: colors.textMuted }]}>
                Verificación QR pública (sin sesión)
              </Text>
              <View style={styles.publicQrRow}>
                <TactileButton
                  label="QR-MCH-WEB-001"
                  variant="ghost"
                  compact
                  onPress={() => router.push('/batch/QR-MCH-WEB-001?public=1')}
                />
                <TactileButton
                  label="QR-MCH-QUAR-001"
                  variant="ghost"
                  compact
                  onPress={() => router.push('/batch/QR-MCH-QUAR-001?public=1')}
                />
              </View>
            </View>
          </SurfaceCard>

          {ENABLE_DEMO_SWITCHER ? (
            <View style={styles.demoSection}>
              <Text style={[styles.demoTitle, { color: colors.textSecondary }]}>
                Cuentas demo (seed.ts) · toca para completar
              </Text>
              <View style={styles.demoGrid}>
                {DEMO_ACCOUNTS.map((acc) => {
                  const selected = email.toLowerCase() === acc.email.toLowerCase();
                  return (
                    <Pressable
                      key={acc.email}
                      onPress={() => handleSelectDemo(acc.email)}
                      style={[
                        styles.demoChip,
                        {
                          backgroundColor: selected ? colors.aureaSoft : colors.surface,
                          borderColor: selected ? colors.aurea : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.demoChipHeader}>
                        <Text style={[styles.demoName, { color: colors.text }]} numberOfLines={1}>
                          {acc.label}
                        </Text>
                        {acc.hasBio ? <Bio01Icon size={14} color={colors.aurea} /> : null}
                      </View>
                      <Text style={[styles.demoMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                        {acc.modeTag}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Server Config Modal */}
      <Modal
        visible={serverModalOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setServerModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <KeyboardAvoidingView style={styles.flex} behavior="padding">
            <ScrollView
              contentContainerStyle={[
                styles.modalScroll,
                { paddingTop: Math.max(insets.top + 24, 40), paddingBottom: Math.max(insets.bottom + 24, 32) },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              <SurfaceCard variant="elevated" style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: colors.text }]}>Servidor Backend API</Text>
                  <Pressable onPress={() => setServerModalOpen(false)} hitSlop={10}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </Pressable>
                </View>
                <Text style={[styles.modalHint, { color: colors.textSecondary }]}>
                  Si usas 4G/datos móviles necesitas una URL HTTPS (túnel). Con Wi-Fi local usa http://TU_IP:4000/api/v1.
                </Text>

                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text, fontFamily: FONTS.mono, fontSize: 13 },
                  ]}
                  value={serverUrlInput}
                  onChangeText={setServerUrlInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://tu-tunel.trycloudflare.com/api/v1"
                  placeholderTextColor={colors.textMuted}
                />

                <View style={styles.presetRow}>
                  <TactileButton
                    label="Emulador 10.0.2.2"
                    variant="ghost"
                    compact
                    onPress={() => setServerUrlInput('http://10.0.2.2:4000/api/v1')}
                  />
                  <TactileButton
                    label="Localhost"
                    variant="ghost"
                    compact
                    onPress={() => setServerUrlInput('http://localhost:4000/api/v1')}
                  />
                  <TactileButton
                    label="Restablecer"
                    variant="ghost"
                    compact
                    onPress={handleResetServer}
                  />
                </View>

                {healthResult ? (
                  <SurfaceCard variant="optimal" style={styles.healthBox}>
                    <Text style={[styles.healthTitle, { color: colors.optimal }]}>
                      Conexión verificada ({healthResult.status})
                    </Text>
                    <Text style={[styles.healthDetail, { color: colors.text }]}>
                      PG: {healthResult.checks?.postgres?.status ?? 'n/a'} · Redis: {healthResult.checks?.redis?.status ?? 'n/a'} · RabbitMQ: {healthResult.checks?.rabbitmq?.status ?? 'n/a'}
                    </Text>
                  </SurfaceCard>
                ) : null}

                {healthError ? (
                  <SurfaceCard variant="critical" style={styles.healthBox}>
                    <Text style={[styles.errorText, { color: colors.critical }]}>{healthError}</Text>
                  </SurfaceCard>
                ) : null}

                <TactileButton
                  label="Probar /health/ready y guardar"
                  onPress={handleTestAndSaveServer}
                  loading={healthLoading}
                  style={styles.submitBtn}
                />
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
  heroBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '62%',
    opacity: 0.72,
  },
  scroll: {
    paddingHorizontal: SPACING.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xxl,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    marginBottom: SPACING.xl,
    paddingRight: 8,
  },
  headline: {
    fontFamily: FONTS.displayBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
  },
  lead: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  formCard: {
    marginBottom: SPACING.xl,
  },
  serverStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: SPACING.md,
  },
  serverText: {
    flex: 1,
    fontFamily: FONTS.mono,
    fontSize: 11,
    textAlign: 'right',
  },
  bioBox: {
    marginBottom: SPACING.lg,
  },
  bioHint: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  label: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    marginBottom: 6,
    marginTop: SPACING.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: FONTS.sans,
    fontSize: 15,
  },
  passwordWrap: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 46,
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    top: 12,
    bottom: 12,
    justifyContent: 'center',
  },
  errorBox: {
    marginTop: SPACING.md,
    padding: 12,
  },
  errorText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  submitBtn: {
    marginTop: SPACING.lg,
  },
  publicQrWrap: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(168, 151, 134, 0.2)',
  },
  publicQrLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    marginBottom: 8,
    textAlign: 'center',
  },
  publicQrRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  demoSection: {
    marginTop: 4,
  },
  demoTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    marginBottom: 10,
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  demoChip: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
  },
  demoChipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  demoName: {
    flex: 1,
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  demoMeta: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    marginTop: 3,
  },
  modalBackdrop: {
    flex: 1,
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: SPACING.lg,
  },
  modalCard: {
    padding: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
  },
  modalHint: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: SPACING.md,
  },
  healthBox: {
    marginTop: SPACING.md,
    padding: 12,
  },
  healthTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  healthDetail: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    marginTop: 4,
  },
});
