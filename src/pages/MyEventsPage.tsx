import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Link2 } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { getStoredMember } from '../lib/access';
import { Header } from '../components/Header';
import { EventCard } from '../components/EventCard';
import { YellowHighlight } from '../components/common';
import { useToast } from '../components/Toast';
import type { EventRecord } from '../types';

const NAME_KEY = 'bfz_myname';
const getStoredName = () => {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
};

const matches = (claimed: string | null, name: string) =>
  !!claimed && claimed.trim().toLowerCase() === name.trim().toLowerCase();

export function MyEventsPage() {
  const nav = useNavigate();
  const toast = useToast();
  const [all, setAll] = useState<EventRecord[]>([]);
  const [name, setName] = useState(getStoredName);
  const [query, setQuery] = useState(getStoredName);
  const [linking, setLinking] = useState(false);
  const member = getStoredMember();

  useEffect(() => {
    let alive = true;
    api
      .listEvents()
      .then((e) => alive && setAll(e))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const run = () => {
    const q = name.trim();
    setQuery(q);
    try {
      localStorage.setItem(NAME_KEY, q);
    } catch {
      /* ignore */
    }
  };

  const mine = query
    ? all.filter((ev) =>
        (ev.sections || []).some((s) =>
          s.slots.some((sl) => matches(sl.claimedBy, query)),
        ),
      )
    : [];

  const link = async () => {
    if (!member || !query || linking) return;
    setLinking(true);
    try {
      const r = await api.linkRegistrations(member, query);
      toast(
        r.linked > 0
          ? `已連結 ${r.linked} 個報名到你嘅帳號`
          : '冇新嘅報名需要連結',
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : '連結失敗', 'error');
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header />
      <main className="max-w-2xl mx-auto px-4 py-6">
        <h1
          style={{
            fontFamily: FONT.body,
            color: C.ink,
            fontWeight: 900,
            fontSize: '22px',
            marginBottom: '6px',
          }}
        >
          我嘅<YellowHighlight>報名</YellowHighlight>
        </h1>
        <p
          className="text-sm mb-4"
          style={{ color: C.inkSoft, fontFamily: FONT.body }}
        >
          輸入你喺報名表填過嘅名，就會列出你參加緊嘅活動。
        </p>

        <div className="flex gap-2 mb-5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="你喺報名表填過嘅名"
            className="flex-1 px-3 py-2.5 focus:outline-none"
            style={{
              background: 'white',
              border: `1px solid ${C.border}`,
              borderRadius: '6px',
              fontFamily: FONT.body,
              color: C.ink,
              fontSize: '15px',
            }}
          />
          <button
            onClick={run}
            disabled={!name.trim()}
            className="flex items-center gap-1 px-4 text-sm shrink-0"
            style={{
              background: C.navy,
              color: 'white',
              borderRadius: '6px',
              fontFamily: FONT.body,
              fontWeight: 700,
              opacity: name.trim() ? 1 : 0.5,
            }}
          >
            <Search size={14} /> 搵
          </button>
        </div>

        {query && (
          <>
            <div
              className="flex items-center justify-between mb-3 flex-wrap gap-2"
            >
              <span
                className="text-sm"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                以「{query}」搵到 {mine.length} 個活動
              </span>
              {member && mine.length > 0 && (
                <button
                  onClick={link}
                  disabled={linking}
                  className="flex items-center gap-1 text-xs px-3 py-1.5"
                  style={{
                    background: C.card,
                    color: C.navy,
                    border: `1px solid ${C.navy}33`,
                    borderRadius: '999px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    opacity: linking ? 0.5 : 1,
                  }}
                  title={`連結到帳號 ${member}`}
                >
                  <Link2 size={12} /> 呢啲係我嘅報名，連結到我帳號
                </button>
              )}
            </div>
            {mine.length === 0 ? (
              <div
                className="text-center py-12 px-4"
                style={{
                  color: C.muted,
                  background: C.card,
                  border: `1px dashed ${C.border}`,
                  borderRadius: '6px',
                  fontFamily: FONT.body,
                }}
              >
                <p className="text-sm">搵唔到用「{query}」報名嘅活動。</p>
              </div>
            ) : (
              <div className="space-y-3">
                {mine.map((ev) => (
                  <EventCard
                    key={ev.id}
                    ev={ev}
                    onOpen={() => nav(`/e/${ev.id}`)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
