import { createToastController } from '../controller';
import { beforeEach, expect, it, jest } from '@jest/globals';

import { createToast } from '../createToast';
import NativeSuperToast from '../NativeSuperToast';

import type { NativeToastEvent, NativeToastOptions } from '../NativeSuperToast';
import { setToastHostConfig } from '../resolve';
import { toast } from '../toast';

type Listener = (event: NativeToastEvent) => void;

jest.mock('../NativeSuperToast', () => {
  const listeners = new Set<Listener>();
  return {
    __esModule: true,
    default: {
      listeners,
      show: jest.fn(),
      dismiss: jest.fn(),
      setProgress: jest.fn(),
      setPaused: jest.fn(),
      wiggle: jest.fn(),
      onToastEvent: (listener: Listener) => {
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      },
    },
  };
});

const mockNative = NativeSuperToast as unknown as {
  listeners: Set<Listener>;
  show: jest.Mock<(options: NativeToastOptions) => void>;
  dismiss: jest.Mock<(id: string | null) => void>;
  setProgress: jest.Mock<(id: string, value: number) => void>;
  wiggle: jest.Mock<(id: string) => void>;
};

function emit(id: string | number, type: string) {
  mockNative.listeners.forEach((listener) =>
    listener({ id: String(id), type })
  );
}

function lastShown(): NativeToastOptions {
  const calls = mockNative.show.mock.calls;
  return calls[calls.length - 1]![0];
}

const settlePromises = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  setToastHostConfig({});
  toast.dismiss();
  mockNative.setProgress.mockClear();
  mockNative.show.mockClear();
  mockNative.dismiss.mockClear();
  mockNative.wiggle.mockClear();
});

it('shows each variant with the default options', () => {
  const id = toast.success('Saved', { description: 'All good' });

  expect(lastShown()).toMatchObject({
    id: String(id),
    variant: 'success',
    title: 'Saved',
    description: 'All good',
    duration: 4000,
    position: 'top-center',
    dismissible: true,
    closeButton: false,
    iconColor: '#ff3c8643',
  });

  toast.loading('Working');
  expect(lastShown()).toMatchObject({ variant: 'loading', duration: 0 });
});

it('converts colors to #AARRGGBB for native rendering', () => {
  toast('Styled', { style: { backgroundColor: 'red' } });

  expect(lastShown().style.backgroundColor).toBe('#ffff0000');
});

it('reuses the id when a toast is updated in place', () => {
  toast('Uploading', { id: 'upload' });
  toast.success('Uploaded', { id: 'upload' });

  expect(mockNative.show).toHaveBeenCalledTimes(2);
  expect(lastShown()).toMatchObject({
    id: 'upload',
    variant: 'success',
    title: 'Uploaded',
  });
});

it('routes button, press, and timer events to callbacks once', () => {
  const onClick = jest.fn();
  const onCancel = jest.fn();
  const onDismiss = jest.fn();
  const onAutoClose = jest.fn();
  const onPress = jest.fn();

  const actionId = toast('Deleted', {
    action: { label: 'Undo', onClick },
    onDismiss,
    onPress,
  });
  emit(actionId, 'press');
  emit(actionId, 'action');
  toast.dismiss(actionId);

  expect(onPress).toHaveBeenCalledTimes(1);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onDismiss).not.toHaveBeenCalled();

  const cancelId = toast('Leave?', {
    cancel: { label: 'Stay', onClick: onCancel },
    onDismiss,
  });
  emit(cancelId, 'cancel');
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onDismiss).toHaveBeenCalledWith(cancelId);

  const timedId = toast('Timed', { onAutoClose, onDismiss });
  emit(timedId, 'autoClose');
  toast.dismiss(timedId);
  expect(onAutoClose).toHaveBeenCalledWith(timedId);
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

