import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { XIcon } from "../components/Icons";

const ToastContext = createContext(null);

const STYLES = {
  info: "border-outline bg-surface-bright text-on-surface",
  success: "border-success/40 bg-success-container text-on-success-container",
  error: "border-error/40 bg-error-container text-on-error-container",
};

// small pop-up messages in the corner (pauses auto-dismiss while hovered)
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id, duration) => {
      const existing = timers.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
    },
    [dismiss]
  );

  const notify = useCallback(
    (message, type = "info", duration = 4500) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, message, type, duration }]);
      scheduleDismiss(id, duration);
    },
    [scheduleDismiss]
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            onMouseEnter={() => {
              const t = timers.current.get(toast.id);
              if (t) clearTimeout(t);
            }}
            onMouseLeave={() => scheduleDismiss(toast.id, 2000)}
            className={`pointer-events-auto flex animate-fade-in items-start gap-3 rounded-md border px-4 py-3 text-body-sm font-medium ${STYLES[toast.type]}`}
          >
            <p className="flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="rounded-xs p-0.5 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              aria-label="Dismiss"
            >
              <XIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
