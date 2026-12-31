import type { Role, SiteId } from '@/lib/rbac/permissions';

export type BatchStatus = 'DISPONIBLE' | 'CUARENTENA_CALIDAD' | 'BLOQUEADO';
export type ApprovalStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
export type ApprovalType = 'ORDEN_COMPRA' | 'AJUSTE_MERMA' | 'LIBERACION_CUARENTENA';
export type VerificationMethod = 'WEB' | 'MOBILE' | 'BIOMETRIC_PHYSICAL';
export type PurchaseOrderStatus =
  | 'BORRADOR'
  | 'PENDIENTE_APROBACION'
  | 'APROBADA'
  | 'RECHAZADA'
  | 'RECIBIDA_PARCIAL'
  | 'RECIBIDA_TOTAL';
export type AlertSeverity = 'CRITICA' | 'ALTA' | 'MEDIA' | 'INFO';
export type CustomerSegment = 'ORO' | 'PLATA' | 'RIESGO';

export interface AuthUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  siteId: SiteId | null;
  hasBiometric?: boolean;
  site?: { id: SiteId; name: string; city: string } | null;
  biometric?: { employeeCode: string; deviceId?: string | null; isActive: boolean } | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  user: AuthUserProfile;
}

export interface IotDeviceSummary {
  id: string;
  deviceType: string;
  status: string;
  isPhysical?: boolean;
  lastSeenAt?: string | null;
}

export interface Warehouse {
  id: string;
  siteId: SiteId;
  name: string;
  type: string;
  tempMinC: string | number;
  tempMaxC: string | number;
  humidityMinPct: string | number;
  humidityMaxPct: string | number;
  dispatchBlocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  iotDevices?: IotDeviceSummary[];
}

export interface Site {
  id: SiteId;
  name: string;
  city: string;
  roleDesc: string;
  isActive: boolean;
  warehouses: Warehouse[];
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

export interface IotAlertRecord {
  id: string;
  siteId: SiteId;
  warehouseId: string | null;
  deviceId: string | null;
  ruleCode: string;
  severity: AlertSeverity;
  status: 'ACTIVA' | 'RECONOCIDA' | 'RESUELTA';
  title: string;
  message: string;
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
  quarantinedBatches: BatchSummary[];
  correlatedIotAlerts: IotAlertRecord[];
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

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  unitCostUsd: string | number;
  unitPriceUsd: string | number;
  minStockQty: string | number;
}

export interface InventoryStock {
  id: string;
  warehouseId: string;
  batchId: string;
  qtyOnHand: string | number;
  warehouse: { id: string; name: string; siteId: SiteId; dispatchBlocked: boolean };
}

export interface BatchSummary {
  id: string;
  productId: string;
  qrCode: string;
  originFarm: string;
  harvestDate: string;
  expiryDate: string | null;
  status: BatchStatus;
  quarantineNote: string | null;
  product?: Partial<Product>;
  inventoryStocks: InventoryStock[];
}

export interface StockMovement {
  id: string;
  warehouseId: string;
  batchId: string;
  movementType: string;
  qtyDelta: string | number;
  balanceAfter: string | number;
  notes: string | null;
  createdAt: string;
}

export interface ClimateReading {
  ts: string;
  device_id: string;
  warehouse_id: string;
  temperature_c: number;
  humidity_pct: number;
}

export interface BatchCertificate extends BatchSummary {
  product: Product;
  stockMovements: StockMovement[];
  climateHistory: ClimateReading[];
}

export interface PublicBatchCertificate {
  qrCode: string;
  productName: string;
  sku: string;
  originFarm: string;
  harvestDate: string;
  expiryDate: string | null;
  status: BatchStatus;
  climateSummary: {
    avgTempC: number | null;
    avgHumidityPct: number | null;
    samplesCount: number;
  };
}

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  productId: string;
  qtyOrdered: string | number;
  qtyReceived: string | number;
  unitCost: string | number;
  subtotal: string | number;
  product?: { sku: string; name: string };
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  siteId: SiteId;
  supplierId: string;
  status: PurchaseOrderStatus;
  totalAmount: string | number;
  expectedDate: string | null;
  notes: string | null;
  createdAt: string;
  supplier: { code: string; name: string };
  creator?: { id: string; fullName: string; email: string };
  items: PurchaseOrderItem[];
  receptions?: Array<{
    id: string;
    isComplete: boolean;
    isOnTime: boolean;
    receivedAt: string;
    document?: { id: string; originalName: string; sha256Hash: string } | null;
  }>;
}

export interface UploadedDocument {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  storageKey: string;
  createdAt: string;
}

export interface CreateReceptionResponse {
  reception: {
    id: string;
    purchaseOrderId: string;
    documentId: string | null;
    isComplete: boolean;
    isOnTime: boolean;
    receivedAt: string;
  };
  purchaseOrderStatus: PurchaseOrderStatus;
  isComplete: boolean;
  isOnTime: boolean;
}

export interface ApprovalRequest {
  id: string;
  approvalCode: string;
  siteId: SiteId;
  approvalType: ApprovalType;
  entityType: string;
  entityId: string;
  amountUsd: string | number | null;
  reason: string;
  requestedBy: string;
  decidedBy: string | null;
  status: ApprovalStatus;
  verificationMethod: VerificationMethod | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  requester?: { id: string; fullName: string; email: string; role: Role };
  decider?: { id: string; fullName: string; email: string; role: Role } | null;
}

export interface Customer {
  id: string;
  siteId: SiteId;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  customerType: 'B2B' | 'B2C';
  segment: CustomerSegment;
  lastOrderAt: string | null;
}

export interface SalesOrderResponse {
  id: string;
  orderNumber: string;
  siteId: SiteId;
  status: string;
  totalAmount: number;
  totalCost: number;
  createdAt: string;
  __idempotencyReplayed?: boolean;
}

export interface AiChatSuccessResponse {
  answer?: string;
  message?: string;
  sources?: Array<{ endpoint: string; site_scope?: string; generated_at?: string }>;
  source?: { endpoint: string; site_scope?: string; generated_at?: string };
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AiDegradedPayload {
  fallback: true;
  reason: string;
  circuitState: 'OPEN' | 'HALF_OPEN' | 'CLOSED' | string;
  message: string;
  cachedKpis: DashboardKpisResponse | null;
  trace_id: string;
}

export interface HealthReadyResponse {
  status: string;
  checks?: Record<string, { status: string }>;
  timestamp?: string;
}
