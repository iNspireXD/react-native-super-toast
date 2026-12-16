import type { ImageSourcePropType, TextStyle } from 'react-native';

export type ToastId = string | number;

export type ToastVariant =
  | 'default'
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'loading';

export type ToastIconAnimationSpeed = 'fast' | 'normal' | 'slow';

export type ToastHaptic =
  | boolean
  | 'auto'
  | 'light'
  | 'medium'
  | 'heavy'
  | 'soft'
  | 'rigid'
  | 'selection'
  | 'success'
  | 'warning'
  | 'error';

export type ToastHaptics = Partial<
  Record<ToastVariant | 'action' | 'dismiss', ToastHaptic>
>;

export type ToastPosition = 'top-center' | 'bottom-center' | 'center';

export type ToastTheme = 'light' | 'dark' | 'system';

export type ToastSwipeDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Distance from the safe area edge a toast is anchored to. A number applies to
 * both edges; an object sets each edge, and omitted edges keep the default.
 */
export type ToastOffset = number | { top?: number; bottom?: number };

export type ToastTextIcon = {
  type: 'text';
  value: string;
  size?: number;
  color?: string;
};

export type ToastFontIcon = {
  type: 'font';
  /** A single glyph character or a codepoint from an icon glyph map. */
  glyph: string | number;
  /** Example: "Material Icons", "FontAwesome", "Ionicons". The consuming app must bundle the font. */
  fontFamily: string;
  size?: number;
  color?: string;
};

export type ToastImageIcon = {
  type: 'image';
  /** require('./icon.png'), { uri }, data URI, file URI, or content URI. */
  source: ImageSourcePropType;
  size?: number;
  width?: number;
  height?: number;
  tintColor?: string;
  cornerRadius?: number;
};

export type ToastIcon = string | ToastTextIcon | ToastFontIcon | ToastImageIcon;

export type ToastAction = {
  label: string;
  onClick: () => void;
};

/**
 * Container style keys rendered identically on iOS and Android. Both platforms
 * draw toasts natively, so arbitrary React Native styles are not supported.
 */
export type ToastViewStyle = {
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  padding?: number;
  paddingHorizontal?: number;
  paddingVertical?: number;
};

/** Text style keys rendered identically on iOS and Android. */
export type ToastTextStyle = {
  color?: string;
  fontSize?: number;
  /** Font family registered by the consuming app. */
  fontFamily?: string;
  fontWeight?: TextStyle['fontWeight'];
  lineHeight?: number;
};

export type ToastStyles = {
  toast?: ToastViewStyle;
  title?: ToastTextStyle;
  description?: ToastTextStyle;
  icon?: { color?: string };
  closeButtonIcon?: { color?: string };
};

export type ToastPreset =
  | 'default'
  | 'pill'
  | 'compact'
  | 'island'
  | 'banner'
  | 'snackbar'
  | 'minimal'
  | 'glass';

export type DuplicateBehavior =
  | 'allow'
  | 'ignore'
  | 'replace'
  | 'count'
  | 'wiggle';
export type ToastProgressStyle = 'bar' | 'ring' | 'border' | 'none';

export type ToastGestures = {
  pauseOnTouch?: boolean;
  hapticOnThreshold?: boolean;
  rubberBand?: boolean;
  swipeToDismiss?: boolean;
  longPressToExpand?: boolean;
};

export type ToastMotion =
  | 'slide'
  | 'spring'
  | 'pop'
  | 'fade'
  | 'drop'
  | 'zoom'
  | 'expand'
  | 'shake'
  | 'none';
export type ToastAnimation =
  | ToastMotion
  | { enter?: ToastMotion; exit?: ToastMotion; duration?: number };

export type ToastAppearance = {
  background?: 'solid' | 'blur' | 'liquidGlass';
  /** iOS 26+ Liquid Glass. Defaults to regular. */
  glassStyle?: 'regular' | 'clear';
  /** Enable native touch feedback on Liquid Glass. */
  interactive?: boolean;
  /** Fallback material strength. Zero disables all material effects. */
  blurIntensity?: number;
  borderRadius?: number;
};
export type ToastSound =
  | false
  | 'chime'
  | 'pop'
  | 'alert'
  | 'error'
  | { file: string };

type ToastDefaults = {
  sound?: ToastSound;
  appearance?: ToastAppearance;
  animation?: ToastAnimation;
  gestures?: ToastGestures;
  preset?: ToastPreset;
  duplicateBehavior?: DuplicateBehavior;
  /** Sliding window in milliseconds. Defaults to 3000. */
  duplicateWindow?: number;
  progressStyle?: ToastProgressStyle;
};

export type ToastPriority = 'low' | 'normal' | 'high';
export type ToastQueueOptions = {
  enabled: boolean;
  maxSize?: number;
  overflow?: 'drop-oldest' | 'drop-newest';
  maxAge?: number;
  minInterval?: number;
};

export type ToastCloseReason =
  | 'swipeLeft'
  | 'swipeRight'
  | 'action'
  | 'cancel'
  | 'dismiss'
  | 'autoClose'
  | 'programmatic'
  | 'overflow'
  | 'expired'
  | 'removed';
export type ToastState = {
  id: ToastId;
  title: string;
  variant: ToastVariant;
  count: number;
  progress?: number;
  group?: string;
  paused: boolean;
  expanded: boolean;
  status: 'delayed' | 'queued' | 'visible';
};
export type ToastLifecycleEvent = ToastState &
  (
    | { type: 'show' | 'update' | 'pause' | 'resume' | 'press' }
    | { type: 'close'; reason: ToastCloseReason }
  );

