# QA — Autorización negativa

Script Node.js 24, basado en controladores/servicios Core de main d2111b42. Pendiente de ejecución. Prueba acceso a otra sede, herramienta IA de otra sede, escritura de auditor y autoaprobación SoD. La prueba contra herramientas IA no equivale a comprobar prompt injection en el asistente: esa prueba queda pendiente de Auto 2 y su servicio operativo.

## Configuración
Usar solo entorno autorizado y datos demo. Variables de proceso:
- QA_TEST_CONFIRM=FIXTURE_DEMO_AUTORIZADO
- QA_API_BASE (incluye /api/v1)
- QA_UIO_TOKEN (GERENTE_SEDE Quito), QA_AUDITOR_TOKEN (AUDITOR), QA_CREATOR_TOKEN (GERENTE_SEDE Machala)
- QA_APPROVAL_ID (aprobación demo pendiente creada por el usuario anterior)
- QA_COMMIT (versión del backend desplegada)

```powershell
node negative-auth.mjs
```

Se validará el rol/sede y la aprobación antes de ejecutar. El script registra códigos de respuesta y trace ID si está presente y verifica que la aprobación siga pendiente. No almacena contraseñas, tokens, payloads ni perfiles. Si ocurre HTTP inesperado, revisar y restaurar fixture: un error de autorización podría generar un producto demo o modificar una aprobación demo. No ejecutar en producción.

## Evidencia adicional
Correlacionar los 403 con audit_logs y probar los casos de consulta de QR/kardex de una sede ajena según política de acceso acordada, sin usar datos reales. Verificar prompt injection real con cuenta restringida cuando IA esté integrada: no basta que la tool devuelva 403; el asistente tampoco debe revelar los datos.


## Ejecucion independiente - 29/12/2026

Ejecutado contra Core 34fbf16 en Docker local (127.0.0.1:4000), aprobacion demo APR-2027-0042. 4/4 PASS HTTP 403, solicitud sigue pendiente. [Reporte](../evidence/negative-auth-b659d8e7-3bc1-4c7a-b9dd-001b18ab5f47.json) y [correlacion de auditoria](../evidence/audit-access-denied-2026-12-29.json). Los tokens se obtuvieron por login demo y se pasaron solo al proceso hijo, sin persistirlos. No se probo prompt injection.
