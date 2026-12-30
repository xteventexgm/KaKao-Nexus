# Despliegue preliminar — entorno de pruebas y objetivo final

**Corte:** 29/12/2026. **Estado:** diseño, no despliegue confirmado. Se separan dos escenarios: pruebas por LAN/VPN acordadas por el líder y despliegue final requerido por la guía del ingeniero.

## A. Ambiente de integración acordado (Radmin VPN)

```mermaid
flowchart LR
  QA["PC QA Windows<br/>VS Code / navegador / k6"]
  TEL["Teléfono Android<br/>APK de prueba"]
  VPN["Radmin VPN<br/>Red privada de pruebas"]
  HOST["PC anfitrión de pruebas<br/>IP LAN/VPN por confirmar"]
  QA --> VPN --> HOST
  TEL -.->|"Ruta alcanzable por el teléfono por confirmar"| HOST
  subgraph H["Servicios previstos en PC anfitrión"]
    WEB["Next.js :3000"]
    API["NestJS :4000"]
    OPS["PostgreSQL / Redis / RabbitMQ"]
    IOT["EMQX + ingesta: pendientes integración"]
    BI["Metabase / OTel / Grafana: según perfiles"]
    IA["Servicio IA: pendiente"]
    WEB --> API --> OPS
    IOT -.-> API
    API -.-> IA
    OPS -.-> BI
  end
  HOST --> WEB & API
```

No asumir que una aplicación Android participa automáticamente en Radmin VPN: el dueño del entorno debe proporcionar una ruta de acceso válida desde el teléfono, por ejemplo LAN común o ambiente de prueba accesible, y confirmar el endpoint configurado en el APK. Tampoco se deben abrir puertos de bases de datos a Internet.

## B. Objetivo final (DOC-01, DOC-04, requisito oficial)

```mermaid
flowchart LR
  U["Usuarios web / Android"] -->|"HTTPS"| P["Proxy inverso TLS<br/>VPS / infraestructura equivalente"]
  D["Dispositivos y lector físico"] -.->|"MQTTS + ACL, si entorno lo permite"| E
  subgraph CLOUD["Host objetivo — Docker Compose"]
    P --> W["Web"]
    P --> A["Backend API"]
    E["EMQX"] -.-> I["Ingesta IoT"]
    I -.-> A
    W --> A
    A --> PG[("PostgreSQL + TimescaleDB<br/>volumen persistente")]
    A --> R[("Redis")]
    A --> Q["RabbitMQ"]
    PG -.-> BI["ETL / Metabase / ML"]
    A -.-> AI["Servicio IA"]
    A & I & AI -.-> O["OTel, Grafana, logs/trazas"]
    PG -.-> BK["Backups y restauración"]
  end
```

| Servicio | Puerto de desarrollo según README/compose actual | Verificar |
|---|---:|---|
| Web | 3000 | IP, acceso y navegador |
| API/Swagger | 4000 | prefijo /api/v1 y /api/docs |
| Metabase | 3001 | solo si perfil BI operativo |
| Grafana | 3002 | acceso de pruebas y roles |
| PostgreSQL | 5432 | privado; no exponer a Internet |
| Redis | 6379 | privado |
| RabbitMQ | 5672 / 15672 | privado |
| EMQX | 1883 / 8883 previstos | ACL, autenticación, TLS |
| Servicio IA | 8001 previsto | endpoint y disponibilidad |
| OTel | 4317 / 4318 | red interna |

La red VPN sirve para validar previamente el sistema, pero no sustituye automáticamente el requisito de despliegue final y HTTPS. Solicitar al líder/Auto 2 la decisión del entorno final, URL, configuración, reverse proxy, TLS, health checks, diagrama de red y evidencia restore. No publicar IP privada, credenciales, nombre/clave de red VPN ni secretos en Git.
