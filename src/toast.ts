import { backend } from './backend';
import type { ToastEvent } from './backendTypes';
import { clampProgress } from './presets';
import { duplicatePolicy, resolveToast } from './resolve';
import type {
  PromiseOptions,
  ToastId,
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
  lastShown: number;
  count: number;
  variant: ToastVariant;
  options: ToastOptions;
  /** Set once the toast has been dismissed, so callbacks fire only once. */
  closed: boolean;
};

const entries = new Map<string, Entry>();
let nextId = 1;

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
  entries.set(key, entry);
  backend.show(resolved);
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

function close(key: string, notify: (entry: Entry) => void): void {
  const entry = entries.get(key);
  if (!entry || entry.closed) return;
  entry.closed = true;
  notify(entry);
}

function handleEvent({ id: key, type }: ToastEvent): void {
  const entry = entries.get(key);
  if (!entry) return;

  switch (type) {
    case 'press':
      entry.options.onPress?.();
      break;
    case 'action':
      close(key, ({ options }) => options.action?.onClick());
      break;
    case 'cancel':
      close(key, ({ id, options }) => {
        options.cancel?.onClick();
        options.onDismiss?.(id);
      });
      break;
    case 'dismiss':
      close(key, ({ id, options }) => options.onDismiss?.(id));
      break;
    case 'autoClose':
      close(key, ({ id, options }) => options.onAutoClose?.(id));
      break;
    case 'removed':
      entries.delete(key);
      break;
  }
}

backend.addListener(handleEvent);

function dismiss(id?: ToastId): ToastId | undefined {
  if (id === undefined) {
    for (const key of entries.keys()) {
      close(key, (entry) => entry.options.onDismiss?.(entry.id));
    }
    backend.dismiss(null);
    return undefined;
  }

  const key = String(id);
  close(key, (entry) => entry.options.onDismiss?.(entry.id));
  backend.dismiss(key);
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
    wiggle: (id: ToastId) => backend.wiggle(String(id)),
  }
);
