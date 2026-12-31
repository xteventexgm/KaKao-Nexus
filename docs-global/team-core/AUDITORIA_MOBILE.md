# Auditoría — Aplicación Móvil (`team-core/mobile/`)

> **Responsable:** Equipo 1 — Dev 2 (Frontend Web & Móvil)  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`, último commit móvil `962179a`)  
> **Estado general:** **~88 %** 🟡

---

## 1. Fortalezas Comprobadas

- **App real (no maqueta) en Expo SDK 57 + Expo Router:** 7 pantallas exigidas en DOC-02 (`login`, `kpis`, `alerts`, `qr`, `receive`, `approvals`, `ai`) + modales `batch/[code]` y `warehouse/[id]`.
- **Seguridad y rendimiento nativo:**
  - Tokens almacenados en `expo-secure-store` + desbloqueo biométrico local (`expo-local-authentication`).
  - Tabs dinámicos por RBAC (`href: null` para rutas prohibidas, evitando falsos `403`).
  - `FlashList`, `expo-image`, `react-native-reanimated` (GPU), `expo-haptics`, 8 fuentes TTF embebidas y `react-native-keyboard-controller` en Android edge-to-edge.
- **Adaptación a PR #6 ya integrada en `962179a`:**
  - `GET /api/v1/alerts`, `PATCH /api/v1/alerts/:id/acknowledge` y sync WS `alert.acknowledged`.
  - Acceso público QR sin sesión (`?public=1` → `GET /api/v1/public/batches/:qr`).
  - `KpiTile.tsx` actualizado para `H-02` (`"Sin datos"` cuando `hasData === false`).
  - `H-04` error `403` claro con `trace_id` y `H-06` formulario **"Solicitar liberación"** en `app/batch/[code].tsx`.
  - Registro/limpieza de `POST/DELETE /api/v1/users/me/push-token`.
- **Pipeline EAS configurado:** `@xteventexgm/kakao-nexus-mobile` (`projectId: 9128355e-cb39-4d5f-947a-bd37e79bb43f`), `android/` excluido de Git y `.easignore` limpio.

---

## 2. Qué Falta y Qué Debe Mejorar

| ID | Prioridad | Área / Archivo | Descripción | Acción Requerida |
|---|:---:|---|---|---|
| **MOB-01** | **P0** | Validación QA en dispositivo físico (`REQ-QA-07`) | Equipo 3 aún **no** certifica el APK instalado ni conectado al stack integrado. | Entregar APK `preview` actualizado (`>= 962179a`) y ejecutar con QA en celular real: (1) login + biometría local, (2) escaneo QR real (`QR-MCH-WEB-001` y `?public=1` sin login), (3) recepción SCM con foto real + SHA-256, (4) alerta live y (5) aprobación SoD (`verificationMethod: "MOBILE"`). |
| **MOB-02** | **P0** | Prueba física conjunta `QA-03` (`bio-01`) | Falta evidenciar en vivo el celular vibrando / mostrando banner crítico ante 3 huellas fallidas (`R-BIO-02`) y la transición de `APR-2027-0042` tras firma en SecuGen `bio-01`. | Coordinar sesión con Auto 1, Dev 1 y Eq. 3; capturar grabación corta o capturas sanitizadas para `team-docs-qa/qa/evidence/`. |
| **MOB-03** | **P1** | Seguridad de red en `app.config.ts` (`L84–L90`) | `expo-build-properties` fija `android.usesCleartextTraffic: true` de forma global (útil para HTTP en LAN dev, pero **inseguro para build final**). Además, `extra.apiUrl` usa `10.0.2.2` por defecto y `enableDemoSwitcher` está activo salvo que se pase `'false'`. | Condicionar `usesCleartextTraffic` por perfil/env (p. ej. `process.env.APP_VARIANT !== 'production'`), y generar el APK definitivo de defensa apuntando a la **URL HTTPS oficial** (`EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_WS_URL`). |
| **MOB-04** | **P1** | Seguridad `H-08` (`npm audit --omit=dev`) | `6` alertas altas reportadas (`expo-router`, `query-string`, `decode-uri-component`, `css-select`, `domutils`, `zod@3.24.2`). | Verificar si existen versiones parcheadas compatibles con Expo SDK 57 (`npx expo install --check`); documentar formalmente ante QA la restricción de `bundledNativeModules.json` y la excepción de `zod@3.24.2`. |
| **MOB-05** | **P1** | Retest chat IA (`app/(tabs)/ai.tsx`) | Solo probado en contingencia `503` porque `ai-assistant-svc` (`:8001`) aún no existe. | Probar respuesta `200 OK` (badge "Fuente verificada" + acordeón JSON) y degradación `503` una vez Auto 2 entregue `:8001`. |
| **MOB-06** | **P2** | Push Notifications con app cerrada | Backend ya tiene `user_push_tokens` + `ExpoPushService`, pero en móvil no está configurado Firebase FCM (`google-services.json` fuera de Git). | Definir con el Líder: configurar FCM para alertas en background o documentar oficialmente Socket.IO + Haptics en foreground como alcance académico v1.0. |

---

## 3. Criterio de Cierre de Mobile

1. APK instalable final apuntando a la URL **HTTPS** de defensa (o LAN/túnel verificado con el selector de servidor del login) y **`REQ-QA-07`** aprobado por QA.
2. Evidencia en celular físico de **`QA-03`** (`R-BIO-02` + `R-BIO-03`), QR público sin login y recepción SCM con foto SHA-256.
3. Tratamiento de `H-08` (`usesCleartextTraffic` en prod + excepciones `npm audit`) documentado y aceptado con el Líder.
