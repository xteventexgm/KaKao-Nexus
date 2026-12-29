# Guía Técnica de `team-core/web` — KAKAO NEXUS

Aplicación web empresarial en **Next.js 16 (App Router) + React 19.2 + TypeScript (`strict: true`) + Tailwind CSS v4 + Three.js + Motion (`motion/react`)** para **Aurea Kakao S.A.** (Machala • Guayaquil • Quito).

## Rutas Implementadas
| Ruta | Propósito | Roles Permitidos |
|---|---|---|
| `/login` | Acceso editorial + Video intro + 3D + Selector Demo (`seed.ts`) | Público |
| `/dashboard` | 10 KPIs (incl. `KPI-09`/`KPI-10` IoT) + 3 Drill-Downs + caché Redis + Metabase | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` |
| `/twin` | Digital Twin dual **Plano 2D SVG ↔ Gemelo 3D** + Drawer + Feed WS/SSE | Todos los roles |
| `/approvals` | Bandeja SoD + escucha en vivo de firma biométrica `bio-01` (`approval.updated`) | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` |
| `/erp` | Catálogo con imágenes reales, Lotes QR, Venta idempotente, Merma, Kardex, Facturas | Todos (sub-pestañas filtradas por rol) |
| `/scm` | Proveedores, OCs (`> USD 2,000` SoD), Recepción con evidencia SHA-256, Reposición | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`, `AUDITOR` |
| `/crm` | Clientes 360°, Leads, Pipeline visual, Alertas de riesgo comercial | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `VENDEDOR_CRM`, `AUDITOR` |
| `/batches/[code]` | Certificado QR Finca-a-Barra imprimible A4 + línea térmica + 3D | Todos los roles |
| `/settings/rules` | Edición en caliente `R-CLIM-01..R-OPS-04` (`rules.updated`) + Biometría SHA-256 | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` |
| `/ai` | Chat IA verificado + Degradación controlada HTTP `503` con KPIs cacheados en Redis | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE` |
| `/audit` | Bitácora append-only + filtros `snake_case` + diff `beforeJson`/`afterJson` + prueba `403` | `SUPER_ADMIN`, `AUDITOR` |
| `/chaos` | Chaos & Defense Simulator (5 escenarios reales) | `SUPER_ADMIN` |
| `/presentation` | Deck interactivo de 10 diapositivas (`←`/`→`, `F`, `N`) con demos vivas | Todos / público para portada |
| `/api/health` | Healthcheck HTTP `200` para Docker | Público |

## Arquitectura de Resiliencia y Contratos
- **Cliente HTTP (`src/lib/api/client.ts`):** `X-Trace-Id` automático, cola single-flight de refresh token en `401`, `Idempotency-Key` en ventas/OCs y detección dual de replay (`x-idempotency-replayed` o `status === 200`).
- **Tiempo Real (`src/lib/realtime/realtime-provider.tsx`):** Socket.IO en `${NEXT_PUBLIC_WS_URL}/realtime` con fallback automático a SSE usando `fetch()` + `ReadableStream` (permite header `Authorization: Bearer`). Todos los eventos se validan en runtime con Zod (`ws-schemas.ts`).
- **Casing estricto:** Bodies REST en `camelCase`; query params `GET` en `snake_case` (`buildQuery` omite vacíos); eventos WS/SSE en `snake_case`.
- **RBAC preventivo:** `OPERADOR_BODEGA` inicia en `/erp` y `VENDEDOR_CRM` en `/crm`, sin disparar peticiones prohibidas que contaminen `audit_logs` con `403`.
