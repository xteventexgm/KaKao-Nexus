# Arquitectura KAKAO NEXUS

Las imágenes son **vistas resumidas**, no capturas de un despliegue real. Las relaciones detalladas y las decisiones se mantienen en los Markdown editables (Mermaid); los PNG fueron elaborados y revisados visualmente en la copia local.

| Vista | Fuente editable | Exportación |
|---|---|---|
| Contexto | [C4 nivel 1](c4-01-context.md) | [PNG](c4-01-context.png) |
| Contenedores | [C4 nivel 2](c4-02-containers.md) | [PNG](c4-02-containers.png) |
| Componentes | [C4 nivel 3](c4-03-components.md) | [PNG](c4-03-components.png) |
| Despliegue | [LAN/VPN y objetivo cloud](deployment-preliminar.md) | [PNG](deployment-diagram.png) |

La línea ámbar discontinua representa componentes/relaciones objetivo o no verificados. La línea sólida representa relación de diseño o código identificado, no garantiza ejecución conjunta. El diagrama de despliegue final requiere confirmar URL HTTPS, red, firewall, TLS, configuración y servicios reales. Los seis [ADR](adr/) preservan decisiones de arquitectura.

Para regenerar las imágenes se usa Python con PyMuPDF y el script local `exportar-diagramas.py`: `python team-docs-qa/architecture/exportar-diagramas.py` desde raíz. El script incluye posiciones y etiquetas propias; al modificar Mermaid revisar y sincronizar ambos artefactos. No requiere descargar servicios ni acceder a la red.
