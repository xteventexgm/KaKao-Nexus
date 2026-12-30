import { apiFetch, buildQuery } from '@/lib/api/client';
import type {
  AiToolResponse,
  AuditLogsResponse,
  ChaosAiCircuitResult,
  ChaosConcurrencyResult,
  ChaosIdempotencyResult,
  ChaosOutboxToggleResult,
  ChaosResetResult,
  CircuitState,
  Customer360Response,
  CustomerItem,
  CustomerSegment,
  CustomerType,
  HealthReadyResponse,
  IotAlertRecord,
  IotAlertRuleItem,
  LeadItem,
  OpportunityItem,
  OpportunityStage,
} from '@/types/api';

// CRM
export const fetchCustomers = () => apiFetch<CustomerItem[]>('/crm/customers');
export const fetchCustomer360 = (id: string) =>
  apiFetch<Customer360Response>(`/crm/customers/${encodeURIComponent(id)}/360`);
export const createCustomer = (payload: {
  siteId: string;
  code: string;
  name: string;
  customerType: CustomerType;
  taxId?: string;
  email?: string;
  phone?: string;
  segment?: CustomerSegment;
}) => apiFetch<CustomerItem>('/crm/customers', { method: 'POST', body: JSON.stringify(payload) });

export const fetchLeads = () => apiFetch<LeadItem[]>('/crm/leads');
export const createLead = (payload: {
  siteId: string;
  fullName: string;
  company?: string;
  email?: string;
  phone?: string;
  source?: string;
  notes?: string;
}) => apiFetch<LeadItem>('/crm/leads', { method: 'POST', body: JSON.stringify(payload) });

export const fetchOpportunities = () => apiFetch<OpportunityItem[]>('/crm/opportunities');
export const createOpportunity = (payload: {
  customerId: string;
  title: string;
  stage?: OpportunityStage;
  expectedValueUsd: number;
  probabilityPct?: number;
  expectedCloseDate?: string;
}) =>
  apiFetch<OpportunityItem>('/crm/opportunities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateOpportunity = (
  id: string,
  payload: {
    title?: string;
    stage?: OpportunityStage;
    expectedValueUsd?: number;
    probabilityPct?: number;
    expectedCloseDate?: string;
  },
) =>
  apiFetch<OpportunityItem>(`/crm/opportunities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const fetchCrmAlerts = () => apiFetch<CustomerItem[]>('/crm/alerts');

// Rules
export const fetchRules = () => apiFetch<IotAlertRuleItem[]>('/rules');
export const updateRule = (
  code: string,
  payload: { paramsJson?: Record<string, unknown>; isActive?: boolean; description?: string },
) =>
  apiFetch<IotAlertRuleItem>(`/rules/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

// AI & AI Tools
export const sendAiChat = (question: string) =>
  apiFetch<Record<string, unknown>>('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ question }),
  });

export const fetchAiBiometricAlerts = (siteId?: string | null) =>
  apiFetch<AiToolResponse<IotAlertRecord[]>>(
    `/ai-tools/biometric-alerts${buildQuery({ site_id: siteId && siteId !== 'GLOBAL' ? siteId : undefined })}`,
  );

// Audit
export const fetchAuditLogs = (filters?: {
  site_id?: string;
  action?: string;
  entity_type?: string;
  trace_id?: string;
  limit?: number;
  offset?: number;
}) => apiFetch<AuditLogsResponse>(`/audit/logs${buildQuery(filters)}`);

// Chaos (SUPER_ADMIN only)
export const runChaosConcurrency = () =>
  apiFetch<ChaosConcurrencyResult>('/chaos/concurrency-test', { method: 'POST' });
export const runChaosIdempotency = () =>
  apiFetch<ChaosIdempotencyResult>('/chaos/idempotency-test', { method: 'POST' });
export const toggleChaosOutboxFailure = (enabled: boolean) =>
  apiFetch<ChaosOutboxToggleResult>('/chaos/outbox-failure', {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
export const toggleChaosAiCircuit = (state: CircuitState) =>
  apiFetch<ChaosAiCircuitResult>('/chaos/toggle-ai-circuit', {
    method: 'POST',
    body: JSON.stringify({ state }),
  });
export const resetChaosDemo = () =>
  apiFetch<ChaosResetResult>('/chaos/reset-demo', { method: 'POST' });

// Health
export const fetchHealthReady = () =>
  apiFetch<HealthReadyResponse>('/health/ready', { skipAuthRefresh: true, token: null });
