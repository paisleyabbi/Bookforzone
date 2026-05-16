import { useState } from 'react';
import {
  List,
  LayoutGrid,
  BookOpen,
  Filter,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { C, FONT } from '../theme';
import { EventCard } from './EventCard';
import { CalendarView } from './CalendarView';
import type { EventRecord } from '../types';

type Cat = 'reading' | 'boardgame' | 'mystery';
const CATS: { key: Cat; label: string; types: string[] }[] = [
  { key: 'reading', label: '讀書會', types: ['bookclub', 'coffee', 'english'] },
  { key: 'boardgame', label: '桌遊', types: ['broadgame', 'boardgame'] },
  {
    key: 'mystery',
    label: '劇本殺',
    types: ['mystery_long', 'mystery_short'],
  },
];
const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

export function EventBrowser({
  events,
  openEvent,
  showCategoryFilter = true,
}: {
  events: EventRecord[];
  openEvent: (id: string) => void;
  showCategoryFilter?: boolean;
}) {
  const [listMode, setListMode] = useState<'list' | 'calendar'>('list');
  const [calMonth, setCalMonth] = useState(() => monthStart(new Date()));
  const [cats, setCats] = useState<Set<Cat>>(new Set());
  const [listMonth, setListMonth] = useState<Date | null>(null);

  const toggleCat = (c: Cat) =>
    setCats((prev) => {
      const n = new Set(prev);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      return n;
    });

  const now = new Date();
  const isCurMonth =
    !!listMonth &&
    listMonth.getFullYear() === now.getFullYear() &&
    listMonth.getMonth() === now.getMonth();
  const stepMonth = (delta: number) =>
    setListMonth((m) => {
      const b = m || monthStart(now);
      return new Date(b.getFullYear(), b.getMonth() + delta, 1);
    });

  const selectedTypes = new Set<string>();
  cats.forEach((c) =>
    CATS.find((x) => x.key === c)?.types.forEach((t) => selectedTypes.add(t)),
  );
  const typeOK = (ev: EventRecord) =>
    !showCategoryFilter ||
    cats.size === 0 ||
    ev.type === 'gathering' ||
    selectedTypes.has(ev.type);
  const monthOK = (ev: EventRecord) => {
    if (!listMonth) return true;
    const d = new Date(ev.startAt);
    return (
      !isNaN(d.getTime()) &&
      d.getFullYear() === listMonth.getFullYear() &&
      d.getMonth() === listMonth.getMonth()
    );
  };

  const sorted = [...events].sort(
    (a, b) =>
      (new Date(a.startAt).getTime() || 0) -
      (new Date(b.startAt).getTime() || 0),
  );
  const calEvents = sorted.filter(typeOK);
  const visible = sorted.filter((e) => typeOK(e) && monthOK(e));
  const [dayAgo] = useState(() => Date.now() - 24 * 60 * 60 * 1000);
  const isPast = (e: EventRecord) =>
    (new Date(e.startAt).getTime() || 0) < dayAgo;
  const upcoming = visible.filter((e) => !isPast(e));
  const past = visible.filter((e) => isPast(e));
  const filterActive = cats.size > 0 || !!listMonth;

  const pill = (active: boolean) => ({
    background: active ? C.navy : C.card,
    color: active ? 'white' : C.inkSoft,
    border: `1px solid ${active ? C.navy : C.border}`,
    borderRadius: '999px',
    fontFamily: FONT.body,
    fontWeight: 700,
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between mb-4 gap-2">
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
              background: listMode === 'calendar' ? C.navy : 'transparent',
              color: listMode === 'calendar' ? 'white' : C.inkSoft,
              borderRadius: '3px',
              fontFamily: FONT.body,
              fontWeight: 700,
            }}
          >
            <LayoutGrid size={12} /> 日曆
          </button>
        </div>
      </div>

      <div className="mb-4 space-y-2">
        {showCategoryFilter && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter
              size={14}
              style={{ color: cats.size ? C.navy : C.muted }}
            />
            <button
              onClick={() => setCats(new Set())}
              className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
              style={pill(cats.size === 0)}
            >
              全部
            </button>
            {CATS.map((c) => (
              <button
                key={c.key}
                onClick={() => toggleCat(c.key)}
                className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                style={pill(cats.has(c.key))}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        {listMode === 'list' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setListMonth(null)}
              className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
              style={pill(!listMonth)}
            >
              全部月份
            </button>
            <div
              className="flex items-center gap-1 shrink-0"
              style={{
                background: C.card,
                border: `1px solid ${isCurMonth ? C.yellow : C.border}`,
                borderRadius: '999px',
                padding: '2px',
              }}
            >
              <button
                onClick={() => stepMonth(-1)}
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
                {listMonth
                  ? `${listMonth.getMonth() + 1}月 ${listMonth.getFullYear()}`
                  : `${now.getMonth() + 1}月 ${now.getFullYear()}`}
                {isCurMonth && (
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
                onClick={() => stepMonth(1)}
                className="p-1"
                style={{ color: C.navy }}
                title="下個月"
              >
                <ChevronRight size={14} />
              </button>
            </div>
            {!isCurMonth && (
              <button
                onClick={() => setListMonth(monthStart(now))}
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

      {listMode === 'calendar' ? (
        <CalendarView
          events={calEvents}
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
              <BookOpen size={28} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">
                {filterActive
                  ? '呢個篩選/月份冇即將舉行嘅活動'
                  : '暫無即將舉行嘅活動'}
              </p>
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
                {(listMonth
                  ? [...past].reverse()
                  : past.slice(-3).reverse()
                ).map((ev) => (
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
    </>
  );
}
