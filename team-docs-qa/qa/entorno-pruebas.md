# Preparación del entorno QA (LAN/VPN) — antes de ejecutar pruebas

## Objeto

Probar el sistema integradamente cuando el líder confirme correcciones de backend, Compose y automatización. Esta página no contiene direcciones ni credenciales privadas.

## Requisitos a confirmar con los responsables

- Nombre de rama/commit desplegado y fecha del despliegue; hostname/IP y puerto de web/API de pruebas.
- Unirse a la red Radmin VPN autorizada por el anfitrión. La instalación/configuración y acceso se coordinan en privado con el líder; no registrar claves en Git.
- URL de acceso para APK y compilación compatible; confirmar ruta desde teléfono (VPN Windows no implica acceso Android).
- Cuentas demo por rol: administrador, gerente general, gerente de sede MCH, gerente UIO, operador, vendedor y auditor. No compartir tokens ni claves en evidencia.
- Fixture de prueba exclusivo, restaurable, de 5 unidades de lote disponible, bodega no bloqueada, cliente válido y sin actividad paralela. Confirmar autorización antes de ejecutar k6.
- Broker, hardware y emisión de eventos IoT; servicios de BI e IA; logs de auditoría y trace_id.
- Definir qué operaciones son seguras en test. Nunca usar datos o infraestructura productiva para carga, caída de servicios ni restauraciones.

## Comprobación mínima previa

Una vez confirmados HOST y puertos, desde PC QA:
```powershell
Test-NetConnection -ComputerName "<IP-autorizada>" -Port 4000
Test-NetConnection -ComputerName "<IP-autorizada>" -Port 3000
Invoke-RestMethod "http://<IP-autorizada>:4000/api/v1/health/ready"
```

Si hay HTTPS, usar la URL proporcionada y validar certificado; no desactivar verificaciones. Si falla conectividad, revisar con anfitrión IP VPN, enlace de escucha del servicio, firewall limitado a red de pruebas, CORS y URL del cliente. No abrir servicios de datos a Internet.

## Condición de arranque de cada suite

| Suite | Precondición |
|---|---|
| Playwright | web/API disponibles, credenciales y rutas actuales, fixture dedicado |
| k6 | fixture 5 unidades, confirmación explícita del anfitrión, URL de test |
| Autorización negativa | usuarios demo, recursos de ambas sedes y aprobación pendiente del creador |
| MQTT | broker y credenciales autorizadas por tópico, dispositivo de demo |
| IA | asistente operativo, logs/fuentes, usuario de sede restringida |
| Restore | base temporal, backup de prueba y responsable Auto 2 |

Resultado de preflight local: Git, Python y Node 24 disponibles; Playwright y Chromium instalados; listado de 3 escenarios y smoke local OK. k6 y Docker no detectados en PATH. La conectividad al sistema continúa PENDIENTE. Ver [preparación local](preparacion-local.md). Las pruebas de ejecución no se han iniciado.
