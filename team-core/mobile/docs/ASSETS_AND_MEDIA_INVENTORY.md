# Inventario de Assets y Medios — `team-core/mobile/assets/`

Todos los recursos se empaquetan localmente para garantizar funcionamiento inmediato sin depender de CDNs externos durante la defensa en vivo.

## 1. Identidad de Marca (`assets/brand/`)
Generados de forma determinista por `scripts/generate-mobile-assets.mjs`:
| Archivo | Especificación | Uso |
|---|---|---|
| `icon.png` | 1024×1024 PNG RGBA | Ícono principal de la app (mazorca + surcos biométricos Oro Aurea sobre `#120D0A`) |
| `adaptive-icon.png` | 1024×1024 PNG RGBA (transparente) | Capa foreground adaptativa Android (safe-zone 60%) |
| `monochrome-icon.png` | 1024×1024 PNG RGBA (blanco/transparente) | Ícono temático monocromo Android 13+ |
| `splash-icon.png` | 1024×1024 PNG RGBA (transparente) | Emblema de splash nativo `expo-splash-screen` |
| `favicon.png` | 64×64 PNG RGBA | Favicon para vista web de desarrollo |

## 2. Tipografía Embebida (`assets/fonts/`)
Copiadas por `scripts/copy-fonts.mjs` desde `@expo-google-fonts/*`:
- `Fraunces_600SemiBold.ttf`, `Fraunces_700Bold.ttf`
- `PlusJakartaSans_400Regular.ttf`, `PlusJakartaSans_500Medium.ttf`, `PlusJakartaSans_600SemiBold.ttf`, `PlusJakartaSans_700Bold.ttf`
- `JetBrainsMono_400Regular.ttf`, `JetBrainsMono_600SemiBold.ttf`

## 3. Iconografía Vectorial Custom (`assets/icons/` + `src/components/icons/KakaoIcons.tsx`)
9 iconos propios de trazo `1.75px`:
- `aurea-mark.svg` (`AureaMarkIcon`) — Isotipo oficial
- `bio-01.svg` (`Bio01Icon`) — Lector físico de huella
- `env-sensor.svg` (`EnvSensorIcon`) — Sensor de temperatura/humedad
- `door-magnetic.svg` (`DoorMagneticIcon`) — Sensor magnético de puerta
- `hopper-stock.svg` (`HopperStockIcon`) — Tolva de cacao tostado (`stock-01`)
- `vault-climate.svg` (`VaultClimateIcon`) — Bóveda climatizada
- `quarantine-seal.svg` (`QuarantineSealIcon`) — Sello de cuarentena sanitaria
- `sod-shield.svg` (`SodShieldIcon`) — Escudo de Segregación de Funciones (SoD)
- `farm-to-bar-cert.svg` (`FarmToBarCertIcon`) — Certificado finca-a-barra

## 4. Imágenes Editoriales y Estados Vacíos (`assets/images/`)
- `login-cacao-hero.png` (720×960) — Macro cacao fino de aroma con anillos biométricos Oro Aurea
- `corridor-sedes-map.png` (960×540) — Mapa topográfico estilizado del corredor Machala–Guayaquil–Quito
- `empty-alerts.png` (512×512) — Estado vacío bóveda en calma (anillos esmeralda)
- `empty-approvals.png` (512×512) — Estado vacío escudo SoD al día
- `camera-permission.png` (512×512) — Ilustración óptica QR para solicitud de permiso de cámara

## 5. Video Intro Móvil (`assets/video/`)
Renderizado con **FFmpeg 9.0.1** (720×1280 vertical @ 30fps, 3.6 s, H.264 `yuv420p`, `+faststart`, silencioso):
- `kakao-mobile-intro.mp4` (`115 KB`) — Secuencia vertical omitible con un toque en `SplashIntro.tsx`
- `intro-poster.png` (`907 KB`) — Poster estático usado por `useReducedMotion()` y mientras inicia el decoder

## 6. Elemento 3D Interactivo Ligero (`src/components/brand/GyroCacaoCard.tsx`)
Implementado con **`expo-sensors` (`DeviceMotion`) + `react-native-gesture-handler` + `react-native-reanimated`** (`perspective`, `rotateX`, `rotateY` y brillo especular animado en GPU) para el Certificado QR (`app/batch/[code].tsx`, incluido el modo público `?public=1`) y el Inspector de Bóveda (`app/warehouse/[id].tsx`). Garantiza fallback 2D estático si el emulador no posee giroscopio o si `useReducedMotion()` está activo.

## 7. Plugins de Compilación Nativa Relevantes (`app.config.ts`)
- `expo-font` (8 fuentes `.ttf` embebidas en `./assets/fonts/`).
- `expo-build-properties@~57.0.24` (`android.usesCleartextTraffic: true` para soporte Wi-Fi LAN en APKs `preview`).
- `expo-camera`, `expo-image-picker`, `expo-local-authentication`, `expo-secure-store`, `expo-video`, `expo-splash-screen`.
