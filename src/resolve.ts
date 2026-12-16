import { Appearance, Image } from 'react-native';

import type {
  NativeBoxStyle,
  NativeTextStyle,
  NativeToastButton,
  NativeToastIcon,
  NativeToastOptions,
} from './NativeSuperToast';
import { resolveFeedback } from './feedback';
import { clampProgress, presets } from './presets';
import { palettes } from './theme';
import type {
  ToastAction,
  ToastFontIcon,
  ToastIcon,
  ToastOffset,
  ToastOptions,
  ToastPosition,
  ToastTextStyle,
  ToastVariant,
  ToastViewStyle,
  ToastHostProps,
} from './types';

export const toastDefaults = {
  duration: 4000,
  position: 'top-center',
  visibleToasts: 3,
  gap: 14,
  swipeToDismissDirection: 'up',
  theme: 'system',
} as const;

let toastHostConfig: ToastHostProps = {};

export function setToastHostConfig(config: ToastHostProps): void {
  toastHostConfig = config;
}

export function queueSettings(config = toastHostConfig) {
  return {
    queue: config.queue,
    limit: Math.max(1, config.visibleToasts ?? toastDefaults.visibleToasts),
  };
}

export function resolvePosition(
  options: ToastOptions,
  config = toastHostConfig
): ToastPosition {
  const preset = presets[options.preset ?? config.preset ?? 'default'];
  return (
    options.position ??
    config.position ??
    preset.position ??
    toastDefaults.position
  );
}

export function duplicatePolicy(
  title: string,
  variant: ToastVariant,
  options: ToastOptions,
  config = toastHostConfig
) {
  // Explicit IDs and independent async operations own their own lifecycle.
  const canGroup =
    options.id === undefined &&
    variant !== 'loading' &&
    options.progress === undefined;
  return {
    identity: canGroup
      ? JSON.stringify([
          resolvePosition(options, config),
          options.dedupeKey ?? [variant, title, options.description ?? ''],
        ])
      : undefined,
    behavior: options.duplicateBehavior ?? config.duplicateBehavior ?? 'allow',
    windowMs: options.duplicateWindow ?? config.duplicateWindow ?? 3000,
  };
}

export function fontIcon(options: Omit<ToastFontIcon, 'type'>): ToastFontIcon {
  return { type: 'font', ...options };
}

function assignDefined<T extends object>(target: T, source: Partial<T>): T {
  for (const key of Object.keys(source) as Array<keyof T>) {
    if (source[key] !== undefined) {
      target[key] = source[key] as T[keyof T];
    }
  }
  return target;
}

function mergeBox(
  ...layers: Array<ToastViewStyle | undefined>
): NativeBoxStyle {
  const result: NativeBoxStyle = {};
  for (const layer of layers) {
    if (!layer) continue;
    const { padding, ...rest } = layer;
    if (padding !== undefined) {
      result.paddingHorizontal = padding;
      result.paddingVertical = padding;
    }
    assignDefined(result, rest);
  }
  return result;
}

function mergeText(
  ...layers: Array<ToastTextStyle | undefined>
): NativeTextStyle {
  const result: NativeTextStyle = {};
  for (const layer of layers) {
    if (!layer) continue;
    const { fontWeight, ...rest } = layer;
    if (fontWeight !== undefined) {
      result.fontWeight =
        fontWeight === 'bold'
          ? '700'
          : fontWeight === 'normal'
            ? '400'
            : String(fontWeight);
    }
    assignDefined(result, rest);
  }
  return result;
}

function glyphToString(glyph: string | number): string {
  return typeof glyph === 'number' ? String.fromCodePoint(glyph) : glyph;
}

export function normalizeIcon(
  icon: ToastIcon | undefined
): NativeToastIcon | undefined {
  if (!icon) return undefined;

  if (typeof icon === 'string') {
    return { type: 'text', value: icon };
  }

  if (icon.type === 'text') {
    return {
      type: 'text',
      value: icon.value,
      size: icon.size,
      color: icon.color,
    };
  }

  if (icon.type === 'font') {
    return {
      type: 'font',
      glyph: glyphToString(icon.glyph),
      fontFamily: icon.fontFamily,
      size: icon.size,
      color: icon.color,
    };
  }

  if (icon.type === 'image') {
    const resolved = Image.resolveAssetSource(icon.source);
    if (!resolved?.uri) return undefined;

    const size = icon.size ?? 20;
    return {
      type: 'image',
      uri: resolved.uri,
      width: icon.width ?? icon.size ?? resolved.width ?? size,
      height: icon.height ?? icon.size ?? resolved.height ?? size,
      size,
      scale: resolved.scale ?? 1,
      tintColor: icon.tintColor,
      cornerRadius: icon.cornerRadius,
    };
  }

  return undefined;
}

