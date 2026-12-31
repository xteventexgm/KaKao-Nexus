# Auditoría Consolidada — Equipo 2: Automatización, IoT, BI/IA & DevOps (`team-automation/`)

> **Corte:** `2026-12-30` (`origin/main` `5e2556e`)  
> **Integrantes:** Auto 1 (IoT, Biometría Física `bio-01`, EMQX & Reglas) • Auto 2 (BI, ML, Asistente IA & Ops/Cloud)

## Resumen de Estado

| Subcomponente | Avance Est. | Semáforo | Documento Detallado |
|---|---:|:---:|---|
| **Auto 1 — IoT, Biometría & EMQX** (`emqx/`, `iot-biometric-device/`, `iot-simulators/`, `iot-ingestion-svc/`) | **~85 %** | 🟡 | [AUDITORIA_IOT_BIOMETRIA_EMQX.md](./AUDITORIA_IOT_BIOMETRIA_EMQX.md) |
| **Auto 2 — Ops / Observabilidad** (`ops/`) | **~85 %** | 🟢/🟡 | [AUDITORIA_BI_IA_OPS.md](./AUDITORIA_BI_IA_OPS.md) |
| **Auto 2 — BI / ML** (`bi-analytics/`) | **~75 %** | 🟡 | [AUDITORIA_BI_IA_OPS.md](./AUDITORIA_BI_IA_OPS.md) |
| **Auto 2 — Asistente IA** (`ai-assistant-svc/`) | **~10 %** | 🔴 | [AUDITORIA_BI_IA_OPS.md](./AUDITORIA_BI_IA_OPS.md) |

> **Alerta crítica del monorepo:** los **dos mayores bloqueantes globales** de todo KAKAO NEXUS viven en `team-automation/`:
> 1. **`ai-assistant-svc/`** (Auto 2): aún **0 % de código implementado** (`:8001` + `QA-08`).
> 2. **`QA-03` físico con SecuGen `bio-01`** (Auto 1): falta la ejecución coordinada y documentada con lector real.
