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
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { AiDegradedCard } from '@/modules/ai/AiDegradedCard';
import { ApiError } from '@/lib/api/client';
import { aiApi } from '@/lib/api/endpoints';
import type { AiChatSuccessResponse, AiDegradedPayload, DashboardKpisResponse } from '@/lib/api/types';
import { useAuth } from '@/modules/auth/auth-context';
import { hapticError, hapticSuccess, hapticTap } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-context';
import { FONTS, RADII, SPACING } from '@/theme/tokens';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'degraded';
  text?: string;
  verified?: AiChatSuccessResponse;
  degraded?: AiDegradedPayload;
}

const ChatBubble = React.memo(function ChatBubble({ item }: { item: ChatMessage }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);

  if (item.role === 'user') {
    return (
      <View style={[styles.userBubble, { backgroundColor: colors.aureaSoft, borderColor: colors.aurea }]}>
        <Text style={[styles.userText, { color: colors.text }]}>{item.text}</Text>
      </View>
    );
  }

  if (item.role === 'degraded' && item.degraded) {
    return <AiDegradedCard payload={item.degraded} />;
  }

  const verifiedText =
    item.verified?.answer ??
    item.verified?.message ??
    'Respuesta recibida con fuentes verificadas.';
  const sources = item.verified?.sources ?? (item.verified?.source ? [item.verified.source] : []);

  return (
    <SurfaceCard style={styles.assistantBubble}>
      <View style={styles.verifiedHead}>
        <StatusPill label="Fuente verificada" tone="optimal" dot />
      </View>
      <Text style={[styles.assistantText, { color: colors.text }]}>{verifiedText}</Text>

      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={[styles.accordionBtn, { borderTopColor: colors.border }]}
      >
        <Text style={[styles.accordionLabel, { color: colors.aurea }]}>
          {expanded ? 'Ocultar evidencia JSON' : `Ver fuentes (${sources.length}) y JSON exacto`}
        </Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.aurea} />
      </Pressable>

      {expanded ? (
        <View style={[styles.jsonBox, { backgroundColor: colors.inset, borderColor: colors.border }]}>
          <Text style={[styles.jsonText, { color: colors.textSecondary }]} selectable>
            {JSON.stringify({ sources, data: item.verified?.data ?? item.verified }, null, 2)}
          </Text>
        </View>
      ) : null}
    </SurfaceCard>
  );
});

export default function AiAssistantScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const prompts = useMemo(() => {
    const scopeLabel = user?.siteId ?? 'todas las sedes';
    return [
      `¿Cuántos lotes están en cuarentena en ${scopeLabel}?`,
      'Resume los KPIs críticos y alertas biométricas bio-01.',
      '¿Qué órdenes de compra esperan aprobación SoD?',
    ];
  }, [user?.siteId]);

  const sendQuestion = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || sending) return;

    hapticTap();
    setQuestion('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await aiApi.chat(trimmed);
      hapticSuccess();
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', verified: res },
      ]);
    } catch (err) {
      hapticError();
      if (err instanceof ApiError && (err.status === 503 || err.fallback)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `d-${Date.now()}`,
            role: 'degraded',
            degraded: {
              fallback: true,
              reason: err.reason ?? 'AI_SERVICE_UNAVAILABLE',
              circuitState: err.circuitState ?? 'OPEN',
              message: err.message,
              cachedKpis: (err.cachedKpis as DashboardKpisResponse | null) ?? null,
              trace_id: err.trace_id ?? 'unknown',
            },
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'degraded',
            degraded: {
              fallback: true,
              reason: 'REQUEST_ERROR',
              circuitState: 'UNKNOWN',
              message: err instanceof Error ? err.message : 'Error consultando el asistente IA.',
              cachedKpis: null,
              trace_id: err instanceof ApiError ? (err.trace_id ?? 'unknown') : 'unknown',
            },
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  }, [sending]);

  const renderItem = useCallback(({ item }: { item: ChatMessage }) => <ChatBubble item={item} />, []);
  const keyExtractor = useCallback((item: ChatMessage) => item.id, []);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg, paddingTop: Math.max(insets.top + 12, 20) }]}
      behavior="padding"
    >
      <View style={styles.headerPad}>
        <SectionHeader
          display
          title="Asistente IA"
          subtitle="Consultas verificadas RBAC · degradación controlada HTTP 503"
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promptRow}>
          {prompts.map((p) => (
            <Pressable
              key={p}
              onPress={() => sendQuestion(p)}
              style={[styles.promptChip, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
            >
              <Text style={[styles.promptText, { color: colors.textSecondary }]} numberOfLines={1}>
                {p}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlashList
        data={messages}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <SurfaceCard variant="inset" style={styles.emptyCard}>
            <Ionicons name="sparkles-outline" size={26} color={colors.aurea} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Consulta numérica verificada</Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
              Las cifras provienen exclusivamente de /api/v1/ai-tools/*. Si ai-assistant-svc aún está pendiente, verás la tarjeta de contingencia con cachedKpis de Redis sin interrumpir la app.
            </Text>
          </SurfaceCard>
        }
      />

      <View
        style={[
          styles.composer,
          {
            backgroundColor: colors.tabBarBg,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom + 8, 12),
          },
        ]}
      >
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.inset, borderColor: colors.borderStrong, color: colors.text },
          ]}
          placeholder="Pregunta sobre KPIs, bóvedas o cuarentenas..."
          placeholderTextColor={colors.textMuted}
          value={question}
          onChangeText={setQuestion}
          onSubmitEditing={() => sendQuestion(question)}
          returnKeyType="send"
        />
        <Pressable
          onPress={() => sendQuestion(question)}
          disabled={sending || question.trim().length === 0}
          style={[
            styles.sendBtn,
            {
              backgroundColor: sending || question.trim().length === 0 ? colors.elevated : colors.aurea,
            },
          ]}
          accessibilityLabel="Enviar consulta"
        >
          <Ionicons
            name="arrow-up"
            size={20}
            color={sending || question.trim().length === 0 ? colors.textMuted : colors.onAccent}
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerPad: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm },
  promptRow: { gap: 8, paddingVertical: 4 },
  promptChip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 260,
  },
  promptText: { fontFamily: FONTS.sansMedium, fontSize: 12 },
  listContent: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: 20 },
  emptyCard: { alignItems: 'center', padding: SPACING.xl, marginTop: SPACING.xl },
  emptyTitle: { fontFamily: FONTS.display, fontSize: 20, marginTop: 10 },
  emptyDesc: { fontFamily: FONTS.sans, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  userBubble: {
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderRadius: RADII.lg,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '86%',
    marginBottom: SPACING.sm,
  },
  userText: { fontFamily: FONTS.sansMedium, fontSize: 14 },
  assistantBubble: { marginBottom: SPACING.sm },
  verifiedHead: { marginBottom: 8 },
  assistantText: { fontFamily: FONTS.sans, fontSize: 14, lineHeight: 20 },
  accordionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  accordionLabel: { fontFamily: FONTS.monoSemiBold, fontSize: 11 },
  jsonBox: { borderWidth: 1, borderRadius: RADII.md, padding: 10, marginTop: 8 },
  jsonText: { fontFamily: FONTS.mono, fontSize: 10, lineHeight: 14 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
