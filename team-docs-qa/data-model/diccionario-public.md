# Diccionario de datos — esquema public

**Versión preliminar** 29/12/2026. Extracción de `team-core/backend/prisma/schema.prisma` en `main` commit `d2111b42`. Tipos Prisma y tipos nativos explícitos; verificar SQL real contra migraciones. Se excluyen campos de relación virtuales Prisma. No incluye esquemas `iot` y `analytics` (pendientes DDL).

**31 modelos/tablas de aplicación; 307 campos escalares; 17 enumeraciones.** Actualización del candidato c6f2361: se incorporó `UserPushToken`; la tabla técnica `_prisma_migrations` se excluye del conteo de aplicación y eleva a 32 las tablas public observadas en el restore.

## sites (`Site`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id; SEDE-MCH, SEDE-GYE, SEDE-UIO |
| `name` | `name` | `String` | No | — |
| `city` | `city` | `String` | No | — |
| `role_desc` | `roleDesc` | `String` | No | — |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## warehouses (`Warehouse`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id; BOD-MCH-A, BOD-MCH-B, BOD-GYE-PT, BOD-GYE-TL, BOD-UIO-BQ |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `name` | `name` | `String` | No | — |
| `type` | `type` | `String` | No | — |
| `temp_min_c` | `tempMinC` | `Decimal / @db.Decimal(5, 2)` | No | @default(16.0) |
| `temp_max_c` | `tempMaxC` | `Decimal / @db.Decimal(5, 2)` | No | @default(22.0) |
| `humidity_min_pct` | `humidityMinPct` | `Decimal / @db.Decimal(5, 2)` | No | @default(50.0) |
| `humidity_max_pct` | `humidityMaxPct` | `Decimal / @db.Decimal(5, 2)` | No | @default(65.0) |
| `dispatch_blocked` | `dispatchBlocked` | `Boolean` | No | @default(false) |
| `blocked_reason` | `blockedReason` | `String` | Sí | — |
| `blocked_at` | `blockedAt` | `DateTime` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId])`

## users (`User`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `email` | `email` | `String` | No | @unique |
| `password_hash` | `passwordHash` | `String` | No | — |
| `full_name` | `fullName` | `String` | No | — |
| `role` | `role` | `Role` | No | — |
| `site_id` | `siteId` | `String` | Sí | null para roles globales; FK → Site |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, role])`

## user_biometrics (`UserBiometric`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `user_id` | `userId` | `String` | No | @unique; FK → User |
| `employee_code` | `employeeCode` | `String` | No | @unique |
| `template_hash` | `templateHash` | `String` | No | SOLO sha256:<64 hex>; NUNCA imagen cruda |
| `device_id` | `deviceId` | `String` | Sí | — |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `enrolled_at` | `enrolledAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## customers (`Customer`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `code` | `code` | `String` | No | @unique |
| `name` | `name` | `String` | No | — |
| `tax_id` | `taxId` | `String` | Sí | — |
| `email` | `email` | `String` | Sí | — |
| `phone` | `phone` | `String` | Sí | — |
| `customer_type` | `customerType` | `CustomerType` | No | — |
| `segment` | `segment` | `CustomerSegment` | No | @default(PLATA) |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `last_order_at` | `lastOrderAt` | `DateTime` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, segment])`

## leads (`Lead`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `full_name` | `fullName` | `String` | No | — |
| `company` | `company` | `String` | Sí | — |
| `email` | `email` | `String` | Sí | — |
| `phone` | `phone` | `String` | Sí | — |
| `source` | `source` | `String` | Sí | — |
| `status` | `status` | `String` | No | @default("NUEVO") |
| `notes` | `notes` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, status])`

## opportunities (`Opportunity`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `customer_id` | `customerId` | `String` | No | FK → Customer |
| `title` | `title` | `String` | No | — |
| `stage` | `stage` | `OpportunityStage` | No | @default(PROSPECTO) |
| `expected_value_usd` | `expectedValueUsd` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `probability_pct` | `probabilityPct` | `Int` | No | @default(20) |
| `expected_close_date` | `expectedCloseDate` | `DateTime` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([customerId, stage])`

