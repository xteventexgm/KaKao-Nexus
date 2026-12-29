# Playwright E2E — tres flujos obligatorios

Preparado para baseline d2111b42; sintaxis comprobable con Node, sin ejecución integrada. Instalar en esta subcarpeta cuando haya acceso a npm; conservar package-lock generado tras revisión. No instalar en carpetas de compañeros.

```powershell
npm install
npx playwright install chromium
npm run list
```

Antes de ejecutar, acordar entorno y fixtures separados, sin producción ni datos personales. Definir variables en sesión privada (no subirlas); usar QA_DEMO_CONFIRMED=YES exclusivamente con autorización.

| Variables | Valor esperado |
|---|---|
| QA_WEB_URL, QA_API_URL | URLs QA confiables, API termina /api/v1 |
| QA_SELLER_EMAIL, QA_SELLER_PASSWORD | Usuario demo VENDEDOR_CRM o GERENTE_SEDE, ámbito sede |
| QA_MANAGER_EMAIL, QA_MANAGER_PASSWORD | Gerente demo registrado para firma; distinto del creador |
| QA_SALE_QR, QA_SALE_WAREHOUSE, QA_SALE_SITE, QA_SALE_CUSTOMER | Lote demo disponible, stock >=1; bodega, sede, cliente |
| QA_CLIMATE_QR, QA_CLIMATE_WAREHOUSE, QA_CLIMATE_SITE, QA_CLIMATE_CUSTOMER | Lote diferente, disponible, stock >=1; sensor asociado |
| QA_BIO_APPROVAL_CODE | Solicitud crítica demo pendiente >2000; creador distinto |

```powershell
# Solo después de confirmar fixtures y coordinar Auto 1
npm test -- --grep QA-01
npm test -- --grep QA-02
npm test -- --grep QA-03
```

QA-01 emite venta en UI y revisa 201, saldo y movimiento. QA-02 espera acción de Auto 1 (publicar excursión real MQTT) y comprueba estado UI/API, intento de venta 409 y stock igual. QA-03 espera firma física de Auto 1, verifica caso específico pendiente→aprobada, método y decider, UI. No simula huella ni emite evento interno artificial. Completar alerta/sugerencia SCM, evento MQTT y audit log mediante evidencia coordinada (no quedan automatizados en esta primera suite); inspeccionar trace_id, hora y origen físico. Las pruebas son de integración híbrida: disparadores externos manuales, aserciones automatizadas.

No ejecutar en paralelo; no repetir automáticamente mutaciones. Cada ejecución usa fixtures nuevos o restaurados por dueño. El reporte JSON local puede contener información sensible en fallos; revisar/redactar antes de subir a evidence. Trazas, capturas y videos automáticos deshabilitados para evitar credenciales; capturar únicamente pantallas autorizadas tras login. Verificar selectores y contratos contra versión de integración; no adjudicar PASS a prueba no ejecutada.
