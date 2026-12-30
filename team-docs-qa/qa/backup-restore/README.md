# QA-10 - Backup y restauracion local

Preparado el 29/12/2026 por Docs/QA. Estado: PASS LOCAL (29/12/2026 22:05:58 UTC-05:00). Esta prueba adapta el criterio de Ops backup.sh/restore-test.sh al entorno demo Docker local de Kevin (Core 34fbf16); no sustituye la prueba de Ops en la version integrada.

## Ejecucion en PowerShell normal
Docker Desktop debe estar activo. Desde la raiz del repositorio:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\team-docs-qa\qa\backup-restore\verify-local-restore.ps1 -Confirm FIXTURE_DEMO_AUTORIZADO
```

La politica solo se aplica al proceso PowerShell invocado, no cambia la configuracion global. Ejecutar cuando no haya pruebas de venta/recepcion simultaneas; no realizar mutaciones durante el backup. El script se limita al contenedor kakao-qa-34fbf16-postgres (healthy, puerto 127.0.0.1:15432, usuario y BD demo esperados). Crea un dump custom en /tmp del contenedor, registra tamano y SHA-256, crea una base unica kakao_qa_restore_<uuid> desde template0, prepara TimescaleDB si corresponde y restaura con --exit-on-error. Compara esquemas, extensiones, conteos de todas las tablas public/iot/analytics detectadas y agregados de ventas, stock, kardex, facturas, auditoria y aprobaciones antes/despues. Si el origen cambia durante la prueba, no declarar PASS. Solo limpia la BD y dump temporales con identificador generado; no ejecuta DROP, RESTORE ni mutaciones contra la BD origen. No publica dumps, hashes de usuarios ni datos personales; el JSON contiene solamente metadatos y agregados demo. La prueba no verifica backup de archivos adjuntos, volumenes de otros servicios, recuperacion de infraestructura ni RTO/RPO de produccion.

El script fue validado sintacticamente, no ejecutado contra Docker porque la sesion del asistente recibe permission denied. El responsable debe proporcionar la salida RESULT y conservar el JSON generado en qa/evidence, que sera revisado antes de publicar. Si falla, registrar etapa y diagnosticar sin borrar volúmenes ni alterar source DB.

Gitleaks y Trivy siguen pendientes; instalar/coordinar con Ops por separado. No confundir un preflight con prueba aprobada.

## Ejecucion confirmada - 29/12/2026 22:05:36 a 22:05:58 UTC-05:00

Kevin ejecuto el verificador en PowerShell normal sobre Core 34fbf16. [Reporte JSON](../evidence/QA-10-local-restore-36d1a95768a44b03af0fde3ca6026ccb.json) revisado por QA: 8/8 etapas PASS, 5/5 comparaciones verdaderas, dump custom 100966 bytes con SHA-256 registrado. Se restauraron y compararon 32 tablas public con 129 filas en total, esquemas public/iot/analytics y extensiones pgcrypto 1.4 y timescaledb 2.32.3. Los esquemas iot/analytics existen, pero no contienen tablas de negocio desplegadas en este entorno. Agregados coincidentes: 6 ventas por USD 45, 121 unidades de inventario, delta kardex -4, 6 facturas, 34 eventos auditados y una aprobacion pendiente. Fuente estable segun conteos/agregados, BD y archivo temporales eliminados. Duracion completa aproximada 22.02 s (no RTO de produccion).

pg_dump mostro advertencia de restricciones circulares en continuous_agg de TimescaleDB. El dump fue completo (no data-only), pg_restore con --exit-on-error y pre/post-restore terminaron correctamente; no se desactivaron constraints. Advertencia no bloqueante en esta ejecucion, conservar para el retest integrado.

Resultado QA-10 PASS LOCAL. No prueba igualdad de cada campo ni recuperacion de toda la infraestructura; faltan datos IoT/BI integrados, backup de archivos/otros servicios y verificacion Ops en candidato final.