## customer_interactions (`CustomerInteraction`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `customer_id` | `customerId` | `String` | No | FK → Customer |
| `user_id` | `userId` | `String` | Sí | FK → User |
| `channel` | `channel` | `String` | No | EMAIL, LLAMADA, VISITA, RECLAMO, TICKET |
| `summary` | `summary` | `String` | No | — |
| `sentiment` | `sentiment` | `String` | Sí | @default("NEUTRAL") |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** `@@index([customerId, createdAt(sort: Desc)])`

## products (`Product`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `sku` | `sku` | `String` | No | @unique |
| `name` | `name` | `String` | No | — |
| `category` | `category` | `String` | No | — |
| `unit` | `unit` | `String` | No | @default("KG") |
| `unit_cost_usd` | `unitCostUsd` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `unit_price_usd` | `unitPriceUsd` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `min_stock_qty` | `minStockQty` | `Decimal / @db.Decimal(12, 3)` | No | @default(20) |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([category])`

## batches (`Batch`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `product_id` | `productId` | `String` | No | FK → Product |
| `qr_code` | `qrCode` | `String` | No | @unique |
| `origin_farm` | `originFarm` | `String` | No | — |
| `harvest_date` | `harvestDate` | `DateTime` | No | — |
| `expiry_date` | `expiryDate` | `DateTime` | Sí | — |
| `status` | `status` | `BatchStatus` | No | @default(DISPONIBLE) |
| `quarantine_note` | `quarantineNote` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([productId, status])`

## inventory_stocks (`InventoryStock`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `warehouse_id` | `warehouseId` | `String` | No | FK → Warehouse |
| `batch_id` | `batchId` | `String` | No | FK → Batch |
| `qty_on_hand` | `qtyOnHand` | `Decimal / @db.Decimal(12, 3)` | No | SQL CHECK (qty_on_hand >= 0) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@unique([warehouseId, batchId])`

## stock_movements (`StockMovement`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `warehouse_id` | `warehouseId` | `String` | No | FK → Warehouse |
| `batch_id` | `batchId` | `String` | No | FK → Batch |
| `movement_type` | `movementType` | `StockMovementType` | No | — |
| `qty_delta` | `qtyDelta` | `Decimal / @db.Decimal(12, 3)` | No | — |
| `balance_after` | `balanceAfter` | `Decimal / @db.Decimal(12, 3)` | No | — |
| `reference_type` | `referenceType` | `String` | Sí | — |
| `reference_id` | `referenceId` | `String` | Sí | — |
| `notes` | `notes` | `String` | Sí | — |
| `created_by` | `createdBy` | `String` | Sí | — |
| `trace_id` | `traceId` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** `@@index([warehouseId, batchId, createdAt(sort: Desc)])`

## sales_orders (`SalesOrder`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `order_number` | `orderNumber` | `String` | No | @unique |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `customer_id` | `customerId` | `String` | No | FK → Customer |
| `created_by` | `createdBy` | `String` | No | FK → User |
| `idempotency_key` | `idempotencyKey` | `String` | No | @unique |
| `status` | `status` | `SalesOrderStatus` | No | @default(CONFIRMADA) |
| `total_amount` | `totalAmount` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `total_cost` | `totalCost` | `Decimal / @db.Decimal(12, 2)` | No | @default(0) |
| `trace_id` | `traceId` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, status, createdAt(sort: Desc)])`

