# Sistema de Diseño Móvil — Aurea Kakao Field & Executive

Coherente al 100% con el sistema editorial de `team-core/web`, adaptado para uso táctil de alto contraste en bóvedas y salas ejecutivas.

## 1. Paleta Dual (`src/theme/tokens.ts`)
El tema predeterminado es **Dark Cacao Vault** con alternancia persistida (`AsyncStorage` `kakao.theme.mode`) hacia **Light Parchment**.

| Token | Cacao Vault (Dark) | Parchment (Light) | Uso |
|---|---|---|---|
| `bg` | `#120D0A` | `#F6F1E9` | Lienzo principal |
| `surface` | `#1D1511` | `#FFFFFF` | Tarjetas de contenido |
| `elevated` | `#261C16` | `#EFE7DA` | Modales, sheets, chips activos |
| `inset` | `#0E0A07` | `#FBF8F3` | Inputs, bloques JSON y métricas |
| `border` | `#31241C` | `#E2D6C5` | Bordes hairline de 1px |
| `text` | `#F4EDE2` | `#1F1611` | Texto principal |
| `textSecondary` | `#A89786` | `#6B5B4E` | Metadatos y descripciones |
| `aurea` | `#C99438` | `#A87620` | Marca, CTAs primarios y focos |
| `optimal` | `#269971` | `#1E7F5C` | Estado óptimo, disponible, online |
| `warning` | `#D98C21` | `#B56D0B` | Pendientes, degradación IA `503` |
| `critical` | `#D14343` | `#B42A2A` | Cuarentena, bloqueo `bio-01`, `CRITICA` |

## 2. Tipografía Embebida (`assets/fonts/` vía `expo-font`)
- **Fraunces** (`600SemiBold`, `700Bold`): encabezados de marca, login, pantallas principales y certificado QR.
- **Plus Jakarta Sans** (`400`, `500`, `600`, `700`): toda la UI táctil, botones, tarjetas y listas.
- **JetBrains Mono** (`400`, `600`) con `fontVariant: ['tabular-nums']`: temperaturas, humedades, códigos `QR-*`, `APR-*`, `OC-*`, `trace_id` y hashes `SHA-256`.

## 3. Feedback Háptico (`src/lib/haptics.ts`)
- `hapticTab()`: selección sutil al cambiar de pestaña.
- `hapticTap()`: impacto ligero en chips y botones secundarios.
- `hapticScan()` / `hapticPhoto()`: impacto medio al leer código QR o capturar evidencia fotográfica.
- `hapticSuccess()`: notificación de éxito al aprobar OC, recibir mercancía o reconocer alerta.
- `hapticWarning()` / `hapticError()`: alerta ante error HTTP, bloqueo SoD o excursión crítica IoT en vivo.

## 4. Principios de Movimiento (60fps GPU) y Teclado Nativo
- Todas las animaciones de `TactileButton`, `QrReticleHud`, `SplashIntro` y `GyroCacaoCard` operan exclusivamente sobre `transform` y `opacity`.
- Respeto obligatorio a **`useReducedMotion()`** del sistema operativo (omite video intro y desactiva inclinación giroscópica 3D automáticamente).
- En pantallas y modales con `TextInput` se utiliza `KeyboardAvoidingView` de **`react-native-keyboard-controller`** (`behavior="padding"` + `ScrollView` con `keyboardShouldPersistTaps="handled"`) para garantizar visibilidad completa sobre el teclado en Android edge-to-edge (`targetSdk 36`).
