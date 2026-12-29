# Inventario de Assets Propios, 3D y Video — `team-core/web`

Todos los recursos están almacenados localmente en `team-core/web/public/assets/` para garantizar **cero dependencias externas en la defensa**.

## 1. Identidad de Marca (`public/assets/brand/`)
| Archivo | Formato | Uso |
|---|---|---|
| `aurea-kakao-mark.svg` | SVG vectorial | Isotipo: mazorca de cacao geométrica fusionada con surcos biométricos y nodo emerald (`#3CD099`) sobre Oro Aurea (`#C99438`) |
| `aurea-kakao-logo.svg` | SVG vectorial | Logotipo horizontal para fondo oscuro (`Cacao Vault`) |
| `aurea-kakao-logo-dark.svg` | SVG vectorial | Logotipo horizontal para fondo claro (`Pergamino Auditorio` / impresión) |
| `favicon.ico` | ICO 32×32 | Generado por `scripts/generate-media.mjs` |
| `og-image.png` | PNG 1200×630 | Open Graph y vista previa compartida |

## 2. Iconografía Técnica Custom (`public/assets/icons/`)
Set uniforme con trazo `1.75px` (`stroke="currentColor"`):
- `bio-01.svg` — Lector biométrico físico de huella
- `env-sensor.svg` — Sensor climático temperatura/humedad
- `door-magnetic.svg` — Sensor de puerta magnética
- `hopper-stock.svg` — Tolva de cacao tostado (`stock-01`)
- `vault-climate.svg` — Bóveda climatizada
- `quarantine-seal.svg` — Sello de cuarentena sanitaria
- `sod-shield.svg` — Escudo de Segregación de Funciones (SoD)
- `farm-to-bar-cert.svg` — Certificado finca-a-barra

## 3. Imágenes Editoriales (`public/assets/images/`)
Generadas de forma determinista por `scripts/generate-media.mjs` (nota: el subagente `image-generator` reportó indisponibilidad HTTP 503 de capacidad en servidor, por lo que se construyó un generador procedural PNG local reproducible con iluminación direccional de estudio):
- `cacao-el-oro-hero.png` (`960×540`) — Portada editorial `/login`
- `corridor-ecuador-map.png` (`960×540`) — Mapa topográfico del corredor Machala–Guayaquil–Quito (Slide 3)
- `product-cac-arr-001.png` (`512×512`) — Cacao Arriba Exportación (Grano)
- `product-cac-cob-070.png` (`512×512`) — Cobertura Fina 70% Cacao
- `product-cac-nib-001.png` (`512×512`) — Nibs de Cacao Tostado
- `product-cac-bar-075.png` (`512×512`) — Barra Premium Origen El Oro 75%

## 4. Modelos 3D `.glb` (`public/assets/models/`)
Generados como binarios glTF 2.0 válidos por `scripts/generate-glb-models.mjs` con materiales PBR y normales calculadas:
- `aurea-cacao-pod.glb` (`66.9 KB`) — Mazorca geométrica Arriba con doble anillo orbital dorado/esmeralda. Usado en `/login` y `/batches/[code]`.
- `bio-01-terminal.glb` (`7.5 KB`) — Terminal físico biométrico `bio-01` con chasis, bisel Oro Aurea, pantalla y prisma óptico.

## 5. Video Intro Institucional (`public/assets/video/`)
Renderizado con **FFmpeg 9.0.1** (1280×720 @ 30fps, 7.0 s, silenciado por defecto):
- `kakao-nexus-intro.mp4` (`H.264 / yuv420p / +faststart`)
- `kakao-nexus-intro.webm` (`VP9`, `260 KB`)
- `intro-poster.webp` (`16 KB`) — Poster estático usado por `prefers-reduced-motion`

## 6. Escenas Three.js (`src/components/three/`)
- `vault-twin-3d-canvas.tsx` — Gemelo 3D interactivo de las 5 bóvedas (`BOD-MCH-A`, `BOD-MCH-B`, `BOD-GYE-PT`, `BOD-GYE-TL` con tolva animada según `hopper_level_pct`, `BOD-UIO-BQ`), PBR `MeshPhysicalMaterial`, `RoomEnvironment` IBL, `OrbitControls`, raycasting de selección y LED reactivo `bio-01`.
- `cacao-hero-3d.tsx` — Visor `.glb` con `GLTFLoader`, fallback procedural PBR y limpieza `.dispose()`.
- `three-error-boundary.tsx` — Degradación limpia a 2D si WebGL no está disponible.
