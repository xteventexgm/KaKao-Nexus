// Enums y tipos exactos alineados con team-core/backend/prisma/schema.prisma y openapi.json

export type Role =
  | 'SUPER_ADMIN'
  | 'GERENTE_GENERAL'
  | 'GERENTE_SEDE'
  | 'OPERADOR_BODEGA'
  | 'VENDEDOR_CRM'
  | 'AUDITOR';

export type SiteId = 'SEDE-MCH' | 'SEDE-GYE' | 'SEDE-UIO';
export type CustomerType = 'B2B' | 'B2C';
export type CustomerSegment = 'ORO' | 'PLATA' | 'RIESGO';
export type OpportunityStage =
  | 'PROSPECTO'
  | 'CALIFICACION'
  | 'PROPUESTA'
  | 'NEGOCIACION'
  | 'GANADA'
  | 'PERDIDA';
export type BatchStatus = 'DISPONIBLE' | 'CUARENTENA_CALIDAD' | 'BLOQUEADO';
export type StockMovementType =
  | 'ENTRADA_COMPRA'
  | 'SALIDA_VENTA'
  | 'AJUSTE_MERMA'
  | 'COMPENSACION'
  | 'LIBERACION_CUARENTENA';
export type SalesOrderStatus = 'CONFIRMADA' | 'FACTURADA' | 'COMPENSADA' | 'ANULADA';
export type PurchaseOrderStatus =
  | 'BORRADOR'
  | 'PENDIENTE_APROBACION'
  | 'APROBADA'
  | 'RECHAZADA'
  | 'RECIBIDA_PARCIAL'
  | 'RECIBIDA_TOTAL';
export type ReorderStatus = 'SUGERIDA' | 'CONVERTIDA_OC' | 'DESCARTADA';
export type ApprovalType = 'ORDEN_COMPRA' | 'AJUSTE_MERMA' | 'LIBERACION_CUARENTENA';
export type ApprovalStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
export type VerificationMethod = 'WEB' | 'MOBILE' | 'BIOMETRIC_PHYSICAL';
export type AlertSeverity = 'CRITICA' | 'ALTA' | 'MEDIA' | 'INFO';
export type AlertStatus = 'ACTIVA' | 'RECONOCIDA' | 'RESUELTA';
export type BiometricEventType = 'FINGERPRINT_MATCH' | 'FINGERPRINT_DENIED' | 'TAMPER';
export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface AuthUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  siteId: SiteId | null;
  hasBiometric?: boolean;
  isActive?: boolean;
  site?: { id: SiteId; name: string; city: string } | null;
  biometric?: {
    employeeCode: string;
    deviceId?: string | null;
    isActive: boolean;
    enrolledAt?: string;
  } | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  user: AuthUserProfile;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
}

export interface IotDeviceSummary {
  id: string;
  deviceType: string;
  status: string;
  isPhysical?: boolean;
  lastSeenAt?: string | null;
}

export interface WarehouseItem {
  id: string;
  siteId: SiteId;
  name: string;
  type: string;
  tempMinC: number | string;
  tempMaxC: number | string;
  humidityMinPct: number | string;
  humidityMaxPct: number | string;
  dispatchBlocked: boolean;
  blockedReason?: string | null;
  blockedAt?: string | null;
  iotDevices?: IotDeviceSummary[];
}

export interface SiteWithWarehouses {
  id: SiteId;
  name: string;
  city: string;
  roleDesc: string;
  isActive: boolean;
  warehouses: WarehouseItem[];
}

export interface KpiCard {
  code: string;
  name: string;
  value: number;
  target: number;
  unit: string;
  status: 'VERDE' | 'AMBAR' | 'ROJO';
  origin: string;
  hasData?: boolean;
  denominator?: number;
  note?: string;
}

export interface DashboardKpisResponse {
  scope: string;
  generated_at: string;
  cached: boolean;
  kpis: KpiCard[];
}

export interface SalesDrilldownResponse {
  drilldown: string;
  scope: string;
  data: Array<{
    siteId: string;
    revenueUsd: number;
    categories: Array<{
      category: string;
      revenueUsd: number;
      batches: Array<{
        qrCode: string;
        revenueUsd: number;
      }>;
    }>;
  }>;
}

export interface IotAlertRecord {
  id: string;
  siteId: SiteId;
  warehouseId?: string | null;
  deviceId?: string | null;
  ruleCode: string;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  message: string;
  payloadJson?: Record<string, unknown> | null;
  acknowledgedBy?: string | null;
  acknowledgedAt?: string | null;
  createdAt: string;
}

