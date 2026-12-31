# Estrategia TLS / MQTTS (`8883`) para Despliegue Cloud (`IOT-05`)

> **Audiencia:** Auto 2 (Ops — `docker-compose.prod.yml`) y Equipo 3 (QA — `REQ-QA-08` / `REQ-QA-14`).

## 1. Puertos y Exposición de Red en Producción (VPS)

- **Firewall externo (público):** permitir **únicamente** `443/TCP` (HTTPS Caddy/Nginx) y **`8883/TCP` (MQTTS TLS v1.2/v1.3)** para el lector físico `bio-01` (y clientes externos).
- **Red interna Docker (`kakao-nexus-net`):** el puerto `1883/TCP` queda **sin publicar en el host** (usando [`docker-compose.emqx-prod.yml`](../docker-compose.emqx-prod.yml)); `iot-ingestion-svc` se conecta por red interna privada (`mqtt://emqx:1883` o `mqtts://emqx:8883`).
- **Dashboard EMQX (`18083`):** no se expone a Internet; en producción solo se accede vía túnel SSH (`ssh -L 18083:127.0.0.1:18083`) o proxy interno autenticado.

## 2. Opciones de Certificados TLS para `8883`

### Opción A (Recomendada en VPS con dominio propio — Let's Encrypt / Certbot o Caddy)
1. Emitir certificado TLS para el dominio del broker (ej. `mqtt.aureakakao.ec` o el mismo dominio del VPS) con Certbot o Caddy.
2. Definir en `team-automation/emqx/.env` (en el servidor, fuera de Git):
   ```env
   MQTTS_CA_CERT_HOST_PATH=/etc/letsencrypt/live/<dominio>/chain.pem
   MQTTS_SERVER_CERT_HOST_PATH=/etc/letsencrypt/live/<dominio>/fullchain.pem
   MQTTS_SERVER_KEY_HOST_PATH=/etc/letsencrypt/live/<dominio>/privkey.pem
   ```
3. Configurar en `bio-01` (`team-automation/iot-biometric-device/.env`):
   ```env
   MQTT_BROKER_URL=mqtts://<dominio>:8883
   MQTT_REJECT_UNAUTHORIZED=true
   MQTT_CA_CERT_PATH=
   ```
   *(Al usar Let's Encrypt, Node 24 valida la cadena automáticamente con el almacén de CAs del SO.)*
4. Hook post-renovación de Certbot (`/etc/letsencrypt/renewal-hooks/deploy/reload-emqx.sh`):
   ```bash
   #!/usr/bin/env bash
   docker exec kakao-emqx /opt/emqx/bin/emqx ctl listeners restart ssl:default || docker restart kakao-emqx
   ```

### Opción B (Entorno LAN / Radmin VPN / VPS por IP sin dominio)
1. En `team-automation/emqx/.env`, incluir la IP del servidor en `MQTTS_EXTRA_SAN`:
   ```env
   MQTTS_EXTRA_SAN=DNS:localhost,DNS:emqx,IP:127.0.0.1,IP:<IP_VPS_O_VPN>
   ```
2. Ejecutar `scripts/bootstrap-emqx.sh` (o `.ps1`) en el host: genera CA privada + certificado de servidor con SAN exacto.
3. **Nunca** montar `ca.key` en el contenedor (el Compose monta exclusivamente `ca.crt`, `server.crt` y `server.key` en `:ro`).
4. Copiar **únicamente** `ca.crt` (certificado público de la CA, sin `ca.key`) al PC de `bio-01` y configurar:
   ```env
   MQTT_BROKER_URL=mqtts://<IP_VPS_O_VPN>:8883
   MQTT_CA_CERT_PATH=./certs/ca.crt
   MQTT_REJECT_UNAUTHORIZED=true
   ```
