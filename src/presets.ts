import type { ToastPosition, ToastPreset, ToastViewStyle } from './types';

type Preset = {
  style?: ToastViewStyle;
  fitContent?: boolean;
  position?: ToastPosition;
  dark?: boolean;
};

export const presets: Record<ToastPreset, Preset> = {
  default: {},
  pill: {
    fitContent: true,
    style: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 },
  },
  compact: {
    fitContent: true,
    style: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  },
  island: {
    fitContent: true,
    dark: true,
    style: {
      backgroundColor: '#000000',
      borderRadius: 26,
      paddingHorizontal: 16,
      paddingVertical: 13,
    },
  },
  banner: {
    style: { borderRadius: 8, paddingHorizontal: 18, paddingVertical: 12 },
  },
  snackbar: {
    position: 'bottom-center',
    dark: true,
    style: { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12 },
  },
  minimal: { fitContent: true, style: { borderRadius: 6, padding: 8 } },
  glass: {
    style: {
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.45)',
      borderRadius: 22,
    },
  },
};

export function clampProgress(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
