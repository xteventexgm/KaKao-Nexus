# Propuestas Técnicas para Backend y Automatización (desde `team-core/mobile`)

> Siguiendo la regla de aislamiento estricto, `team-core/mobile` **no** modifica `team-core/backend/`, `packages/contracts/` ni `team-automation/`. Este documento formaliza las mejoras y contratos propuestos detectados durante la implementación móvil.

---

## 1. Propuestas para `team-core/backend`

### 1.1 Listado y reconocimiento real de alertas para todos los roles
- **Problema actual:** la tabla `iot_alerts` existe en Prisma, pero no hay endpoints REST dedicados. Actualmente `OPERADOR_BODEGA` y `VENDEDOR_CRM` no pueden hidratar alertas históricas (porque `/dashboard/drilldown/shrinkage` y `/ai-tools/biometric-alerts` requieren roles gerenciales), y el botón "Reconocer" solo persiste localmente en el teléfono.
- **Contratos propuestos:**
  - **`GET /api/v1/alerts?site_id=&status=&severity=&rule_code=&limit=50&offset=0`**
    - Roles: todos los autenticados (filtrando automáticamente por `user.siteId` para roles no globales).
    - Respuesta `200 OK`: `{ items: IotAlert[], total: number, limit: number, offset: number }`.
  - **`PATCH /api/v1/alerts/:id/acknowledge`**
    - Roles: `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`.
    - Acción: cambia `status` de `ACTIVA` → `RECONOCIDA`, guarda `acknowledgedBy` y `acknowledgedAt`, inserta `audit_logs` y emite evento WS `alert.acknowledged` para sincronizar Web y Móvil.
    - Respuesta `200 OK`: objeto `IotAlert` actualizado.

### 1.2 `ALLOWED_ORIGINS` y `exposedHeaders` para túneles HTTPS / LAN y clientes móviles
- **Propuesta en `team-core/backend/src/main.ts`:**
  - Añadir `exposedHeaders: ['X-Idempotency-Replayed', 'X-Trace-Id', 'X-Content-SHA256']`.
  - Permitir orígenes dinámicos de desarrollo/defensa (`http://localhost:8081`, `exp://`, y dominio del túnel Cloudflare/ngrok) en `ALLOWED_ORIGINS`.

### 1.3 Endpoint público de verificación QR (`GET /api/v1/public/batches/:qr`)
- **Justificación:** permitir que compradores finales o miembros del jurado escaneen un código QR impreso en el empaque sin requerir JWT, devolviendo únicamente datos no sensibles (`qrCode`, `productName`, `sku`, `originFarm`, `harvestDate`, `expiryDate`, `status`, resumen térmico).

### 1.4 Push Notifications nativas (Expo Push Service)
- **Justificación:** Socket.IO mantiene alertas en vivo mientras la app está abierta (`AppState === 'active'`). Para alertas `CRITICA` (`R-CLIM-01`, `R-BIO-02`) con la app cerrada o en segundo plano:
  - **Tabla sugerida en Prisma:** `user_push_tokens (id, user_id, expo_push_token, platform, updated_at)`.
  - **Endpoint propuesto:** `POST /api/v1/users/me/push-token` (`camelCase`: `{ token, platform: 'android' | 'ios' }`).
  - Despacho desde `OutboxWorker` hacia `https://exp.host/--/api/v2/push/send` al emitirse `iot.quarantine.triggered` o `iot.biometric.alert`.

---

## 2. Propuestas para `team-automation`

### 2.1 Hypertable `iot.telemetry_climate` (Auto 1)
- Mantener las 6 columnas exactas que ya consulta `ErpService.getBatchByQr`:
  `ts`, `device_id`, `site_id`, `warehouse_id`, `temperature_c`, `humidity_pct`.
- Frecuencia recomendada de `POST /api/v1/internal/iot/telemetry-push` durante la defensa en vivo: **1 lectura cada 5 s por sensor** para que el Inspector de Bóveda móvil se actualice suavemente sin drenar batería.

### 2.2 Contrato JSON de `ai-assistant-svc` (`:8001`, Auto 2)
- `POST ${AI_ASSISTANT_URL}/chat` con body `{ "question": string, "site_id": string | null, "role": string }` y headers `Authorization` + `X-Trace-Id`.
- Respuesta `200 OK` esperada por `app/(tabs)/ai.tsx`:
```json
{
  "answer": "En SEDE-MCH hay 0 lotes en cuarentena...",
  "sources": [
    {
      "endpoint": "/api/v1/ai-tools/quarantined-batches",
      "site_scope": "SEDE-MCH",
      "generated_at": "2027-01-04T10:15:00.000Z"
    }
  ],
  "data": {
    "quarantined_batches_count": 0
  }
}
```
