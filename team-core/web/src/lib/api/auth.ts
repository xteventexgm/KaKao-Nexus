import { apiFetch } from '@/lib/api/client';
import type { AuthUserProfile, LoginResponse, RefreshResponse } from '@/types/api';

export function loginRequest(email: string, password: string) {
  return apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    skipAuthRefresh: true,
    token: null,
  });
}

export function refreshTokenRequest(refreshToken: string) {
  return apiFetch<RefreshResponse>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
    skipAuthRefresh: true,
    token: null,
  });
}

export function fetchMe() {
  return apiFetch<AuthUserProfile>('/users/me');
}

export function fetchUsers() {
  return apiFetch<AuthUserProfile[]>('/users');
}

export function bindUserBiometric(
  userId: string,
  payload: { employeeCode: string; templateHash: string; deviceId?: string },
) {
  return apiFetch<{
    id: string;
    userId: string;
    employeeCode: string;
    deviceId: string | null;
    isActive: boolean;
    enrolledAt: string;
  }>(`/users/${encodeURIComponent(userId)}/biometric`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
