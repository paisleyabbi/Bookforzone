import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { C, FONT } from '../theme';
import { useTypes } from './TypesProvider';
import { formatTimeOnly, sameDay, WEEKDAYS_EN } from '../lib/date';
import type { EventRecord } from '../types';

export function CalendarView({
  events,
  onEventClick,
  currentMonth,
  onMonthChange,
}: {
  events: EventRecord[];
  onEventClick: (id: string) => void;
  currentMonth: Date;
  onMonthChange: (d: Date) => void;
}) {
  const { cfg: cfgOf, keys, map } = useTypes();
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: { date: Date; otherMonth: boolean }[] = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({
      date: new Date(year, month, -startWeekday + i + 1),
      otherMonth: true,
    });
  }
  for (let i = 1; i <= daysInMonth; i++)
    cells.push({ date: new Date(year, month, i), otherMonth: false });
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    const next = new Date(last);
    next.setDate(last.getDate() + 1);
    cells.push({ date: next, otherMonth: true });
  }

  const today = new Date();
  const eventsByDay: Record<string, EventRecord[]> = {};
  events.forEach((ev) => {
    const d = new Date(ev.startAt);
    if (isNaN(d.getTime())) return;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    (eventsByDay[key] = eventsByDay[key] || []).push(ev);
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-baseline gap-1.5">
          <span
            style={{
              fontFamily: FONT.number,
              fontSize: '34px',
              color: C.navy,
              lineHeight: 1,
              letterSpacing: '-0.02em',
            }}
          >
            {month + 1}
          </span>
          <span
            style={{
              fontFamily: FONT.body,
              fontSize: '17px',
              color: C.ink,
              fontWeight: 800,
              letterSpacing: '0.04em',
            }}
          >
            月活動
            <span className="relative inline-block">
              <span
                className="absolute left-0 right-0 bottom-0"
                style={{
                  height: '40%',
                  background: C.yellow,
                  opacity: 0.7,
                  zIndex: 0,
                }}
              />
              <span className="relative" style={{ zIndex: 1 }}>
                日曆
              </span>
            </span>
          </span>
          <span
            style={{
              fontFamily: FONT.body,
              fontSize: '11px',
              color: C.muted,
              marginLeft: '4px',
            }}
          >
            {year}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onMonthChange(new Date(year, month - 1, 1))}
            className="p-1.5"
            style={{
              color: C.navy,
              border: `1px solid ${C.border}`,
              borderRadius: '4px',
              background: C.card,
            }}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            onClick={() =>
              onMonthChange(
                new Date(today.getFullYear(), today.getMonth(), 1),
              )
            }
            className="px-2 py-1 text-xs"
            style={{
              color: C.navy,
              fontFamily: FONT.body,
              fontWeight: 700,
              border: `1px solid ${C.border}`,
              borderRadius: '4px',
              background: C.card,
            }}
          >
            今日
          </button>
          <button
            onClick={() => onMonthChange(new Date(year, month + 1, 1))}
            className="p-1.5"
            style={{
              color: C.navy,
              border: `1px solid ${C.border}`,
              borderRadius: '4px',
              background: C.card,
            }}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div
        style={{
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: '6px',
          overflow: 'hidden',
        }}
      >
        <div className="grid grid-cols-7" style={{ background: C.navy }}>
          {WEEKDAYS_EN.map((w, i) => (
            <div
              key={w}
              className="text-center py-2"
              style={{
                fontFamily: FONT.body,
                fontSize: '10px',
                color: i === 0 || i === 6 ? C.yellow : 'white',
                fontWeight: 700,
                letterSpacing: '0.1em',
              }}
            >
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell, idx) => {
            const key = `${cell.date.getFullYear()}-${cell.date.getMonth()}-${cell.date.getDate()}`;
            const dayEvents = eventsByDay[key] || [];
            const isToday = sameDay(cell.date, today);
            const isWeekend =
              cell.date.getDay() === 0 || cell.date.getDay() === 6;
            return (
              <div
                key={idx}
                className="border-t border-r relative"
                style={{
                  borderColor: C.borderSoft,
                  minHeight: '76px',
                  background: cell.otherMonth
                    ? C.bgSoft
                    : isToday
                      ? C.yellowBg
                      : C.card,
                  padding: '4px',
                  opacity: cell.otherMonth ? 0.4 : 1,
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    style={{
                      fontFamily: FONT.body,
                      fontSize: '12px',
                      color: cell.otherMonth
                        ? C.muted
                        : isWeekend
                          ? cell.date.getDay() === 0
                            ? C.red
                            : C.orange
                          : C.ink,
                      fontWeight: isToday ? 800 : 500,
                    }}
                  >
                    {cell.date.getDate()}
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {dayEvents.slice(0, 2).map((ev) => {
                    const cfg = cfgOf(ev.type);
                    const Icon = cfg.icon || Sparkles;
                    const glyph = ev.emoji || cfg.emoji || '';
                    return (
                      <button
                        key={ev.id}
                        onClick={() => onEventClick(ev.id)}
                        className="w-full flex items-center gap-1 px-1 py-0.5 text-left transition-all hover:opacity-80"
                        style={{ background: cfg.color, borderRadius: '2px' }}
                      >
                        {glyph ? (
                          <span style={{ fontSize: '9px', lineHeight: 1 }}>
                            {glyph}
                          </span>
                        ) : (
                          <Icon size={9} color="white" strokeWidth={2.5} />
                        )}
                        <span
                          style={{
                            fontFamily: FONT.body,
                            fontSize: '9px',
                            color: 'white',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {formatTimeOnly(ev.startAt)}
                        </span>
                      </button>
                    );
                  })}
                  {dayEvents.length > 2 && (
                    <div
                      style={{
                        fontFamily: FONT.body,
                        fontSize: '9px',
                        color: C.muted,
                        textAlign: 'center',
                        fontWeight: 600,
                      }}
                    >
                      +{dayEvents.length - 2}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="mt-4 p-3"
        style={{
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: '6px',
        }}
      >
        <div
          className="text-xs mb-2 flex items-center gap-1.5"
          style={{
            color: C.navy,
            fontFamily: FONT.body,
            fontWeight: 700,
            letterSpacing: '0.05em',
          }}
        >
          <Sparkles size={11} /> 活動類型一覽
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          {keys
            .filter((k) => k !== 'other')
            .map((k) => {
            const cfg = map[k];
            const Icon = cfg.icon || Sparkles;
            return (
              <div key={k} className="flex items-center gap-1.5">
                <div
                  className="flex items-center justify-center shrink-0"
                  style={{
                    width: '18px',
                    height: '18px',
                    background: cfg.color,
                    borderRadius: '3px',
                  }}
                >
                  {cfg.emoji ? (
                    <span style={{ fontSize: '10px', lineHeight: 1 }}>
                      {cfg.emoji}
                    </span>
                  ) : (
                    <Icon size={10} color="white" strokeWidth={2.5} />
                  )}
                </div>
                <span
                  style={{
                    fontFamily: FONT.body,
                    fontSize: '11px',
                    color: C.inkSoft,
                  }}
                >
                  {cfg.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