## sales_items (`SalesItem`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `sales_order_id` | `salesOrderId` | `String` | No | FK → SalesOrder |
| `product_id` | `productId` | `String` | No | FK → Product |
| `batch_id` | `batchId` | `String` | No | FK → Batch |
| `qty` | `qty` | `Decimal / @db.Decimal(12, 3)` | No | — |
| `unit_price` | `unitPrice` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `unit_cost` | `unitCost` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `subtotal` | `subtotal` | `Decimal / @db.Decimal(12, 2)` | No | — |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## invoices (`Invoice`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `sales_order_id` | `salesOrderId` | `String` | No | @unique; FK → SalesOrder |
| `invoice_number` | `invoiceNumber` | `String` | No | @unique |
| `total_amount` | `totalAmount` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `status` | `status` | `String` | No | @default("EMITIDA") |
| `issued_at` | `issuedAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## idempotency_keys (`IdempotencyKey`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `key` | `key` | `String` | No | — |
| `endpoint` | `endpoint` | `String` | No | — |
| `request_hash` | `requestHash` | `String` | No | — |
| `status_code` | `statusCode` | `Int` | No | — |
| `response_body` | `responseBody` | `Json` | No | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** `@@unique([key, endpoint])`

## suppliers (`Supplier`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `code` | `code` | `String` | No | @unique |
| `name` | `name` | `String` | No | — |
| `tax_id` | `taxId` | `String` | Sí | — |
| `email` | `email` | `String` | Sí | — |
| `phone` | `phone` | `String` | Sí | — |
| `lead_time_days` | `leadTimeDays` | `Int` | No | @default(5) |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## purchase_orders (`PurchaseOrder`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `po_number` | `poNumber` | `String` | No | @unique |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `supplier_id` | `supplierId` | `String` | No | FK → Supplier |
| `created_by` | `createdBy` | `String` | No | FK → User |
| `idempotency_key` | `idempotencyKey` | `String` | Sí | @unique |
| `status` | `status` | `PurchaseOrderStatus` | No | @default(BORRADOR) |
| `total_amount` | `totalAmount` | `Decimal / @db.Decimal(12, 2)` | No | SQL CHECK (total_amount >= 0) |
| `expected_date` | `expectedDate` | `DateTime` | Sí | — |
| `notes` | `notes` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([status, siteId, createdAt(sort: Desc)])`

## purchase_items (`PurchaseItem`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `purchase_order_id` | `purchaseOrderId` | `String` | No | FK → PurchaseOrder |
| `product_id` | `productId` | `String` | No | FK → Product |
| `qty_ordered` | `qtyOrdered` | `Decimal / @db.Decimal(12, 3)` | No | — |
| `qty_received` | `qtyReceived` | `Decimal / @db.Decimal(12, 3)` | No | @default(0) |
| `unit_cost` | `unitCost` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `subtotal` | `subtotal` | `Decimal / @db.Decimal(12, 2)` | No | — |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## receptions (`Reception`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `purchase_order_id` | `purchaseOrderId` | `String` | No | FK → PurchaseOrder |
| `received_by` | `receivedBy` | `String` | No | FK → User |
| `document_id` | `documentId` | `String` | Sí | FK → Document |
| `is_complete` | `isComplete` | `Boolean` | No | @default(true) |
| `is_on_time` | `isOnTime` | `Boolean` | No | @default(true) |
| `notes` | `notes` | `String` | Sí | — |
| `received_at` | `receivedAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## reorder_suggestions (`ReorderSuggestion`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `warehouse_id` | `warehouseId` | `String` | Sí | FK → Warehouse |
| `product_id` | `productId` | `String` | No | FK → Product |
| `suggested_qty` | `suggestedQty` | `Decimal / @db.Decimal(12, 3)` | No | — |
| `reason` | `reason` | `String` | No | — |
| `source_rule` | `sourceRule` | `String` | Sí | — |
| `status` | `status` | `ReorderStatus` | No | @default(SUGERIDA) |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, status])`

