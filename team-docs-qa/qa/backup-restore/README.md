# QA-10 - Backup y restauracion local

Preparado el 29/12/2026 por Docs/QA. Estado: PENDIENTE DE EJECUCION. Esta prueba adapta el criterio de Ops backup.sh/restore-test.sh al entorno demo Docker local de Kevin (Core 34fbf16); no sustituye la prueba de Ops en la version integrada.

## Ejecucion en PowerShell normal
Docker Desktop debe estar activo. Desde la raiz del repositorio:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\team-docs-qa\qa\backup-restore\verify-local-restore.ps1 -Confirm FIXTURE_DEMO_AUTORIZADO
```

La politica solo se aplica al proceso PowerShell invocado, no cambia la configuracion global. Ejecutar cuando no haya pruebas de venta/recepcion simultaneas; no realizar mutaciones durante el backup. El script se limita al contenedor kakao-qa-34fbf16-postgres (healthy, puerto 127.0.0.1:15432, usuario y BD demo esperados). Crea un dump custom en /tmp del contenedor, registra tamano y SHA-256, crea una base unica kakao_qa_restore_<uuid> desde template0, prepara TimescaleDB si corresponde y restaura con --exit-on-error. Compara esquemas, extensiones, conteos de todas las tablas public/iot/analytics detectadas y agregados de ventas, stock, kardex, facturas, auditoria y aprobaciones antes/despues. Si el origen cambia durante la prueba, no declarar PASS. Solo limpia la BD y dump temporales con identificador generado; no ejecuta DROP, RESTORE ni mutaciones contra la BD origen. No publica dumps, hashes de usuarios ni datos personales; el JSON contiene solamente metadatos y agregados demo. La prueba no verifica backup de archivos adjuntos, volumenes de otros servicios, recuperacion de infraestructura ni RTO/RPO de produccion.

El script fue validado sintacticamente, no ejecutado contra Docker porque la sesion del asistente recibe permission denied. El responsable debe proporcionar la salida RESULT y conservar el JSON generado en qa/evidence, que sera revisado antes de publicar. Si falla, registrar etapa y diagnosticar sin borrar volúmenes ni alterar source DB.

Gitleaks y Trivy siguen pendientes; instalar/coordinar con Ops por separado. No confundir un preflight con prueba aprobada.