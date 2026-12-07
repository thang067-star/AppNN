import { ExpenseCategory } from '../db/database';

export const COLORS = {
  primary: '#15803D',       // Emerald green - rõ nét ngoài trời
  primaryLight: '#DCFCE7',
  primarySoft: '#F0FDF4',
  primaryDark: '#14532D',   // Deep forest cho hero card & header
  background: '#F3F6F4',    // Nền xám xanh dịu mắt
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#64748B',
  border: '#E5EAE6',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  fertilizer: '#16A34A',
  fertilizerBg: '#DCFCE7',
  pesticide: '#DC2626',
  pesticideBg: '#FEE2E2',
  labor: '#2563EB',
  laborBg: '#DBEAFE',
  other: '#7C3AED',
  otherBg: '#EDE9FE',
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
};

export const CARD_SHADOW = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

export const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; shortLabel: string; color: string; bg: string; icon: 'leaf' | 'flask' | 'people' | 'pricetag' }
> = {
  fertilizer: {
    label: 'Phân bón',
    shortLabel: 'Phân bón',
    color: COLORS.fertilizer,
    bg: COLORS.fertilizerBg,
    icon: 'leaf',
  },
  pesticide: {
    label: 'Thuốc BVTV',
    shortLabel: 'Thuốc',
    color: COLORS.pesticide,
    bg: COLORS.pesticideBg,
    icon: 'flask',
  },
  labor: {
    label: 'Nhân công',
    shortLabel: 'Nhân công',
    color: COLORS.labor,
    bg: COLORS.laborBg,
    icon: 'people',
  },
  other: {
    label: 'Chi phí khác',
    shortLabel: 'Khác',
    color: COLORS.other,
    bg: COLORS.otherBg,
    icon: 'pricetag',
  },
};
