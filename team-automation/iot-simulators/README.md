# `team-automation/iot-simulators/` — Flota Virtual IoT y Escenarios de Caos

Simuladores MQTT 5.0 para los 6 dispositivos virtuales sembrados en `seed.ts` (`env-01..03`, `door-01..02`, `stock-01`), autenticados individualmente en EMQX 5.8 con LWT y contratos estrictos `@kakao-nexus/contracts`.

## Comandos

```powershell
Copy-Item team-automation\iot-simulators\.env.example team-automation\iot-simulators\.env
npm --prefix team-automation/iot-simulators install

# Flota continua en rango óptimo (Digital Twin 2D/3D)
npm --prefix team-automation/iot-simulators run sim:fleet

# Escenarios de caos y defensa en vivo
npm --prefix team-automation/iot-simulators run chaos:excursion     # R-CLIM-01 (T=28.5 °C x2 -> Cuarentena + SCM)
npm --prefix team-automation/iot-simulators run chaos:door          # R-OPS-04 (Puerta abierta 145 s)
npm --prefix team-automation/iot-simulators run chaos:hopper        # R-OPS-04 (Tolva 14.5% -> Reposición SCM)
npm --prefix team-automation/iot-simulators run chaos:duplicate     # Deduplicación Redis (3x mismo message_id)
npm --prefix team-automation/iot-simulators run chaos:out-of-range  # Rango físico imposible -> iot_dead_letter
npm --prefix team-automation/iot-simulators run chaos:malformed     # Campo extra -> Zod .strict() -> iot_dead_letter
npm --prefix team-automation/iot-simulators run chaos:late          # Telemetría tardía (-15 min, replayed=true)
npm --prefix team-automation/iot-simulators run chaos:lwt           # Corte abrupto TCP -> LWT offline
```
