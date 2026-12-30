# C4 — Nivel 1: Contexto del sistema

**Versión:** 0.2 — contexto y estado del candidato c6f2361, 30/12/2026.
**Sistema:** KAKAO NEXUS de Aurea Kakao S.A. (empresa simulada, Machala/Guayaquil/Quito).
**Fuentes:** DOC-01 §§1, 4; DOC-04 §1; Proyecto de Molina §§4–7; main `c6f2361`; evidencias QA-01/02/09.

```mermaid
flowchart LR
  G["Gerencia general y de sede<br/>Persona: decide y aprueba"]
  O["Operador de bodega<br/>Persona: recepción, QR y acceso"]
  V["Vendedor CRM<br/>Persona: gestiona clientes y ventas"]
  A["Administrador y auditor<br/>Persona: gobierna y revisa"]
  S["KAKAO NEXUS<br/>Sistema SIG: integra operación, IoT, BI e IA"]
  I["Dispositivos de campo<br/>Sistema externo: sensores de clima, puerta y tolva"]
  B["Terminal bio-01<br/>Sistema externo: control físico y firma biométrica"]
  L["Proveedor de IA<br/>Sistema externo: proveedor intercambiable"]
  G -->|"Web/móvil: KPI, alertas y aprobaciones"| S
  O -->|"Móvil/web: recepción y trazabilidad"| S
  V -->|"Web: CRM y ERP"| S
  A -->|"Web: reglas, identidad y auditoría"| S
  I -->|"MQTT 5: clima simulado verificado"| S
  B -.->|"MQTT 5: firma/acceso físico pendiente"| S
  S -.->|"Consulta controlada; sin datos crudos de huella"| L
```

## Límites y responsabilidades
- La plataforma central integra CRM, ERP, SCM, workflow, gestión documental, auditoría, BI e IA.
- Las tres sedes son ámbito de operación y acceso (no tres aplicaciones independientes).
- El lector de campo y los sensores están fuera del límite software; las capacidades físicas requieren validación posterior.
- El proveedor IA se representa fuera del SIG; la opción local o remota concreta queda pendiente.
- Usuarios, permisos por rol y sede, eventos IoT y servicios gerenciales deberán demostrar trazabilidad en pruebas.

## Validación
El entorno local demostró roles gerenciales, venta Web, eventos de clima simulados y cuarentena. No certifica el móvil, el lector físico, puerta/tolva físicos, IA, BI ni Cloud. [Pruebas](../reports/informe-pruebas.md).
