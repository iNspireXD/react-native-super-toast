import type { ToastBackend, ToastEvent } from './backendTypes';
import { clampProgress } from './presets';
import {
  duplicatePolicy,
  resolveToast,
  queueSettings,
  resolvePosition,
} from './resolve';
import type {
  PromiseOptions,
  PromiseToast,
  ToastId,
  ToastState,
  ToastLifecycleEvent,
  ToastCloseReason,
  ToastOptions,
  ToastHostProps,
  ToastPosition,
  ToastVariant,
  ToastProgressOptions,
  ToastUpdate,
  MessageOptions,
  LiveToastOptions,
  UndoOptions,
} from './types';

type Entry = {
  id: ToastId;
  title: string;
  identity?: string;
  pending?: symbol;
  status?: ToastState['status'];
  position?: ToastPosition;
  wake?: ReturnType<typeof setTimeout>;
  dueAt?: number;
  shownAt?: number;
  queuedAt?: number;
  paused?: boolean;
  expanded?: boolean;
  lastShown: number;
  count: number;
  variant: ToastVariant;
  options: ToastOptions;
  /** Set once the toast has been dismissed, so callbacks fire only once. */
  closed: boolean;
};

/** Each controller owns its IDs, timers, queue and event subscription. */
export function createToastController(
  backend: ToastBackend,
  config?: ToastHostProps
) {
  const entries = new Map<string, Entry>();
  let nextId = 1;

  type Observer = (event: ToastLifecycleEvent) => void;
  const observers = new Set<Observer>();

  function snapshot(entry: Entry): ToastState {
    const { id, title, variant, count, options, paused = false } = entry;
    return {
      id,
      title,
      variant,
      count,
      progress: options.progress,
      group: options.group,
      paused,
      expanded: !!entry.expanded,
      status: entry.status ?? 'visible',
    };
  }

  function subscribe(observer: Observer) {
    observers.add(observer);
    return () => {
      observers.delete(observer);
    };
  }

  function publish(
    entry: Entry,
    change: Pick<ToastLifecycleEvent, 'type'> & { reason?: ToastCloseReason }
  ) {
    if (!observers.size) return;
    const event = { ...snapshot(entry), ...change } as ToastLifecycleEvent;
    for (const observer of observers) observer(event);
  }

  function getState(id: ToastId) {
    const entry = entries.get(String(id));
    return entry && !entry.closed ? snapshot(entry) : undefined;
  }

  function getActive() {
    return Array.from(entries.values())
      .filter((e) => !e.closed)
      .map(snapshot);
  }

  function setPaused(id: ToastId, paused: boolean) {
    const entry = entries.get(String(id));
    if (!entry || entry.closed || Boolean(entry.paused) === paused) return;
    entry.paused = paused;
    if (entry.status === 'visible') backend.setPaused(String(id), paused);
    publish(entry, { type: paused ? 'pause' : 'resume' });
  }

  function dismissGroup(group: string) {
    for (const item of getActive()) if (item.group === group) dismiss(item.id);
  }

  function allocateId() {
    while (entries.has(String(nextId))) nextId++;
    return nextId++;
  }

  const ranks = { low: 0, normal: 1, high: 2 };
  const lastPresentation = new Map<ToastPosition, number>();

  function waiting(position: ToastPosition) {
    return [...entries.values()].filter(
      (e) => e.status === 'queued' && !e.closed && e.position === position
    );
  }

  function drain(position: ToastPosition) {
    const { queue, limit } = queueSettings(config);
    const pending = waiting(position);
    const now = Date.now();
    for (const e of pending) {
      if (queue?.maxAge && now - (e.queuedAt ?? now) >= queue.maxAge)
        close(e, 'expired');
    }
    const sorted = pending
      .filter((e) => !e.closed)
      .sort(
        (a, b) =>
          ranks[b.options.priority ?? 'normal'] -
            ranks[a.options.priority ?? 'normal'] ||
          (a.queuedAt ?? 0) - (b.queuedAt ?? 0)
      );
    let available =
      limit -
      [...entries.values()].filter(
        (e) => !e.closed && e.status === 'visible' && e.position === position
      ).length;
    for (const e of sorted) {
      if (available <= 0) break;
      const wait =
        (lastPresentation.get(position) ?? -Infinity) +
        (queue?.minInterval ?? 0) -
        now;
      if (wait > 0) {
        clearTimeout(e.wake);
        e.wake = setTimeout(() => drain(position), wait);
        break;
      }
      available--;
      render(e, false, true);
    }
  }

  function content(entry: Entry) {
    return entry.expanded && entry.options.expandedContent
      ? { ...entry.options, ...entry.options.expandedContent }
      : entry.options;
  }

  function render(entry: Entry, quiet = false, ready = false) {
    const key = String(entry.id);
    const previous = entries.get(key);
    const visible = previous?.status === 'visible' && !previous.closed;
    const previousPosition = previous?.position;
    const position = resolvePosition(content(entry), config);
    entry.position = position;
    clearTimeout(previous?.wake);
    if (previous?.paused && !previous.closed) entry.paused = true;
    entries.set(key, entry);
    const { queue } = queueSettings(config);
    if (!ready && !visible) {
      const delay = entry.options.delay ?? 0;
      // Patching a delayed toast must not present it or restart its delay.
      if (!entry.status && delay > 0) entry.dueAt = Date.now() + delay;
      const remaining = (entry.dueAt ?? 0) - Date.now();
      if (remaining > 0) {
        entry.status = 'delayed';
        entry.wake = setTimeout(() => {
          if (!entry.closed && entries.get(key) === entry) render(entry);
        }, remaining);
        return entry.id;
      }
      if (queue?.enabled) {
        entry.status = 'queued';
        entry.queuedAt ??= Date.now();
        drain(position);
        const pending = waiting(position);
        if (pending.length > Math.max(0, queue.maxSize ?? 10)) {
          const victim =
            queue.overflow === 'drop-newest'
              ? pending[pending.length - 1]!
              : pending[0]!;
          close(victim, 'overflow');
        }
        return entry.id;
      }
    }
    entry.status = 'visible';
    entry.shownAt = visible ? previous.shownAt : Date.now();
    if (!visible && queue?.enabled) lastPresentation.set(position, Date.now());
    const sameVariant = visible && previous.variant === entry.variant;
    const resolved = resolveToast(
      key,
      entry.title,
      entry.variant,
      content(entry),
      sameVariant,
      config
    );
    if (entry.count > 1) {
      if (backend.separateDuplicateCount) resolved.duplicateCount = entry.count;
      else resolved.title += ` ×${entry.count}`;
    }
    if (quiet) {
      resolved.haptic = 'none';
      resolved.sound = '';
      resolved.iconAnimationDurationMs = 0;
    }

    backend.show(resolved);
    if (!visible && entry.paused) backend.setPaused(key, true);
    publish(entry, { type: visible ? 'update' : 'show' });
    if (visible && previousPosition && previousPosition !== position) {
      drain(previousPosition);
    }
    return entry.id;
  }

  function findDuplicate(identity: string, since: number) {
    let match: Entry | undefined;
    for (const entry of entries.values()) {
      if (
        entry.closed ||
        entry.identity !== identity ||
        entry.lastShown <= since
      )
        continue;
      if (!match || entry.lastShown >= match.lastShown) match = entry;
    }
    return match;
  }

  function show(
    title: string,
    variant: ToastVariant,
    options: ToastOptions = {}
  ): ToastId {
    const { behavior, windowMs, identity } = duplicatePolicy(
      title,
      variant,
      options,
      config
    );
    const now = Date.now();
    if (identity && behavior !== 'allow' && windowMs > 0) {
      const match = findDuplicate(identity, now - windowMs);
      if (match) {
        match.lastShown = now;
        if (behavior === 'ignore') return match.id;
        if (behavior === 'replace') {
          return render({ ...match, title, variant, options, count: 1 });
        }
        if (behavior === 'count') match.count++;
        render(match, true);
        if (behavior === 'wiggle') backend.wiggle(String(match.id));
        return match.id;
      }
    }
    return render({
      id: options.id ?? allocateId(),
      title,
      variant,
      options,
      identity,
      lastShown: now,
      count: 1,
      closed: false,
    });
  }

  function update(id: ToastId, patch: ToastUpdate): ToastId | undefined {
    const key = String(id);
    const entry = entries.get(key);
    if (!entry || entry.closed) return undefined;
    const { title = entry.title, variant = entry.variant, ...changes } = patch;
    if (
      changes.progress !== undefined &&
      entry.options.progress !== undefined &&
      Object.keys(patch).length === 1
    ) {
      const progress = clampProgress(changes.progress);
      entry.options = { ...entry.options, progress };
      if (entry.status === 'visible') backend.setProgress(key, progress);
      publish(entry, { type: 'update' });
      return entry.id;
    }
    const options = { ...entry.options, ...changes };
    if (variant !== entry.variant && !('progress' in changes)) {
      delete options.progress;
    }
    if (changes.styles) {
      options.styles = { ...entry.options.styles, ...changes.styles };
    }
    const { identity } = duplicatePolicy(title, variant, options, config);
    return render({
      ...entry,
      title,
      variant,
      options,
      identity,
      pending: variant === entry.variant ? entry.pending : undefined,
      count: identity === entry.identity ? entry.count : 1,
    });
  }

  function message(
    sender: string,
    { avatar, avatarSize = 36, ...options }: MessageOptions = {}
  ) {
    const size = Math.max(1, avatarSize);
    return show(sender, 'default', {
      ...options,
      icon: avatar
        ? {
            type: 'image',
            source: avatar,
            width: size,
            height: size,
            cornerRadius: size / 2,
          }
        : options.icon,
    });
  }

  function live(id: ToastId, options: LiveToastOptions) {
    const existing = entries.get(String(id));
    if (existing && !existing.closed) {
      update(id, { ...options, duration: Infinity });
      return id;
    }
    const { title, variant = 'default', ...rest } = options;
    return show(title, variant, { ...rest, id, duration: Infinity });
  }

  function showProgress(title: string, options: ToastProgressOptions): ToastId {
    return show(title, 'loading', options);
  }

  function close(entry: Entry, reason: ToastCloseReason) {
    if (entry.closed) return;
    entry.closed = true;
    clearTimeout(entry.wake);
    if (entry.status !== 'visible' && entries.get(String(entry.id)) === entry)
      entries.delete(String(entry.id));
    if (entry.position && queueSettings(config).queue?.enabled) {
      const position = entry.position;
      Promise.resolve().then(() => drain(position));
    }
    const { id } = entry;
    const options = content(entry);
    publish(entry, { type: 'close', reason });
    options.onClose?.({ id, reason });
    if (reason === 'swipeLeft') options.onSwipeLeft?.();
    if (reason === 'swipeRight') options.onSwipeRight?.();
    if (reason === 'action') options.action?.onClick();
    if (reason === 'cancel') options.cancel?.onClick();
    if (reason === 'autoClose') options.onAutoClose?.(id);
    if (
      reason === 'cancel' ||
      reason === 'swipeLeft' ||
      reason === 'swipeRight' ||
      reason === 'dismiss' ||
      reason === 'programmatic'
    )
      options.onDismiss?.(id);
  }

  function handleEvent({ id: key, type }: ToastEvent) {
    const entry = entries.get(key);
    if (!entry) return;
    if (type === 'removed') entries.delete(key);
    if (entry.closed) return;
    if (type === 'longPress') {
      entry.options.onLongPress?.();
      return;
    }
    if (type === 'press') {
      if (entry.options.expandedContent) {
        entry.expanded = !entry.expanded;
        render(entry, true);
      }
      publish(entry, { type });
      entry.options.onPress?.();
    } else close(entry, type);
  }

  const unsubscribe = backend.addListener(handleEvent);

  function dismiss(id?: ToastId): ToastId | undefined {
    const targets =
      id === undefined ? [...entries.values()] : [entries.get(String(id))];
    // Drop ownership before a synchronous backend can emit removal callbacks.
    for (const entry of targets) {
      if (entry) entries.delete(String(entry.id));
    }
    backend.dismiss(id === undefined ? null : String(id));
    for (const entry of targets) if (entry) close(entry, 'programmatic');
    return id;
  }

  function undo(
    title: string,
    { label = 'Undo', onUndo, onExpire, ...options }: UndoOptions
  ) {
    return show(title, 'default', {
      duration: 5000,
      countdown: 'bar',
      duplicateBehavior: 'allow',
      ...options,
      action: { label, onClick: onUndo },
      onAutoClose: (id) => {
        onExpire?.();
        options.onAutoClose?.(id);
      },
    });
  }

  function promiseState(state: PromiseToast) {
    return typeof state === 'string' ? { title: state } : state;
  }

  function promise<T>(
    value: Promise<T> | (() => Promise<T>),
    {
      loading,
      success,
      error,
      loadingDelay,
      minimumLoadingDuration = 0,
      ...options
    }: PromiseOptions<T>
  ): ToastId {
    const { title, ...start } = promiseState(loading);
    const id = show(title, 'loading', {
      dismissible: false,
      ...options,
      delay: loadingDelay ?? options.delay,
      ...start,
    });
    const key = String(id);
    const pending = Symbol();
    const initial = entries.get(key);
    if (initial) initial.pending = pending;

    function current() {
      const entry = entries.get(key);
      return entry && !entry.closed && entry.pending === pending
        ? entry
        : undefined;
    }
    function settle(state: PromiseToast, variant: 'success' | 'error') {
      const entry = current();
      if (!entry) return;
      const finish = () => {
        if (!current()) return;
        const { title: resultTitle, ...overrides } = promiseState(state);
        show(resultTitle, variant, { ...options, delay: 0, ...overrides, id });
      };
      const remaining =
        entry.shownAt === undefined
          ? 0
          : entry.shownAt + minimumLoadingDuration - Date.now();
      if (remaining > 0) setTimeout(finish, remaining);
      else finish();
    }
    new Promise<T>((resolve) =>
      resolve(typeof value === 'function' ? value() : value)
    ).then(
      (result) => {
        if (current())
          settle(
            typeof success === 'function' ? success(result) : success,
            'success'
          );
      },
      (reason) => {
        if (current())
          settle(typeof error === 'function' ? error(reason) : error, 'error');
      }
    );
    return id;
  }

  function reset() {
    for (const entry of entries.values()) clearTimeout(entry.wake);
    entries.clear();
    lastPresentation.clear();
    backend.dismiss(null);
  }
  function dispose() {
    unsubscribe();
    observers.clear();
    reset();
  }

  return Object.assign(
    (title: string, options?: ToastOptions) => show(title, 'default', options),
    {
      success: (title: string, options?: ToastOptions) =>
        show(title, 'success', options),
      error: (title: string, options?: ToastOptions) =>
        show(title, 'error', options),
      warning: (title: string, options?: ToastOptions) =>
        show(title, 'warning', options),
      info: (title: string, options?: ToastOptions) =>
        show(title, 'info', options),
      loading: (title: string, options?: ToastOptions) =>
        show(title, 'loading', options),
      reset,
      dispose,
      message,
      live,
      progress: showProgress,
      update,
      undo,
      promise,
      dismiss,
      dismissAll: () => dismiss(),
      dismissGroup,
      getActive,
      getState,
      subscribe,
      pause: (id: ToastId) => setPaused(id, true),
      resume: (id: ToastId) => setPaused(id, false),
      isActive: (id: ToastId) => !!getState(id),
      wiggle: (id: ToastId) => backend.wiggle(String(id)),
    }
  );
}
