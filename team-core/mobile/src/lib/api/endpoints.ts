import { apiRequest, generateUuid } from './client';
import type {
  AiChatSuccessResponse,
  AiToolResponse,
  ApprovalRequest,
  ApprovalStatus,
  AuthUserProfile,
  BatchCertificate,
  BatchSummary,
  CreateReceptionResponse,
  Customer,
  DashboardKpisResponse,
  IotAlertRecord,
  LoginResponse,
  PurchaseOrder,
  SalesOrderResponse,
  ShrinkageDrilldownResponse,
  Site,
  UploadedDocument,
  Warehouse,
} from './types';

export const authApi = {
  login(email: string, password: string) {
    return apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: email.trim().toLowerCase(), password },
    });
  },
  getMe() {
    return apiRequest<AuthUserProfile>('/users/me');
  },
};

export const sitesApi = {
  listSites() {
    return apiRequest<Site[]>('/sites');
  },
  listWarehouses(siteId: string) {
    return apiRequest<Warehouse[]>(`/sites/${encodeURIComponent(siteId)}/warehouses`);
  },
  unblockDispatch(warehouseId: string) {
    return apiRequest<Warehouse>(`/warehouses/${encodeURIComponent(warehouseId)}/unblock-dispatch`, {
      method: 'PATCH',
    });
  },
};

export const dashboardApi = {
  getKpis(siteId?: string | null) {
    return apiRequest<DashboardKpisResponse>('/dashboard/kpis', {
      query: { site_id: siteId ?? undefined },
    });
  },
  getShrinkageDrilldown(siteId?: string | null) {
    return apiRequest<ShrinkageDrilldownResponse>('/dashboard/drilldown/shrinkage', {
      query: { site_id: siteId ?? undefined },
    });
  },
};

export const aiToolsApi = {
  getBiometricAlerts(siteId?: string | null) {
    return apiRequest<AiToolResponse<IotAlertRecord[]>>('/ai-tools/biometric-alerts', {
      query: { site_id: siteId ?? undefined },
    });
  },
};

export const erpApi = {
  listBatches() {
    return apiRequest<BatchSummary[]>('/erp/batches');
  },
  getBatchByQr(qrCode: string) {
    return apiRequest<BatchCertificate>(`/erp/batches/${encodeURIComponent(qrCode.trim())}`);
  },
  createSale(payload: {
    siteId: string;
    customerId: string;
    items: Array<{ warehouseId: string; batchId: string; qty: number }>;
  }, idempotencyKey?: string) {
    return apiRequest<SalesOrderResponse>('/erp/sales', {
      method: 'POST',
      body: payload,
      idempotencyKey: idempotencyKey ?? generateUuid(),
    });
  },
};

export const crmApi = {
  listCustomers() {
    return apiRequest<Customer[]>('/crm/customers');
  },
  listAlerts() {
    return apiRequest<Customer[]>('/crm/alerts');
  },
};

export const scmApi = {
  listPurchaseOrders() {
    return apiRequest<PurchaseOrder[]>('/scm/purchase-orders');
  },
  createReception(payload: {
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
    return apiRequest<CreateReceptionResponse>('/scm/receptions', {
      method: 'POST',
      body: payload,
    });
  },
};

export const documentsApi = {
  upload(params: {
    uri: string;
    fileName: string;
    mimeType: string;
    siteId?: string | null;
    entityType?: string;
    entityId?: string;
  }) {
    const formData = new FormData();
    formData.append('file', {
      uri: params.uri,
      name: params.fileName,
      type: params.mimeType,
    } as unknown as Blob);

    if (params.siteId) formData.append('siteId', params.siteId);
    if (params.entityType) formData.append('entityType', params.entityType);
    if (params.entityId) formData.append('entityId', params.entityId);

    return apiRequest<UploadedDocument>('/documents/upload', {
      method: 'POST',
      body: formData,
      isFormData: true,
      timeoutMs: 30000,
    });
  },
};

export const approvalsApi = {
  list(status?: ApprovalStatus) {
    return apiRequest<ApprovalRequest[]>('/approvals', {
      query: { status },
    });
  },
  decide(
    idOrCode: string,
    payload: {
      decision: 'APROBADA' | 'RECHAZADA';
      verificationMethod: 'MOBILE';
      decisionNote?: string;
    },
  ) {
    return apiRequest<ApprovalRequest>(`/approvals/${encodeURIComponent(idOrCode)}/decide`, {
      method: 'POST',
      body: payload,
    });
  },
};

export const aiApi = {
  chat(question: string) {
    return apiRequest<AiChatSuccessResponse>('/ai/chat', {
      method: 'POST',
      body: { question },
      timeoutMs: 10000,
    });
  },
};
