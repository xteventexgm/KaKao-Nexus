import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/modules/auth/auth-context';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { getPrimaryTabLabel, getVisibleTabs } from '@/lib/rbac/permissions';
import { hapticTab } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS } from '@/theme/tokens';

export default function TabsLayout() {
  const { user, isLoading } = useAuth();
  const { unacknowledgedCount } = useRealtime();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!isLoading && !user) {
    return <Redirect href="/login" />;
  }

  const role = user?.role ?? 'OPERADOR_BODEGA';
  const visible = new Set(getVisibleTabs(role));
  const primaryLabel = getPrimaryTabLabel(role);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.aurea,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.sansSemiBold,
          fontSize: 10,
        },
      }}
      screenListeners={{
        tabPress: () => {
          hapticTab();
        },
      }}
    >
      <Tabs.Screen
        name="kpis"
        options={{
          title: primaryLabel,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="speedometer-outline" color={color} size={size - 1} />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alertas',
          tabBarBadge: unacknowledgedCount > 0 ? (unacknowledgedCount > 99 ? '99+' : unacknowledgedCount) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.critical,
            color: '#FFFFFF',
            fontFamily: FONTS.monoSemiBold,
            fontSize: 10,
          },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="notifications-outline" color={color} size={size - 1} />
          ),
        }}
      />
      <Tabs.Screen
        name="qr"
        options={{
          title: 'Escáner',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="qr-code-outline" color={color} size={size - 1} />
          ),
        }}
      />
      <Tabs.Screen
        name="receive"
        options={{
          title: 'Recepción',
          href: visible.has('receive') ? '/(tabs)/receive' : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="camera-outline" color={color} size={size - 1} />
          ),
        }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Aprobar',
          href: visible.has('approvals') ? '/(tabs)/approvals' : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shield-checkmark-outline" color={color} size={size - 1} />
          ),
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'Asistente',
          href: visible.has('ai') ? '/(tabs)/ai' : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="sparkles-outline" color={color} size={size - 1} />
          ),
        }}
      />
    </Tabs>
  );
}
