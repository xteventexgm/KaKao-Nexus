export const motionTokens = {
  duration: {
    fast: 0.16,
    normal: 0.26,
    slow: 0.42,
    ceremony: 0.65,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1] as const,
    exit: [0.4, 0, 1, 1] as const,
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 14,
    lg: 22,
    xl: 32,
  },
  scale: {
    subtle: 0.985,
    press: 0.975,
    pop: 1.015,
  },
  stagger: {
    tight: 0.055,
    normal: 0.075,
  },
} as const;

export const springs = {
  snappy: {
    type: 'spring' as const,
    stiffness: 420,
    damping: 32,
    mass: 0.8,
  },
  gentle: {
    type: 'spring' as const,
    stiffness: 240,
    damping: 28,
    mass: 1,
  },
  tactile: {
    type: 'spring' as const,
    stiffness: 500,
    damping: 35,
    mass: 0.7,
  },
} as const;
