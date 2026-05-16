import { Plus, X } from 'lucide-react';
import { C, FONT } from '../theme';
import { makeSlots, uid } from '../lib/events';
import type { Section } from '../types';

const fieldStyle: React.CSSProperties = {
  background: 'white',
  border: `1px solid ${C.border}`,
  borderRadius: '4px',
  color: C.ink,
  fontFamily: FONT.body,
};
const labelStyle: React.CSSProperties = {
  fontFamily: FONT.body,
  color: C.navy,
  fontSize: '11px',
  fontWeight: 800,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
};

function setSlot(
  sections: Section[],
  idx: number,
  position: number,
  name: string,
): Section[] {
  const next = [...sections];
  next[idx] = {
    ...next[idx],
    slots: next[idx].slots.map((s) =>
      s.position === position
        ? {
            ...s,
            claimedBy: name || null,
            claimerToken: name ? '__host__' : null,
            claimedAt: name ? new Date().toISOString() : null,
          }
        : s,
    ),
  };
  return next;
}

export function SectionsEditor({
  sections,
  onChange,
}: {
  sections: Section[];
  onChange: (next: Section[]) => void;
}) {
  const updateName = (idx: number, name: string) => {
    const next = [...sections];
    next[idx] = { ...next[idx], name };
    onChange(next);
  };

  const updateCapacity = (idx: number, raw: string) => {
    const cap = Math.max(1, Math.min(50, parseInt(raw) || 1));
    const next = [...sections];
    next[idx] = { ...next[idx], slots: makeSlots(cap, next[idx].slots) };
    onChange(next);
  };

  const addSection = () =>
    onChange([
      ...sections,
      { id: uid(), name: '聆聽位', slots: makeSlots(4) },
    ]);

  const removeSection = (idx: number) =>
    onChange(sections.filter((_, i) => i !== idx));

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label style={labelStyle}>分區與名額</label>
        <button
          onClick={addSection}
          type="button"
          className="text-xs flex items-center gap-1 px-2 py-1"
          style={{
            color: C.navy,
            fontFamily: FONT.body,
            fontWeight: 700,
            border: `1px solid ${C.navy}33`,
            borderRadius: '3px',
          }}
        >
          <Plus size={12} /> 新增分區
        </button>
      </div>

      <div className="space-y-3">
        {sections.map((sec, idx) => (
          <div
            key={sec.id}
            className="p-3"
            style={{
              background: C.bgSoft,
              border: `1px solid ${C.borderSoft}`,
              borderRadius: '5px',
            }}
          >
            <input
              value={sec.name}
              onChange={(e) => updateName(idx, e.target.value)}
              placeholder="分區名（例：分享位）"
              className="w-full px-2 py-2 text-sm focus:outline-none"
              style={{ ...fieldStyle, fontWeight: 700 }}
            />

            <div className="flex items-center gap-2 mt-2">
              <span
                className="text-xs shrink-0"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                名額
              </span>
              <input
                type="number"
                min={1}
                max={50}
                value={sec.slots.length}
                onChange={(e) => updateCapacity(idx, e.target.value)}
                className="w-20 px-2 py-2 text-sm text-center focus:outline-none"
                style={{ ...fieldStyle, fontWeight: 700 }}
              />
              <div className="flex-1" />
              {sections.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSection(idx)}
                  className="flex items-center gap-1 text-xs px-2 py-1.5 shrink-0"
                  style={{
                    color: C.red,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    border: `1px solid ${C.red}33`,
                    borderRadius: '4px',
                  }}
                  title="移除此分區"
                >
                  <X size={13} /> 移除分區
                </button>
              )}
            </div>

            <div
              className="mt-3 flex items-center gap-2 px-2 py-2"
              style={{
                background: C.yellowBg,
                border: `1px solid ${C.yellow}`,
                borderRadius: '4px',
              }}
            >
              <span
                className="text-xs shrink-0 px-1.5 py-0.5"
                style={{
                  background: C.navy,
                  color: 'white',
                  fontFamily: FONT.body,
                  fontWeight: 800,
                  borderRadius: '2px',
                  letterSpacing: '0.05em',
                }}
              >
                主持
              </span>
              <input
                value={sec.slots[0]?.claimedBy || ''}
                onChange={(e) => onChange(setSlot(sections, idx, 1, e.target.value))}
                placeholder="例：主持 / KC（自動填入第 1 位）"
                className="flex-1 min-w-0 px-2 py-1 text-sm bg-transparent focus:outline-none"
                style={{ fontFamily: FONT.body, color: C.ink }}
              />
            </div>

            <div className="mt-3">
              <div
                className="text-xs mb-1.5"
                style={{
                  color: C.muted,
                  fontFamily: FONT.body,
                  fontWeight: 700,
                }}
              >
                預填其他位置（選填）
              </div>
              <div className="space-y-1.5">
                {sec.slots.slice(1).map((slot) => (
                  <div
                    key={slot.position}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="text-xs tabular-nums shrink-0"
                      style={{
                        width: '26px',
                        color: C.muted,
                        fontFamily: FONT.body,
                      }}
                    >
                      {slot.position})
                    </span>
                    <input
                      value={slot.claimedBy || ''}
                      onChange={(e) =>
                        onChange(
                          setSlot(sections, idx, slot.position, e.target.value),
                        )
                      }
                      placeholder="（空）"
                      className="flex-1 min-w-0 px-2 py-1.5 text-sm focus:outline-none"
                      style={fieldStyle}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
