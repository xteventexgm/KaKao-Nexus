import { apiFetch, buildQuery } from '@/lib/api/client';
import type { AlertSeverity, AlertsListResponse, AlertStatus, IotAlertRecord } from '@/types/api';

export function fetchAlerts(filters?: {
  site_id?: string;
  status?: AlertStatus;
  severity?: AlertSeverity;
  rule_code?: string;
  limit?: number;
  offset?: number;
}) {
  return apiFetch<AlertsListResponse>(`/alerts${buildQuery(filters)}`);
}

export function acknowledgeAlertRequest(alertId: string) {
  return apiFetch<IotAlertRecord>(`/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
    method: 'PATCH',
  });
}
