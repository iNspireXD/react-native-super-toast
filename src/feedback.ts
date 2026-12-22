import type {
  ToastHaptic,
  ToastHostProps,
  ToastIconAnimationSpeed,
  ToastOptions,
  ToastVariant,
} from './types';

const iconDurationMs: Record<ToastIconAnimationSpeed, number> = {
  fast: 600,
  normal: 1000,
  slow: 1500,
};

const automatic = {
  default: 'selection',
  success: 'success',
  error: 'error',
  warning: 'warning',
  info: 'light',
  loading: 'none',
  action: 'medium',
  dismiss: 'selection',
} as const;

function resolveHaptic(
  value: ToastHaptic | undefined,
  event: keyof typeof automatic
) {
  if (!value) return 'none';
  if (value === true) return 'light';
  return value === 'auto' ? automatic[event] : value;
}

export function resolveFeedback(
  variant: ToastVariant,
  host: ToastHostProps,
  options: ToastOptions,
  sameVariant: boolean
) {
  const haptic = options.haptic ?? host.haptics?.[variant] ?? host.haptic;
  // Preserve the legacy boolean tap on every update. Semantic feedback
  // marks a state change, so editing text alone should stay quiet.
  const silentUpdate = sameVariant && haptic !== true;
  const animate = !sameVariant && (options.animatedIcons ?? host.animatedIcons);
  const speed =
    options.iconAnimationSpeed ?? host.iconAnimationSpeed ?? 'normal';
  const sound = options.sound ?? host.sounds?.[variant] ?? host.sound;
  const muted = options.haptic === false;
  return {
    sound:
      !sound || sameVariant
        ? ''
        : typeof sound === 'string'
          ? 'supertoast_' + sound
          : sound.file,
    haptic: resolveHaptic(silentUpdate ? false : haptic, variant),
    actionHaptic: resolveHaptic(!muted && host.haptics?.action, 'action'),
    dismissHaptic: resolveHaptic(!muted && host.haptics?.dismiss, 'dismiss'),
    iconAnimationDurationMs: animate ? iconDurationMs[speed] : 0,
  };
}
