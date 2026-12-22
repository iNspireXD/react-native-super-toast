import { toast } from './toast';
import type {
  ToastOptions,
  ToastVariant,
  PromiseOptions,
  ToastProgressOptions,
  UndoOptions,
} from './types';

type VariantDefaults = ToastOptions & { variant?: ToastVariant };

/** Configured clients share the native host, IDs and lifecycle. */
export function createToast<
  V extends Record<string, VariantDefaults> = Record<never, never>,
>({ defaults = {}, variants }: { defaults?: ToastOptions; variants?: V } = {}) {
  type Name = ToastVariant | (keyof V & string);
  function show(
    title: string,
    { variant = 'default', ...options }: ToastOptions & { variant?: Name } = {}
  ) {
    const custom =
      variants && Object.prototype.hasOwnProperty.call(variants, variant)
        ? variants[variant]
        : undefined;
    const { variant: base, ...overrides } = custom ?? {};
    const kind = custom ? (base ?? 'default') : (variant as ToastVariant);
    const render = kind === 'default' ? toast : toast[kind];
    return render(title, { ...defaults, ...overrides, ...options });
  }
  const typed =
    (variant: ToastVariant) => (title: string, options?: ToastOptions) =>
      show(title, { ...options, variant });
  return Object.assign(typed('default'), {
    show,
    success: typed('success'),
    error: typed('error'),
    warning: typed('warning'),
    info: typed('info'),
    loading: typed('loading'),
    progress: (title: string, options: ToastProgressOptions) =>
      toast.progress(title, { ...defaults, ...options }),
    promise: <T>(
      work: Promise<T> | (() => Promise<T>),
      options: PromiseOptions<T>
    ) => toast.promise(work, { ...defaults, ...options }),
    undo: (title: string, options: UndoOptions) =>
      toast.undo(title, { ...defaults, ...options }),
    update: toast.update,
    dismiss: toast.dismiss,
  });
}
