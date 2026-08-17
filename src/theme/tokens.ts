/**
 * Centralized design tokens. Components never use raw color literals —
 * everything routes through these tokens so light/dark stay consistent.
 */

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  neutralSoft: string;
  overlay: string;
  tabBar: string;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 } as const;

export const typography = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  md: { fontSize: 16, lineHeight: 22 },
  lg: { fontSize: 18, lineHeight: 24 },
  xl: { fontSize: 22, lineHeight: 28 },
  xxl: { fontSize: 28, lineHeight: 34 },
} as const;

const lightColors: ThemeColors = {
  background: '#F4F7F4',
  surface: '#FFFFFF',
  surfaceAlt: '#ECF1EB',
  border: '#DEE7DE',
  text: '#1B251E',
  textSecondary: '#55645B',
  textMuted: '#8A978E',
  primary: '#2E9E5B',
  onPrimary: '#FFFFFF',
  primarySoft: '#E0F2E7',
  success: '#2E9E5B',
  successSoft: '#E0F2E7',
  warning: '#B97B1E',
  warningSoft: '#FAEEDD',
  danger: '#C94040',
  dangerSoft: '#F9E6E6',
  info: '#3478B8',
  infoSoft: '#E3EEF7',
  neutralSoft: '#EDF0ED',
  overlay: 'rgba(20, 30, 24, 0.45)',
  tabBar: '#FFFFFF',
};

const darkColors: ThemeColors = {
  background: '#0F1512',
  surface: '#1A231E',
  surfaceAlt: '#223028',
  border: '#2E3E34',
  text: '#EDF3EE',
  textSecondary: '#A9B8AD',
  textMuted: '#6E7F73',
  primary: '#56C484',
  onPrimary: '#0B2417',
  primarySoft: '#1C3527',
  success: '#56C484',
  successSoft: '#1C3527',
  warning: '#DFAF5E',
  warningSoft: '#3A2F1D',
  danger: '#E07B72',
  dangerSoft: '#3C2522',
  info: '#7AAEDD',
  infoSoft: '#1E2C3A',
  neutralSoft: '#232B26',
  overlay: 'rgba(0, 0, 0, 0.6)',
  tabBar: '#141B17',
};

export interface Theme {
  mode: 'light' | 'dark';
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  cardShadow: {
    shadowColor: string;
    shadowOpacity: number;
    shadowRadius: number;
    shadowOffset: { width: number; height: number };
    elevation: number;
  };
}

export function makeTheme(mode: 'light' | 'dark'): Theme {
  return {
    mode,
    colors: mode === 'light' ? lightColors : darkColors,
    spacing,
    radius,
    typography,
    cardShadow: {
      shadowColor: '#000',
      shadowOpacity: mode === 'light' ? 0.08 : 0.3,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
  };
}