function resolveScheme(
  invert: boolean,
  config: ToastHostProps
): 'light' | 'dark' {
  const theme = config.theme ?? toastDefaults.theme;
  const scheme =
    theme === 'system'
      ? Appearance.getColorScheme() === 'dark'
        ? 'dark'
        : 'light'
      : theme;
  if (!invert) return scheme;
  return scheme === 'dark' ? 'light' : 'dark';
}

/** Picks the edge offset for a position. Undefined keeps the native default. */
function resolveOffset(
  offset: ToastOffset | undefined,
  position: ToastPosition
): number | undefined {
  if (offset === undefined || position === 'center') return undefined;
  if (typeof offset === 'number') return offset;
  return position === 'bottom-center' ? offset.bottom : offset.top;
}

function resolveDuration(
  variant: ToastVariant,
  duration: number | undefined,
  config: ToastHostProps
): number {
  const value =
    duration ??
    (variant === 'loading'
      ? Infinity
      : (config.duration ?? toastDefaults.duration));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function resolveToast(
  id: string,
  title: string,
  variant: ToastVariant,
  options: ToastOptions,
  sameVariant = false,
  config = toastHostConfig
): NativeToastOptions {
  const toastOptions = config.toastOptions ?? {};
  const name = options.preset ?? config.preset ?? 'default';
  const preset = presets[name];
  const scheme = preset.dark
    ? 'dark'
    : resolveScheme(options.invert ?? config.invert ?? false, config);
  const colors = palettes[scheme];
  const duration = resolveDuration(variant, options.duration, config);
  const countdown =
    !!options.countdown && duration > 0 && options.progress === undefined;
  const progress = countdown
    ? 1
    : options.progress === undefined
      ? -1
      : clampProgress(options.progress);
  const progressStyle =
    countdown && options.countdown
      ? options.countdown === 'text'
        ? 'none'
        : options.countdown
      : (options.progressStyle ?? config.progressStyle ?? 'bar');
  const animation = options.animation ?? config.animation;
  const motion =
    typeof animation === 'string'
      ? { enter: animation, exit: animation }
      : animation;
  const island = name === 'island';
  const appearance = { ...config.appearance, ...options.appearance };
  const background = island
    ? 'solid'
    : (appearance.background ?? (name === 'glass' ? 'liquidGlass' : 'solid'));
  const blurIntensity =
    background !== 'solid'
      ? Math.max(0, Math.min(100, appearance.blurIntensity ?? 60))
      : 0;
  const liquidGlass = background === 'liquidGlass' && blurIntensity > 0;
  const tone = variant === 'loading' ? 'info' : variant;
  const rich =
    !island &&
    (options.richColors ?? config.richColors ?? false) &&
    tone !== 'default'
      ? colors.rich[tone]
      : undefined;

  const iconColor =
    options.styles?.icon?.color ??
    rich?.foreground ??
    (progress >= 0 && variant === 'loading'
      ? island
        ? '#64e6c4'
        : colors.info
      : variant === 'loading'
        ? colors.textSecondary
        : tone === 'default'
          ? colors.textPrimary
          : colors[tone]);

  const button = (
    action: ToastAction | undefined,
    base: { style: ToastViewStyle; textStyle: ToastTextStyle },
    style: Array<ToastViewStyle | undefined>,
    textStyle: Array<ToastTextStyle | undefined>
  ): NativeToastButton | undefined =>
    action
      ? {
          label: action.label,
          style: mergeBox(base.style, ...style),
          textStyle: mergeText(base.textStyle, ...textStyle),
        }
      : undefined;

  const position = resolvePosition(options, config);
  const gestures = { ...config.gestures, ...options.gestures };

  return {
    id,
    variant,
    island,
    blurIntensity,
    glassStyle: liquidGlass ? (appearance.glassStyle ?? 'regular') : 'none',
    glassInteractive: liquidGlass && (appearance.interactive ?? false),
    glassTinted: liquidGlass && !!rich,
    darkMaterial: scheme === 'dark',
    enterMotion: motion?.enter ?? 'default',
    exitMotion: motion?.exit ?? 'default',
    motionMs: Math.max(0, motion?.duration ?? 300),
    pauseOnTouch: gestures.pauseOnTouch ?? false,
    swipeEnabled: gestures.swipeToDismiss ?? true,
    rubberBand: gestures.rubberBand ?? true,
    thresholdHaptic: options.haptic !== false && !!gestures.hapticOnThreshold,
    longPressEnabled: !!(options.onLongPress || gestures.longPressToExpand),
    fitContent:
      !!preset.fitContent &&
      (island || !(progress >= 0 && progressStyle === 'bar')),
    progress,
    progressStyle,
    title,
    description: options.description || undefined,
    icon: normalizeIcon(options.icon ?? config.icons?.[variant as 'success']),
    iconColor,
    duration,
    countdown,
    position,
    dismissible: options.dismissible ?? true,
    closeButton: options.closeButton ?? config.closeButton ?? false,
    closeButtonColor:
      options.styles?.closeButtonIcon?.color ??
      rich?.foreground ??
      colors.textSecondary,
    swipeDirection:
      options.onSwipeLeft || options.onSwipeRight
        ? 'horizontal'
        : (config.swipeToDismissDirection ??
          toastDefaults.swipeToDismissDirection),
    ...resolveFeedback(variant, config, options, sameVariant),
    enableStacking: config.enableStacking ?? false,
    expandOnPress: config.expandOnPress ?? false,
    visibleToasts: Math.max(
      1,
      config.visibleToasts ?? toastDefaults.visibleToasts
    ),
    gap: config.gap ?? toastDefaults.gap,
    offset: resolveOffset(config.offset, position),
    style: mergeBox(
      {
        backgroundColor: rich?.background ?? colors.backgroundPrimary,
        borderColor: rich?.border ?? 'transparent',
        borderWidth: rich ? 1 : 0,
        borderRadius: 16,
        padding: 16,
      },
      preset.style,
      blurIntensity > 0
        ? {
            backgroundColor:
              scheme === 'dark'
                ? 'rgba(24,19,19,0.88)'
                : 'rgba(255,255,255,0.88)',
          }
        : undefined,
      rich && { backgroundColor: rich.background, borderColor: rich.border },
      { borderRadius: appearance.borderRadius },
      toastOptions.style,
      toastOptions[variant],
      options.style,
      options.styles?.toast
    ),
    titleStyle: mergeText(
      {
        color: rich?.foreground ?? colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
        lineHeight: 20,
      },
      toastOptions.titleStyle,
      options.styles?.title
    ),
    descriptionStyle: mergeText(
      {
        color: rich?.foreground ?? colors.textTertiary,
        fontSize: 14,
        lineHeight: 20,
      },
      toastOptions.descriptionStyle,
      options.styles?.description
    ),
    action: button(
      options.action,
      {
        style: {
          backgroundColor: colors.backgroundSecondary,
          borderColor: colors.borderSecondary,
          borderWidth: 1,
          borderRadius: 999,
          paddingHorizontal: 14,
          paddingVertical: 6,
        },
        textStyle: {
          color: colors.textPrimary,
          fontSize: 14,
          fontWeight: '600',
          lineHeight: 20,
        },
      },
      [toastOptions.actionButtonStyle, options.actionButtonStyle],
      [toastOptions.actionButtonTextStyle, options.actionButtonTextStyle]
    ),
    cancel: button(
      options.cancel,
      {
        style: { paddingVertical: 6 },
        textStyle: {
          color: colors.textSecondary,
          fontSize: 14,
          fontWeight: '600',
          lineHeight: 20,
        },
      },
      [toastOptions.cancelButtonStyle, options.cancelButtonStyle],
      [toastOptions.cancelButtonTextStyle, options.cancelButtonTextStyle]
    ),
  };
}
