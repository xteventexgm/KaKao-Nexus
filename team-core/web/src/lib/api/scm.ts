import { apiFetch, apiFetchWithMeta, buildQuery, createUuid } from '@/lib/api/client';
import { APP_CONFIG } from '@/lib/config';
import type {
  ApprovalRequestItem,
  DocumentsListResponse,
  DocumentUploadResponse,
  PurchaseOrderItem,
  ReorderSuggestionItem,
  SupplierItem,
} from '@/types/api';

export function fetchSuppliers() {
  return apiFetch<SupplierItem[]>('/scm/suppliers');
}

export function createSupplier(payload: {
  code: string;
  name: string;
  taxId?: string;
  email?: string;
  phone?: string;
  leadTimeDays?: number;
}) {
  return apiFetch<SupplierItem>('/scm/suppliers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchPurchaseOrders() {
  return apiFetch<PurchaseOrderItem[]>('/scm/purchase-orders');
}

export function createPurchaseOrderWithMeta(
  payload: {
    siteId: string;
    supplierId: string;
    expectedDate?: string;
    notes?: string;
    items: Array<{ productId: string; qtyOrdered: number; unitCost: number }>;
  },
  idempotencyKey: string,
) {
  return apiFetchWithMeta<{
    purchaseOrder: PurchaseOrderItem;
    approvalRequest: ApprovalRequestItem | null;
  }>('/scm/purchase-orders', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify(payload),
  });
}

export function createReception(payload: {
  purchaseOrderId: string;
  documentId?: string;
  notes?: string;
  items: Array<{
    purchaseItemId: string;
    warehouseId: string;
    qtyReceived: number;
    batchId?: string;
  }>;
}) {
  return apiFetch<{
    reception: { id: string; isComplete: boolean; isOnTime: boolean };
    purchaseOrderStatus: string;
    isComplete: boolean;
    isOnTime: boolean;
  }>('/scm/receptions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchReorderSuggestions() {
  return apiFetch<ReorderSuggestionItem[]>('/scm/reorder-suggestions');
}

export function uploadEvidenceDocument(
  file: File,
  meta?: { siteId?: string; entityType?: string; entityId?: string },
) {
  const form = new FormData();
  form.append('file', file);
  if (meta?.siteId) form.append('siteId', meta.siteId);
  if (meta?.entityType) form.append('entityType', meta.entityType);
  if (meta?.entityId) form.append('entityId', meta.entityId);
  return apiFetch<DocumentUploadResponse>('/documents/upload', {
    method: 'POST',
    body: form,
  });
}

export function fetchDocuments(filters?: {
  site_id?: string;
  entity_type?: string;
  entity_id?: string;
  limit?: number;
  offset?: number;
}) {
  return apiFetch<DocumentsListResponse>(`/documents${buildQuery(filters)}`);
}

export async function downloadDocumentBlob(id: string, token: string): Promise<{
  blob: Blob;
  sha256Header: string | null;
}> {
  const res = await fetch(`${APP_CONFIG.apiUrl}/documents/${encodeURIComponent(id)}/download`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Trace-Id': createUuid(),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`No se pudo descargar el documento (HTTP ${res.status})`);
  }
  return {
    blob: await res.blob(),
    sha256Header: res.headers.get('x-content-sha256'),
  };
}
