import { C, FONT } from '../theme';
import { useTypes } from './TypesProvider';
import {
  totalFillCount,
  totalCapacity,
  sectionFillCount,
} from '../lib/events';
import { formatShortDate, formatTimeOnly, WEEKDAYS } from '../lib/date';
import { TypeBadge } from './common';
import { CHANNELS } from '../lib/channels';
import type { EventRecord } from '../types';

export function EventCard({
  ev,
  onOpen,
  showChannels = false,
}: {
  ev: EventRecord;
  onOpen: () => void;
  showChannels?: boolean;
}) {
  const filled = totalFillCount(ev);
  const total = totalCapacity(ev);
  const pct = total > 0 ? (filled / total) * 100 : 0;
  const isFull = filled === total && total > 0;
  const { cfg: cfgOf } = useTypes();
  const cfg = cfgOf(ev.type);

  return (
    <button
      onClick={onOpen}
      className="w-full text-left transition-all hover:-translate-y-0.5"
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: '6px',
        padding: '16px',
        boxShadow: '0 1px 3px rgba(15, 23, 41, 0.06)',
      }}
    >
      <div className="flex items-stretch gap-3.5">
        <div
          className="flex flex-col items-center justify-center shrink-0 relative"
          style={{
            width: '60px',
            background: cfg.color,
            color: 'white',
            borderRadius: '4px',
            padding: '8px 0',
          }}
        >
          <div
            style={{
              fontFamily: FONT.number,
              fontSize: '20px',
              lineHeight: 1,
              letterSpacing: '-0.02em',
            }}
          >
            {formatShortDate(ev.startAt)}
          </div>
          <div
            style={{
              fontFamily: FONT.body,
              fontSize: '10px',
              opacity: 0.9,
              marginTop: '4px',
              fontWeight: 700,
            }}
          >
            {(() => {
              const d = new Date(ev.startAt);
              return isNaN(d.getTime()) ? '' : `星期${WEEKDAYS[d.getDay()]}`;
            })()}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <TypeBadge type={ev.type} emoji={ev.emoji} size="sm" />
            <span
              style={{
                color: cfg.color,
                fontFamily: FONT.body,
                fontSize: '10.5px',
                fontWeight: 700,
                letterSpacing: '0.04em',
              }}
            >
              {cfg.label}
            </span>
            {showChannels &&
              (ev.channels && ev.channels.length > 0 ? (
                CHANNELS.filter((c) =>
                  (ev.channels || []).includes(c.slug),
                ).map((c) => (
                  <span
                    key={c.slug}
                    className="text-xs px-1.5 py-0.5"
                    style={{
                      background: `${C.navy}14`,
                      color: C.navy,
                      borderRadius: '3px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                    }}
                  >
                    {c.name}
                  </span>
                ))
              ) : (
                <span
                  className="text-xs px-1.5 py-0.5"
                  style={{
                    background: C.bgSoft,
                    color: C.muted,
                    border: `1px solid ${C.border}`,
                    borderRadius: '3px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  僅會員
                </span>
              ))}
            <div className="flex-1" />
            {isFull && (
              <span
                className="text-xs px-1.5 py-0.5"
                style={{
                  background: C.navy,
                  color: 'white',
                  borderRadius: '2px',
                  fontFamily: FONT.body,
                  fontWeight: 700,
                }}
              >
                已滿
              </span>
            )}
          </div>

          <h3
            className="leading-tight mb-1"
            style={{
              fontFamily: FONT.body,
              color: C.ink,
              fontWeight: 700,
              fontSize: '16px',
            }}
          >
            {ev.title || '(未命名)'}
          </h3>

          <div
            className="flex items-center gap-3 text-xs"
            style={{ color: C.muted, fontFamily: FONT.body }}
          >
            <span>
              {formatTimeOnly(ev.startAt)}
              {ev.endAt ? `–${formatTimeOnly(ev.endAt)}` : ''}
            </span>
            <span className="truncate">📍 {ev.location || '—'}</span>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {ev.sections.length > 1 ? (
              ev.sections.map((sec) => {
                const sf = sectionFillCount(sec);
                const sc = sec.slots.length;
                const sp = sc > 0 ? (sf / sc) * 100 : 0;
                const secFull = sf >= sc && sc > 0;
                return (
                  <div key={sec.id}>
                    <div
                      className="text-xs flex items-center justify-between mb-0.5"
                      style={{ color: C.muted, fontFamily: FONT.body }}
                    >
                      <span style={{ fontWeight: 700, color: C.inkSoft }}>
                        {sec.name}
                      </span>
                      <span>
                        {sf} / {sc}
                        {secFull && (
                          <span style={{ color: C.navy, fontWeight: 700 }}>
                            {' '}
                            · 滿
                          </span>
                        )}
                      </span>
                    </div>
                    <div
                      className="h-1.5 rounded-full overflow-hidden"
                      style={{ background: C.borderSoft }}
                    >
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${sp}%`,
                          background: secFull ? C.yellow : cfg.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div>
                <div
                  className="text-xs flex items-center justify-between mb-1"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  <span>
                    {filled} / {total}
                  </span>
                </div>
                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ background: C.borderSoft }}
                >
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${pct}%`,
                      background: isFull ? C.yellow : cfg.color,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
