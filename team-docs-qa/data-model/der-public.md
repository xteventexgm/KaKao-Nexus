# DER — esquema public

Fuente: `team-core/backend/prisma/schema.prisma`, commit `c6f2361` (revisión 30/12/2026). Borrador de relaciones FK explícitas. Referencias polimórficas y códigos sin FK no se representan. Pendiente incorporar DDL IoT y BI.

```mermaid
erDiagram
    Site {
        String id PK
    }
    Warehouse {
        String id PK
        String site_id FK
    }
    User {
        String id PK
        String email UK
        String site_id FK
    }
    UserPushToken {
        String id PK
        String user_id FK
        String expo_push_token UK
    }
    UserBiometric {
        String id PK
        String user_id FK
        String employee_code UK
    }
    Customer {
        String id PK
        String site_id FK
        String code UK
    }
    Lead {
        String id PK
        String site_id FK
    }
    Opportunity {
        String id PK
        String customer_id FK
    }
    CustomerInteraction {
        String id PK
        String customer_id FK
        String user_id FK
    }
    Product {
        String id PK
        String sku UK
    }
    Batch {
        String id PK
        String product_id FK
        String qr_code UK
    }
    InventoryStock {
        String id PK
        String warehouse_id FK
        String batch_id FK
    }
    StockMovement {
        String id PK
        String warehouse_id FK
        String batch_id FK
    }
    SalesOrder {
        String id PK
        String order_number UK
        String site_id FK
        String customer_id FK
        String created_by FK
        String idempotency_key UK
    }
    SalesItem {
        String id PK
        String sales_order_id FK
        String product_id FK
        String batch_id FK
    }
    Invoice {
        String id PK
        String sales_order_id FK
        String invoice_number UK
    }
    IdempotencyKey {
        String id PK
    }
    Supplier {
        String id PK
        String code UK
    }
    PurchaseOrder {
        String id PK
        String po_number UK
        String site_id FK
        String supplier_id FK
        String created_by FK
        String idempotency_key UK
    }
    PurchaseItem {
        String id PK
        String purchase_order_id FK
        String product_id FK
    }
    Reception {
        String id PK
        String purchase_order_id FK
        String received_by FK
        String document_id FK
    }
    ReorderSuggestion {
        String id PK
        String site_id FK
        String warehouse_id FK
        String product_id FK
    }
    ApprovalRule {
        String id PK
        String code UK
    }
    ApprovalRequest {
        String id PK
        String approval_code UK
        String site_id FK
        String requested_by FK
        String decided_by FK
    }
    Document {
        String id PK
        String uploaded_by FK
    }
    AuditLog {
        String id PK
    }
    OutboxEvent {
        String id PK
    }
    IotDevice {
        String id PK
        String site_id FK
        String warehouse_id FK
    }
    IotAlertRule {
        String id PK
        String code UK
    }
    IotAlert {
        String id PK
        String site_id FK
        String warehouse_id FK
    }
    BiometricAccessLog {
        String id PK
        String message_id UK
        String warehouse_id FK
    }
    Site ||--o{ Warehouse : "siteId"
    Site o|--o{ User : "siteId"
    User ||--o| UserBiometric : "userId"
    User ||--o{ UserPushToken : "userId"
    Site ||--o{ Customer : "siteId"
    Site ||--o{ Lead : "siteId"
    Customer ||--o{ Opportunity : "customerId"
    Customer ||--o{ CustomerInteraction : "customerId"
    User o|--o{ CustomerInteraction : "userId"
    Product ||--o{ Batch : "productId"
    Warehouse ||--o{ InventoryStock : "warehouseId"
    Batch ||--o{ InventoryStock : "batchId"
    Warehouse ||--o{ StockMovement : "warehouseId"
    Batch ||--o{ StockMovement : "batchId"
    Site ||--o{ SalesOrder : "siteId"
    Customer ||--o{ SalesOrder : "customerId"
    User ||--o{ SalesOrder : "createdBy"
    SalesOrder ||--o{ SalesItem : "salesOrderId"
    Product ||--o{ SalesItem : "productId"
    Batch ||--o{ SalesItem : "batchId"
    SalesOrder ||--o| Invoice : "salesOrderId"
    Site ||--o{ PurchaseOrder : "siteId"
    Supplier ||--o{ PurchaseOrder : "supplierId"
    User ||--o{ PurchaseOrder : "createdBy"
    PurchaseOrder ||--o{ PurchaseItem : "purchaseOrderId"
    Product ||--o{ PurchaseItem : "productId"
    PurchaseOrder ||--o{ Reception : "purchaseOrderId"
    User ||--o{ Reception : "receivedBy"
    Document o|--o{ Reception : "documentId"
    Site ||--o{ ReorderSuggestion : "siteId"
    Warehouse o|--o{ ReorderSuggestion : "warehouseId"
    Product ||--o{ ReorderSuggestion : "productId"
    Site ||--o{ ApprovalRequest : "siteId"
    User ||--o{ ApprovalRequest : "requestedBy"
    User o|--o{ ApprovalRequest : "decidedBy"
    User ||--o{ Document : "uploadedBy"
    Site ||--o{ IotDevice : "siteId"
    Warehouse ||--o{ IotDevice : "warehouseId"
    Site ||--o{ IotAlert : "siteId"
    Warehouse o|--o{ IotAlert : "warehouseId"
    Warehouse ||--o{ BiometricAccessLog : "warehouseId"
```

## Alcance de integración

- `public`: modelos Prisma definidos por Equipo 1.
- `iot`: DDL versionado incorporado en [modelo IoT](esquemas-iot-analytics.md); contraste de ejecución mediante restore local.
- `analytics`: confirmar modelo estrella/DDL y ETL con Auto 2.
- Validar constraints SQL fuera de Prisma: stock no negativo, SoD, importe de OC, índice parcial Outbox, y planes EXPLAIN.
