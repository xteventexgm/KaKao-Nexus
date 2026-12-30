import { apiFetch, apiFetchWithMeta, buildQuery } from '@/lib/api/client';
import type {
  ApprovalRequestItem,
  BatchCertificateResponse,
  BatchItem,
  InvoiceItem,
  KardexResponse,
  ProductItem,
  PublicBatchCertificateResponse,
  SalesOrderItem,
} from '@/types/api';

export function fetchProducts() {
  return apiFetch<ProductItem[]>('/erp/products');
}

export function createProduct(payload: {
  sku: string;
  name: string;
  category: string;
  unit?: string;
  unitCostUsd: number;
  unitPriceUsd: number;
  minStockQty?: number;
}) {
  return apiFetch<ProductItem>('/erp/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchBatches() {
  return apiFetch<BatchItem[]>('/erp/batches');
}

export function createBatch(payload: {
  productId: string;
  qrCode: string;
  originFarm: string;
  harvestDate: string;
  expiryDate?: string;
}) {
  return apiFetch<BatchItem>('/erp/batches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchBatchByQr(qrCode: string) {
  return apiFetch<BatchCertificateResponse>(`/erp/batches/${encodeURIComponent(qrCode)}`);
}

export function fetchPublicBatchByQr(qrCode: string) {
  return apiFetch<PublicBatchCertificateResponse>(
    `/public/batches/${encodeURIComponent(qrCode)}`,
    { token: null, skipAuthRefresh: true },
  );
}

export function requestBatchRelease(qrCode: string, reason: string) {
  return apiFetch<ApprovalRequestItem>(
    `/erp/batches/${encodeURIComponent(qrCode)}/request-release`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
  );
}

export function createSaleWithMeta(
  payload: {
    siteId: string;
    customerId: string;
    items: Array<{ warehouseId: string; batchId: string; qty: number }>;
  },
  idempotencyKey: string,
) {
  return apiFetchWithMeta<SalesOrderItem>('/erp/sales', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify(payload),
  });
}

export function createAdjustment(payload: {
  warehouseId: string;
  batchId: string;
  qtyDelta: number;
  reason: string;
}) {
  return apiFetch<{
    status: 'APLICADO' | 'PENDIENTE_APROBACION';
    balanceAfter?: number;
    shrinkagePct?: number;
    approvalRequest?: { id: string; approvalCode: string };
  }>('/erp/inventory/adjustments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchKardex(filters?: {
  warehouse_id?: string;
  batch_id?: string;
  limit?: number;
  offset?: number;
}) {
  return apiFetch<KardexResponse>(`/erp/kardex${buildQuery(filters)}`);
}

export function fetchSalesOrders() {
  return apiFetch<SalesOrderItem[]>('/erp/sales');
}

export function fetchInvoices() {
  return apiFetch<InvoiceItem[]>('/erp/invoices');
}
