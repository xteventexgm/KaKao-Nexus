#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EMQX_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="${1:-$EMQX_DIR/.env}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: No existe $ENV_FILE. Copia .env.example a .env y define contraseñas seguras." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

required_vars=(
  MQTT_INGESTION_PASSWORD
  MQTT_DEVICE_BIO01_PASSWORD
  MQTT_DEVICE_ENV01_PASSWORD
  MQTT_DEVICE_ENV02_PASSWORD
  MQTT_DEVICE_ENV03_PASSWORD
  MQTT_DEVICE_DOOR01_PASSWORD
  MQTT_DEVICE_DOOR02_PASSWORD
  MQTT_DEVICE_STOCK01_PASSWORD
)

for var_name in "${required_vars[@]}"; do
  val="${!var_name:-}"
  if [[ -z "$val" || "$val" == CHANGE_ME* ]]; then
    echo "ERROR: Variable '$var_name' no definida o mantiene placeholder CHANGE_ME en $ENV_FILE." >&2
    exit 1
  fi
done

cat > "$EMQX_DIR/bootstrap_users.json" <<EOF
[
  {"user_id": "svc-ingestion", "password": "${MQTT_INGESTION_PASSWORD}", "is_superuser": false},
  {"user_id": "bio-01", "password": "${MQTT_DEVICE_BIO01_PASSWORD}", "is_superuser": false},
  {"user_id": "env-01", "password": "${MQTT_DEVICE_ENV01_PASSWORD}", "is_superuser": false},
  {"user_id": "env-02", "password": "${MQTT_DEVICE_ENV02_PASSWORD}", "is_superuser": false},
  {"user_id": "env-03", "password": "${MQTT_DEVICE_ENV03_PASSWORD}", "is_superuser": false},
  {"user_id": "door-01", "password": "${MQTT_DEVICE_DOOR01_PASSWORD}", "is_superuser": false},
  {"user_id": "door-02", "password": "${MQTT_DEVICE_DOOR02_PASSWORD}", "is_superuser": false},
  {"user_id": "stock-01", "password": "${MQTT_DEVICE_STOCK01_PASSWORD}", "is_superuser": false}
]
EOF
echo "Generado: $EMQX_DIR/bootstrap_users.json"

CERTS_DIR="$EMQX_DIR/certs"
mkdir -p "$CERTS_DIR"
SAN="${MQTTS_EXTRA_SAN:-DNS:localhost,DNS:emqx,IP:127.0.0.1}"

if [[ ! -f "$CERTS_DIR/ca.crt" || ! -f "$CERTS_DIR/server.crt" || ! -f "$CERTS_DIR/server.key" ]]; then
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout "$CERTS_DIR/ca.key" -out "$CERTS_DIR/ca.crt" \
    -days 365 -subj "/CN=KakaoNexus-Local-CA/O=AureaKakao"
  openssl req -newkey rsa:2048 -nodes \
    -keyout "$CERTS_DIR/server.key" -out "$CERTS_DIR/server.csr" \
    -subj "/CN=emqx/O=AureaKakao"
  echo "subjectAltName=${SAN}" > "$CERTS_DIR/san.ext"
  openssl x509 -req -in "$CERTS_DIR/server.csr" \
    -CA "$CERTS_DIR/ca.crt" -CAkey "$CERTS_DIR/ca.key" -CAcreateserial \
    -out "$CERTS_DIR/server.crt" -days 365 -extfile "$CERTS_DIR/san.ext"
  rm -f "$CERTS_DIR/server.csr" "$CERTS_DIR/san.ext"
  chmod 600 "$CERTS_DIR/server.key" "$CERTS_DIR/ca.key"
  echo "Certificados MQTTS generados en $CERTS_DIR (SAN: $SAN)"
else
  echo "Certificados TLS ya existen en $CERTS_DIR (se conservan)."
fi
