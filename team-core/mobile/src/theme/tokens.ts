export type ThemeMode = 'dark' | 'light';

export interface ColorPalette {
  bg: string;
  surface: string;
  elevated: string;
  inset: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  aurea: string;
  aureaBright: string;
  aureaSoft: string;
  optimal: string;
  optimalSoft: string;
  warning: string;
  warningSoft: string;
  critical: string;
  criticalSoft: string;
  info: string;
  infoSoft: string;
  tabBarBg: string;
  overlay: string;
  onAccent: string;
}

export const DARK_PALETTE: ColorPalette = {
  bg: '#120D0A',
  surface: '#1D1511',
  elevated: '#261C16',
  inset: '#0E0A07',
  border: '#31241C',
  borderStrong: '#4B382C',
  text: '#F4EDE2',
  textSecondary: '#A89786',
  textMuted: '#7E6D5E',
  aurea: '#C99438',
  aureaBright: '#E8BC66',
  aureaSoft: 'rgba(201, 148, 56, 0.16)',
  optimal: '#269971',
  optimalSoft: 'rgba(38, 153, 113, 0.18)',
  warning: '#D98C21',
  warningSoft: 'rgba(217, 140, 33, 0.18)',
  critical: '#D14343',
  criticalSoft: 'rgba(209, 67, 67, 0.18)',
  info: '#5C9CE6',
  infoSoft: 'rgba(92, 156, 230, 0.16)',
  tabBarBg: '#16100C',
  overlay: 'rgba(10, 7, 5, 0.78)',
  onAccent: '#120D0A',
};

export const LIGHT_PALETTE: ColorPalette = {
  bg: '#F6F1E9',
  surface: '#FFFFFF',
  elevated: '#EFE7DA',
  inset: '#FBF8F3',
  border: '#E2D6C5',
  borderStrong: '#C8B7A0',
  text: '#1F1611',
  textSecondary: '#6B5B4E',
  textMuted: '#8B7B6D',
  aurea: '#A87620',
  aureaBright: '#C99438',
  aureaSoft: 'rgba(168, 118, 32, 0.14)',
  optimal: '#1E7F5C',
  optimalSoft: 'rgba(30, 127, 92, 0.14)',
  warning: '#B56D0B',
  warningSoft: 'rgba(181, 109, 11, 0.14)',
  critical: '#B42A2A',
  criticalSoft: 'rgba(180, 42, 42, 0.14)',
  info: '#2B6CB0',
  infoSoft: 'rgba(43, 108, 176, 0.12)',
  tabBarBg: '#FBF8F3',
  overlay: 'rgba(31, 22, 17, 0.56)',
  onAccent: '#FFFFFF',
};

export const FONTS = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  sans: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoSemiBold: 'JetBrainsMono_600SemiBold',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const SPRINGS = {
  snappy: { damping: 24, stiffness: 360, mass: 0.7 },
  gentle: { damping: 22, stiffness: 200, mass: 0.9 },
} as const;

export const tabularStyle = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] };

export function getPalette(mode: ThemeMode): ColorPalette {
  return mode === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}
