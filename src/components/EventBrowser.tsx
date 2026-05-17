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
import { CATS, useEventBrowsing } from '../hooks/useEventBrowsing';
import type { EventRecord } from '../types';

export function EventBrowser({
  events,
  openEvent,
  showCategoryFilter = true,
}: {
  events: EventRecord[];
  openEvent: (id: string) => void;
  showCategoryFilter?: boolean;
}) {
  const b = useEventBrowsing(events, { showCategoryFilter });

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
            onClick={() => b.setListMode('list')}
            className="flex items-center gap-1 px-2 py-1 text-xs"
            style={{
              background: b.listMode === 'list' ? C.navy : 'transparent',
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
              background: b.listMode === 'calendar' ? C.navy : 'transparent',
              color: b.listMode === 'calendar' ? 'white' : C.inkSoft,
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
              style={{ color: b.cats.size ? C.navy : C.muted }}
            />
            <button
              onClick={b.clearCats}
              className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
              style={pill(b.cats.size === 0)}
            >
              全部
            </button>
            {CATS.map((c) => (
              <button
                key={c.key}
                onClick={() => b.toggleCat(c.key)}
                className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                style={pill(b.cats.has(c.key))}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        {b.listMode === 'list' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={b.clearMonth}
              className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
              style={pill(!b.listMonth)}
            >
              全部月份
            </button>
            <div
              className="flex items-center gap-1 shrink-0"
              style={{
                background: C.card,
                border: `1px solid ${b.isCurMonth ? C.yellow : C.border}`,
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
              <BookOpen size={28} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">
                {b.filterActive
                  ? '呢個篩選/月份冇即將舉行嘅活動'
                  : '暫無即將舉行嘅活動'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {b.upcoming.map((ev) => (
                <EventCard
                  key={ev.id}
                  ev={ev}
                  onOpen={() => openEvent(ev.id)}
                />
              ))}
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
                {b.pastShown.map((ev) => (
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
