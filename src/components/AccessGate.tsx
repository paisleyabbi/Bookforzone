import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import {
  getStoredMember,
  setStoredMember,
  type AccessPage,
} from '../lib/access';
import { CHANNELS } from '../lib/channels';
import { Header } from './Header';
import { YellowHighlight } from './common';

// Which gated page is this? `/m/...` ⇒ members; `/c/<slug>` ⇒ that channel
// (only the known ones). Anything else isn't a gated page.
function pageOf(pathname: string): AccessPage | null {
  if (pathname.startsWith('/m/')) return 'members';
  if (pathname.startsWith('/c/')) {
    const slug = pathname.split('/')[2] || '';
    if (CHANNELS.some((c) => c.slug === slug)) return slug as AccessPage;
  }
  return null;
}

export function AccessGate({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const page = pageOf(pathname);
  const [phase, setPhase] = useState<'checking' | 'need' | 'ok'>(() =>
    pageOf(pathname) ? 'checking' : 'ok',
  );
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Unknown slug etc. — not a gated page; let the child render (it shows
    // its own "channel not found"). Initial phase is already 'ok'.
    if (!page) return;
    let alive = true;
    api
      .getAccessConfig()
      .then((cfg) => {
        if (!alive) return;
        // This page doesn't require a login → open.
        if (!cfg.enabled[page]) {
          setPhase('ok');
          return;
        }
        const stored = getStoredMember();
        if (!stored) {
          setPhase('need');
          return;
        }
        return api
          .accessCheck(stored, page)
          .then((r) => {
            if (!alive) return;
            // Keep the stored username (it may be valid for other pages);
            // just prompt for one that can open this page.
            setPhase(r.ok ? 'ok' : 'need');
          })
          .catch(() => {
            if (alive) setPhase('need');
          });
      })
      .catch(() => {
        // Fail open: a transient config error must not lock everyone out
        // of an otherwise-public app (the gate is rudimentary by design).
        if (alive) setPhase('ok');
      });
    return () => {
      alive = false;
    };
  }, [page]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = input.trim();
    if (!u || busy || !page) return;
    setBusy(true);
    setError('');
    try {
      const r = await api.accessCheck(u, page);
      if (r.ok) {
        setStoredMember(u);
        setPhase('ok');
      } else {
        setError('呢個用戶名未獲授權進入呢一頁，請向管理員確認。');
      }
    } catch {
      setError('驗證失敗，請稍後再試。');
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'ok') return <>{children}</>;

  if (phase === 'checking') {
    return (
      <div className="min-h-screen" style={{ background: C.bg }}>
        <Header />
        <div
          className="text-center py-16"
          style={{ color: C.muted, fontFamily: FONT.body }}
        >
          驗證中⋯⋯
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header />
      <main className="max-w-md mx-auto px-4 py-16">
        <h1
          className="text-center"
          style={{
            fontFamily: FONT.body,
            color: C.ink,
            fontWeight: 900,
            fontSize: '22px',
            marginBottom: '8px',
          }}
        >
          會員<YellowHighlight>登入</YellowHighlight>
        </h1>
        <p
          className="text-center text-sm mb-6"
          style={{ color: C.inkSoft, fontFamily: FONT.body }}
        >
          請輸入你向管理員登記嘅專屬用戶名。
        </p>
        <form onSubmit={submit}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="你的用戶名"
            autoFocus
            className="w-full px-3 py-2.5 focus:outline-none"
            style={{
              background: 'white',
              border: `1px solid ${error ? C.red : C.border}`,
              borderRadius: '6px',
              fontFamily: FONT.body,
              color: C.ink,
              fontSize: '16px',
            }}
          />
          {error && (
            <p
              className="text-sm mt-2"
              style={{ color: C.red, fontFamily: FONT.body }}
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="w-full mt-4 py-2.5 text-sm"
            style={{
              background: C.navy,
              color: 'white',
              borderRadius: '6px',
              fontFamily: FONT.body,
              fontWeight: 700,
              opacity: busy || !input.trim() ? 0.5 : 1,
            }}
          >
            {busy ? '驗證中⋯⋯' : '進入'}
          </button>
        </form>
      </main>
    </div>
  );
}
