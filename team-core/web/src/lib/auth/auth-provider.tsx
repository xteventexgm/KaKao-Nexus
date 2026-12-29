'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  configureApiClient,
  type TraceLogEntry,
} from '@/lib/api/client';
import { fetchMe, loginRequest, refreshTokenRequest } from '@/lib/api/auth';
import type { AuthUserProfile } from '@/types/api';

const STORAGE_KEY = 'kakao-nexus-session-v1';

interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUserProfile;
}

interface AuthContextValue {
  user: AuthUserProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  traceLogs: TraceLogEntry[];
  clearTraceLogs: () => void;
  login: (email: string, password: string) => Promise<AuthUserProfile>;
  logout: () => void;
  reloadProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSession | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [traceLogs, setTraceLogs] = useState<TraceLogEntry[]>([]);

  const accessTokenRef = useRef<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);

  const persist = useCallback((session: StoredSession | null) => {
    accessTokenRef.current = session?.accessToken ?? null;
    refreshTokenRef.current = session?.refreshToken ?? null;
    setAccessToken(session?.accessToken ?? null);
    setUser(session?.user ?? null);
    writeStoredSession(session);
  }, []);

  const logout = useCallback(() => {
    persist(null);
  }, [persist]);

  const tryRefresh = useCallback(async (): Promise<string | null> => {
    const rt = refreshTokenRef.current;
    if (!rt) return null;
    try {
      const next = await refreshTokenRequest(rt);
      const currentUser = user ?? readStoredSession()?.user ?? null;
      if (currentUser) {
        persist({
          accessToken: next.accessToken,
          refreshToken: next.refreshToken,
          user: currentUser,
        });
      } else {
        accessTokenRef.current = next.accessToken;
        refreshTokenRef.current = next.refreshToken;
        setAccessToken(next.accessToken);
      }
      return next.accessToken;
    } catch {
      persist(null);
      return null;
    }
  }, [persist, user]);

  useEffect(() => {
    configureApiClient({
      getToken: () => accessTokenRef.current,
      refreshToken: tryRefresh,
      onTrace: (entry) => {
        setTraceLogs((prev) => [entry, ...prev].slice(0, 60));
      },
    });
  }, [tryRefresh]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const stored = readStoredSession();
      if (!stored) {
        setIsLoading(false);
        return;
      }

      accessTokenRef.current = stored.accessToken;
      refreshTokenRef.current = stored.refreshToken;
      setAccessToken(stored.accessToken);
      setUser(stored.user);

      fetchMe()
        .then((profile) => {
          if (!active) return;
          persist({
            accessToken: accessTokenRef.current ?? stored.accessToken,
            refreshToken: refreshTokenRef.current ?? stored.refreshToken,
            user: {
              ...profile,
              hasBiometric: Boolean(profile.biometric?.isActive),
            },
          });
        })
        .catch(() => {
          if (!active) return;
          // Conserva sesión si el backend está apagado; solo borra en 401 tras fallar refresh
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [persist]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginRequest(email, password);
      persist({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        user: res.user,
      });
      return res.user;
    },
    [persist],
  );

  const reloadProfile = useCallback(async () => {
    if (!accessTokenRef.current || !refreshTokenRef.current) return;
    const profile = await fetchMe();
    persist({
      accessToken: accessTokenRef.current,
      refreshToken: refreshTokenRef.current,
      user: { ...profile, hasBiometric: Boolean(profile.biometric?.isActive) },
    });
  }, [persist]);

  const clearTraceLogs = useCallback(() => {
    setTraceLogs([]);
  }, []);

  return (
    <AuthContext
      value={{
        user,
        accessToken,
        isLoading,
        traceLogs,
        clearTraceLogs,
        login,
        logout,
        reloadProfile,
      }}
    >
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
