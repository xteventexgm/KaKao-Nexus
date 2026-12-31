# `team-automation/iot-biometric-device/` — Lector Biométrico Físico `bio-01` (Camino B)

Integración real del lector USB óptico **SecuGen Hamster Plus (`FDU03` / `SDU03M`, `VID_1162&PID_0322`)** directamente conectado a PC Windows, cumpliendo estrictamente la **Regla de Oro Biométrica** de DOC-03:

- **Privacidad por diseño:** las capturas ópticas y plantillas SG400 viven únicamente en RAM / SQLite local (`data/bio01.sqlite`, ignorado por Git). **Jamás** se transmiten ni loguean imágenes crudas ni plantillas por MQTT o HTTP.
- **Contrato estricto (`@kakao-nexus/contracts`):** todos los mensajes pasan por `BiometricEventPayloadSchema.parse(...)` (`.strict()`), emitiendo solo `employee_code` + `template_hash` (`^sha256:[a-f0-9]{64}$`) por **MQTT 5.0 QoS 2** (`aureakakao/mch/biometric/bio-01/event`).
- **Doble función SIG:**
  - `ACCESS`: control de acceso a bóveda `BOD-MCH-A` (3 fallos consecutivos en 2 min disparan `R-BIO-02` → bloqueo preventivo de despachos).
  - `APPROVAL_SIGN`: firma física en vivo de aprobaciones críticas (ej. `APR-2027-0042` para `OC-2027-0042` > USD 2,000, validando SoD en NestJS).
- **Control remoto (`cmd`):** suscrito a `aureakakao/mch/biometric/bio-01/cmd` (`SET_MODE`, `ALARM_ON`/`ALARM_OFF` encendiendo el LED óptico físico del Hamster Plus, `SET_INTERVAL`).
- **Resiliencia offline:** LWT en `.../status` (QoS 0 retain) + cola persistente en **SQLite (`node:sqlite`)** que reenvía en orden con `replayed: true` al reconectar.

## Puesta en Marcha (Windows x64)

```powershell
# 1. Extraer DLLs x64 del SecuGen FDx SDK Pro (hacia sdk/x64/, ignorado por Git)
npm --prefix team-automation/iot-biometric-device run setup:sdk

# 2. Compilar el driver nativo .NET x64 (SecuGenHelper)
npm --prefix team-automation/iot-biometric-device run build:hardware

# 3. Instalar dependencias Node 24 y verificar lector físico conectado
npm --prefix team-automation/iot-biometric-device install
npm --prefix team-automation/iot-biometric-device run hardware:info

# 4. Configurar .env local
Copy-Item team-automation\iot-biometric-device\.env.example team-automation\iot-biometric-device\.env

# 5. Enrolar huella real en SQLite local (2 capturas verificadas en hardware)
npm --prefix team-automation/iot-biometric-device run bio:enroll -- --employee EMP-GER-001 --name "Valeria Mendoza (GG)"

# (Opcional) Sincronizar el template_hash real con Backend Core (POST /api/v1/users/:id/biometric)
npm --prefix team-automation/iot-biometric-device run bio:sync-backend -- --employee EMP-GER-001 --user-email gerencia@aureakakao.ec

# 6. Iniciar el puente interactivo (o --offline-only sin broker)
npm --prefix team-automation/iot-biometric-device start

# 7. Ejecutor guiado de evidencia fisica QA-03 (IOT-01)
npm --prefix team-automation/iot-biometric-device run qa:03-local  # verificacion fisica local (sin Docker)
npm --prefix team-automation/iot-biometric-device run qa:03        # E2E integrado (SoD, 3 fallos R-BIO-02, firma APR-2027-0042, cola offline)
```
