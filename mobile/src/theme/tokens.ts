import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export interface ThemeColors {
  navy: string;
  navyDeep: string;
  navyLight: string;
  aqua: string;
  aquaPressed: string;
  aquaSoft: string;
  white: string;
  card: string;
  canvas: string;
  surfaceAlt: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
  tabBg: string;
  isDark: boolean;
}

export const LIGHT_COLORS: ThemeColors = {
  navy: '#0A1D37',
  navyDeep: '#071529',
  navyLight: '#132B4D',
  aqua: '#0066E6',
  aquaPressed: '#0052BA',
  aquaSoft: '#EBF3FF',
  white: '#FFFFFF',
  card: '#FFFFFF',
  canvas: '#F4F7FB',
  surfaceAlt: '#EEF3F9',
  surfaceMuted: '#E6ECF5',
  border: '#E1E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  success: '#059669',
  successSoft: '#ECFDF5',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  overlay: 'rgba(7, 21, 41, 0.58)',
  tabBg: '#FFFFFF',
  isDark: false,
};

export const DARK_COLORS: ThemeColors = {
  navy: '#F1F5F9',
  navyDeep: '#050B14',
  navyLight: '#162438',
  aqua: '#38BDF8',
  aquaPressed: '#0EA5E9',
  aquaSoft: '#0E2945',
  white: '#0F1B2E',
  card: '#111E31',
  canvas: '#08101D',
  surfaceAlt: '#17263D',
  surfaceMuted: '#1E304A',
  border: '#203149',
  borderStrong: '#2D415E',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#8FA2BA',
  success: '#34D399',
  successSoft: '#0A2E25',
  warning: '#FBBF24',
  warningSoft: '#332206',
  danger: '#F87171',
  dangerSoft: '#3B1217',
  overlay: 'rgba(0, 0, 0, 0.72)',
  tabBg: '#0E1929',
  isDark: true,
};

export const COLORS = LIGHT_COLORS;

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
};

export const TABULAR_NUMS: TextStyle = {
  fontVariant: ['tabular-nums'],
};

export function cardShadow(isDark: boolean, level: 'sm' | 'md' = 'sm'): ViewStyle {
  if (isDark) {
    return Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#000000',
        shadowOpacity: level === 'md' ? 0.42 : 0.28,
        shadowRadius: level === 'md' ? 14 : 8,
        shadowOffset: { width: 0, height: level === 'md' ? 6 : 2 },
      },
      android: {
        elevation: level === 'md' ? 6 : 2,
      },
      default: {},
    }) as ViewStyle;
  }

  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0A1D37',
      shadowOpacity: level === 'md' ? 0.1 : 0.05,
      shadowRadius: level === 'md' ? 16 : 8,
      shadowOffset: { width: 0, height: level === 'md' ? 6 : 2 },
    },
    android: {
      elevation: level === 'md' ? 5 : 1.5,
    },
    default: {},
  }) as ViewStyle;
}

export function formatTitleCase(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function formatOrderStatus(status: string): string {
  switch ((status || '').toLowerCase()) {
    case 'placed':
      return 'Order Placed';
    case 'confirmed':
      return 'Confirmed';
    case 'packed':
      return 'Packed';
    case 'shipped':
      return 'In Transit';
    case 'out_for_delivery':
      return 'Out for Delivery';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return formatTitleCase(status || 'Pending');
  }
}

export function formatServiceType(type: string): string {
  switch ((type || '').toLowerCase()) {
    case 'installation':
      return 'New Installation';
    case 'maintenance':
      return 'Routine Service';
    case 'repair':
      return 'Repair Visit';
    case 'filter_replacement':
      return 'Filter Replacement';
    default:
      return formatTitleCase(type || 'Service');
  }
}

export function getTomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCurrencyInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}
