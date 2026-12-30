# QA-12 - Escaneo de dependencias y preflight de seguridad

Fecha: 29/12/2026 21:58:43 - 21:59:46 (UTC-05:00). Responsable: Docs/QA. Se ejecutaron auditorias npm de los lockfiles exactos (Git blob verificado), con y sin dependencias de desarrollo. No se ejecuto npm audit fix, no se actualizaron paquetes; los hashes SHA-256 permanecieron identicos. Los conteos npm son paquetes afectados segun el registro de advisories (pueden incluir dependencias transitivas), no incidentes explotados ni CVE unicas. Las conclusiones aplican a estas versiones, no a cualquier correccion posterior.

| Componente / ref | Todos: moderadas/altas/criticas | Produccion (--omit=dev): moderadas/altas/criticas | Exit |
|---|---:|---:|---:|
| Backend 34fbf16 | 49/10/0 (59) | 46/10/0 (56) | 1 |
| Web d2111b4 | 1/3/2 (6) | 0/1/0 (1) | 1 |
| Movil d2111b4 | 5/11/0 (16) | 5/6/0 (11) | 1 |
| QA Playwright c5b4081 | 0/0/0 | 0/0/0 | 0 |

Evidencia: [advisories, paquetes, rangos, sugerencias del registro y SHA-256](../evidence/npm-audit-2026-12-29.json). Las criticas de Web (vitest y tinypool) no aparecen en el informe omit=dev; priorizar revision sin confundirlas con dependencias instaladas en produccion. En los tres componentes Core se detecta zod con severidad alta; backend incluye OpenTelemetry y prisma; movil incluye expo-router. Algunas recomendaciones del registro requieren cambios mayores o downgrades: no aplicarlos automaticamente. Los responsables deben revisar compatibilidad, decidir tratamiento y repetir pruebas/regresion. H-08 abierto.

Preflight Git: [reporte](../evidence/git-security-preflight-2026-12-29.json), cero archivos .env reales rastreados, cero nombres .env reales en historial de referencias locales y cero extensiones de archivos de claves rastreadas. NO equivale a Gitleaks o un escaneo de contenido. Gitleaks y Trivy no disponibles en la sesion; Winget no ejecutable desde el entorno del asistente. Pendiente instalar en terminal normal o recibir salida CI/Ops del SHA candidato.

## Repeticion local
Ejecutar node audit-lockfiles.mjs con Node y npm instalados (QA_NPM_CLI opcional). El lanzador apunta a las copias locales versionadas de backend/web y a la copia Git de movil/QA; cotejar refs y blobs antes de reutilizar. El nombre del reporte es fijo para preservar evidencia: no sobrescribir; modificar fecha y refs para nueva ejecucion. No usar npm audit fix --force en ramas ajenas. El informe de seguridad global no puede declararse aprobado hasta resolver/tratar hallazgos y ejecutar Gitleaks/Trivy.

## Actualizacion - 2026-12-29 22:24:02 -05:00

Kevin instalo Gitleaks 8.30.1 y Trivy 0.77.0, verificacion de versiones independiente OK por ruta del ejecutable. Gitleaks git --log-opts=--all --redact=100, exit 0, cero hallazgos [reporte minimizado](../evidence/gitleaks-local-2026-12-29.json). Solo las referencias disponibles localmente al ejecutar; no cubre secretos fuera de Git ni garantiza ausencia absoluta. Trivy requiere acceso Docker de terminal normal y base de vulnerabilidades disponible; pendiente. H-08 abierto.
