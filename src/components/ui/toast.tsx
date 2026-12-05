"use client";

import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";

export const TOAST_DURATION = 4200;

export type ToastVariant = "success" | "info" | "warning" | "error";

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastOptions = {
  title: string;
  description?: string;
  variant?: ToastVariant;
  action?: ToastAction;
  duration?: number;
};

type ToastItem = {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
  expiresAt: number;
};

type ToastContextValue = {
  toast: (options: ToastOptions) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_ICON: Record<ToastVariant, LucideIcon> = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
};

const VARIANT_ICON_CLASS: Record<ToastVariant, string> = {
  success: "text-success dark:text-success",
  info: "text-info dark:text-info",
  warning: "text-warning dark:text-warning",
  error: "text-error dark:text-error",
};

function subscribeMount(onStoreChange: () => void): () => void {
  const timer = window.setTimeout(onStoreChange, 0);
  return () => window.clearTimeout(timer);
}

function useIsMounted(): boolean {
  return useSyncExternalStore(
    subscribeMount,
    () => true,
    () => false,
  );
}

function subscribeReducedMotion(callback: () => void): () => void {
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type ToastRowProps = {
  item: ToastItem;
  prefersReducedMotion: boolean;
  onDismiss: (id: number) => void;
};

function ToastRow({ item, prefersReducedMotion, onDismiss }: ToastRowProps) {
  const Icon = VARIANT_ICON[item.variant];

  return (
    <div
      role="status"
      aria-live={item.variant === "error" ? "assertive" : "polite"}
      className={`pointer-events-auto flex w-fit max-w-full items-center gap-2.5 rounded-full border border-slate-900/5 bg-white py-2.5 pl-3.5 pr-3 text-slate-900 shadow-[0_12px_30px_rgba(19,25,39,0.14),0_2px_7px_rgba(19,25,39,0.07)] dark:border-white/10 dark:bg-slate-900 dark:text-slate-50 dark:shadow-[0_12px_32px_rgba(0,0,0,0.45),0_2px_7px_rgba(0,0,0,0.3)] ${
        prefersReducedMotion ? "" : "ui-toast-enter"
      }`}
    >
      <Icon
        className={`h-5 w-5 shrink-0 ${VARIANT_ICON_CLASS[item.variant]}`}
        strokeWidth={1.8}
      />
      <div className="min-w-0">
        <p className="text-[13px] font-bold leading-snug">{item.title}</p>
        {item.description ? (
          <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
            {item.description}
          </p>
        ) : null}
      </div>
      {item.action ? (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            onDismiss(item.id);
          }}
          className="ml-1 h-6 shrink-0 rounded-full px-2.5 text-[12px] font-medium text-info transition-colors hover:bg-slate-900/5 dark:text-blue-400 dark:hover:bg-white/10"
        >
          {item.action.label}
        </button>
      ) : null}
      <button
        type="button"
        aria-label="关闭提示"
        onClick={() => onDismiss(item.id)}
        className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-slate-400 opacity-70 transition-opacity hover:bg-slate-500/15 hover:opacity-100 dark:text-slate-400 dark:hover:bg-white/10"
      >
        <X className="h-3 w-3" strokeWidth={2} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const isMounted = useIsMounted();
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const nextIdRef = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setToasts((current) => current.filter((item) => item.expiresAt > now));
    }, 300);
    return () => window.clearInterval(timer);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((options: ToastOptions) => {
    const id = nextIdRef.current++;
    const duration = options.duration ?? TOAST_DURATION;
    const item: ToastItem = {
      id,
      title: options.title,
      description: options.description,
      variant: options.variant ?? "info",
      action: options.action,
      expiresAt: Date.now() + duration,
    };
    setToasts((current) => [...current, item]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {isMounted
        ? createPortal(
            <div className="toast-host pointer-events-none fixed left-1/2 top-[22px] z-[60] flex w-max max-w-[calc(100vw-28px)] -translate-x-1/2 flex-col items-center gap-2.5">
              {toasts.map((item) => (
                <ToastRow
                  key={item.id}
                  item={item}
                  prefersReducedMotion={prefersReducedMotion}
                  onDismiss={dismiss}
                />
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast 必须在 ToastProvider 内使用");
  }
  return context;
}
