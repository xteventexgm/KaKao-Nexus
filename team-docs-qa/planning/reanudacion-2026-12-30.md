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