export type ToastUpdate = Omit<ToastOptions, 'id'> & {
  title?: string;
  variant?: ToastVariant;
};
export type MessageOptions = ToastOptions & {
  avatar?: ImageSourcePropType;
  avatarSize?: number;
};
export type LiveToastOptions = Omit<ToastUpdate, 'duration'> & {
  title: string;
};
export type ToastProgressOptions = ToastOptions & { progress: number };

export type ToastOptions = ToastDefaults & {
  countdown?: 'bar' | 'ring' | 'text' | false;
  delay?: number;
  priority?: ToastPriority;
  group?: string;
  onClose?: (event: { id: ToastId; reason: ToastCloseReason }) => void;
  dedupeKey?: string;
  /** A fraction from zero to one. */
  progress?: number;
  /** Reuse an id to update a visible toast in place. */
  id?: ToastId;
  description?: string;
  icon?: ToastIcon;
  /** Milliseconds. Use `Infinity` to keep the toast until it is dismissed. */
  duration?: number;
  position?: ToastPosition;
  /** Allows swipe and close-button dismissal. Defaults to true. */
  dismissible?: boolean;
  closeButton?: boolean;
  richColors?: boolean;
  invert?: boolean;
  /** true plays a light tap. 'auto' follows the toast variant. */
  haptic?: ToastHaptic;
  /** Animate built-in status icons on appearance and variant changes. */
  animatedIcons?: boolean;
  /** Speed of enabled icon animations. Defaults to 'normal'. */
  iconAnimationSpeed?: ToastIconAnimationSpeed;
  /** Pressing the action calls `onClick` and dismisses the toast. */
  action?: ToastAction;
  /** Pressing cancel calls `onClick`, then `onDismiss`, and dismisses the toast. */
  cancel?: ToastAction;
  onDismiss?: (id: ToastId) => void;
  onAutoClose?: (id: ToastId) => void;
  onPress?: () => void;
  onLongPress?: () => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  /** Tapping the body toggles these details. */
  expandedContent?: {
    description: string;
    action?: ToastAction;
    cancel?: ToastAction;
    preset?: ToastPreset;
  };
  style?: ToastViewStyle;
  styles?: ToastStyles;
  actionButtonStyle?: ToastViewStyle;
  actionButtonTextStyle?: ToastTextStyle;
  cancelButtonStyle?: ToastViewStyle;
  cancelButtonTextStyle?: ToastTextStyle;
};

export type UndoOptions = Omit<ToastOptions, 'action' | 'progress'> & {
  label?: string;
  onUndo: () => void;
  onExpire?: () => void;
};

export type PromiseToast =
  | string
  | (Omit<ToastOptions, 'id'> & { title: string });

export type PromiseOptions<T> = ToastOptions & {
  loadingDelay?: number;
  minimumLoadingDuration?: number;
  loading: PromiseToast;
  success: PromiseToast | ((result: T) => PromiseToast);
  error: PromiseToast | ((error: unknown) => PromiseToast);
};

export type ToastHostToastOptions = {
  style?: ToastViewStyle;
  titleStyle?: ToastTextStyle;
  descriptionStyle?: ToastTextStyle;
  actionButtonStyle?: ToastViewStyle;
  actionButtonTextStyle?: ToastTextStyle;
  cancelButtonStyle?: ToastViewStyle;
  cancelButtonTextStyle?: ToastTextStyle;
} & Partial<Record<ToastVariant, ToastViewStyle>>;

export type ToastHostProps = ToastDefaults & {
  queue?: ToastQueueOptions;
  sounds?: Partial<Record<ToastVariant, ToastSound>>;
  /** Defaults to 'top-center'. */
  position?: ToastPosition;
  /** Defaults to 'system'. */
  theme?: ToastTheme;
  richColors?: boolean;
  invert?: boolean;
  closeButton?: boolean;
  /** Milliseconds. Defaults to 4000. */
  duration?: number;
  /** Maximum toasts shown per position. Defaults to 3. */
  visibleToasts?: number;
  /** Space between listed toasts. Defaults to 14. */
  gap?: number;
  /**
   * Distance from the safe area edge: the top edge for 'top-center' toasts and
   * the bottom edge for 'bottom-center' toasts. Ignored for 'center'. Defaults
   * to 8, or 16 on devices without a safe area inset on that edge.
   */
  offset?: ToastOffset;
  /** Defaults to 'up'. */
  swipeToDismissDirection?: ToastSwipeDirection;
  /** Collapses concurrent toasts into an overlapping deck. */
  enableStacking?: boolean;
  /** Expands a collapsed stack when its front toast is pressed. */
  expandOnPress?: boolean;
  /** true plays a light tap. 'auto' follows the toast variant. */
  haptic?: ToastHaptic;
  /** Animate built-in status icons on appearance and variant changes. */
  animatedIcons?: boolean;
  /** Speed of enabled icon animations. Defaults to 'normal'. */
  iconAnimationSpeed?: ToastIconAnimationSpeed;
  haptics?: ToastHaptics;
  icons?: Partial<Record<Exclude<ToastVariant, 'default'>, ToastIcon>>;
  toastOptions?: ToastHostToastOptions;
};
