-- ==============================================================================
-- KAKAO NEXUS — Bootstrap idempotente de extensiones y esquemas PostgreSQL
-- Copia alineada con team-core/backend/prisma/init-schemas.sql para que
-- team-automation/ops/ funcione de forma autonoma antes de integrar ramas.
--
-- Propiedad estricta de esquemas:
--   * public    -> Equipo 1 (Core Backend / Prisma — ?schema=public)
--   * iot       -> Equipo 2 / Auto 1 (TimescaleDB hypertables)
--   * analytics -> Equipo 2 / Auto 2 (Esquema estrella BI / Metabase / ML)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS iot;
CREATE SCHEMA IF NOT EXISTS analytics;

COMMENT ON SCHEMA public IS 'Equipo 1 (Backend NestJS / Prisma): tablas transaccionales CRM, ERP, SCM, Workflow, Docs, Auditoria y Outbox.';
COMMENT ON SCHEMA iot IS 'Equipo 2 (Auto 1 / TimescaleDB): hypertables telemetry_climate, telemetry_door_stock, biometric_events e iot_dead_letter.';
COMMENT ON SCHEMA analytics IS 'Equipo 2 (Auto 2 / BI & ML): esquema estrella analytics.* consumido por Metabase y pronostico ML.';
