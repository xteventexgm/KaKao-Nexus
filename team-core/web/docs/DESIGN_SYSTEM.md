# Sistema de Diseño — KAKAO NEXUS (`Aurea Kakao S.A.`)

> **Concepto:** Atelier Cacao & Telemetría Industrial  
> **Sedes:** Machala (Matriz) • Guayaquil (Planta y Hub Portuario) • Quito (Distribución Sierra)  
> **Objetivo:** Fusionar el carácter editorial del cacao fino de aroma de El Oro con la precisión sobria de un centro de mando de telemetría industrial, evitando cualquier estética genérica de plantilla SaaS.

---

## 1. Paleta Semántica Dual (Sin Flicker de Hidratación)

El tema se aplica mediante el atributo `data-theme="dark" | "light"` en `<html>` antes de la hidratación de React (script inline en `src/app/layout.tsx`, almacenamiento en `localStorage` bajo `kakao-theme`). **Oscuro (`Cacao Vault`) es el tema predeterminado.**

### Modo Oscuro — Cacao Vault (Default Centro de Mando)
| Token CSS | Valor | Uso |
|---|---|---|
| `--surface-vault` | `#120D0A` | Lienzo principal (cacao tostado profundo) |
| `--surface-panel` | `#1B1410` | Superficies estructurales, tablas y paneles principales |
| `--surface-elevated` | `#241B15` | Modales, drawers, popovers, barras flotantes |
| `--surface-inset` | `#0E0A07` | Inputs, consola telemétrica, bloques JSON y código |
| `--border-hairline` | `#2E221B` | Divisores estructurales de 1px |
| `--border-strong` | `#46352B` | Estados focus/active y encabezados tabulares |
| `--ink-parchment` | `#F4EDE2` | Texto primario (contraste WCAG AAA sobre `#120D0A` y `#1B1410`) |
| `--ink-ash` | `#A69584` | Texto secundario y metadatos (contraste ≥ 5.2:1 sobre `#1B1410`) |
| `--ink-muted` | `#807062` | Etiquetas terciarias no críticas |

### Modo Claro — Pergamino de Auditorio (Proyección / Impresión)
| Token CSS | Valor | Uso |
|---|---|---|
| `--surface-vault` | `#F6F1E9` | Lienzo principal pergamino cálido |
| `--surface-panel` | `#FFFFFF` | Paneles estructurales limpios |
| `--surface-elevated` | `#EFE7DA` | Modales, cabeceras de tabla y drawers |
| `--surface-inset` | `#FBF8F3` | Inputs y bloques técnicos |
| `--border-hairline` | `#E2D6C5` | Divisores estructurales |
| `--border-strong` | `#C8B7A0` | Contornos activos y acentos estructurales |
| `--ink-parchment` | `#1F1611` | Texto primario |
| `--ink-ash` | `#6B5B4E` | Texto secundario (contraste ≥ 5.4:1 sobre `#FFFFFF`) |
| `--ink-muted` | `#8A796B` | Metadatos auxiliares |

### Acentos Funcionales (Uso Disciplinado)
| Token CSS | Oscuro | Claro | Significado Semántico |
|---|---|---|---|
| `--accent-aurea` | `#C99438` | `#A87620` | Oro Aurea — acción primaria, sello verificado, foco activo |
| `--accent-aurea-soft` | `rgba(201,148,56,0.14)` | `rgba(168,118,32,0.12)` | Fondos suaves de selección y estado activo |
| `--status-optimal` | `#3CD099` | `#1E7F5C` | Verde Clorofila El Oro — clima 16–22 °C / 50–65% HR, stock disponible, WS en vivo |
| `--status-warning` | `#E89E36` | `#B56D0B` | Ámbar Fermentación — advertencia, aprobación pendiente, degradación controlada |
| `--status-critical` | `#E35A5A` | `#B42A2A` | Carmesí Cuarentena — excursión térmica, bloqueo biométrico, rechazo `403`/`409` |

---

## 2. Tipografía (`next/font/google`, cero FOUT)

