import { apiFetch, apiFetchWithMeta } from '@/lib/api/client';
import type {
  ApprovalRequestItem,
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
