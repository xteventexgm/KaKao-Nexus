# Punto de reanudacion QA - 30 diciembre 2026

Corte: 2026-12-29 23:12:22 -05:00 Ecuador. Rama docs/qa-kevin. Ultimo commit de pruebas anterior a este checkpoint: 936016f. Fecha objetivo interna 4 de enero (entrega 6 de enero). No fusionar main: lider revisa e integra.

## Preservacion
- Git: verificar git status, git push, confirmar referencia remota. No editar ramas de otros equipos.
- Ambos stacks locales conservan datos y volumenes: kakao-qa-34fbf16 (4000) y kakao-qa-159c724 (4001), en las carpetas externas entorno QA backend 34fbf16 y entorno QA backend 159c724. Detener con docker compose stop, no down -v, prune, reset o seed reset. Reiniciar con docker compose start y health/live + ready.
- Web snapshot d2111b4, prueba con NEXT_PUBLIC_API_URL=http://127.0.0.1:4001/api/v1 y puerto 3003. El proceso se puede detener; no es necesario conservarlo encendido. No modificar fuente Web.
- Fixtures backend 159c724: QR-DEMO-CONC-001 stock 0 tras k6, QR-MCH-WEB-001 stock 49 tras Playwright, QR-MCH-QUAR-001 DISPONIBLE stock 25 tras H06. No reutilizar como fixtures iniciales ni resetear sin acuerdo; conservar datos como evidencia. El entorno anterior tambien tiene fixture de carga agotado.

## Completado localmente
BPMN cuatro diagramas validados Bizagi, C4, catalogo KPI actualizado; smoke 15/15, H07 8/8, CORS 4/4, H06 12/12 API, QA01 E2E PASS (50->49, factura), QA04 PASS 30/5/25 p95 234.44 ms y lectura 10/10, QA10 restore local PASS 34fbf16, QA12 Gitleaks 0 hallazgos Git local, Trivy imagen 159c724 1 critica/119 altas, H08 abierto. Evidencias en qa/evidence y reports/informe-pruebas.md.

## Referencias y pendientes
Core 159c724, Ops 42d6b92 (ambas descargadas sin fusion); revisar nuevas respuestas mediante fetch y documentacion de cada equipo, no hacer pull/merge indiscriminado. H-02 UI sin datos y KPI01, definiciones KPI03/05/06/08 y otras precisiones con lider/BI; H-05 politica evidencia foto; H-08 tratamiento de seguridad. QA02 MQTT, QA03 huella fisica, deduplicacion integrada, Ops/OTel, BI, IA y restore integrado pendientes de dependencias. No marcar PASS por informes de terceros. Ver docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md, qa/retest-ops-42d6b92.md y reports/incidentes.md.

## Siguiente sesion
1. Revisar documento 04 en planning/ y control-rubrica.md, contrastar entrega por entrega con archivos reales.
2. Consolidar documentacion, manuales, diagramas y matriz de evidencias; revisar consistencia con refs y distinguir local/integrado.
3. Coordinar con Auto1/Auto2/lider ventanas y acceso a pruebas integradas; revisar nuevos commits Core/Dev2. No volver a ejecutar mutaciones sin fixture pristine.
4. Repetir pruebas necesarias en candidato integrado y registrar solo resultados observados. Preparar cierre y defensa antes del 6 de enero.
## Punto de reanudacion actualizado - 2026-12-30 12:47:35 -05:00

Rama docs/qa-kevin, ultimo commit publicado b1c95c2 (integracion web/concurrencia/restore). Desde ese commit se actualizaron DER y diccionario public, DDL IoT, manual ejecutivo con capturas, manual de instalacion, control de 15 entregables, plan y estado, e incidente H-02. La revision estructural y Gitleaks de la carpeta QA pasaron. Guardar este bloque documental antes del apagado; no mergear main ni ejecutar cambios de otros equipos.

Candidato integrado c6f2361, Web d2111b4 (arbol Web sin cambios entre ambas versiones). QA-01 PASS Web 50->49 y factura; QA-02 PASS funcional y visual secuencial con sensor simulado (GYE 120 en CUARENTENA_CALIDAD); QA-04 PASS 30/5/25 p95 358.02 ms, 5 facturas, stock 0; QA-09 PASS transporte/ingesta local; QA-10 PASS 8/8 etapas, 5/5 comparaciones, 36 tablas/142 filas, fuente intacta segun comparaciones y temporales eliminados. No hay tablas analytics en este candidato. QA-03 requiere lector fisico, no simular firma. H-02 retest visual: 10 tarjetas, 5 sin datos representadas como cero; mismo hallazgo comunicado, no es nuevo. No repetir ventas, carga, cuarentena ni seed/reset sobre fixtures ya consumidos. QR-MCH-QUAR-001 queda 24 tras venta API; QR-MCH-WEB-001 49, QR-DEMO-CONC-001 0, QR-GYE-COB-001 120 en cuarentena.

Apagado: detener contenedores de proyectos locales identificados por etiqueta com.docker.compose.project (kakao-qa-c6f2361-ingestion, -core, -emqx, -ops; anteriores 34fbf16/159c724 solo si siguen activos), sin borrar contenedores/volumenes ni archivos locales. Conservar la copia entorno QA integrado c6f2361 y variables/certificados privados bajo AppData Local/Kakao-Nexus-QA (no versionarlos ni regenerarlos). Cerrar servidor Web si sigue ejecutandose, Docker Desktop y Windows normalmente. No ejecutar down -v, prune, reset, wsl --unregister ni volver a sembrar datos. La copia de QA no es el repo de trabajo, no moverla.

Reanudar: abrir Docker, consultar docker ps -a, iniciar solo los contenedores existentes del integrado en orden Ops, EMQX, Core, ingesta, verificar health y puertos 4002/4012/18084; si falta contenedor consultar antes de recrear. Solo si se requiere Web, arrancar snapshot d2111b4 en 3003 con API 4002. No iniciar los dos entornos antiguos junto al integrado. Revisar git status y referencia de rama; cotejar nuevos commits de los equipos sin merge/pull indiscriminado.

Proximos pasos: actualizar diagramas C4 y despliegue (MD + PNG) con estado real y objetivo separado; consolidar manuales y defensa, control oficial DOC-04; retestear H-02 solo ante cambio Dev 2 y coordinar QA-03 lector real. BI/IA, APK, HTTPS y resto de evidencias se incorporan cuando los responsables las entreguen, sin ampliar alcance. Cronograma: 30-31 diciembre documentacion; 1 enero revision; feature freeze 3 enero 20:00; meta personal 4 enero 18:00, cierre oficial 6 enero 11:30 antes de defensa 13:30.


## Reanudacion de la tarde - 2026-12-30 15:56:09 -0500

Checkpoint publicado 924c168 confirmado al retomar. C4 contexto, contenedores, componentes y despliegue local/objetivo actualizados con cuatro PNG. No se cambia el candidato ni se tocan datos, servicios o ramas ajenas. Siguiente bloque: consolidacion de defensa, manuales y evidencias contra DOC-04; retests solo cuando exista actualizacion o coordinacion. Mantener fecha interna 4 de enero y alcance universitario.
