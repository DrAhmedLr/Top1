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
 * Clean, high-contrast TOP1.Fit athletic themes (Dark & Light only).
 * Legacy saved theme IDs map cleanly back to Dark.
 */
export const APP_THEMES: AppTheme[] = [
  {
    id: 'theme_dark',
    name: 'Dark',
    category: 'Default',
    dark: true,
    fonts: FIGTREE_FONTS,
    colors: {
      background: '#0B0D12',
      secondBg: '#141821',
      thirdBg: '#1E2430',
      linearBackground: ['#0B0D12', '#0B0D12'],
      cardGradient: ['#161B26', '#11151E'],
      text: '#F8FAFC',
      subText: '#94A3B8',
      ghostText: '#475569',
      constant: '#38BDF8',
      constantOvertone: '#7DD3FC',
      constantUndertone: '#0284C7',
      constantBackground: '#082F49',
      constantText: '#08111D',
      baseTint: '#38BDF8',
      baseText: '#08111D',
      check: '#22C55E',
      checkUndertone: '#15803D',
      checkBg: '#0F291A',
      bodygraphColor: '#0284C7',
      notificationBadge: '#EF4444',
      selectedBorder: '#7DD3FC',
      positive: '#22C55E',
      negative: '#EF4444',
      danger: '#EF4444',
      warning: '#F59E0B',
    },
  },
  {
    id: 'theme_light',
    name: 'Light',
    category: 'Default',
    dark: false,
    fonts: FIGTREE_FONTS,
    colors: {
      background: '#F8FAFC',
      secondBg: '#FFFFFF',
      thirdBg: '#E2E8F0',
      linearBackground: ['#F8FAFC', '#F8FAFC'],
      cardGradient: ['#FFFFFF', '#F1F5F9'],
      text: '#0F172A',
      subText: '#475569',
      ghostText: '#94A3B8',
      constant: '#0284C7',
      constantOvertone: '#38BDF8',
      constantUndertone: '#0369A1',
      constantBackground: '#E0F2FE',
      constantText: '#FFFFFF',
      baseTint: '#0284C7',
      baseText: '#FFFFFF',
      check: '#16A34A',
      checkUndertone: '#15803D',
      checkBg: '#DCFCE7',
      bodygraphColor: '#0284C7',
      notificationBadge: '#DC2626',
      selectedBorder: '#0284C7',
      positive: '#16A34A',
      negative: '#DC2626',
      danger: '#DC2626',
      warning: '#D97706',
    },
  },
];

export const DEFAULT_THEME = APP_THEMES[0];

export function getThemeById(id: string | null | undefined): AppTheme {
  if (id === 'theme_light') return APP_THEMES[1];
  return APP_THEMES[0];
}
