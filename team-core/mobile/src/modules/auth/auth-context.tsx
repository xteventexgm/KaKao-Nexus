import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  clearPushToken,
  clearTokens,
  getAccessToken,
  getLastEmail,
  getPushToken,
  isBiometricUnlockEnabled,
  saveLastEmail,
  saveTokens,
  setBiometricUnlockEnabled,
} from '@/lib/api/secure-storage';
import { authApi } from '@/lib/api/endpoints';
import { setOnUnauthorizedHandler } from '@/lib/api/client';
import type { AuthUserProfile } from '@/lib/api/types';
import { getAppMode, getModeLabel, type Role, type SiteId } from '@/lib/rbac/permissions';

export interface DemoAccount {
  email: string;
  label: string;
  role: Role;
  siteId: SiteId | null;
  modeTag: string;
  hasBio?: boolean;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'gerencia@aureakakao.ec', label: 'Valeria Mendoza (GG)', role: 'GERENTE_GENERAL', siteId: null, modeTag: 'Ejecutivo · bio-01', hasBio: true },
  { email: 'gerente.mch@aureakakao.ec', label: 'Carlos Ortega (MCH)', role: 'GERENTE_SEDE', siteId: 'SEDE-MCH', modeTag: 'Ejecutivo · SEDE-MCH' },
  { email: 'gerente.uio@aureakakao.ec', label: 'Sofía Paredes (UIO)', role: 'GERENTE_SEDE', siteId: 'SEDE-UIO', modeTag: 'Ejecutivo · SEDE-UIO' },
  { email: 'bodega.mch@aureakakao.ec', label: 'Mateo Vera', role: 'OPERADOR_BODEGA', siteId: 'SEDE-MCH', modeTag: 'Operador · SEDE-MCH' },
  { email: 'ventas.mch@aureakakao.ec', label: 'Lucía Ramírez', role: 'VENDEDOR_CRM', siteId: 'SEDE-MCH', modeTag: 'Comercial · SEDE-MCH' },
  { email: 'auditor@aureakakao.ec', label: 'Andrés Salazar', role: 'AUDITOR', siteId: null, modeTag: 'Auditor · Solo Lectura' },
  { email: 'admin@aureakakao.ec', label: 'Admin Plataforma', role: 'SUPER_ADMIN', siteId: null, modeTag: 'Super Admin · Global' },
];

export const DEMO_PASSWORD_HINT = 'KakaoNexusDemo2026!';

interface AuthContextValue {
  user: AuthUserProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  requiresBiometricUnlock: boolean;
  biometricAvailable: boolean;
  biometricEnabled: boolean;
  lastEmail: string | null;
  login: (email: string, password: string) => Promise<AuthUserProfile>;
  logout: () => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  toggleBiometricPreference: (enabled: boolean) => Promise<boolean>;
  promptBiometricConfirmation: (reason: string) => Promise<boolean>;
  refreshProfile: () => Promise<void>;
  modeLabel: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [requiresBiometricUnlock, setRequiresBiometricUnlock] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [lastEmail, setLastEmail] = useState<string | null>(null);

  const performLogout = useCallback(async () => {
    try {
      const pushToken = await getPushToken();
      if (pushToken) {
        await authApi.unregisterPushToken(pushToken).catch(() => undefined);
      }
    } catch {
      // ignore push token cleanup errors on logout
    }
    await clearPushToken().catch(() => undefined);
    await clearTokens();
    setUser(null);
    setAccessToken(null);
    setRequiresBiometricUnlock(false);
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      performLogout().catch(() => undefined);
    });
    return () => setOnUnauthorizedHandler(null);
  }, [performLogout]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [hasHw, enrolled, savedBio, savedEmail, storedToken] = await Promise.all([
          LocalAuthentication.hasHardwareAsync().catch(() => false),
          LocalAuthentication.isEnrolledAsync().catch(() => false),
          isBiometricUnlockEnabled().catch(() => false),
          getLastEmail().catch(() => null),
          getAccessToken().catch(() => null),
        ]);

        if (!active) return;
        const bioReady = Boolean(hasHw && enrolled);
        setBiometricAvailable(bioReady);
        setBiometricEnabled(savedBio);
        setLastEmail(savedEmail);

        if (storedToken) {
          if (bioReady && savedBio) {
            setAccessToken(storedToken);
            setRequiresBiometricUnlock(true);
          } else {
            try {
              const profile = await authApi.getMe();
              if (!active) return;
              const freshToken = await getAccessToken();
              setAccessToken(freshToken);
              setUser(profile);
            } catch {
              await clearTokens();
            }
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthUserProfile> => {
    const res = await authApi.login(email, password);
    await saveTokens({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
    });
    await saveLastEmail(res.user.email);
    setLastEmail(res.user.email);
    setAccessToken(res.accessToken);
    setUser(res.user);
    setRequiresBiometricUnlock(false);
    return res.user;
  }, []);

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquear KAKAO NEXUS',
      cancelLabel: 'Usar contraseña',
      fallbackLabel: 'Usar PIN del teléfono',
    });
    if (!result.success) return false;

    const storedToken = await getAccessToken();
    if (!storedToken) {
      setRequiresBiometricUnlock(false);
      return false;
    }

    try {
      const profile = await authApi.getMe();
      const freshToken = await getAccessToken();
      setAccessToken(freshToken);
      setUser(profile);
      setRequiresBiometricUnlock(false);
      return true;
    } catch {
      await clearTokens();
      setAccessToken(null);
      setRequiresBiometricUnlock(false);
      return false;
    }
  }, []);

  const toggleBiometricPreference = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (enabled && biometricAvailable) {
        const res = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Activar desbloqueo biométrico',
          cancelLabel: 'Cancelar',
        });
        if (!res.success) return false;
      }
      await setBiometricUnlockEnabled(enabled);
      setBiometricEnabled(enabled);
      return true;
    },
    [biometricAvailable],
  );

  const promptBiometricConfirmation = useCallback(
    async (reason: string): Promise<boolean> => {
      if (!biometricAvailable) return true;
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: reason,
        cancelLabel: 'Cancelar',
      });
      return res.success;
    },
    [biometricAvailable],
  );

  const refreshProfile = useCallback(async () => {
    if (!accessToken) return;
    const profile = await authApi.getMe();
    setUser(profile);
  }, [accessToken]);

  const modeLabel = user ? getModeLabel(getAppMode(user.role)) : '';

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      isLoading,
      requiresBiometricUnlock,
      biometricAvailable,
      biometricEnabled,
      lastEmail,
      login,
      logout: performLogout,
      unlockWithBiometrics,
      toggleBiometricPreference,
      promptBiometricConfirmation,
      refreshProfile,
      modeLabel,
    }),
    [
      user,
      accessToken,
      isLoading,
      requiresBiometricUnlock,
      biometricAvailable,
      biometricEnabled,
      lastEmail,
      login,
      performLogout,
      unlockWithBiometrics,
      toggleBiometricPreference,
      promptBiometricConfirmation,
      refreshProfile,
      modeLabel,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
