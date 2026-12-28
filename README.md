# KAKAO NEXUS — Sistema de Información Gerencial Inteligente

[![UTMACH](https://img.shields.io/badge/UTMACH-SIG%202026--D2-2C1A11?style=for-the-badge)](https://www.utmachala.edu.ec)
[![Node.js](https://img.shields.io/badge/Node.js-24%20LTS%20%7C%20NestJS%2011-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com)
[![Next.js](https://img.shields.io/badge/Next.js-16.x%20%7C%20React%2019.2-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![Expo](https://img.shields.io/badge/Expo-SDK%2057%20%7C%20React%20Native-1B6B5A?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL%2018-TimescaleDB-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![EMQX](https://img.shields.io/badge/EMQX%205.8%20LTS-MQTT%205.0-C58B2B?style=for-the-badge&logo=mqtt&logoColor=white)](https://www.emqx.io)

> **Proyecto Final — Sistemas de Información Gerencial (EVEA-UTMACH)**  
> **Organización simulada:** *Aurea Kakao S.A.* (Machala • Guayaquil • Quito)  
> **Plazo de entrega:** miércoles 6 de enero de 2027, 13:30  
> **Equipo:** 5 integrantes organizados en 3 sub-equipos (monorepo modular)

---

## ¿De qué trata KAKAO NEXUS?

**KAKAO NEXUS** es un **Sistema de Información Gerencial (SIG) empresarial** diseñado para **Aurea Kakao S.A.**, una empresa ecuatoriana multi-sede dedicada al acopio de **cacao fino de aroma**, almacenamiento en bóvedas climatizadas, chocolatería premium y distribución omnicanal (B2B exportación/hoteles y B2C web/móvil).

Elegimos este dominio porque conecta directamente con la realidad productiva de **Machala y El Oro**, justifica de forma natural el monitoreo **IoT climático** (sobre **22 °C** o **65% HR** el cacao pierde manteca o desarrolla hongos) y permite usar un **lector de huella dactilar físico real** como nodo biométrico para proteger bóvedas y firmar aprobaciones críticas.

| Sede | Rol Operativo | Bóvedas y Dispositivos IoT | Canales |
|---|---|---|---|
| `SEDE-MCH` | **Machala (Matriz)** — Acopio, fermentación controlada y centro de mando | Bóveda A/B, terminal biométrico físico **`bio-01`**, `env-01`, `door-01` | B2B Exportación, compras a fincas, Centro Gerencial Web |
| `SEDE-GYE` | **Guayaquil** — Planta de transformación, chocolatería y hub portuario | Bóveda Producto Terminado, Tolva Cacao Tostado, `env-02`, `stock-01` | E-commerce Web, B2B supermercados, App Móvil |
| `SEDE-UIO` | **Quito** — Centro de distribución Sierra y boutique insignia | Bodega Boutique Climatizada, `env-03`, `door-02` | POS, clientes CRM corporativos, App Móvil |

---

## Problemas que Resuelve (AS-IS → TO-BE)

- **Datos fragmentados → CRM 360° unificado** con segmentación, oportunidades y alertas comerciales.
- **Sobreventa y descuadres de stock → ERP transaccional por lote** con kardex inmutable y bloqueo pesimista (`FOR UPDATE`).
- **Control climático en papel → Telemetría MQTT 5.0 en tiempo real** que pone lotes en `CUARENTENA_CALIDAD` automáticamente ante excursiones térmicas.
- **Aprobaciones informales → Workflow formal con Segregación de Funciones (SoD)** y **firma biométrica física real** (huella dactilar).
- **Cero anticipación → BI en Metabase (drill-down), pronóstico ML (MAE/RMSE/MAPE) y Asistente IA verificado con RBAC.**

---

## Funcionalidades del Sistema (12 Módulos)

1. **Identidad, Sedes, Roles y SoD:** OIDC/OAuth 2.0 + JWT, 6 roles (`SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`, `VENDEDOR_CRM`, `AUDITOR`), aislamiento estricto por sede y segregación de funciones.
2. **CRM 360°:** Clientes B2B/B2C, prospectos, pipeline de oportunidades, historial consolidado, segmentación y alertas.
3. **ERP Multi-Sede:** Productos, lotes con QR, compras, ventas idempotentes (`Idempotency-Key`), inventario con `qty_on_hand >= 0`, kardex, costos y facturación simulada.
4. **SCM (Cadena de Suministro):** Proveedores, órdenes de compra (OC), recepción física con foto de evidencia, reposición automática vinculada a IoT y seguimiento OTIF.
5. **Workflow de Aprobaciones Críticas:** Doble canal (web/móvil y **firma biométrica física en `bio-01`**) para OC > USD 2,000, ajustes de merma y liberación de cuarentena (`creador ≠ aprobador`).
6. **Centro Gerencial Web + Digital Twin 2D:** 10 KPIs en vivo (incluye 2 IoT), ≥ 3 gráficos con drill-down y mapa interactivo de bóvedas por WebSocket/SSE.
7. **BI, Analítica Descriptiva/Diagnóstica y Predictiva:** Pipeline ETL/ELT hacia esquema estrella `analytics.*`, dashboard **Metabase** y modelo de pronóstico de demanda evaluado con **MAE, RMSE y MAPE**.
8. **Asistente Gerencial con IA:** Capa intercambiable (`AiProvider`: Gemini / OpenAI / Ollama) con **Tool-Calling verificado** (cero cifras inventadas), RBAC por sede/rol, logging de costos y mitigación de los 6 riesgos obligatorios.
9. **Gestión Documental y Evidencias:** Carga de fotos, guías y certificados con validación MIME y hash **SHA-256**.
10. **Auditoría Inmutable:** Registro *append-only* de operaciones sensibles, accesos biométricos, aprobaciones, consultas IA y denegaciones `403` con `trace_id`.
11. **Aplicación Móvil (React Native + Expo SDK 57):** Misma API REST/WS con *Modo Operador* (escáner QR, recepción SCM con cámara) y *Modo Gerente* (KPIs, alertas live, aprobaciones y chat IA).
12. **Subsistema IoT y Automatización (MQTT 5.0 + EMQX 5.8):** 3 tipos de nodos (`bio-01` físico real, clima `env-01..03`, puerta/tolva `door/stock`), ACL por tópico, QoS 0/1/2 justificado, ingesta desacoplada a **TimescaleDB** y **4 reglas dinámicas** editables en BD.

---

## Diferenciadores ("Ir un Poco Más Allá")

- **Biometría Física Dual (`bio-01`):** El lector de huella real controla acceso a bóveda (alerta crítica + bloqueo tras 3 intentos fallidos) **y** firma electrónicamente aprobaciones críticas en vivo — sin transmitir ni almacenar imágenes crudas (solo `employee_code` + `template_hash` SHA-256).
- **Digital Twin 2D de Bóvedas:** Estado semáforo en tiempo real por sede (normal / advertencia / cuarentena o alerta biométrica).
- **Certificado QR de Trazabilidad Finca-a-Barra:** Escaneable desde la app móvil para ver origen, historial térmico certificado y firmas.
- **App Móvil Dual Ejecutable:** *Development build* con cámara nativa, `SecureStore` y biometría local.
- **Panel *Chaos & Defense Simulator* + Reglas Dinámicas:** Demuestra en segundos concurrencia de inventario, idempotencia, desconexión IoT, mensajes duplicados, degradación controlada y responde en < 60 s a cambios inesperados durante la defensa.

---

## Arquitectura Lógica Dual

```mermaid
flowchart TD
    subgraph CANALES["Canales Empresariales"]
        WEB["Web Next.js 16 + React 19.2"]
        MOB["App Móvil Expo SDK 57"]
    end

    subgraph CORE["Equipo 1 — Core Transaccional"]
        GW["API Gateway / BFF (HTTPS + CORS + Rate Limit)"]
        API["NestJS 11 Modular (Auth/RBAC, CRM, ERP, SCM, Workflow, Audit)"]
        PG[("PostgreSQL 18 + TimescaleDB")]
        RD[("Redis (Caché, Idempotency, Dedup)")]
        MQ[["RabbitMQ (Outbox + Eventos)"]]
    end

    subgraph IOT["Equipo 2 — IoT, Biometría e Inteligencia"]
        BIO["Huella Física Real (bio-01)"]
        SENS["Sensores Clima / Puerta / Tolva"]
        EMQX["EMQX 5.8 LTS (MQTT 5.0 / ACL / TLS)"]
        ING["iot-ingestion-svc + 4 Reglas Dinámicas"]
        BI["ETL/ELT → Metabase BI + ML Predictivo"]
        AI["Asistente IA (AiProvider + Tool-Calling RBAC)"]
        OTEL["OpenTelemetry + Grafana / Loki / Tempo"]
    end

    WEB & MOB --> GW --> API
    API --> PG
    API --> RD
    API --> MQ

    BIO & SENS -->|"MQTTS QoS 0/1/2"| EMQX --> ING
    ING --> PG
    ING --> MQ
    ING -->|"WebSocket / SSE"| WEB & MOB
    MQ -->|"Cuarentena / Orden / Firma"| API

    PG --> BI
    AI -->|"REST autorizado (JWT)"| API
    API & ING & AI -.-> OTEL
```

---

## Stack Tecnológico

| Capa | Tecnología / Versión |
|---|---|
| Frontend Web | React 19.2 + Next.js 16.x + TypeScript (App Router, SSR, WS/SSE) |
| Aplicación Móvil | React Native + Expo SDK 57 + TypeScript + Expo Router (*development build*) |
| Backend API | Node.js 24 LTS + NestJS 11 + TypeScript (REST `/api/v1`, OpenAPI 3.1) |
| Persistencia / ORM | PostgreSQL 18.x + TimescaleDB + Prisma (+ SQL nativo para locks/analítica) |
| Caché y Mensajería | Redis 7.x + RabbitMQ (Transactional Outbox + DLQ) |
| IoT / Tiempo Real | MQTT 5.0 + EMQX 5.8 LTS (MQTTS, ACL, LWT, QoS 0/1/2) + WebSocket/SSE |
| BI / Analítica / IA | ETL/ELT SQL + Metabase OSS + Python ML (MAE/RMSE/MAPE) + `AiProvider` |
| Infra y Observabilidad | Docker Compose, GitHub Actions, OpenTelemetry + Grafana/Prometheus/Loki/Tempo |
| Seguridad y Cloud | OIDC/OAuth 2.0, RBAC, HTTPS (Caddy/Nginx + TLS), VPS Linux (*sin K8s justificado*) |

---

## Organización del Equipo (5 Personas) y Estructura del Repositorio

Para equilibrar carga en **9 días**, el equipo de 5 integrantes se divide en **2 + 2 + 1** con contratos congelados y acuerdos de insumos:

| Sub-Equipo | Integrantes | Carpeta Principal | Guía Oficial (PDF) |
|---|---|---|---|
| **Equipo 1 — Core Software** | 2 personas (Dev 1 Backend/BD + Dev 2 Web/Móvil) | [`team-core/`](./team-core) | [DOC-02 (PDF)](./team-docs-qa/planning/02_Guia_Equipo_Core_Backend_Frontend_Movil.pdf) |
| **Equipo 2 — Automatización, IoT, BI/IA & DevOps** | 2 personas (Auto 1 IoT/Bio/EMQX + Auto 2 BI/IA/Ops) | [`team-automation/`](./team-automation) | [DOC-03 (PDF)](./team-docs-qa/planning/03_Guia_Equipo_Automatizacion_IoT_BI_IA_DevOps.pdf) |
| **Equipo 3 — Arquitectura, Docs, BPMN & QA** | 1 líder (+ insumos obligatorios Eq. 1 y Eq. 2) | [`team-docs-qa/`](./team-docs-qa) | [DOC-04 (PDF)](./team-docs-qa/planning/04_Guia_Equipo_Documentacion_Arquitectura_BPM_QA.pdf) |
| **Contratos Compartidos** | Transversal (`packages/contracts`) | [`packages/contracts/`](./packages/contracts) | [DOC-01 Plan Maestro (PDF)](./team-docs-qa/planning/01_Plan_Maestro_Proyecto_Kakao_Nexus.pdf) |

```text
KaKao-Nexus/
├── .github/                  # CODEOWNERS, PR template y CI/CD (GitHub Actions)
├── packages/contracts/       # Fuente única de verdad (OpenAPI, MQTT schemas, eventos)
├── team-core/                # [Eq. 1] backend/ (NestJS 11), web/ (Next.js 16), mobile/ (Expo 57)
├── team-automation/          # [Eq. 2] emqx/, iot-biometric-device/, iot-simulators/,
│                             #         iot-ingestion-svc/, bi-analytics/, ai-assistant-svc/, ops/
├── team-docs-qa/             # [Eq. 3] planning/ (PDFs), architecture/adr/, bpmn/,
│                             #         data-model/, reports/, manuals/, qa/
├── .env.example              # Plantilla de variables de entorno (cero secretos reales)
└── .gitignore
```

---

## Flujo de Trabajo Git

- **Ramas protegidas:** `main` (versión lista para defensa/producción) y `develop` (integración diaria).
- **Convención de ramas:** `feat/core-*`, `feat/web-*`, `feat/mobile-*`, `feat/iot-*`, `feat/bi-*`, `feat/ai-*`, `docs/*`, `test/*`, `fix/*`.
- **Conventional Commits:** `feat(erp): ...`, `fix(iot): ...`, `docs(bpmn): ...`, `test(k6): ...`, `chore(ci): ...`.
- **Reglas de PR:** CI en verde (estructura + escaneo de secretos Gitleaks), revisión según `CODEOWNERS` y actualización de `packages/contracts/` cuando cambie una API o tópico MQTT.

---

## Cronograma Resumido (28 Dic 2026 – 6 Ene 2027)

| Días | Hito Principal |
|---|---|
| **Día 1–2 (28–29 Dic)** | Estructura repo, Docker base, **contratos API/MQTT congelados**, prueba de huella física `bio-01`, BPMN AS-IS y C4 Contexto/Contenedores. |
| **Día 3–4 (30–31 Dic)** | ERP/SCM/CRM/Workflow + concurrencia/idempotencia/Outbox, ingesta IoT + TimescaleDB + 4 reglas dinámicas, Digital Twin 2D, Metabase BI y BPMN TO-BE. |
| **Día 5–6 (1–2 Ene)** | Chaos Simulator, modelo predictivo (MAE/RMSE/MAPE), Asistente IA RBAC, Expo *dev build* móvil, OpenTelemetry/Grafana, Playwright E2E y pruebas MQTT. |
| **Día 7 (3 Ene)** | Despliegue Cloud HTTPS, escaneo de secretos/dependencias, prueba de carga **k6**, backup/restore y **Feature Freeze (20:00)**. |
| **Día 8–9 (4–6 Ene)** | Solo bugfixes críticos, manuales finales, ensayo general cronometrado con huella real y **entrega en EVEA antes de las 11:30** (cierre: 13:30). |

---

> Consulta los 4 documentos completos en [`team-docs-qa/planning/`](./team-docs-qa/planning) antes de iniciar tus tareas del Día 1.
