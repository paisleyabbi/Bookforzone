import { createContext, useCallback, useContext, useState } from 'react';
import { C, FONT } from '../theme';

type ToastCtx = (msg: string, kind?: 'info' | 'error') => void;
const Ctx = createContext<ToastCtx>(() => {});

// Hook colocated with its provider by design; splitting would only
// affect dev fast-refresh of this single file.
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{
    msg: string;
    kind: 'info' | 'error';
  } | null>(null);

  const show = useCallback<ToastCtx>((msg, kind = 'info') => {
    setToast({ msg, kind });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 text-sm"
          style={{
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
            background: toast.kind === 'error' ? C.red : C.navy,
            color: 'white',
            borderRadius: '6px',
            fontFamily: FONT.body,
            fontWeight: 700,
            boxShadow: '0 6px 20px rgba(15,23,41,0.25)',
            maxWidth: '90vw',
          }}
        >
          {toast.msg}
        </div>
      )}
    </Ctx.Provider>
  );
}