## approval_rules (`ApprovalRule`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `code` | `code` | `String` | No | @unique |
| `approval_type` | `approvalType` | `ApprovalType` | No | — |
| `threshold_val` | `thresholdVal` | `Decimal / @db.Decimal(12, 2)` | No | — |
| `description` | `description` | `String` | No | — |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## approval_requests (`ApprovalRequest`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `approval_code` | `approvalCode` | `String` | No | @unique; ej. APR-2027-0042 |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `approval_type` | `approvalType` | `ApprovalType` | No | — |
| `entity_type` | `entityType` | `String` | No | — |
| `entity_id` | `entityId` | `String` | No | — |
| `amount_usd` | `amountUsd` | `Decimal / @db.Decimal(12, 2)` | Sí | — |
| `reason` | `reason` | `String` | No | — |
| `requested_by` | `requestedBy` | `String` | No | FK → User |
| `decided_by` | `decidedBy` | `String` | Sí | SQL CHECK (decided_by IS NULL OR requested_by <> decided_by); FK → User |
| `status` | `status` | `ApprovalStatus` | No | @default(PENDIENTE) |
| `verification_method` | `verificationMethod` | `VerificationMethod` | Sí | — |
| `decision_note` | `decisionNote` | `String` | Sí | — |
| `decided_at` | `decidedAt` | `DateTime` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, status, createdAt(sort: Desc)])`

## documents (`Document`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `uploaded_by` | `uploadedBy` | `String` | No | FK → User |
| `site_id` | `siteId` | `String` | Sí | — |
| `entity_type` | `entityType` | `String` | Sí | — |
| `entity_id` | `entityId` | `String` | Sí | — |
| `original_name` | `originalName` | `String` | No | — |
| `mime_type` | `mimeType` | `String` | No | — |
| `size_bytes` | `sizeBytes` | `Int` | No | — |
| `sha256_hash` | `sha256Hash` | `String` | No | — |
| `storage_key` | `storageKey` | `String` | No | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** `@@index([entityType, entityId])`

## audit_logs (`AuditLog`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `actor_id` | `actorId` | `String` | Sí | — |
| `role` | `role` | `String` | Sí | — |
| `site_id` | `siteId` | `String` | Sí | — |
| `action` | `action` | `String` | No | — |
| `entity_type` | `entityType` | `String` | No | — |
| `entity_id` | `entityId` | `String` | Sí | — |
| `before_json` | `beforeJson` | `Json` | Sí | — |
| `after_json` | `afterJson` | `Json` | Sí | — |
| `ip` | `ip` | `String` | Sí | — |
| `trace_id` | `traceId` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** `@@index([entityType, entityId, createdAt(sort: Desc)])`; `@@index([siteId, createdAt(sort: Desc)])`

## outbox_events (`OutboxEvent`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `event_type` | `eventType` | `String` | No | — |
| `aggregate_type` | `aggregateType` | `String` | No | — |
| `aggregate_id` | `aggregateId` | `String` | No | — |
| `site_id` | `siteId` | `String` | Sí | — |
| `payload` | `payload` | `Json` | No | — |
| `trace_id` | `traceId` | `String` | Sí | — |
| `status` | `status` | `OutboxStatus` | No | @default(PENDING) |
| `attempts` | `attempts` | `Int` | No | @default(0) |
| `last_error` | `lastError` | `String` | Sí | — |
| `processed_at` | `processedAt` | `DateTime` | Sí | Índice parcial SQL WHERE processed_at IS NULL |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## iot_devices (`IotDevice`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id; bio-01, env-01..03, door-01..02, stock-01 |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `warehouse_id` | `warehouseId` | `String` | No | FK → Warehouse |
| `device_type` | `deviceType` | `String` | No | BIOMETRIC, CLIMATE, DOOR, STOCK |
| `is_physical` | `isPhysical` | `Boolean` | No | @default(false) |
| `status` | `status` | `String` | No | @default("offline") |
| `last_seen_at` | `lastSeenAt` | `DateTime` | Sí | — |
| `metadata` | `metadata` | `Json` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, deviceType])`

## iot_alert_rules (`IotAlertRule`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `code` | `code` | `String` | No | @unique; R-CLIM-01, R-BIO-02, R-BIO-03, R-OPS-04 |
| `name` | `name` | `String` | No | — |
| `description` | `description` | `String` | No | — |
| `severity` | `severity` | `AlertSeverity` | No | — |
| `params_json` | `paramsJson` | `Json` | No | — |
| `is_active` | `isActive` | `Boolean` | No | @default(true) |
| `updated_by` | `updatedBy` | `String` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** Sin declaración compuesta en Prisma.

## iot_alerts (`IotAlert`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `site_id` | `siteId` | `String` | No | FK → Site |
| `warehouse_id` | `warehouseId` | `String` | Sí | FK → Warehouse |
| `device_id` | `deviceId` | `String` | Sí | — |
| `rule_code` | `ruleCode` | `String` | No | — |
| `severity` | `severity` | `AlertSeverity` | No | — |
| `status` | `status` | `AlertStatus` | No | @default(ACTIVA) |
| `title` | `title` | `String` | No | — |
| `message` | `message` | `String` | No | — |
| `payload_json` | `payloadJson` | `Json` | Sí | — |
| `acknowledged_by` | `acknowledgedBy` | `String` | Sí | — |
| `acknowledged_at` | `acknowledgedAt` | `DateTime` | Sí | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |
| `updated_at` | `updatedAt` | `DateTime` | No | @updatedAt |

