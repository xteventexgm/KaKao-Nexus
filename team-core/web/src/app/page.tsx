'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-provider';
import { getDefaultRoute } from '@/lib/rbac/permissions';

export default function HomePage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (user) {
      router.replace(getDefaultRoute(user.role));
    } else {
      router.replace('/login');
    }
  }, [user, isLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--surface-vault)] text-[var(--ink-ash)]">
      <div className="flex items-center gap-3 text-sm">
        <img
          src="/assets/brand/aurea-kakao-mark.svg"
          alt="Aurea Kakao"
          className="h-9 w-9 animate-pulse"
        />
        <span>Iniciando KAKAO NEXUS...</span>
      </div>
    </div>
  );
}
