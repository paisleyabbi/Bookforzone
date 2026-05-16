import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus,
  List,
  LayoutGrid,
  BookOpen,
  AlertCircle,
  RotateCcw,
  SlidersHorizontal,
  Layers,
} from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import { Header } from '../components/Header';
import { YellowHighlight } from '../components/common';
import { EventCard } from '../components/EventCard';
import { CalendarView } from '../components/CalendarView';
import type { EventRecord } from '../types';

export function Home({ admin }: { admin: boolean }) {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [listMode, setListMode] = useState<'list' | 'calendar'>('list');
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const doReset = async () => {
    if (!token) return;
    setResetting(true);
    try {
      setEvents(await api.seedDemo(token));
      toast('已重設示範資料');
    } catch (err) {
      toast(err instanceof Error ? err.message : '重設失敗', 'error');
    } finally {
      setResetting(false);
      setConfirmReset(false);
    }
  };

  const [webhook, setWebhook] = useState('');
  const [webhookSaved, setWebhookSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .listEvents()
      .then((e) => {
        if (alive) setEvents(e);
      })
      .catch((err) => toast(err.message || '載入失敗', 'error'))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [toast]);

  useEffect(() => {
    if (!admin || !token) return;
    api
      .getSettings(token)
      .then((s) => setWebhook(s.webhookUrl))
      .catch(() => {});
  }, [admin, token]);

  const saveWebhook = async () => {
    if (!token) return;
    try {
      const s = await api.setSettings(webhook.trim(), token);
      setWebhook(s.webhookUrl);
      setWebhookSaved(true);
      setTimeout(() => setWebhookSaved(false), 1800);
    } catch (err) {
      toast(err instanceof Error ? err.message : '儲存失敗', 'error');
    }
  };

  const base = admin ? `/admin/${token}` : '';
  const openEvent = (id: string) => nav(`${base}/e/${id}`);

  const sorted = [...events].sort(
    (a, b) =>
      (new Date(a.startAt).getTime() || 0) -
      (new Date(b.startAt).getTime() || 0),
  );
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const upcoming = sorted.filter(
    (e) => (new Date(e.startAt).getTime() || 0) >= dayAgo,
  );
  const past = sorted.filter(
    (e) => (new Date(e.startAt).getTime() || 0) < dayAgo,
  );

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header adminToken={admin ? token : undefined} />
      <main className="max-w-2xl mx-auto px-4 py-5">
        {loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between mb-4 gap-2">
              <h2
                style={{
                  fontFamily: FONT.body,
                  color: C.ink,
                  fontWeight: 900,
                  fontSize: '22px',
                  letterSpacing: '-0.01em',
                }}
              >
                活動<YellowHighlight>表</YellowHighlight>
              </h2>
              <div className="flex flex-wrap items-center gap-1">
                <div
                  className="flex"
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: '4px',
                    padding: '2px',
                  }}
                >
                  <button
                    onClick={() => setListMode('list')}
                    className="flex items-center gap-1 px-2 py-1 text-xs"
                    style={{
                      background: listMode === 'list' ? C.navy : 'transparent',
                      color: listMode === 'list' ? 'white' : C.inkSoft,
                      borderRadius: '3px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                    }}
                  >
                    <List size={12} /> 清單
                  </button>
                  <button
                    onClick={() => setListMode('calendar')}
                    className="flex items-center gap-1 px-2 py-1 text-xs"
                    style={{
                      background:
                        listMode === 'calendar' ? C.navy : 'transparent',
                      color: listMode === 'calendar' ? 'white' : C.inkSoft,
                      borderRadius: '3px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                    }}
                  >
                    <LayoutGrid size={12} /> 日曆
                  </button>
                </div>
                {admin && (
                  <>
                    <button
                      onClick={() => nav(`${base}/profiles`)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 shrink-0 whitespace-nowrap"
                      style={{
                        color: C.navy,
                        background: C.card,
                        border: `1px solid ${C.navy}33`,
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      <SlidersHorizontal size={13} /> 設定檔
                    </button>
                    <button
                      onClick={() => nav(`${base}/batch`)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 shrink-0 whitespace-nowrap"
                      style={{
                        color: C.navy,
                        background: C.card,
                        border: `1px solid ${C.navy}33`,
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      <Layers size={13} /> 批量
                    </button>
                    <button
                      onClick={() => nav(`${base}/new`)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 shrink-0 whitespace-nowrap"
                      style={{
                        background: C.navy,
                        color: 'white',
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      <Plus size={13} /> 新增
                    </button>
                  </>
                )}
              </div>
            </div>

            {listMode === 'calendar' ? (
              <CalendarView
                events={events}
                onEventClick={openEvent}
                currentMonth={calMonth}
                onMonthChange={setCalMonth}
              />
            ) : (
              <>
                {upcoming.length === 0 ? (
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
                    <BookOpen
                      size={28}
                      className="mx-auto mb-2 opacity-50"
                    />
                    <p className="text-sm">暫無即將舉行嘅活動</p>
                    {admin && (
                      <p className="text-xs mt-1">點擊「新增」開始</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {upcoming.map((ev) => (
                      <EventCard
                        key={ev.id}
                        ev={ev}
                        onOpen={() => openEvent(ev.id)}
                      />
                    ))}
                  </div>
                )}

                {past.length > 0 && (
                  <>
                    <h2
                      className="mt-8 mb-3"
                      style={{
                        fontFamily: FONT.body,
                        color: C.muted,
                        fontWeight: 800,
                        fontSize: '14px',
                        letterSpacing: '0.05em',
                      }}
                    >
                      過往活動
                    </h2>
                    <div className="space-y-3 opacity-60">
                      {past
                        .slice(-3)
                        .reverse()
                        .map((ev) => (
                          <EventCard
                            key={ev.id}
                            ev={ev}
                            onOpen={() => openEvent(ev.id)}
                          />
                        ))}
                    </div>
                  </>
                )}
              </>
            )}

            <div
              className="mt-10 pt-6 text-xs"
              style={{
                borderTop: `1px solid ${C.borderSoft}`,
                color: C.muted,
                fontFamily: FONT.body,
              }}
            >
              <div className="flex items-start gap-2">
                <AlertCircle size={12} className="mt-0.5 shrink-0" />
                <span>
                  示範版本：所有人睇到同一份即時資料。揀位即時鎖定，唔會撞位，亦唔使再喺
                  WhatsApp 群組洗版。
                </span>
              </div>
              {admin && (
                <div
                  className="mt-4 p-3"
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: '6px',
                  }}
                >
                  <div
                    className="mb-1"
                    style={{
                      color: C.navy,
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                    }}
                  >
                    通知 Webhook（選填）
                  </div>
                  <p className="mb-2" style={{ color: C.muted }}>
                    填上一個 Webhook URL（Zapier / Make / Telegram bot
                    等）。活動爆滿、或爆滿後有人取消空出位時，系統會
                    POST 通知去呢個 URL（包埋候補名單）。
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      value={webhook}
                      onChange={(e) => setWebhook(e.target.value)}
                      placeholder="https://hooks.example.com/..."
                      className="flex-1 px-2 py-1.5 focus:outline-none"
                      style={{
                        background: 'white',
                        border: `1px solid ${C.border}`,
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        color: C.ink,
                        fontSize: '12px',
                      }}
                    />
                    <button
                      onClick={saveWebhook}
                      className="px-3 py-1.5"
                      style={{
                        background: C.navy,
                        color: 'white',
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      {webhookSaved ? '已儲存' : '儲存'}
                    </button>
                  </div>
                </div>
              )}
              {admin && (
                <div className="flex gap-3 mt-3">
                  {!confirmReset ? (
                    <button
                      onClick={() => setConfirmReset(true)}
                      className="flex items-center gap-1 hover:underline"
                      style={{ color: C.muted }}
                    >
                      <RotateCcw size={11} /> 重設示範資料
                    </button>
                  ) : (
                    <>
                      <span>確定重設成 3 個示範活動?</span>
                      <button
                        onClick={doReset}
                        disabled={resetting}
                        style={{ color: C.navy, fontWeight: 700 }}
                        className="hover:underline"
                      >
                        {resetting ? '重設中⋯' : '確定'}
                      </button>
                      <button
                        onClick={() => setConfirmReset(false)}
                        style={{ color: C.muted }}
                        className="hover:underline"
                      >
                        取消
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
