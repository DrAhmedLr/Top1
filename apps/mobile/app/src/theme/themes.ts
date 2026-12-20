export type ThemeCategory = 'Default';

export interface AppThemeColors {
  background: string;
  secondBg: string;
  thirdBg: string;
  linearBackground: [string, string];
  cardGradient: [string, string];
  text: string;
  subText: string;
  ghostText: string;
  constant: string;
  constantOvertone: string;
  constantUndertone: string;
  constantBackground: string;
  constantText: string;
  baseTint: string;
  baseText: string;
  check: string;
  checkUndertone: string;
  checkBg: string;
  bodygraphColor: string;
  notificationBadge: string;
  selectedBorder: string;
  positive: string;
  negative: string;
  danger: string;
  warning: string;
}

export interface AppThemeFonts {
  reg: string;
  medium: string;
  semibold: string;
  bold: string;
  xbold: string;
  black: string;
}

export interface AppTheme {
  id: string;
  name: string;
  category: ThemeCategory;
  dark: boolean;
  colors: AppThemeColors;
  fonts: AppThemeFonts;
}

const FIGTREE_FONTS: AppThemeFonts = {
  reg: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  xbold: 'Figtree_800ExtraBold',
  black: 'Figtree_900Black',
};

/**
 * Clean, high-contrast Apple-precision TOP1.Fit themes (Obsidian Dark & Alabaster Light).
 */
export const APP_THEMES: AppTheme[] = [
  {
    id: 'theme_dark',
    name: 'Dark',
    category: 'Default',
    dark: true,
    fonts: FIGTREE_FONTS,
    colors: {
      background: '#000000',
      secondBg: '#111216',
      thirdBg: '#1C1D22',
      linearBackground: ['#000000', '#000000'],
      cardGradient: ['#131419', '#0F1014'],
      text: '#FFFFFF',
      subText: '#8E8E93',
      ghostText: '#48484A',
      constant: '#0A84FF',
      constantOvertone: '#38BDF8',
      constantUndertone: '#0060DF',
      constantBackground: '#0A2540',
      constantText: '#FFFFFF',
      baseTint: '#0A84FF',
      baseText: '#FFFFFF',
      check: '#30D158',
      checkUndertone: '#1F9E42',
      checkBg: '#0C2915',
      bodygraphColor: '#0A84FF',
      notificationBadge: '#FF453A',
      selectedBorder: '#38BDF8',
      positive: '#30D158',
      negative: '#FF453A',
      danger: '#FF453A',
      warning: '#FF9F0A',
    },
  },
  {
    id: 'theme_light',
    name: 'Light',
    category: 'Default',
    dark: false,
    fonts: FIGTREE_FONTS,
    colors: {
      background: '#F5F5F7',
      secondBg: '#FFFFFF',
      thirdBg: '#E8E8ED',
      linearBackground: ['#F5F5F7', '#F5F5F7'],
      cardGradient: ['#FFFFFF', '#FFFFFF'],
      text: '#1D1D1F',
      subText: '#6E6E73',
      ghostText: '#AEAEB2',
      constant: '#007AFF',
      constantOvertone: '#38BDF8',
      constantUndertone: '#0056B3',
      constantBackground: '#E5F2FF',
      constantText: '#FFFFFF',
      baseTint: '#007AFF',
      baseText: '#FFFFFF',
      check: '#34C759',
      checkUndertone: '#248A3D',
      checkBg: '#E5F8EA',
      bodygraphColor: '#007AFF',
      notificationBadge: '#FF3B30',
      selectedBorder: '#007AFF',
      positive: '#34C759',
      negative: '#FF3B30',
      danger: '#FF3B30',
      warning: '#FF9500',
    },
  },
];

export const DEFAULT_THEME = APP_THEMES[0];

export function getThemeById(id: string | null | undefined): AppTheme {
  if (id === 'theme_light') return APP_THEMES[1];
  return APP_THEMES[0];
}