it('calls onDismiss for programmatic dismissal', () => {
  const onDismiss = jest.fn();
  const id = toast('Bye', { onDismiss });

  toast.dismiss(id);

  expect(onDismiss).toHaveBeenCalledWith(id);
  expect(mockNative.dismiss).toHaveBeenCalledWith(String(id));
});

it('resolves promise toasts', async () => {
  const id = toast.promise(Promise.resolve(42), {
    loading: 'Loading',
    success: (value) => `Loaded ${value}`,
    error: 'Failed',
  });

  expect(lastShown()).toMatchObject({ variant: 'loading', dismissible: false });

  await settlePromises();

  expect(lastShown()).toMatchObject({
    id: String(id),
    variant: 'success',
    title: 'Loaded 42',
    dismissible: true,
  });
});

it('resolves rejected promise toasts', async () => {
  toast.promise(() => Promise.reject(new Error('nope')), {
    loading: 'Loading',
    success: 'Done',
    error: (reason) => (reason as Error).message,
  });

  await settlePromises();

  expect(lastShown()).toMatchObject({ variant: 'error', title: 'nope' });
});

it('does not resolve a promise toast the user dismissed', async () => {
  const id = toast.promise(Promise.resolve(1), {
    loading: 'Loading',
    success: 'Done',
    error: 'Failed',
  });
  emit(id, 'dismiss');
  mockNative.show.mockClear();

  await settlePromises();

  expect(mockNative.show).not.toHaveBeenCalled();
});

it('forwards wiggle to native', () => {
  const id = toast('Look here');
  toast.wiggle(id);
  expect(mockNative.wiggle).toHaveBeenCalledWith(String(id));
});

it('plays semantic feedback only when the state changes and preserves boolean taps', () => {
  const options = { haptic: 'auto', animatedIcons: true } as const;
  const id = toast.info('Starting', options);
  expect(lastShown()).toMatchObject({
    haptic: 'light',
    iconAnimationDurationMs: 1000,
  });
  toast.info('Working', { ...options, id });
  expect(lastShown()).toMatchObject({
    haptic: 'none',
    iconAnimationDurationMs: 0,
  });
  toast.info('Working', { haptic: true, id });
  expect(lastShown().haptic).toBe('light');
  toast.error('Failed', { ...options, id });
  expect(lastShown()).toMatchObject({
    haptic: 'error',
    iconAnimationDurationMs: 1000,
  });
  toast.dismiss(id);
  toast.error('Failed again', { ...options, id });
  expect(lastShown()).toMatchObject({
    haptic: 'error',
    iconAnimationDurationMs: 1000,
  });
});

it('sends the legacy animation flag alongside the resolved native duration', () => {
  const options = { animatedIcons: true, iconAnimationSpeed: 'fast' } as const;
  const id = toast.success('Saved', options);
  expect(lastShown()).toMatchObject({
    animatedIcons: true,
    iconAnimationDurationMs: 600,
  });
  toast.success('Updated', { ...options, id });
  expect(lastShown()).toMatchObject({
    animatedIcons: false,
    iconAnimationDurationMs: 0,
  });
});

it('keeps automatic promise feedback silent until settlement', async () => {
  toast.promise(Promise.resolve(), {
    loading: 'Saving',
    success: 'Saved',
    error: 'Failed',
    haptic: 'auto',
    animatedIcons: true,
  });
  expect(lastShown().haptic).toBe('none');
  await settlePromises();
  expect(lastShown()).toMatchObject({
    haptic: 'success',
    iconAnimationDurationMs: 1000,
  });
});

