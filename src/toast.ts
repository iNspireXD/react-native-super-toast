import { backend } from './backend';
import type { ToastEvent } from './backendTypes';
import { clampProgress } from './presets';
import { duplicatePolicy, resolveToast } from './resolve';
import type {
  PromiseOptions,
  ToastId,
  ToastState,
  ToastLifecycleEvent,
  ToastCloseReason,
  ToastOptions,
  ToastVariant,
  ToastProgressOptions,
  ToastUpdate,
} from './types';

type Entry = {
  id: ToastId;
  title: string;
  identity?: string;
  pending?: symbol;
  paused?: boolean;
  lastShown: number;
  count: number;
  variant: ToastVariant;
  options: ToastOptions;
  /** Set once the toast has been dismissed, so callbacks fire only once. */
  closed: boolean;
};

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
  backend.setPaused(String(id), paused);
  publish(entry, { type: paused ? 'pause' : 'resume' });
}

function dismissGroup(group: string) {
  for (const item of getActive()) if (item.group === group) dismiss(item.id);
}

function allocateId() {
  while (entries.has(String(nextId))) nextId++;
  return nextId++;
}

function render(entry: Entry, quiet = false) {
  const key = String(entry.id);
  const previous = entries.get(key);
  const sameVariant = previous?.variant === entry.variant && !previous.closed;
  const title =
    entry.count > 1 ? `${entry.title} ×${entry.count}` : entry.title;
  const resolved = resolveToast(
    key,
    title,
    entry.variant,
    entry.options,
    sameVariant
  );
  if (quiet) {
    resolved.haptic = 'none';
    resolved.iconAnimationDurationMs = 0;
  }
  if (previous?.paused && !previous.closed) entry.paused = true;
  entries.set(key, entry);
  backend.show(resolved);
  publish(entry, { type: previous && !previous.closed ? 'update' : 'show' });
  return entry.id;
}

function findDuplicate(identity: string, since: number) {
  let match: Entry | undefined;
  for (const entry of entries.values()) {
    if (entry.closed || entry.identity !== identity || entry.lastShown <= since)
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
    options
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
    backend.setProgress(key, progress);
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
  const { identity } = duplicatePolicy(title, variant, options);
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

function showProgress(title: string, options: ToastProgressOptions): ToastId {
  return show(title, 'loading', options);
}

function close(entry: Entry, reason: ToastCloseReason) {
  if (entry.closed) return;
  entry.closed = true;
  const { options, id } = entry;
  publish(entry, { type: 'close', reason });
  options.onClose?.({ id, reason });
  if (reason === 'action') options.action?.onClick();
  if (reason === 'cancel') options.cancel?.onClick();
  if (reason === 'autoClose') options.onAutoClose?.(id);
  if (reason === 'cancel' || reason === 'dismiss' || reason === 'programmatic')
    options.onDismiss?.(id);
}

function handleEvent({ id: key, type }: ToastEvent) {
  const entry = entries.get(key);
  if (!entry) return;
  if (type === 'removed') entries.delete(key);
  if (entry.closed) return;
  if (type === 'press') {
    publish(entry, { type });
    entry.options.onPress?.();
  } else close(entry, type);
}

backend.addListener(handleEvent);

function dismiss(id?: ToastId): ToastId | undefined {
  const targets =
    id === undefined ? [...entries.values()] : [entries.get(String(id))];
  backend.dismiss(id === undefined ? null : String(id));
  for (const entry of targets) if (entry) close(entry, 'programmatic');
  return id;
}

function promise<T>(
  value: Promise<T> | (() => Promise<T>),
  { loading, success, error, ...options }: PromiseOptions<T>
): ToastId {
  const id = show(loading, 'loading', { dismissible: false, ...options });
  const key = String(id);

  const pending = Symbol();
  const loadingEntry = entries.get(key);
  if (loadingEntry) loadingEntry.pending = pending;
  const settle = (title: string, variant: ToastVariant) => {
    const entry = entries.get(key);
    // A toast the user already dismissed stays dismissed.
    if (!entry || entry.closed || entry.pending !== pending) return;
    show(title, variant, { ...options, id });
  };

  new Promise<T>((resolve) =>
    resolve(typeof value === 'function' ? value() : value)
  ).then(
    (result) =>
      settle(
        typeof success === 'function' ? success(result) : success,
        'success'
      ),
    (reason: unknown) =>
      settle(typeof error === 'function' ? error(reason) : error, 'error')
  );

  return id;
}

type ShowToast = (title: string, options?: ToastOptions) => ToastId;

export const toast: ShowToast & {
  success: ShowToast;
  error: ShowToast;
  warning: ShowToast;
  info: ShowToast;
  loading: ShowToast;
  progress: typeof showProgress;
  update: typeof update;
  promise: typeof promise;
  dismiss: typeof dismiss;
  dismissAll: () => void;
  dismissGroup: typeof dismissGroup;
  pause: (id: ToastId) => void;
  resume: (id: ToastId) => void;
  isActive: (id: ToastId) => boolean;
  getState: typeof getState;
  getActive: typeof getActive;
  subscribe: typeof subscribe;
  wiggle: (id: ToastId) => void;
} = Object.assign(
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
    progress: showProgress,
    update,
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
