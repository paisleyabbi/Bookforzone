import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import { Header } from '../components/Header';
import { YellowHighlight } from '../components/common';
import { EventBrowser } from '../components/EventBrowser';
import type { EventRecord } from '../types';

export function MembersPage() {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [state, setState] = useState<'checking' | 'ok' | 'bad'>('checking');
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setState('bad');
      return;
    }
    api
      .memberCheck(token)
      .then((r) => setState(r.ok ? 'ok' : 'bad'))
      .catch(() => setState('bad'));
  }, [token]);

  useEffect(() => {
    if (state !== 'ok') return;
    let alive = true;
    api
      .listEvents()
      .then((all) => alive && setEvents(all))
      .catch((err) => toast(err.message || '載入失敗', 'error'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [state, toast]);

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header />
      <main className="max-w-2xl mx-auto px-4 py-5">
        {state === 'checking' ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            驗證中⋯⋯
          </div>
        ) : state === 'bad' ? (
          <div
            className="max-w-md mx-auto mt-12 text-center px-6 py-10"
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: '8px',
              fontFamily: FONT.body,
              color: C.inkSoft,
            }}
          >
            <p style={{ fontWeight: 800, color: C.ink, fontSize: '17px' }}>
              會員連結已失效
            </p>
            <p className="text-sm mt-2">
              會員專頁連結每月更新，請喺 WhatsApp 群組攞最新連結。
            </p>
          </div>
        ) : loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : (
          <>
            <h2
              className="mb-4"
              style={{
                fontFamily: FONT.body,
                color: C.ink,
                fontWeight: 900,
                fontSize: '22px',
                letterSpacing: '-0.01em',
              }}
            >
              會員<YellowHighlight>專頁</YellowHighlight>
            </h2>
            <EventBrowser
              events={events}
              openEvent={(id) => nav(`/e/${id}`)}
            />
          </>
        )}
      </main>
    </div>
  );
}