it('updates progress without replacing the native card and restores normal timing on completion', () => {
  const onDismiss = jest.fn();
  const id = toast.progress('Upload', {
    progress: -1,
    progressStyle: 'ring',
    description: 'Video',
    onDismiss,
  });
  expect(lastShown()).toMatchObject({
    progress: 0,
    progressStyle: 'ring',
    duration: 0,
  });
  expect(toast.update(id, { progress: 1.2 })).toBe(id);
  expect(mockNative.setProgress).toHaveBeenCalledWith(String(id), 1);
  expect(mockNative.show).toHaveBeenCalledTimes(1);
  toast.update(id, { title: 'Processing' });
  expect(lastShown()).toMatchObject({
    title: 'Processing',
    description: 'Video',
    progress: 1,
  });
  toast.update(id, { variant: 'success', title: 'Done' });
  expect(lastShown()).toMatchObject({
    progress: -1,
    variant: 'success',
    duration: 4000,
  });
  toast.dismiss(id);
  expect(onDismiss).toHaveBeenCalledWith(id);
  expect(toast.update(id, { progress: 0.1 })).toBeUndefined();
  expect(mockNative.setProgress).toHaveBeenCalledTimes(1);
});

it('counts a burst quietly, scopes by position, and starts over after dismissal', () => {
  setToastHostConfig({
    duplicateBehavior: 'count',
    haptic: true,
    animatedIcons: true,
  });
  const id = toast.error('Offline');
  expect(lastShown().duplicateCount).toBeUndefined();
  expect(toast.error('Offline')).toBe(id);
  expect(lastShown()).toMatchObject({ title: 'Offline', duplicateCount: 2 });
  toast.error('Offline');
  expect(lastShown()).toMatchObject({
    title: 'Offline',
    duplicateCount: 3,
    haptic: 'none',
    iconAnimationDurationMs: 0,
  });
  expect(toast.error('Offline', { position: 'bottom-center' })).not.toBe(id);
  expect(toast.info('Offline')).not.toBe(id);
  toast.dismiss(id);
  expect(toast.error('Offline')).not.toBe(id);
});

it('keeps literal multipliers in the title and clears the badge on replacement', () => {
  const options = { dedupeKey: 'zoom', duplicateBehavior: 'count' } as const;
  const id = toast('Zoom ×2', options);
  toast('Zoom ×2', options);
  expect(lastShown()).toMatchObject({ title: 'Zoom ×2', duplicateCount: 2 });
  expect(toast('Reset', { ...options, duplicateBehavior: 'replace' })).toBe(id);
  expect(lastShown().duplicateCount).toBeUndefined();
});

it('ignores duplicates inside the sliding window and respects explicit IDs', () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
  try {
    setToastHostConfig({ duplicateBehavior: 'ignore', duplicateWindow: 100 });
    const id = toast('Hi');
    now.mockReturnValue(1090);
    expect(toast('Hi')).toBe(id);
    now.mockReturnValue(1150);
    expect(toast('Hi')).toBe(id);
    expect(mockNative.show).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1250);
    expect(toast('Hi')).not.toBe(id);
    expect(toast('Hi', { id: 'explicit' })).toBe('explicit');
    expect(toast.loading('Hi')).not.toBe(toast.loading('Hi'));
  } finally {
    now.mockRestore();
  }
});

it('replaces keyed content and wiggles the existing card', () => {
  const id = toast('Retrying', { dedupeKey: 'sync' });
  expect(
    toast.error('Offline', { dedupeKey: 'sync', duplicateBehavior: 'replace' })
  ).toBe(id);
  expect(lastShown()).toMatchObject({ variant: 'error', title: 'Offline' });
  toast.error('Offline again', {
    dedupeKey: 'sync',
    duplicateBehavior: 'wiggle',
  });
  expect(mockNative.wiggle).toHaveBeenCalledWith(String(id));
  expect(lastShown().title).toBe('Offline');
  expect(toast('Same')).not.toBe(toast('Same'));
});

it('keeps promise settlement through partial edits and ignores a superseded promise', async () => {
  const messages = { loading: 'Loading', success: 'Done', error: 'Error' };
  const id = toast.promise(Promise.resolve(), messages);
  toast.update(id, { description: 'Edited' });
  await settlePromises();
  expect(lastShown().title).toBe('Done');
  toast.promise(Promise.resolve(), { ...messages, id });
  toast.error('Cancelled', { id });
  await settlePromises();
  expect(lastShown().title).toBe('Cancelled');
});