export interface AlertsListResponse {
  items: IotAlertRecord[];
  total: number;
  limit: number;
  offset: number;
}

export interface ShrinkageDrilldownResponse {
  drilldown: string;
  scope: string;
  quarantinedBatches: Array<{
    id: string;
    qrCode: string;
    originFarm: string;
    status: BatchStatus;
    quarantineNote?: string | null;
    inventoryStocks: Array<{
      id: string;
      qtyOnHand: number | string;
      warehouse: { id: string; siteId: string; name: string };
    }>;
  }>;
  correlatedIotAlerts: IotAlertRecord[];
}

export interface ProcurementDrilldownResponse {
  drilldown: string;
  scope: string;
  data: Array<{
    status: PurchaseOrderStatus;
    count: number;
    totalUsd: number;
    suppliers: Array<{
      supplier: string;
      amountUsd: number;
    }>;
  }>;
}

export interface ApprovalRequestItem {
  id: string;
  approvalCode: string;
  siteId: SiteId;
  approvalType: ApprovalType;
  entityType: string;
  entityId: string;
  amountUsd?: number | string | null;
  reason: string;
  requestedBy: string;
  decidedBy?: string | null;
  status: ApprovalStatus;
  verificationMethod?: VerificationMethod | null;
  decisionNote?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  requester?: { id: string; fullName: string; email: string; role: Role };
  decider?: { id: string; fullName: string; email: string; role: Role } | null;
}

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  unitCostUsd: number | string;
  unitPriceUsd: number | string;
  minStockQty: number | string;
  isActive: boolean;
}

export interface BatchStockLine {
  id: string;
  warehouseId: string;
  batchId: string;
  qtyOnHand: number | string;
  warehouse: {
    id: string;
    name: string;
    siteId: SiteId;
    dispatchBlocked: boolean;
  };
}

export interface BatchItem {
  id: string;
  productId: string;
  qrCode: string;
  originFarm: string;
  harvestDate: string;
  expiryDate?: string | null;
  status: BatchStatus;
  quarantineNote?: string | null;
  createdAt: string;
  product?: { sku: string; name: string; unit: string; category?: string };
  inventoryStocks: BatchStockLine[];
}

export interface StockMovementItem {
  id: string;
  warehouseId: string;
  batchId: string;
  movementType: StockMovementType;
  qtyDelta: number | string;
  balanceAfter: number | string;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
  createdBy?: string | null;
  traceId?: string | null;
  createdAt: string;
  batch?: { qrCode: string; status: BatchStatus };
  warehouse?: { id: string; siteId: SiteId; name: string };
}

export interface ClimateHistoryPoint {
  ts: string;
  device_id: string;
  warehouse_id: string;
  temperature_c: number;
  humidity_pct: number;
}

export interface BatchCertificateResponse extends BatchItem {
  product: ProductItem;
  stockMovements: StockMovementItem[];
  climateHistory: ClimateHistoryPoint[];
}

export interface PublicBatchCertificateResponse {
  qrCode: string;
  productName: string;
  sku: string;
  originFarm: string;
  harvestDate: string;
  expiryDate?: string | null;
  status: BatchStatus;
  climateSummary: {
    avgTempC: number | null;
    avgHumidityPct: number | null;
    samplesCount: number;
  };
}

