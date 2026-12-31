# Auditoría — Gobernanza, Líder del Proyecto y CI/CD

> **Responsable:** Líder Técnico / Propietario del Repositorio  
> **Ámbito:** `.github/`, estrategia de ramas, `docker-compose*.yml` raíz y decisiones transversales  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`)  
> **Estado general:** **~65 %** 🟡

---

## 1. Fortalezas Comprobadas

- Flujo ordenado por **Pull Requests** (`PR #1` a `#12` integrados en `main` con aislamiento estricto por carpetas y sin mezclar código ajeno).
- Workflow CI base (`.github/workflows/ci.yml`) ejecutándose en verde: `Verify Monorepo Structure`, bloqueo de `.env` reales y `Secret Scan (Gitleaks)`.
- Cero archivos `.env` reales ni secretos rastreados en el historial verificado por Gitleaks y GitGuardian.

---

## 2. Hallazgos Críticos de Gobernanza y CI/CD

| ID | Prioridad | Archivo / Recurso | Hallazgo | Acción Requerida |
|---|:---:|---|---|---|
| **GOV-01** | **P0** | `.github/CODEOWNERS` | **Placeholder único:** todas las rutas (`/packages/contracts/`, `/team-core/*`, `/team-automation/`, `/team-docs-qa/`) apuntan únicamente a `@xteventexgm`, pese a que el Entregable #1 exige gobernanza colaborativa real del equipo de 5 integrantes. | Asignar los handles reales de GitHub de los 5 integrantes (p. ej. `@xteventexgm`, `@Heberon18`, `@RoGamezzz`, etc.) en cada subcarpeta. |
| **GOV-02** | **P1** | Rama `origin/develop` (`83f2b6f`) | **`origin/develop` está 67 commits atrás de `main`**, ya que todos los PRs (`#1–#12`) entraron directo a `main`. Esto contradice lo documentado en `README.md` y genera confusión en clones nuevos. | Tomar una decisión inmediata: (a) hacer fast-forward de `develop` a `main` y usarla realmente, o (b) retirar `develop` y actualizar `README.md` documentando flujo trunk-based sobre `main`. |
| **GOV-03** | **P1** | `.github/workflows/ci.yml` | El CI actual **solo verifica estructura, `.env` y Gitleaks**; no compila ni ejecuta pruebas automáticas de ningún servicio (en contraste con la expectativa de CI/CD de DOC-01 y DOC-02). | Ampliar `.github/workflows/ci.yml` con jobs de validación continua (al menos en PRs a `main`): `contracts build`, `backend build + test`, `web typecheck + lint + test`, `mobile typecheck + test`, `iot tests` y `bi-analytics pytest`. |
| **GOV-04** | **P1** | Decisiones abiertas transversales | 6 decisiones bloquean cierres de otros equipos (ver detalle en [MATRIZ_DEPENDENCIAS_Y_DECISIONES.md](../MATRIZ_DEPENDENCIAS_Y_DECISIONES.md) §3). | Firmar y comunicar antes del **2 Ene 2027**: `H-05` (`REQUIRE_RECEPTION_DOCUMENT`), `catalogo-kpi.md`, servidor/URL **Cloud HTTPS**, excepción `zod@3.24.2`, política FCM móvil y rama `develop`. |
| **GOV-05** | **P2** | Ramas ya integradas y release tag | Varias ramas antiguas (`feat/core-foundation`, `feat/core-complete`, `feat/core-frontend-proposals`, etc.) ya fueron integradas y siguen publicadas sin depurar. No existe tag de release aún. | Tras el Feature Freeze (**3 Ene 20:00**), depurar ramas obsoletas (conservando el historial en `main`), crear release/tag **`v1.0.0-rc1`** para el ensayo y **`v1.0.0`** para la entrega final (6 Ene). |

---

## 3. Checklist de Cierre de Gobernanza (Previo a EVEA — 6 Ene 2027, 11:30)

- [ ] `.github/CODEOWNERS` actualizado con los 5 integrantes reales.
- [ ] Estrategia de ramas (`main` vs `develop`) resuelta y reflejada en `README.md`.
- [ ] `.github/workflows/ci.yml` ampliado con build/tests reales en verde (o documentado alcance y evidencia local si algún runner consume cuota).
- [ ] Decisiones `H-05`, `catalogo-kpi.md`, `zod@3.24.2`, FCM móvil y URL HTTPS confirmadas por escrito.
- [ ] **Feature Freeze** declarado el **Domingo 3 Ene 2027, 20:00** y solo bugfixes críticos permitidos desde entonces.
- [ ] **Ensayo general de 20 min** completado (**4 Ene**) y entrega final **15/15** verificada antes del **6 Ene, 11:30** con tag **`v1.0.0`**.
