# `team-automation/emqx/` — Broker MQTT 5.0 EMQX 5.8 LTS

Configuración endurecida de **EMQX 5.8.4 LTS** para **KAKAO NEXUS** (Auto 1 — IoT & Biometría):
- **MQTT 5.0** con sesiones persistentes (`clean_start=false`) y QoS 0 / 1 / 2.
- **Puertos:** `1883` (red interna Docker / desarrollo), `8883` (MQTTS TLS v1.2/v1.3), `18083` (Dashboard EMQX).
- **Autenticación por dispositivo (`built_in_database`):** `bio-01`, `env-01..03`, `door-01..02`, `stock-01` y `svc-ingestion`. Sin contraseñas embebidas en Git (`bootstrap_users.json` y `certs/` se generan localmente desde `.env` y están ignorados por `.gitignore`).
- **Autorización ACL mínima (`acl.conf`):** cada dispositivo solo publica en sus propios tópicos `aureakakao/{sede}/{tipo}/{device_id}/{telemetry|event|status}` y escucha su propio `.../cmd`, terminando obligatoriamente en `{deny, all}.`.

## Arranque Rápido

```powershell
# 1. Crear archivo .env local (ignorado por Git) y asignar contraseñas seguras
Copy-Item team-automation\emqx\.env.example team-automation\emqx\.env

# 2. Generar bootstrap_users.json y certificados MQTTS (puerto 8883)
powershell -ExecutionPolicy Bypass -File team-automation/emqx/scripts/bootstrap-emqx.ps1

# 3. Levantar EMQX unido a la red kakao-nexus-net (requiere Ops o crear red: docker network create kakao-nexus-net)
docker compose --env-file team-automation/emqx/.env -f team-automation/emqx/docker-compose.emqx.yml up -d

# 4. (Produccion / Cloud VPS — publica solo 8883 MQTTS TLS, oculta 1883 y 18083)
docker compose --env-file team-automation/emqx/.env -f team-automation/emqx/docker-compose.emqx.yml -f team-automation/emqx/docker-compose.emqx-prod.yml up -d
```

> Ver estrategia completa de certificados TLS/MQTTS en Cloud (`IOT-05`): [`docs/MQTTS_CLOUD_TLS_STRATEGY.md`](./docs/MQTTS_CLOUD_TLS_STRATEGY.md).
