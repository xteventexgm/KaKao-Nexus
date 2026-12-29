import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'KAKAO NEXUS',
  slug: 'kakao-nexus-mobile',
  owner: 'xteventexgm',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'kakaonexus',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#120D0A',
  icon: './assets/brand/icon.png',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'ec.aureakakao.kakaonexus',
    infoPlist: {
      NSCameraUsageDescription:
        'Necesitamos acceso a la cámara para escanear códigos QR de lotes y capturar fotos de evidencia en recepciones SCM.',
      NSPhotoLibraryUsageDescription:
        'Permite adjuntar una fotografía existente como evidencia verificable SHA-256 en recepciones SCM.',
      NSFaceIDUsageDescription:
        'Permite desbloquear rápidamente tu sesión y confirmar aprobaciones críticas con Face ID.',
      NSMotionUsageDescription:
        'Utiliza el giroscopio para el efecto de inclinación en la tarjeta 3D del certificado de lote.',
    },
  },
  android: {
    package: 'ec.aureakakao.kakaonexus',
    backgroundColor: '#120D0A',
    adaptiveIcon: {
      foregroundImage: './assets/brand/adaptive-icon.png',
      monochromeImage: './assets/brand/monochrome-icon.png',
      backgroundColor: '#120D0A',
    },
    permissions: [
      'android.permission.CAMERA',
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
      'android.permission.VIBRATE',
    ],
  },
  plugins: [
    'expo-router',
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/Fraunces_600SemiBold.ttf',
          './assets/fonts/Fraunces_700Bold.ttf',
          './assets/fonts/PlusJakartaSans_400Regular.ttf',
          './assets/fonts/PlusJakartaSans_500Medium.ttf',
          './assets/fonts/PlusJakartaSans_600SemiBold.ttf',
          './assets/fonts/PlusJakartaSans_700Bold.ttf',
          './assets/fonts/JetBrainsMono_400Regular.ttf',
          './assets/fonts/JetBrainsMono_600SemiBold.ttf',
        ],
      },
    ],
    'expo-secure-store',
    [
      'expo-camera',
      {
        cameraPermission:
          'Permite escanear códigos QR de lotes Finca-a-Barra y capturar evidencias de recepción.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission:
          'Permite seleccionar fotos de evidencia para recepciones de órdenes de compra.',
        cameraPermission:
          'Permite tomar fotos de evidencia verificables con SHA-256 en recepciones SCM.',
      },
    ],
    [
      'expo-local-authentication',
      {
        faceIDPermission:
          'Permite desbloquear tu sesión y confirmar aprobaciones críticas con biometría local.',
      },
    ],
    'expo-video',
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: true,
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/brand/splash-icon.png',
        imageWidth: 180,
        resizeMode: 'contain',
        backgroundColor: '#120D0A',
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    eas: {
      projectId: '9128355e-cb39-4d5f-947a-bd37e79bb43f',
    },
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000/api/v1',
    wsUrl: process.env.EXPO_PUBLIC_WS_URL ?? 'http://10.0.2.2:4000',
    enableDemoSwitcher: process.env.EXPO_PUBLIC_ENABLE_DEMO_SWITCHER !== 'false',
  },
});
