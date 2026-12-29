import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export interface IconProps {
  size?: number;
  color?: string;
}

export function AureaMarkIcon({ size = 36 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Rect x={1} y={1} width={62} height={62} rx={16} fill="#1D1511" stroke="#31241C" strokeWidth={2} />
      <Path
        d="M32 10C21 15 16 25 16 34C16 44 23 52 32 55C41 52 48 44 48 34C48 25 43 15 32 10Z"
        stroke="#C99438"
        strokeWidth={2.5}
      />
      <Path
        d="M32 17C25 21 22 27 22 34C22 41 26 46 32 49C38 46 42 41 42 34C42 27 39 21 32 17Z"
        stroke="#E8BC66"
        strokeWidth={1.6}
        strokeDasharray="38 6"
      />
      <Path
        d="M32 23C28 26 27 30 27 34C27 38 29 41 32 43C35 41 37 38 37 34C37 30 36 26 32 23Z"
        stroke="#C99438"
        strokeWidth={1.4}
      />
      <Circle cx={32} cy={34} r={3.6} fill="#3CD099" />
    </Svg>
  );
}

export function Bio01Icon({ size = 20, color = '#C99438' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
      <Path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
      <Path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
      <Path d="M2 12a10 10 0 0 1 18-6" />
      <Path d="M2 16h.01" />
      <Path d="M21.8 16c.2-2 .131-5.354 0-6" />
      <Path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
      <Path d="M8.65 22c.21-.66.45-1.32.57-2" />
      <Path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
    </Svg>
  );
}

export function EnvSensorIcon({ size = 20, color = '#269971' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0Z" />
      <Path d="M12 9v8" />
      <Circle cx={12} cy={17.5} r={1.5} fill={color} stroke="none" />
    </Svg>
  );
}

export function DoorMagneticIcon({ size = 20, color = '#D98C21' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={4} y={3} width={12} height={18} rx={1.5} />
      <Circle cx={13} cy={12} r={1} fill={color} stroke="none" />
      <Path d="M19 8v8" />
      <Path d="M21.5 10v4" />
    </Svg>
  );
}

export function HopperStockIcon({ size = 20, color = '#C99438' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 4h18l-4 9v5l-5 3-5-3v-5L3 4Z" />
      <Path d="M6.5 9h11" />
      <Path d="M8.5 13h7" />
    </Svg>
  );
}

export function VaultClimateIcon({ size = 20, color = '#C99438' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={4} width={18} height={16} rx={2.5} />
      <Circle cx={12} cy={12} r={4} />
      <Path d="M12 8v1.5M12 14.5V16M8 12h1.5M14.5 12H16" />
      <Path d="M7 20v1.5M17 20v1.5" />
    </Svg>
  );
}

export function QuarantineSealIcon({ size = 20, color = '#D14343' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2.5 19.5 6v6.2c0 4.6-3.2 8.4-7.5 9.6-4.3-1.2-7.5-5-7.5-9.6V6L12 2.5Z" />
      <Path d="M12 8v5" />
      <Circle cx={12} cy={16.2} r={0.9} fill={color} stroke="none" />
    </Svg>
  );
}

export function SodShieldIcon({ size = 20, color = '#269971' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2.5 20 6v6c0 5-3.4 8.7-8 9.9-4.6-1.2-8-4.9-8-9.9V6l8-3.5Z" />
      <Path d="M9 12.2 11.2 14.5 15.5 9.5" />
    </Svg>
  );
}

export function FarmToBarCertIcon({ size = 20, color = '#C99438' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={4} y={3} width={16} height={18} rx={2} />
      <Path d="M8 7h8" />
      <Path d="M8 11h8" />
      <Circle cx={12} cy={16} r={2.2} />
    </Svg>
  );
}
