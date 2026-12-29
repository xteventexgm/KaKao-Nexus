import { apiFetch, buildQuery } from '@/lib/api/client';
import type { ApprovalRequestItem, ApprovalStatus } from '@/types/api';

export function fetchApprovals(status?: ApprovalStatus) {
  return apiFetch<ApprovalRequestItem[]>(`/approvals${buildQuery({ status })}`);
}

export function fetchApprovalDetail(idOrCode: string) {
  return apiFetch<ApprovalRequestItem>(`/approvals/${encodeURIComponent(idOrCode)}`);
}

export function decideApproval(
  idOrCode: string,
  payload: {
    decision: 'APROBADA' | 'RECHAZADA';
    verificationMethod?: 'WEB' | 'MOBILE';
    decisionNote?: string;
  },
) {
  return apiFetch<ApprovalRequestItem>(`/approvals/${encodeURIComponent(idOrCode)}/decide`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