export interface KardexResponse {
  items: StockMovementItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface SalesOrderItem {
  id: string;
  orderNumber: string;
  siteId: SiteId;
  customerId: string;
  status: SalesOrderStatus;
  totalAmount: number | string;
  totalCost: number | string;
  traceId?: string | null;
  createdAt: string;
  customer?: { code: string; name: string };
  items?: Array<{ id: string; qty: number | string; subtotal: number | string }>;
  invoice?: InvoiceItem | null;
}

export interface InvoiceItem {
  id: string;
  salesOrderId: string;
  invoiceNumber: string;
  totalAmount: number | string;
  status: string;
  issuedAt: string;
  salesOrder?: { orderNumber: string; siteId: SiteId; status: SalesOrderStatus };
}

export interface SupplierItem {
  id: string;
  code: string;
  name: string;
  taxId?: string | null;
  email?: string | null;
  phone?: string | null;
  leadTimeDays: number;
  isActive: boolean;
}

export interface PurchaseOrderItem {
  id: string;
  poNumber: string;
  siteId: SiteId;
  supplierId: string;
  createdBy: string;
  status: PurchaseOrderStatus;
  totalAmount: number | string;
  expectedDate?: string | null;
  notes?: string | null;
  createdAt: string;
  supplier?: { code: string; name: string };
  creator?: { id: string; fullName: string; email: string };
  items: Array<{
    id: string;
    productId: string;
    qtyOrdered: number | string;
    qtyReceived: number | string;
    unitCost: number | string;
    subtotal: number | string;
    product?: { sku: string; name: string };
  }>;
  receptions?: Array<{
    id: string;
    isComplete: boolean;
    isOnTime: boolean;
    receivedAt: string;
    document?: { id: string; originalName: string; sha256Hash: string } | null;
  }>;
}

export interface ReorderSuggestionItem {
  id: string;
  siteId: SiteId;
  warehouseId?: string | null;
  productId: string;
  suggestedQty: number | string;
  reason: string;
  sourceRule?: string | null;
  status: ReorderStatus;
  createdAt: string;
  product?: { sku: string; name: string };
  warehouse?: { id: string; name: string } | null;
}

export interface DocumentUploadResponse {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  storageKey: string;
  siteId?: string | null;
  createdAt: string;
}

export interface DocumentListItem extends DocumentUploadResponse {
  entityType?: string | null;
  entityId?: string | null;
  uploader?: {
    id: string;
    fullName: string;
    email: string;
    role: Role;
  };
}

export interface DocumentsListResponse {
  items: DocumentListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface CustomerItem {
  id: string;
  siteId: SiteId;
  code: string;
  name: string;
  taxId?: string | null;
  email?: string | null;
  phone?: string | null;
  customerType: CustomerType;
  segment: CustomerSegment;
  isActive: boolean;
  lastOrderAt?: string | null;
  createdAt: string;
}

export interface LeadItem {
  id: string;
  siteId: SiteId;
  fullName: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  source?: string | null;
  status: string;
  notes?: string | null;
  createdAt: string;
}

export interface OpportunityItem {
  id: string;
  customerId: string;
  title: string;
  stage: OpportunityStage;
  expectedValueUsd: number | string;
  probabilityPct: number;
  expectedCloseDate?: string | null;
  createdAt: string;
  customer?: { id: string; code: string; name: string; siteId: SiteId };
}

export interface Customer360Response extends CustomerItem {
  opportunities: OpportunityItem[];
  interactions: Array<{
    id: string;
    channel: string;
    summary: string;
    sentiment?: string | null;
    createdAt: string;
  }>;
  salesOrders: SalesOrderItem[];
  documents: DocumentUploadResponse[];
}

export interface IotAlertRuleItem {
  id: string;
  code: string;
  name: string;
  description: string;
  severity: AlertSeverity;
  paramsJson: Record<string, unknown>;
  isActive: boolean;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId?: string | null;
  role?: string | null;
  siteId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: Record<string, unknown> | null;
  afterJson?: Record<string, unknown> | null;
  ip?: string | null;
  traceId?: string | null;
  createdAt: string;
}

export interface AuditLogsResponse {
  items: AuditLogItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface AiToolResponse<T> {
  data: T;
  source: {
    endpoint: string;
    generated_at: string;
    site_scope: string;
    filters: Record<string, unknown>;
  };
}

export interface AiDegradedPayload {
  statusCode: number;
  fallback: true;
  reason: string;
  circuitState: CircuitState;
  message: string;
  cachedKpis: DashboardKpisResponse | null;
  trace_id: string;
}

export interface ChaosConcurrencyResult {
  scenario: string;
  totalRequests: number;
  initialStock: number;
  succeeded: number;
  conflicts: number;
  finalStock: number;
}

export interface ChaosIdempotencyResult {
  scenario: string;
  idempotencyKey: string;
  firstReplayed: boolean;
  secondReplayed: boolean;
  sameOrderId: boolean;
  kardexMovementsCreated: number;
}

export interface ChaosOutboxToggleResult {
  scenario: string;
  failureSimulationEnabled: boolean;
}

export interface ChaosAiCircuitResult {
  scenario: string;
  circuitState: CircuitState;
}

export interface ChaosResetResult {
  status: string;
  demoBatchStock: number;
  demoBatchStatus: BatchStatus;
  warehouseUnblocked: string;
  pendingApproval: string;
  aiCircuitState: CircuitState;
  outboxFailureSimulation: boolean;
}

export interface HealthReadyResponse {
  status: string;
  checks: Record<string, { status: string }>;
  timestamp: string;
}
