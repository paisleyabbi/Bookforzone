import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { C, FONT } from '../theme';

type ModalReq = {
  title: string;
  lines?: string[];
  body?: React.ReactNode;
  confirmText?: string;
  cancelText?: string | null;
  danger?: boolean;
};

type ModalCtx = (req: ModalReq) => Promise<boolean>;

const Ctx = createContext<ModalCtx>(async () => false);

// Hook colocated with its provider by design; splitting would only
// affect dev fast-refresh of this single file.
// eslint-disable-next-line react-refresh/only-export-components
export const useModal = () => useContext(Ctx);

export function ModalProvider({ children }: { children: React.ReactNode }) {
  const [req, setReq] = useState<ModalReq | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});

  const show = useCallback<ModalCtx>((r) => {
    setReq(r);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (v: boolean) => {
    setReq(null);
    resolver.current(v);
  };

  return (
    <Ctx.Provider value={show}>
      {children}
      {req && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(15,23,41,0.45)' }}
          onClick={() => close(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full"
            style={{
              maxWidth: '380px',
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: '10px',
              padding: '20px',
              boxShadow: '0 12px 40px rgba(15,23,41,0.3)',
            }}
          >
            <h3
              style={{
                fontFamily: FONT.body,
                color: C.ink,
                fontWeight: 900,
                fontSize: '17px',
                marginBottom: '10px',
              }}
            >
              {req.title}
            </h3>
            {req.lines && req.lines.length > 0 && (
              <div
                className="space-y-1 mb-2"
                style={{
                  fontFamily: FONT.body,
                  color: C.inkSoft,
                  fontSize: '14px',
                  lineHeight: 1.6,
                }}
              >
                {req.lines.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
            )}
            {req.body && <div className="mb-2">{req.body}</div>}

            <div className="flex justify-end gap-2 mt-5">
              {req.cancelText !== null && (
                <button
                  onClick={() => close(false)}
                  className="px-4 py-2 text-sm"
                  style={{
                    color: C.inkSoft,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    border: `1px solid ${C.border}`,
                    borderRadius: '6px',
                    background: C.card,
                  }}
                >
                  {req.cancelText || '取消'}
                </button>
              )}
              <button
                onClick={() => close(true)}
                className="px-4 py-2 text-sm"
                style={{
                  color: 'white',
                  fontFamily: FONT.body,
                  fontWeight: 700,
                  borderRadius: '6px',
                  background: req.danger ? C.red : C.navy,
                }}
              >
                {req.confirmText || '確認'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
