# Guía Técnica de `team-core/mobile` — KAKAO NEXUS

Aplicación móvil nativa de producción en **React Native + Expo SDK 57 + TypeScript (`strict: true`) + Expo Router** para **Aurea Kakao S.A.** (Machala • Guayaquil • Quito).

## 1. Arquitectura y Stack Exacto
- **Framework:** Expo SDK `~57.0.34`, React Native `0.86.3`, React `19.2.3`, Expo Router `~57.0.32`.
- **Seguridad:** tokens JWT (`accessToken`, `refreshToken`) almacenados exclusivamente en **`expo-secure-store`**, refresh automático *single-flight* vía `POST /api/v1/auth/refresh`, desbloqueo local con **`expo-local-authentication`** (Huella / Face ID).
- **Rendimiento:** `@shopify/flash-list` v2 (`FlashList`) para listas largas con `React.memo`, `expo-image` para assets/fotos, `react-native-reanimated` v4 animando únicamente `transform` y `opacity` en UI Thread.
- **Tiempo Real:** `socket.io-client` en `${WS_ORIGIN}/realtime` con validación Zod `snake_case` y reconexión limpia ligada a `AppState` (`active` / `background`).
- **Casing estricto:** Bodies REST en `camelCase`; Query params `GET` en `snake_case`; Eventos WS en `snake_case`.

## 2. Mapa de Pantallas
| Ruta | Propósito | Roles con acceso |
|---|---|---|
| `app/index.tsx` | Gate con Video Intro (`SplashIntro`) + restauración de sesión segura | Público |
| `app/login.tsx` | Login JWT, biometría local, selector de URL API con test `/health/ready`, selector de tema y cuentas demo (`seed.ts`) | Público |
| `app/(tabs)/kpis.tsx` | **Ejecutivo/Auditor:** 10 KPIs + Bóvedas live • **Operador:** Bóvedas live + accesos QR/SCM • **Comercial:** CRM + Venta rápida idempotente | Todos (vista adaptada sin `403`) |
| `app/(tabs)/alerts.tsx` | Stream live WS de alertas IoT/biometría + filtros + reconocimiento optimista local | Todos |
| `app/(tabs)/qr.tsx` | Escáner QR nativo (`expo-camera`), linterna, retícula HUD 60fps + entrada manual/chips demo | Todos |
| `app/(tabs)/receive.tsx` | Recepción SCM en 3 pasos: OC + foto evidencia comprimida JPEG (`SHA-256`) + confirmación OTIF | `OPERADOR_BODEGA`, `GERENTE_SEDE`, `GERENTE_GENERAL` |
| `app/(tabs)/approvals.tsx` | Bandeja de aprobaciones SoD + escucha live `approval.updated` (`bio-01`) + firma `verificationMethod: "MOBILE"` | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` |
| `app/(tabs)/ai.tsx` | Asistente IA verificado + acordeón JSON + tarjeta contingencia HTTP `503` con `cachedKpis` | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE` |
| `app/batch/[code].tsx` | Modal Certificado QR Finca-a-Barra + tarjeta 3D giroscópica + mini-gráfica térmica + kardex | Todos |
| `app/warehouse/[id].tsx` | Modal Inspector de Bóveda + dispositivos IoT + desbloqueo de despacho (`PATCH /warehouses/:id/unblock-dispatch`) | Todos (botón solo `GG`/`SUPER_ADMIN`) |

## 3. Reglas RBAC Preventivas (Cero `403` Accidentales)
Definidas en `src/lib/rbac/permissions.ts` y verificadas por `src/__tests__/rbac.test.ts`:
- `OPERADOR_BODEGA` y `VENDEDOR_CRM` **nunca** llaman a `/dashboard/kpis`, `/dashboard/drilldown/shrinkage`, `/ai-tools/biometric-alerts`, `/approvals` ni `/ai/chat`.
- `AUDITOR` visualiza KPIs, alertas, QR y aprobaciones en modo solo lectura (sin botones de mutación).
- `SUPER_ADMIN` no ve botones de recepción SCM ni decisión de aprobaciones (el backend reserva esas rutas para `GERENTE_GENERAL`, `GERENTE_SEDE` y `OPERADOR_BODEGA`).
