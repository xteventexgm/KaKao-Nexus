# Guía Técnica de `team-core/mobile` — KAKAO NEXUS

> **Última sincronización:** 30 de diciembre de 2026 (alineada con `main` `231b2b3`: PR #6 Backend 63 rutas, PR #8/#9 IoT SecuGen `bio-01`, PR #10 QA, PR #11 Ops y Web `245158b`).

Aplicación móvil nativa de producción en **React Native `0.86.3` + Expo SDK `~57.0.34` + TypeScript (`strict: true`) + Expo Router `~57.0.32`** para **Aurea Kakao S.A.** (Machala • Guayaquil • Quito).

---

## 1. Arquitectura y Stack Exacto
- **Framework:** Expo SDK `~57.0.34`, React `19.2.3`, `react-dom` `19.2.3` (fijado para `npm ci` limpio en EAS), React Native `0.86.3`, Expo Router `~57.0.32`.
- **Seguridad:** tokens JWT (`accessToken`, `refreshToken`) y `expoPushToken` almacenados exclusivamente en **`expo-secure-store`**, refresh automático *single-flight* vía `POST /api/v1/auth/refresh`, desbloqueo/confirmación local con **`expo-local-authentication`**.
- **Red y Android Release:** `expo-build-properties@~57.0.24` habilita `usesCleartextTraffic: true` en Android para pruebas por Wi-Fi LAN (`http://<IP>:4000/api/v1`), además de soporte nativo HTTPS (túneles `cloudflared` / `localhost.run` / `ngrok`).
- **Teclado Android edge-to-edge:** `react-native-keyboard-controller@1.21.9` con `behavior="padding"` en pantallas y modales con `TextInput`.
- **Rendimiento:** `@shopify/flash-list` v2 (`FlashList`) con `React.memo`, `expo-image`, `react-native-reanimated` v4 animando únicamente `transform` y `opacity`.
- **Tiempo Real:** `socket.io-client` en `${WS_ORIGIN}/realtime` con validación Zod `snake_case` de los **6 eventos** (`telemetry.updated`, `alert.triggered`, `alert.acknowledged`, `biometric.event`, `device.status`, `approval.updated`) y ciclo `AppState`.

---

## 2. Mapa de Pantallas
| Ruta | Propósito | Roles con acceso |
|---|---|---|
| `app/index.tsx` | Gate con Video Intro (`SplashIntro`) + restauración de sesión segura | Público |
| `app/login.tsx` | Login JWT, biometría local, selector URL API (`/health/ready`), **acceso QR público sin sesión**, tema Dark/Light y cuentas demo (`seed.ts`) | Público |
| `app/(tabs)/kpis.tsx` | **Ejecutivo/Auditor:** 10 KPIs con cierre **`H-02`** (`hasData === false` → `"Sin datos"`) + Bóvedas live • **Operador:** Bóvedas live • **Comercial:** CRM + Venta rápida idempotente | Todos (vista adaptada sin `403`) |
| `app/(tabs)/alerts.tsx` | **Alertas persistentes:** `GET /api/v1/alerts`, `PATCH /alerts/:id/acknowledge` y sync multi-sesión WS `alert.acknowledged` | Lectura: Todos • Reconocer: `SUPER_ADMIN`, `GG`, `GS`, `OPERADOR_BODEGA` |
| `app/(tabs)/qr.tsx` | Escáner QR nativo (`expo-camera`), linterna, retícula HUD 60fps + chips fixtures (`QR-DEMO-CONC-001`, `QR-MCH-WEB-001`, `QR-MCH-QUAR-001`, `QR-GYE-COB-001`) | Todos |
| `app/(tabs)/receive.tsx` | Recepción SCM en 3 pasos: OC + `batchId` opcional + foto evidencia JPEG (`SHA-256`) + confirmación OTIF | `OPERADOR_BODEGA`, `GERENTE_SEDE`, `GERENTE_GENERAL` |
| `app/(tabs)/approvals.tsx` | Bandeja SoD + escucha live `approval.updated` (`bio-01`) + decisión `verificationMethod: "MOBILE"` | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `AUDITOR` |
| `app/(tabs)/ai.tsx` | Asistente IA verificado + acordeón JSON + tarjeta contingencia HTTP `503` con `cachedKpis` | `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE` |
| `app/batch/[code].tsx` | Certificado QR Finca-a-Barra (3D giroscópico) + **modo público `?public=1` (`GET /public/batches/:qr`, sin JWT/costos)** + **solicitud `H-06` (`POST /erp/batches/:qr/request-release`)** + manejo `403` cross-sede (`H-04`) | Todos |
| `app/warehouse/[id].tsx` | Inspector live de bóveda + dispositivos IoT reales (`GET /sites/:siteId/warehouses`) + desbloqueo de despacho | Todos (botón solo `GG`/`SUPER_ADMIN`) |

---

## 3. Cómo Funciona la Firma Biométrica: Móvil vs Lector Físico `bio-01` (Web & Móvil)

Es clave que todo el equipo distinga los **dos flujos biométricos** soportados hoy:

| Aspecto | Huella / Face ID del Teléfono (`MOBILE`) | Lector Externo SecuGen Hamster Plus (`bio-01`) |
|---|---|---|
| **Dónde funciona** | Solo en `team-core/mobile` | **Web (`/approvals`) y Móvil (`Aprobar`) al mismo tiempo** |
| **Tecnología** | `expo-local-authentication` (hardware biométrico del celular) | Puente PC `team-automation/iot-biometric-device` (.NET 8 + FDx SDK Pro + MQTT 5.0 QoS 2 → EMQX → `iot-ingestion-svc`) |
| **Endpoint Backend** | `POST /api/v1/approvals/:id/decide` (`verificationMethod: "MOBILE"`) | `POST /api/v1/internal/approvals/biometric-sign` (`verificationMethod: "BIOMETRIC_PHYSICAL"`) |
| **Seguridad biométrica** | El SO valida localmente; no sale la huella del teléfono | Regla de Oro: solo viaja `employee_code` + `sha256:<64 hex>`; cero imágenes crudas |
| **Efecto en UI** | Actualiza estado a `APROBADA` (`MOBILE`) | Emite WS `approval.updated` → **ambas** apps (Web y Móvil) cambian en vivo a **`APROBADA (HUELLA VERIFICADA · bio-01)`** |

---

## 4. APIs Listas para Push Notifications (`POST/DELETE /users/me/push-token`)
- El cliente API (`authApi.registerPushToken`, `authApi.unregisterPushToken`) y el borrado automático en logout (`auth-context.tsx`) ya están integrados contra PR #6 (`user_push_tokens`).
- **Pendiente para entrega de push con app cerrada en Android:** registrar un proyecto Firebase (`google-services.json` fuera de Git) y agregar `expo-notifications` en un próximo sprint. Con la app abierta, las alertas críticas llegan instantáneamente vía Socket.IO `/realtime` con vibración háptica y banner flotante.

## 5. Estado de Seguridad de Dependencias (`H-08`)
- `npm audit --omit=dev` (30 Dic 2026): **`0` críticas**, **`6` altas** transitivas (`expo-router`, `query-string`, `decode-uri-component`, `css-select`, `domutils`) y **`zod@3.24.2`** (compartido con `@kakao-nexus/contracts`). Ver excepciones justificadas en `PROPUESTAS_BACKEND_Y_AUTOMATIZACION.md`.
