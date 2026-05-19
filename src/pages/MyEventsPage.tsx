import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Link2, CalendarCheck } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { getStoredMember } from '../lib/access';
import { getClaimerToken } from '../lib/identity';
import { findMyEvents } from '../lib/registrations';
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

function EventListBlock({
  items,
  emptyMsg,
  onOpen,
}: {
  items: EventRecord[];
  emptyMsg: string;
  onOpen: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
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
        <p className="text-sm">{emptyMsg}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {items.map((ev) => (
        <EventCard key={ev.id} ev={ev} onOpen={() => onOpen(ev.id)} />
      ))}
    </div>
  );
}

export function MyEventsPage() {
  const nav = useNavigate();
  const toast = useToast();
  const [all, setAll] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState(getStoredName);
  const [nameQuery, setNameQuery] = useState('');
  const [linking, setLinking] = useState(false);
  const member = getStoredMember();
  const claimerToken = useMemo(() => getClaimerToken(), []);

  useEffect(() => {
    let alive = true;
    api
      .listEvents()
      .then((e) => alive && setAll(e))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const autoMine = useMemo(
    () => findMyEvents(all, { claimerToken, memberUsername: member }),
    [all, claimerToken, member],
  );

  const nameMine = useMemo(() => {
    const q = nameQuery.trim();
    if (!q) return [];
    return findMyEvents(all, { claimerToken: '', name: q });
  }, [all, nameQuery]);

  const runNameSearch = () => {
    const q = name.trim();
    setNameQuery(q);
    try {
      localStorage.setItem(NAME_KEY, q);
    } catch {
      /* ignore */
    }
  };

  const link = async () => {
    const q = nameQuery.trim() || name.trim();
    if (!member || !q || linking) return;
    setLinking(true);
    try {
      const r = await api.linkRegistrations(member, q);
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

  const openEvent = (id: string) => nav(`/e/${id}`);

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
          我嘅<YellowHighlight>活動</YellowHighlight>
        </h1>
        <p
          className="text-sm mb-5"
          style={{ color: C.inkSoft, fontFamily: FONT.body }}
        >
          顯示你喺呢部裝置已成功報名嘅活動。如用另一部機報名過，可喺下面用報名表填過嘅名搜尋。
        </p>

        {loading ? (
          <p className="text-center py-12 text-sm" style={{ color: C.muted }}>
            載入中⋯⋯
          </p>
        ) : (
          <>
            <section className="mb-8">
              <div className="flex items-center gap-2 mb-3">
                <CalendarCheck size={16} style={{ color: C.navy }} />
                <h2
                  className="text-sm"
                  style={{
                    color: C.navy,
                    fontFamily: FONT.body,
                    fontWeight: 800,
                  }}
                >
                  此裝置報名（{autoMine.length}）
                </h2>
              </div>
              <EventListBlock
                items={autoMine}
                emptyMsg="你喺呢部裝置仲未報名任何活動。去活動表揀一個位報名啦。"
                onOpen={openEvent}
              />
            </section>

            <section
              className="pt-6"
              style={{ borderTop: `1px solid ${C.borderSoft}` }}
            >
              <h2
                className="text-sm mb-2"
                style={{
                  color: C.ink,
                  fontFamily: FONT.body,
                  fontWeight: 800,
                }}
              >
                用報名名搜尋（其他裝置）
              </h2>
              <p
                className="text-xs mb-3"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                輸入你喺報名表填過嘅名，搵其他裝置嘅報名記錄。
              </p>
              <div className="flex gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runNameSearch()}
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
                  onClick={runNameSearch}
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

              {nameQuery && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <span
                      className="text-sm"
                      style={{ color: C.muted, fontFamily: FONT.body }}
                    >
                      以「{nameQuery}」搵到 {nameMine.length} 個活動
                    </span>
                    {member && nameMine.length > 0 && (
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
                        <Link2 size={12} /> 連結到我帳號
                      </button>
                    )}
                  </div>
                  <EventListBlock
                    items={nameMine}
                    emptyMsg={`搵唔到用「${nameQuery}」報名嘅活動。`}
                    onOpen={openEvent}
                  />
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
