# `team-core/` — Equipo 1: Core Software (Backend, Web y Móvil)

Guía completa: [DOC-02 — Guía Equipo Core (PDF)](../team-docs-qa/planning/02_Guia_Equipo_Core_Backend_Frontend_Movil.pdf)

## Estructura
- **`backend/` (Dev 1):** Node.js 24 LTS + NestJS 11 + PostgreSQL 18 + Prisma + Redis + RabbitMQ (Outbox). Módulos: `auth`, `sites`, `crm`, `erp`, `scm`, `approvals`, `documents`, `audit`, `iot-bridge`, `ai-proxy`, `rules`, `chaos`, `health`.
- **`web/` (Dev 2):** React 19.2 + Next.js 16.x (App Router). Centro Gerencial (10 KPIs, ≥ 3 drill-downs), **Digital Twin 2D**, Bandeja de Aprobaciones biométricas, Certificado QR, Reglas Dinámicas, Chaos Simulator y Chat IA.
- **`mobile/` (Dev 2):** React Native + Expo SDK 57 + Expo Router (*development build*). Pantallas: login biométrico local, KPIs, alertas live, escáner QR de lotes, recepción SCM con foto de evidencia, aprobaciones y chat IA.

## Ramas sugeridas
`feat/core-<modulo>`, `feat/web-<vista>`, `feat/mobile-<pantalla>`
