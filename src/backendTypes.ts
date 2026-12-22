import type { NativeToastOptions } from './NativeSuperToast';

export type ToastEventType =
  | 'press'
  | 'longPress'
  | 'swipeLeft'
  | 'swipeRight'
  | 'action'
  | 'cancel'
  | 'dismiss'
  | 'autoClose'
  | 'removed';

export type ToastEvent = {
  id: string;
  type: ToastEventType;
};

export type ToastEventListener = (event: ToastEvent) => void;

/** The native renderer: dialog windows on Android, an overlay window on iOS. */
export type ToastBackend = {
  /** Render duplicateCount separately instead of appending it to the title. */
  separateDuplicateCount?: boolean;
  show(options: NativeToastOptions): void;
  dismiss(id: string | null): void;
  setProgress(id: string, progress: number): void;
  setPaused(id: string, paused: boolean): void;
  wiggle(id: string): void;
  addListener(listener: ToastEventListener): () => void;
};