it('observes one close per ID and controls grouped toasts independently', () => {
  const events: string[] = [];
  const off = toast.subscribe((e) =>
    events.push(e.type === 'close' ? e.reason : e.type)
  );
  const id = toast('Sync', { group: 'jobs' });
  toast.pause(id);
  expect(toast.getState(id)?.paused).toBe(true);
  toast.resume(id);
  toast.dismissGroup('jobs');
  emit(id, 'removed');
  off();
  expect(toast.isActive(id)).toBe(false);
  expect(events).toEqual(['show', 'pause', 'resume', 'programmatic']);
});

it('orders waiting toasts by priority and cancels delayed presentations', async () => {
  jest.useFakeTimers();
  try {
    setToastHostConfig({
      visibleToasts: 1,
      queue: { enabled: true, maxSize: 2 },
    });
    const id = toast('First');
    const delayed = toast('Later', { delay: 100 });
    toast.dismiss(delayed);
    toast('Low', { priority: 'low' });
    const urgent = toast('Urgent', { priority: 'high' });
    expect(toast.getState(urgent)?.status).toBe('queued');
    toast.dismiss(id);
    await Promise.resolve();
    expect(lastShown().title).toBe('Urgent');
    toast.dismissAll();
    jest.advanceTimersByTime(200);
    expect(mockNative.show).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});

it('skips short loading states and respects minimum visible time for slower operations', async () => {
  jest.useFakeTimers();
  try {
    const states = {
      loading: { title: 'Saving', description: 'Wait' },
      success: (n: number) => ({ title: 'Saved ' + n, duration: 500 }),
      error: 'Error',
    };
    toast.promise(Promise.resolve(1), { ...states, loadingDelay: 300 });
    await jest.advanceTimersByTimeAsync(400);
    expect(mockNative.show).toHaveBeenCalledTimes(1);
    expect(lastShown()).toMatchObject({ title: 'Saved 1', duration: 500 });
    toast.promise(Promise.resolve(2), {
      ...states,
      minimumLoadingDuration: 500,
    });
    await jest.advanceTimersByTimeAsync(499);
    expect(lastShown().description).toBe('Wait');
    await jest.advanceTimersByTimeAsync(1);
    expect(lastShown().title).toBe('Saved 2');
    expect(lastShown().description).toBeUndefined();
  } finally {
    jest.useRealTimers();
  }
});

it('separates undo, expiration, and programmatic dismissal', () => {
  const onUndo = jest.fn(),
    onExpire = jest.fn();
  const start = () => toast.undo('Archived', { onUndo, onExpire });
  const id = start();
  expect(lastShown()).toMatchObject({
    duration: 5000,
    countdown: true,
    progress: 1,
  });
  emit(id, 'action');
  emit(id, 'autoClose');
  toast.dismiss(start());
  expect(onExpire).not.toHaveBeenCalled();
  emit(start(), 'autoClose');
  expect(onUndo).toHaveBeenCalledTimes(1);
  expect(onExpire).toHaveBeenCalledTimes(1);
});

it('isolates custom renderers, resets timers, and detaches listeners', () => {
  const off = jest.fn();
  const show = jest.fn();
  const custom = createToastController(
    {
      show,
      dismiss: jest.fn(),
      setPaused: jest.fn(),
      setProgress: jest.fn(),
      wiggle: jest.fn(),
      addListener: () => off,
    },
    { duration: 900, preset: 'compact' }
  );
  const id = custom.success('Custom');
  expect(show).toHaveBeenCalledWith(
    expect.objectContaining({ duration: 900, fitContent: true })
  );
  expect(custom.success('Custom', { duplicateBehavior: 'count' })).toBe(id);
  expect(show).toHaveBeenLastCalledWith(
    expect.objectContaining({ title: 'Custom ×2' })
  );
  expect(toast.isActive(id)).toBe(false);
  expect(mockNative.show).not.toHaveBeenCalled();
  custom.dispose();
  expect(off).toHaveBeenCalledTimes(1);
  expect(custom.getActive()).toEqual([]);
});

it('layers configured variant defaults without changing the host', () => {
  const connection = createToast({
    defaults: { duration: 600 },
    variants: { online: { variant: 'success', preset: 'pill' } },
  });
  connection.show('Connected', { variant: 'online' });
  expect(lastShown()).toMatchObject({
    variant: 'success',
    duration: 600,
    fitContent: true,
  });
  toast('Other');
  expect(lastShown().duration).toBe(4000);
});

it('updates live activities without losing their previous description', () => {
  toast.live('ride', {
    title: 'Departed',
    description: 'Route 9',
    progress: 0.1,
  });
  toast.live('ride', { title: 'Arriving', progress: 0.9 });
  expect(lastShown()).toMatchObject({
    title: 'Arriving',
    progress: 0.9,
    description: 'Route 9',
    duration: 0,
  });
  toast.success('Arrived', { id: 'ride' });
  expect(lastShown().duration).toBe(4000);
});

it('normalizes an avatar into a round native image', () => {
  toast.message('Sam', {
    avatar: { uri: 'file:///avatar.png' },
    avatarSize: 40,
    description: 'Hello',
  });
  expect(lastShown().icon).toMatchObject({
    type: 'image',
    width: 40,
    height: 40,
    cornerRadius: 20,
  });
});

it('toggles rich content and routes the expanded action', () => {
  const onClick = jest.fn();
  const id = toast('Details', {
    expandedContent: {
      description: 'Full text',
      action: { label: 'View', onClick },
    },
  });
  expect(lastShown().expandable).toBe(true);
  emit(id, 'press');
  expect(lastShown()).toMatchObject({
    expandable: true,
    description: 'Full text',
  });
  emit(id, 'press');
  expect(lastShown().description).toBeUndefined();
  emit(id, 'press');
  emit(id, 'action');
  expect(onClick).toHaveBeenCalledTimes(1);
});

it('routes one horizontal swipe action and one dismissal', () => {
  const onSwipeLeft = jest.fn(),
    onSwipeRight = jest.fn(),
    onDismiss = jest.fn();
  const id = toast('Choose', { onSwipeLeft, onSwipeRight, onDismiss });
  expect(lastShown().swipeDirection).toBe('horizontal');
  emit(id, 'swipeRight');
  emit(id, 'swipeLeft');
  expect(onSwipeRight).toHaveBeenCalledTimes(1);
  expect(onSwipeLeft).not.toHaveBeenCalled();
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

it('preserves the scheduled presentation time through partial edits', () => {
  jest.useFakeTimers();
  try {
    const id = toast('Soon', { delay: 300 });
    jest.advanceTimersByTime(200);
    toast.update(id, { title: 'Edited' });
    expect(mockNative.show).not.toHaveBeenCalled();
    jest.advanceTimersByTime(100);
    expect(lastShown().title).toBe('Edited');
    expect(mockNative.show).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

it('bounds the queue and expires stale work without firing auto-close', async () => {
  jest.useFakeTimers();
  try {
    setToastHostConfig({
      visibleToasts: 1,
      queue: { enabled: true, maxSize: 1, maxAge: 200 },
    });
    const id = toast('Visible');
    const reasons: string[] = [];
    const onClose = ({ reason }: { reason: string }) => reasons.push(reason);
    toast('Second', { onClose });
    toast('Third', { onClose });
    expect(reasons).toEqual(['overflow']);
    jest.advanceTimersByTime(250);
    toast.dismiss(id);
    await Promise.resolve();
    expect(reasons).toEqual(['overflow', 'expired']);
    expect(mockNative.show).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});
