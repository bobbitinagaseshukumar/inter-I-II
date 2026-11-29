/**
 * Design Tokens — College Management Ecosystem
 * Stage 02: JavaScript Design Token Exports
 */

export const colors = {
  primary: {
    DEFAULT: '#183B56',
    dark: '#102A43',
    hover: '#13324B',
    active: '#0C2135',
    light: '#DCEAF3',
    subtle: '#EEF5FA',
  },
  accent: {
    DEFAULT: '#C49A45',
    dark: '#9E7B32',
    hover: '#B58D3C',
    light: '#FDF6E2',
    subtle: '#FAF1D6',
  },
  neutral: {
    bgApp: '#F7F8FA',
    surface: '#FFFFFF',
    surfaceSecondary: '#F0F3F6',
    surfaceHover: '#E9ECEF',
    border: '#E1E7EC',
    borderSubtle: '#EEF2F6',
    borderStrong: '#CBD5E1',
    textPrimary: '#172B3A',
    textSecondary: '#627386',
    textMuted: '#8898AA',
    textInverted: '#FFFFFF',
  },
  semantic: {
    success: {
      DEFAULT: '#21865B',
      dark: '#125638',
      light: '#E8F5EE',
      border: '#A3D8BE',
    },
    warning: {
      DEFAULT: '#C58A28',
      dark: '#82570D',
      light: '#FEF7EA',
      border: '#F7D493',
    },
    danger: {
      DEFAULT: '#C84C4C',
      dark: '#8E2828',
      light: '#FDF1F1',
      border: '#F4AEAE',
    },
    info: {
      DEFAULT: '#3277A8',
      dark: '#1C4E72',
      light: '#EDF5FB',
      border: '#A8CEEA',
    },
  },
};

export const typography = {
  fontFamilies: {
    sans: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    serif: "'Playfair Display', Georgia, Cambria, serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  weights: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  sizes: {
    '2xs': '0.6875rem',
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '1.875rem',
    '4xl': '2.25rem',
    '5xl': '3rem',
  },
};

export const spacing = {
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
  20: '80px',
  24: '96px',
};

export const radius = {
  none: '0px',
  xs: '2px',
  sm: '4px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  '2xl': '24px',
  full: '9999px',
};

export const shadows = {
  none: 'none',
  xs: '0 1px 2px 0 rgba(16, 42, 67, 0.04)',
  sm: '0 2px 4px -1px rgba(16, 42, 67, 0.06), 0 1px 2px -1px rgba(16, 42, 67, 0.04)',
  md: '0 4px 6px -1px rgba(16, 42, 67, 0.08), 0 2px 4px -2px rgba(16, 42, 67, 0.04)',
  lg: '0 10px 15px -3px rgba(16, 42, 67, 0.08), 0 4px 6px -4px rgba(16, 42, 67, 0.04)',
  xl: '0 20px 25px -5px rgba(16, 42, 67, 0.10), 0 8px 10px -6px rgba(16, 42, 67, 0.04)',
};

export const zIndex = {
  hide: -1,
  base: 0,
  docked: 10,
  dropdown: 1000,
  sticky: 1100,
  banner: 1200,
  overlay: 1300,
  modal: 1400,
  popover: 1500,
  toast: 1600,
  tooltip: 1700,
};

export const breakpoints = {
  xs: '320px',       // Very small mobile (iPhone SE, Galaxy Fold collapsed)
  sm: '375px',       // Standard mobile (iPhone 12/13/14 mini, standard Android)
  md: '600px',       // Large mobile / Phablet / Small Tablet
  tablet: '768px',   // Standard Tablet (iPad, Galaxy Tab portrait)
  lg: '900px',       // Large Tablet landscape
  laptop: '1024px',  // Small Laptop / Netbook / iPad Pro
  desktop: '1280px', // Standard Desktop monitor
  xl: '1440px',      // Large Desktop monitor
  wide: '1920px',    // FHD Wide monitor
  ultrawide: '2560px', // QHD/4K Ultra-wide displays
};

export default {
  colors,
  typography,
  spacing,
  radius,
  shadows,
  zIndex,
  breakpoints,
};
