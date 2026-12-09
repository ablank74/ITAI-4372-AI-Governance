import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";

type Kind = "info" | "error";
interface ToastItem {
  id: number;
  kind: Kind;
  text: string;
}
interface ToastApi {
  info: (text: string) => void;
  error: (text: string) => void;
}

const Ctx = createContext<ToastApi>({ info: () => undefined, error: () => undefined });

export function useToast(): ToastApi {
  return useContext(Ctx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((kind: Kind, text: string) => {
    const id = Date.now() + Math.random();
    setItems((cur) => [...cur.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setItems((cur) => cur.filter((t) => t.id !== id)), 5500);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({ info: (t) => push("info", t), error: (t) => push("error", t) }),
    [push],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            {t.text}
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss message"
              onClick={() => setItems((cur) => cur.filter((x) => x.id !== t.id))}
            >
              x
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
