-- ==============================================================================
-- KAKAO NEXUS — Rol de solo lectura para Metabase (Principio minimo privilegio)
-- Uso con psql:
--   psql "$DATABASE_URL" -v bi_ro_password="$BI_RO_PASSWORD" -f 04_readonly_metabase_role.sql
-- ==============================================================================

\if :{?bi_ro_password}
\else
  \echo 'ERROR: Defina -v bi_ro_password=$BI_RO_PASSWORD al ejecutar psql.'
  \quit 1
\endif

CREATE ROLE kakao_bi_ro LOGIN PASSWORD :'bi_ro_password';

REVOKE ALL ON SCHEMA public FROM kakao_bi_ro;
REVOKE ALL ON SCHEMA iot FROM kakao_bi_ro;

GRANT USAGE ON SCHEMA analytics TO kakao_bi_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA analytics TO kakao_bi_ro;
ALTER DEFAULT PRIVILEGES IN SCHEMA analytics GRANT SELECT ON TABLES TO kakao_bi_ro;
