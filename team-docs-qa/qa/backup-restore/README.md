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


## Retest integrado preparado - 2026-12-30 12:33:05 -05:00

Desde la raiz del repositorio, ejecutar en PowerShell normal (Docker activo):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\team-docs-qa\qa\backup-restore\verify-local-restore.ps1 -Confirm FIXTURE_DEMO_AUTORIZADO -Target c6f2361
```

Objetivo fijo kakao-qa-c6f2361-postgres / puerto loopback 15434. Comprueba presencia del esquema analytics y al menos una fila IoT climatica antes de respaldo; compara filas por tabla de public/iot/analytics, extensiones y agregados de negocio en base temporal. No presupone que ETL analytics este poblado: revisar los conteos del reporte. No borra ni reemplaza la fuente; limpia solo los temporales propios. Sintaxis revisada, aun no ejecutado en integrado. Evitar nuevas pruebas/telemetria durante la restauracion para permitir verificacion de estabilidad de la fuente.


## Ejecucion integrada verificada - 2026-12-30 12:37:29 -05:00

QA-10 PASS local integrado c6f2361: 8/8 etapas, 5/5 comparaciones, 36 tablas y 142 filas (public 32/136, iot 4/6: 4 muestras clima y 2 dead letters), tres esquemas, extensiones pgcrypto 1.4 y TimescaleDB 2.32.3. Dump completo 117175 bytes, duracion 20,97 s (local); 7 ventas, 7 facturas, 33 registros auditoria, stock agregado 193, movimientos -7 y una aprobacion pendiente coinciden; fuente estable segun checks, base y archivo temporales eliminados. Advertencia de FK circular continuous_agg no bloqueante en esta corrida, sin desactivar constraints. El esquema analytics existe pero no tiene tablas en esta captura; no se certifica restauracion de datos ETL ni recuperacion de toda la infraestructura. No es RTO/RPO productivo. [Evidencia](../evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json).
