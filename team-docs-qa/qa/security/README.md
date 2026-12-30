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


## Trivy imagen backend - 2026-12-29 22:39:31 -05:00

Kevin ejecuto Trivy 0.77.0 en PowerShell normal, base de advisories actualizada 29/12/2026, imagen kakao-qa-159c724-backend:latest, ID sha256:f47f595415ba2f73dcd3971175d058b956dcc1fa9c2b19cf16eb9d9703caa331 (Core 159c724). Reporte original fuera de Git, SHA-256 0F59F327ADE2D2F75EECD4DB42AB798A0278405CA3AF42673CB468DD503F50A1. [Evidencia minimizada](../evidence/trivy-backend-159c724-minimized.json), conserva todos los registros sin metadatos de contenedor/entorno. Conteos por combinacion paquete/advisory, no CVE unicos ni explotaciones:

| Alcance | Criticas | Altas | Medias | Bajas | Desconocidas | Total |
|---|---:|---:|---:|---:|---:|---:|
| Debian 12.15 | 1 | 90 | 173 | 178 | 12 | 454 |
| Node.js | 0 | 29 | 26 | 3 | 0 | 58 |
| Total | 1 | 119 | 199 | 181 | 12 | 512 |

Debian: 91 registros critico/alto, 31 IDs distintos, sin FixedVersion en el reporte. Critico CVE-2023-45853, zlib1g 1:1.2.13.dfsg-1+deb12u1, estado will_not_fix. Revisar aplicabilidad real, alcance del paquete y base soportada; no asumir explotabilidad ni aplicar actualizaciones incompatibles a ciegas.
Node: 29 altas, 27 IDs distintos; 6 registros en dependencias de aplicacion (4 OpenTelemetry, deepmerge-ts, effect); 23 en npm global de imagen (22 tar, 1 promzard). Hay FixedVersion en 28 de 29 registros altos Node segun la base, sin garantia de compatibilidad. La etapa runner copia node_modules completos de backend-builder; Core/Ops deben evaluar dependencia de herramientas de migracion/seed antes de podar paquetes, actualizar base y npm si procede, fijar versiones compatibles con OTLP y verificar build, migraciones, seed, pruebas y nuevo escaneo. H-08 ABIERTO. QA-12 ejecutado parcialmente (npm audit, Gitleaks y Trivy backend); falta tratamiento, reescaneo y otras imagenes de la integracion.


## Retest de seguridad H-08 — 2026-12-30 11:18:42 -05:00

Trivy 0.77.0, imagen integrada c6f2361 (Alpine 3.25.1): 16 registros frente a 512 (reduccion 96,88%), 0 criticos, 3 altos (un mismo CVE en tres paquetes BusyBox, versiones corregidas disponibles segun escaner), 10 medios, 3 bajos. Node: cuatro registros medios y cero altos/criticos. Se verifica mitigacion significativa; no es certificacion de seguridad ni ausencia de vulnerabilidades. H-08 backend: retest de mitigacion conforme, riesgo residual para revision del lider; no bloqueante por si solo para demo local, pendiente decision de equipo. H-08 Web/Movil permanece pendiente. Avisos Trivy sobre lista EOL y severidad de proveedores, sin interpretar como fin de soporte. [Evidencia minimizada](../evidence/trivy-backend-c6f2361-minimized.json). No modificar imagen o dependencias desde QA; actualizacion compatible de paquetes como propuesta, no requisito adicional.