**Índices/restricciones compuestos:** `@@index([siteId, status])`

## biometric_access_logs (`BiometricAccessLog`)

| Columna SQL | Campo Prisma | Tipo / nativo | Nulo | Restricciones / notas |
|---|---|---|---|---|
| `id` | `id` | `String` | No | @id @default(cuid()) |
| `message_id` | `messageId` | `String` | No | @unique |
| `device_id` | `deviceId` | `String` | No | — |
| `warehouse_id` | `warehouseId` | `String` | No | FK → Warehouse |
| `event_type` | `eventType` | `BiometricEventType` | No | — |
| `mode` | `mode` | `BiometricMode` | No | — |
| `employee_code` | `employeeCode` | `String` | Sí | — |
| `template_hash` | `templateHash` | `String` | Sí | — |
| `confidence` | `confidence` | `Int` | No | — |
| `consecutive_failures` | `consecutiveFailures` | `Int` | No | @default(0) |
| `replayed` | `replayed` | `Boolean` | No | @default(false) |
| `occurred_at` | `occurredAt` | `DateTime` | No | — |
| `created_at` | `createdAt` | `DateTime` | No | @default(now()) |

**Índices/restricciones compuestos:** `@@index([deviceId, occurredAt(sort: Desc)])`

## Enumeraciones

| Enum | Valores declarados |
|---|---|
| Role | SUPER_ADMIN, GERENTE_GENERAL, GERENTE_SEDE, OPERADOR_BODEGA, VENDEDOR_CRM, AUDITOR |
| CustomerType | B2B, B2C |
| CustomerSegment | ORO, PLATA, RIESGO |
| OpportunityStage | PROSPECTO, CALIFICACION, PROPUESTA, NEGOCIACION, GANADA, PERDIDA |
| BatchStatus | DISPONIBLE, CUARENTENA_CALIDAD, BLOQUEADO |
| StockMovementType | ENTRADA_COMPRA, SALIDA_VENTA, AJUSTE_MERMA, COMPENSACION, LIBERACION_CUARENTENA |
| SalesOrderStatus | CONFIRMADA, FACTURADA, COMPENSADA, ANULADA |
| PurchaseOrderStatus | BORRADOR, PENDIENTE_APROBACION, APROBADA, RECHAZADA, RECIBIDA_PARCIAL, RECIBIDA_TOTAL |
| ReorderStatus | SUGERIDA, CONVERTIDA_OC, DESCARTADA |
| ApprovalType | ORDEN_COMPRA, AJUSTE_MERMA, LIBERACION_CUARENTENA |
| ApprovalStatus | PENDIENTE, APROBADA, RECHAZADA |
| VerificationMethod | WEB, MOBILE, BIOMETRIC_PHYSICAL |
| OutboxStatus | PENDING, PROCESSED, FAILED, DLQ |
| AlertSeverity | CRITICA, ALTA, MEDIA, INFO |
| AlertStatus | ACTIVA, RECONOCIDA, RESUELTA |
| BiometricEventType | FINGERPRINT_MATCH, FINGERPRINT_DENIED, TAMPER |
| BiometricMode | ACCESS, APPROVAL_SIGN |

## Pendientes

Completar esquemas iot y analytics; comprobar migraciones SQL, restricciones e índices, descripción funcional y EXPLAIN ANALYZE contra entorno final.


## user_push_tokens (`UserPushToken`) — 2026-12-30 12:43:57 -05:00

Fuente: schema.prisma y migración `20261229000000_add_user_push_tokens` en c6f2361; existencia confirmada por backup/restore, cero filas demo.

| Columna SQL | Campo Prisma | Tipo | Nulo | Restricciones |
|---|---|---|---|---|
| `id` | `id` | String | No | PK, @default(cuid()) |
| `user_id` | `userId` | String | No | FK User, ON DELETE CASCADE |
| `expo_push_token` | `expoPushToken` | String | No | UK; valor sensible, no incluir en evidencias |
| `platform` | `platform` | String | No | android/ios según comentario del modelo, no enum SQL |
| `created_at` | `createdAt` | DateTime | No | @default(now()) |
| `updated_at` | `updatedAt` | DateTime | No | @updatedAt |

Índice `@@index([userId])`. Relación User 1:N UserPushToken. [Restore integrado](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json).
