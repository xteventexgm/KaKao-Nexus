# Preparación local de Docs/QA — Windows

Corte 29/12/2026. Verificación desde este entorno: Git, Node v24.15.0, npm 11.12.1 y Python disponibles. k6 y Docker no detectados en PATH. No se obtuvo acceso al registro npm (ENOTFOUND) desde el entorno actual; no demuestra que la conexión de PowerShell normal esté afectada. Playwright no instalado; navegador Chromium de Playwright no validado. Radmin VPN y modelador BPMN requieren confirmar instalación local.

## Pasos inmediatos que no requieren backend

Abrir PowerShell normal desde la raíz del repositorio, no desde la carpeta de compañeros:

```powershell
git status --short --branch
node --version
npm --version
python team-docs-qa/qa/validar-documentacion.py
.\team-docs-qa\qa\preflight.ps1
cd team-docs-qa\qa\e2e-playwright
npm install
npx playwright install chromium
npm run list
```

Si la política PowerShell restringe scripts, no modificar la política global: abrir terminal autorizada o ejecutar únicamente las comprobaciones individuales. Si npm falla por resolución DNS, comprobar conexión en terminal normal y comunicar el error; no cambiar DNS, proxy ni firewall por cuenta propia. Revisar el package-lock.json generado antes de subirlo; no publicar node_modules, perfiles Chrome ni resultados no sanitizados.

Para k6 comprobar `k6 version`; si falta, usar el instalador oficial Grafana k6 (o buscar paquete firmado en WinGet con `winget search k6` y verificar editor antes de instalar). Docker Desktop es necesario solo si el equipo solicita que seamos anfitriones/localmente levantemos el stack. Para probar un servidor remoto por VPN no hace falta desplegar una copia de PostgreSQL. Radmin VPN: confirmar con líder los pasos privados de unión; instalar desde fuente oficial si falta. Usar Camunda Modeler o Bizagi para revisar los cuatro BPMN 2.0, no hace falta motor BPMN.

## Cuando el líder proporcione URL de QA

Desde la raíz, con las URL reales autorizadas y sin credenciales incrustadas, ejecutar la comprobación de salud de solo lectura:

```powershell
.\team-docs-qa\qa\preflight.ps1 -CheckDemo -ConfirmDemo -WebUrl "<URL_WEB_DEMO>" -ApiUrl "<URL_API_DEMO>/api/v1"
```

No escribir literalmente los marcadores. Confirmar primero que el ambiente y los roles son demo. El preflight revisa herramienta instalada y HTTP 200 de health, no modifica datos ni lanza suite. Si la ruta readiness cambia en la versión nueva ajustar con Dev 1. Un 200 no demuestra que todos los servicios estén operativos; revisar estado detallado con el responsable.

## Secuencia de ejecución acordada

1. Pruebas de conectividad y login autorizado, verificar APK y fecha/commit de despliegue.
2. Suites E2E una a una, coordinar con Auto 1 los disparadores de hardware.
3. Pruebas de autorización y prompt injection con recursos demo y acta de resultados.
4. Carga k6 solo con stock aislado y restaurable, luego fixture de recepción y auditoría.
5. MQTT, BI, IA, resiliencia, escaneo y restore con dueños técnicos.
6. Registrar evidencia y retest, actualizar matriz de 15 entregables; no marcar PASS sin evidencia.

No instalar ni ejecutar suites contra producción. Consultar [plan QA](plan-pruebas.md), [precondiciones](entorno-pruebas.md) y [registro de evidencias](evidence/README.md).


## Actualización posterior — Playwright listo localmente

Instalación desde PowerShell normal completada y corroborada en el repositorio: Playwright 1.66.1, Chromium 161.0.8219.4, tres casos descubiertos y apertura local del navegador verificada. package-lock.json conservado para npm ci. No actualizar npm solo por el aviso de versión; mantener la instalación funcional para el proyecto. Siguiente herramienta: k6, siguiendo la documentación de Grafana (https://grafana.com/docs/k6/latest/set-up/install-k6/). En PowerShell normal ejecutar winget install k6 --source winget y luego k6 version. Si WinGet ofrece varios candidatos, seleccionar el paquete oficial de Grafana o detenerse y verificar. No ejecutar k6 run hasta contar con permiso, fixture y URL de pruebas.


## Actualización posterior — k6 instalado

WinGet instaló GrafanaLabs.k6 2.4.0 y verificó el hash del instalador. El ejecutable C:\Program Files\k6\k6.exe y la entrada PATH de máquina fueron comprobados. Si una terminal abierta antes de instalar no reconoce k6, cerrar/abrir PowerShell o ejecutar & "C:\Program Files\k6\k6.exe" version. No se necesita reinstalar ni alterar el PATH persistente. La inspección offline del escenario QA-04 fue exitosa; todavía no se ejecutan pruebas sobre el ambiente SIG.
