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
  Share2,
  Filter,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { CHANNELS } from '../lib/channels';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { Header } from '../components/Header';
import { YellowHighlight } from '../components/common';
import { EventCard } from '../components/EventCard';
import { CalendarView } from '../components/CalendarView';
import { CATS, useEventBrowsing } from '../hooks/useEventBrowsing';
import type { EventRecord } from '../types';

export function Home({ admin }: { admin: boolean }) {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const modal = useModal();
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const b = useEventBrowsing(events);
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
  const [igEmbed, setIgEmbed] = useState('');
  const [igSaved, setIgSaved] = useState(false);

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
    api
      .getIgEmbed()
      .then((r) => setIgEmbed(r.url || ''))
      .catch(() => {});
  }, [admin, token]);

  const saveIgEmbed = async () => {
    if (!token) return;
    try {
      const r = await api.setIgEmbed(igEmbed.trim(), token);
      setIgEmbed(r.url);
      setIgSaved(true);
      setTimeout(() => setIgSaved(false), 1800);
    } catch (err) {
      toast(err instanceof Error ? err.message : '儲存失敗', 'error');
    }
  };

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

  const toggleSel = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const exitSelect = () => {
    setSelectMode(false);
    setSelected(new Set());
  };
  const cardClick = (id: string) =>
    selectMode ? toggleSel(id) : openEvent(id);

  const bulkChannels = async (
    mut: (cur: string[]) => string[],
    label: string,
  ) => {
    if (!token || selected.size === 0) return;
    setBulkBusy(true);
    try {
      const targets = events.filter((e) => selected.has(e.id));
      const results = await Promise.allSettled(
        targets.map((e) =>
          api.setEventChannels(e.id, mut(e.channels || []), token),
        ),
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      try {
        setEvents(await api.listEvents());
      } catch {
        /* keep the (now possibly stale) list; user can refresh */
      }
      toast(
        failed === 0
          ? `已更新 ${targets.length} 個活動：${label}`
          : `已更新 ${targets.length - failed} 個、失敗 ${failed} 個`,
        failed === 0 ? 'info' : 'error',
      );
      exitSelect();
    } finally {
      setBulkBusy(false);
    }
  };
  const bulkDelete = async () => {
    if (!token || selected.size === 0) return;
    const ok = await modal({
      title: `刪除 ${selected.size} 個活動？`,
      lines: ['此動作無法復原，所有報名資料會一併刪除。'],
      confirmText: '刪除',
      danger: true,
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const ids = [...selected];
      const results = await Promise.allSettled(
        ids.map((id) => api.deleteEvent(id, token)),
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      try {
        setEvents(await api.listEvents());
      } catch {
        /* keep the (now possibly stale) list; user can refresh */
      }
      toast(
        failed === 0
          ? `已刪除 ${ids.length} 個活動`
          : `已刪除 ${ids.length - failed} 個、失敗 ${failed} 個`,
        failed === 0 ? 'info' : 'error',
      );
      exitSelect();
    } finally {
      setBulkBusy(false);
    }
  };
  const addChannel = (slug: string) => (cur: string[]) =>
    cur.includes(slug) ? cur : [...cur, slug];

  const renderCard = (ev: EventRecord) => {
    const sel = selected.has(ev.id);
    return (
      <div
        key={ev.id}
        className="relative"
        style={{
          borderRadius: '6px',
          outline:
            selectMode && sel ? `2px solid ${C.navy}` : '2px solid transparent',
        }}
      >
        {selectMode && (
          <span
            className="absolute z-10 flex items-center justify-center"
            style={{
              top: '8px',
              left: '8px',
              width: '22px',
              height: '22px',
              borderRadius: '4px',
              background: sel ? C.navy : C.card,
              border: `1px solid ${sel ? C.navy : C.border}`,
              color: 'white',
              pointerEvents: 'none',
            }}
          >
            {sel ? <CheckSquare size={14} /> : <Square size={14} />}
          </span>
        )}
        <EventCard
          ev={ev}
          onOpen={() => cardClick(ev.id)}
          showChannels={admin}
        />
      </div>
    );
  };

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
                    onClick={() => b.setListMode('list')}
                    className="flex items-center gap-1 px-2 py-1 text-xs"
                    style={{
                      background:
                        b.listMode === 'list' ? C.navy : 'transparent',
                      color: b.listMode === 'list' ? 'white' : C.inkSoft,
                      borderRadius: '3px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                    }}
                  >
                    <List size={12} /> 清單
                  </button>
                  <button
                    onClick={() => b.setListMode('calendar')}
                    className="flex items-center gap-1 px-2 py-1 text-xs"
                    style={{
                      background:
                        b.listMode === 'calendar' ? C.navy : 'transparent',
                      color: b.listMode === 'calendar' ? 'white' : C.inkSoft,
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
                      onClick={() => nav(`${base}/channels`)}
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
                      <Share2 size={13} /> 頻道
                    </button>
                    <button
                      onClick={() => nav(`${base}/members`)}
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
                      <Users size={13} /> 會員
                    </button>
                    <button
                      onClick={() =>
                        selectMode ? exitSelect() : setSelectMode(true)
                      }
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 shrink-0 whitespace-nowrap"
                      style={{
                        color: selectMode ? 'white' : C.navy,
                        background: selectMode ? C.navy : C.card,
                        border: `1px solid ${C.navy}33`,
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      <CheckSquare size={13} />{' '}
                      {selectMode ? '完成' : '選取'}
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

            <div className="mb-4 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter
                  size={14}
                  style={{ color: b.cats.size ? C.navy : C.muted }}
                />
                <button
                  onClick={b.clearCats}
                  className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                  style={{
                    background: b.cats.size === 0 ? C.navy : C.card,
                    color: b.cats.size === 0 ? 'white' : C.inkSoft,
                    border: `1px solid ${
                      b.cats.size === 0 ? C.navy : C.border
                    }`,
                    borderRadius: '999px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  全部
                </button>
                {CATS.map((c) => {
                  const on = b.cats.has(c.key);
                  return (
                    <button
                      key={c.key}
                      onClick={() => b.toggleCat(c.key)}
                      className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                      style={{
                        background: on ? C.navy : C.card,
                        color: on ? 'white' : C.inkSoft,
                        border: `1px solid ${on ? C.navy : C.border}`,
                        borderRadius: '999px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>

              {b.listMode === 'list' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={b.clearMonth}
                    className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                    style={{
                      background: !b.listMonth ? C.navy : C.card,
                      color: !b.listMonth ? 'white' : C.inkSoft,
                      border: `1px solid ${
                        !b.listMonth ? C.navy : C.border
                      }`,
                      borderRadius: '999px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                    }}
                  >
                    全部月份
                  </button>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    style={{
                      background: C.card,
                      border: `1px solid ${
                        b.isCurMonth ? C.yellow : C.border
                      }`,
                      borderRadius: '999px',
                      padding: '2px',
                    }}
                  >
                    <button
                      onClick={() => b.stepMonth(-1)}
                      className="p-1"
                      style={{ color: C.navy }}
                      title="上個月"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span
                      className="text-xs px-1 whitespace-nowrap"
                      style={{
                        fontFamily: FONT.body,
                        color: C.ink,
                        fontWeight: 800,
                        minWidth: '78px',
                        textAlign: 'center',
                      }}
                    >
                      {b.listMonth
                        ? `${b.listMonth.getMonth() + 1}月 ${b.listMonth.getFullYear()}`
                        : `${b.now.getMonth() + 1}月 ${b.now.getFullYear()}`}
                      {b.isCurMonth && (
                        <span
                          className="ml-1 px-1"
                          style={{
                            background: C.yellow,
                            color: C.ink,
                            borderRadius: '3px',
                            fontWeight: 800,
                          }}
                        >
                          本月
                        </span>
                      )}
                    </span>
                    <button
                      onClick={() => b.stepMonth(1)}
                      className="p-1"
                      style={{ color: C.navy }}
                      title="下個月"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                  {!b.isCurMonth && (
                    <button
                      onClick={b.jumpThisMonth}
                      className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                      style={{
                        color: C.navy,
                        background: C.card,
                        border: `1px solid ${C.navy}33`,
                        borderRadius: '999px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      本月
                    </button>
                  )}
                </div>
              )}
            </div>

            {selectMode && (
              <div
                className="sticky top-2 z-20 mb-3 p-2.5 flex flex-wrap items-center gap-1.5"
                style={{
                  background: C.card,
                  border: `1px solid ${C.navy}33`,
                  borderRadius: '6px',
                  boxShadow: '0 4px 14px rgba(15,23,41,0.12)',
                }}
              >
                <span
                  className="text-xs px-1 whitespace-nowrap"
                  style={{
                    color: C.ink,
                    fontFamily: FONT.body,
                    fontWeight: 800,
                  }}
                >
                  已選 {selected.size}
                </span>
                <button
                  onClick={() =>
                    setSelected(new Set(b.visible.map((e) => e.id)))
                  }
                  className="text-xs px-2 py-1 whitespace-nowrap"
                  style={{
                    color: C.navy,
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: '999px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  全選
                </button>
                <div className="flex-1" />
                {CHANNELS.map((ch) => (
                  <button
                    key={ch.slug}
                    disabled={bulkBusy || selected.size === 0}
                    onClick={() =>
                      bulkChannels(
                        addChannel(ch.slug),
                        `發佈到${ch.name}`,
                      )
                    }
                    className="text-xs px-2.5 py-1.5 whitespace-nowrap"
                    style={{
                      color: 'white',
                      background: C.navy,
                      borderRadius: '4px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                      opacity: bulkBusy || selected.size === 0 ? 0.5 : 1,
                    }}
                  >
                    發佈→{ch.name}
                  </button>
                ))}
                <button
                  disabled={bulkBusy || selected.size === 0}
                  onClick={() => bulkChannels(() => [], '收回（僅會員）')}
                  className="text-xs px-2.5 py-1.5 whitespace-nowrap"
                  style={{
                    color: C.navy,
                    background: C.card,
                    border: `1px solid ${C.navy}33`,
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    opacity: bulkBusy || selected.size === 0 ? 0.5 : 1,
                  }}
                >
                  收回（僅會員）
                </button>
                <button
                  disabled={bulkBusy || selected.size === 0}
                  onClick={bulkDelete}
                  className="flex items-center gap-1 text-xs px-2.5 py-1.5 whitespace-nowrap"
                  style={{
                    color: 'white',
                    background: C.red,
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    opacity: bulkBusy || selected.size === 0 ? 0.5 : 1,
                  }}
                >
                  <Trash2 size={12} /> 刪除
                </button>
              </div>
            )}

            {b.listMode === 'calendar' ? (
              <CalendarView
                events={b.calEvents}
                onEventClick={openEvent}
                currentMonth={b.calMonth}
                onMonthChange={b.setCalMonth}
              />
            ) : (
              <>
                {b.upcoming.length === 0 ? (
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
                    <p className="text-sm">
                      {b.filterActive
                        ? '呢個篩選/月份冇即將舉行嘅活動'
                        : '暫無即將舉行嘅活動'}
                    </p>
                    {admin && !b.filterActive && (
                      <p className="text-xs mt-1">點擊「新增」開始</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {b.upcoming.map((ev) => renderCard(ev))}
                  </div>
                )}

                {b.past.length > 0 && (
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
                      {b.pastShown.map((ev) => renderCard(ev))}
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
                <div
                  className="mt-3 p-3"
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
                    首頁 Instagram 帖子（選填）
                  </div>
                  <p className="mb-2" style={{ color: C.muted }}>
                    貼上一條 Instagram 帖子連結（例如
                    https://www.instagram.com/p/XXXX/），首頁就會嵌入呢個帖子。
                    想換帖子只需貼上新連結再儲存；清空輸入框可移除。
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      value={igEmbed}
                      onChange={(e) => setIgEmbed(e.target.value)}
                      placeholder="https://www.instagram.com/p/XXXX/"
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
                      onClick={saveIgEmbed}
                      className="px-3 py-1.5"
                      style={{
                        background: C.navy,
                        color: 'white',
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      {igSaved ? '已儲存' : '儲存'}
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