| Rol | Familia | Variables CSS | Reglas de Uso |
|---|---|---|---|
| Display / Editorial | **Fraunces** | `--font-display` | Títulos principales de vista, portada `/login`, certificado finca-a-barra y diapositivas de defensa. Sin resaltar palabras sueltas en cursiva o color. |
| Interfaz / Datos | **Plus Jakarta Sans** | `--font-sans` | Navegación, botones, tablas, formularios, texto corrido (máx. 75–80 caracteres por línea). |
| Telemetría / Códigos | **JetBrains Mono** | `--font-mono` | Exclusivamente cifras en vivo (`20.4 °C`, `58.1% HR`), códigos (`SEDE-MCH`, `QR-DEMO-CONC-001`, `APR-2027-0042`), `trace_id` y hashes `SHA-256`. Siempre con `font-variant-numeric: tabular-nums`. |

---

## 3. Reglas Anti-Plantilla (Prohibiciones Explícitas)

1. **Sin kit SaaS genérico:** prohibido apilar tarjetas blancas redondeadas idénticas con sombra gris suave y botones azul/morado por defecto. Usamos superficies planas delimitadas por líneas *hairline* de 1px y jerarquía espacial.
2. **Sin ruido tipográfico decorativo:** prohibido colocar etiquetas `ALL-CAPS` con tracking exagerado encima de cada título, concatenar metadatos con puntos medios (`A · B · C`), añadir `→` en todos los botones o colorear una única palabra dentro de cada titular.
3. **Sin motion ornamental repetitivo:** prohibido aplicar `fade-and-slide-up` genérico en cada bloque. El movimiento responde a acciones del usuario o a eventos telemétricos reales (`approval.updated`, `alert.triggered`, cambio de pestaña, apertura de drawer/modal), centralizado en `src/lib/motion-tokens.ts` y respetando `prefers-reduced-motion`.
4. **Layout y Alineación:** alineación izquierda por defecto para lectura ejecutiva y tablas; cifras numéricas alineadas a la derecha (`tabular-nums`) para comparación vertical inmediata; asimetría editorial en `/login`, `/batches/[code]` y `/presentation`.

---

## 4. Micro-UX y Copywriting (Español Profesional Ecuatoriano)

- **Voz activa y específica:** `"Aprobar con huella"`, `"Emitir venta"`, `"Confirmar recepción"`, `"Liberar despacho"`, `"Reenviar con misma key"`, `"Guardar umbral"`. Nunca `"Enviar"` ni `"Submit"`.
- **Consistencia verbal:** la acción que dice `"Emitir venta"` produce un toast `"Venta emitida"` con número de orden y estado de idempotencia.
- **Errores accionables y sin disculpas genéricas:** explican qué ocurrió, la causa técnica/RBAC exacta y qué hacer a continuación, incluyendo botón para copiar `trace_id`.
- **Estados vacíos orientados a la acción:** nunca cajas vacías; explican por qué no hay datos (ej. `iot.telemetry_climate` pendiente de ingesta) y ofrecen la acción o herramienta diagnóstica correspondiente.

---

## 5. Tokens de Motion (`src/lib/motion-tokens.ts`)

| Categoría | Valores | Uso |
|---|---|---|
| `duration.fast` | `0.16` s | Cambios de pestaña, badges, hover táctil |
| `duration.normal` | `0.26` s | Transiciones de página (`mode="wait"`), drawers |
| `duration.slow` | `0.42` s | Revelado de diapositivas y confirmación biométrica |
| `stagger` | `0.06`–`0.08` s | Listas cortas de KPIs o eventos (nunca > 0.10 s) |
| `springs.snappy` | `stiffness: 420, damping: 32, mass: 0.8` | Respuesta de botones, toasts, switches |
| `springs.gentle` | `stiffness: 240, damping: 28, mass: 1` | Modales, drawers, transición 2D/3D |

---

## 6. Revisión Crítica Pre-Código

Se revisó esta dirección contra prompts genéricos de dashboards:
- *Cambio aplicado 1:* se reemplazaron las sombras elevadas por profundidad tonal (`#120D0A` → `#1B1410` → `#241B15`) y bordes hairline cálidos `#2E221B`, inspirado en cámaras de maduración de cacao y consolas de control industrial.
- *Cambio aplicado 2:* se eliminó cualquier etiqueta `ALL-CAPS` repetitiva encima de cada cabecera y se reservó `Fraunces` exclusivamente para encabezados de alto nivel (vista, portada, certificado y slides), evitando el aspecto de plantilla editorial genérica.
- *Cambio aplicado 3:* se integraron los acentos semánticos del dominio cacao/El Oro (Oro Aurea `#C99438`, Clorofila El Oro `#3CD099`, Ámbar Fermentación `#E89E36`, Carmesí Cuarentena `#E35A5A`) con contraste AA/AAA validado en ambos modos.
