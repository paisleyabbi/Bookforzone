import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  X,
  Check,
  ClipboardPaste,
  Save,
  Trash2,
} from 'lucide-react';
import { C, FONT } from '../theme';
import { EVENT_TYPE_KEYS, EVENT_TYPES } from '../lib/eventTypes';
import { makeSlots, uid } from '../lib/events';
import { toLocalInputValue, fromLocalInputValue } from '../lib/date';
import { parseWhatsApp } from '../lib/parseWhatsApp';
import { api } from '../lib/api';
import type { EventRecord, EventType, Profile } from '../types';

export function EventEditor({
  initial,
  organizerToken,
  onSave,
  onCancel,
}: {
  initial: EventRecord | null;
  organizerToken: string;
  onSave: (draft: EventRecord) => void;
  onCancel: () => void;
}) {
  const isNew = !initial;
  const [draft, setDraft] = useState<EventRecord>(() =>
    initial
      ? {
          ...initial,
          sections: initial.sections.map((s) => ({
            ...s,
            slots: [...s.slots],
          })),
          notes: initial.notes || [],
        }
      : {
          id: uid(),
          type: 'bookclub',
          title: '',
          startAt: '',
          endAt: '',
          location: '',
          description: '',
          sections: [{ id: uid(), name: '報名表', slots: makeSlots(8) }],
          notes: [],
          createdAt: new Date().toISOString(),
        },
  );

  const updateSection = (idx: number, patch: Partial<EventRecord['sections'][number]>) => {
    setDraft((d) => {
      const sections = [...d.sections];
      sections[idx] = { ...sections[idx], ...patch };
      return { ...d, sections };
    });
  };

  const updateCapacity = (idx: number, newCap: string) => {
    const cap = Math.max(1, Math.min(50, parseInt(newCap) || 1));
    setDraft((d) => {
      const sections = [...d.sections];
      sections[idx] = {
        ...sections[idx],
        slots: makeSlots(cap, sections[idx].slots),
      };
      return { ...d, sections };
    });
  };

  const setHostName = (sectionIdx: number, name: string) => {
    setDraft((d) => {
      const sections = [...d.sections];
      const slots = sections[sectionIdx].slots.map((s) =>
        s.position === 1
          ? {
              ...s,
              claimedBy: name || null,
              claimerToken: name ? '__host__' : null,
              claimedAt: name ? new Date().toISOString() : null,
            }
          : s,
      );
      sections[sectionIdx] = { ...sections[sectionIdx], slots };
      return { ...d, sections };
    });
  };

  const setPrefill = (sectionIdx: number, position: number, name: string) => {
    setDraft((d) => {
      const sections = [...d.sections];
      const slots = sections[sectionIdx].slots.map((s) =>
        s.position === position
          ? {
              ...s,
              claimedBy: name || null,
              claimerToken: name ? '__host__' : null,
              claimedAt: name ? new Date().toISOString() : null,
            }
          : s,
      );
      sections[sectionIdx] = { ...sections[sectionIdx], slots };
      return { ...d, sections };
    });
  };

  const addSection = () => {
    setDraft((d) => ({
      ...d,
      sections: [
        ...d.sections,
        { id: uid(), name: '聆聽位', slots: makeSlots(4) },
      ],
    }));
  };

  const removeSection = (idx: number) => {
    setDraft((d) => ({
      ...d,
      sections: d.sections.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = () => {
    if (!draft.title.trim()) {
      alert('請輸入活動名稱');
      return;
    }
    if (!draft.startAt) {
      alert('請選擇開始時間');
      return;
    }
    onSave(draft);
  };

  const [paste, setPaste] = useState('');
  const [pasteOpen, setPasteOpen] = useState(isNew);

  const applyPaste = () => {
    if (!paste.trim()) return;
    const parsed = parseWhatsApp(paste);
    setDraft((d) => ({
      ...d,
      ...parsed,
      // never lose identity / creation metadata
      id: d.id,
      createdAt: d.createdAt,
      notes: d.notes,
      sections:
        parsed.sections && parsed.sections.length
          ? parsed.sections
          : d.sections,
    }));
  };

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileId, setProfileId] = useState('');

  useEffect(() => {
    if (!organizerToken) return;
    api
      .getProfiles(organizerToken)
      .then(setProfiles)
      .catch(() => {});
  }, [organizerToken]);

  const applyProfile = (id: string) => {
    setProfileId(id);
    const p = profiles.find((x) => x.id === id);
    if (!p) return;
    setDraft((d) => ({
      ...d,
      title: p.title,
      location: p.location,
      description: p.description,
      type: p.type,
      emoji: p.emoji,
    }));
  };

  const saveAsProfile = async () => {
    const label = window.prompt(
      '設定檔名稱（方便下次套用）',
      draft.title || '',
    );
    if (!label || !label.trim()) return;
    const next: Profile = {
      id: uid(),
      label: label.trim(),
      title: draft.title,
      location: draft.location,
      description: draft.description,
      type: draft.type,
      emoji: draft.emoji || '',
    };
    const list = [...profiles, next];
    try {
      const saved = await api.saveProfiles(list, organizerToken);
      setProfiles(saved);
      setProfileId(next.id);
    } catch {
      alert('儲存設定檔失敗');
    }
  };

  const deleteProfile = async () => {
    if (!profileId) return;
    const list = profiles.filter((p) => p.id !== profileId);
    try {
      const saved = await api.saveProfiles(list, organizerToken);
      setProfiles(saved);
      setProfileId('');
    } catch {
      alert('刪除設定檔失敗');
    }
  };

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

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <button
          onClick={onCancel}
          className="flex items-center gap-1.5 text-sm py-1"
          style={{ color: C.navy, fontFamily: FONT.body, fontWeight: 700 }}
        >
          <ArrowLeft size={16} /> 取消
        </button>
        <h2
          style={{
            fontFamily: FONT.body,
            color: C.ink,
            fontWeight: 900,
            fontSize: '17px',
          }}
        >
          {isNew ? '新增活動' : '編輯活動'}
        </h2>
        <button
          onClick={handleSave}
          className="px-4 py-1.5 text-sm flex items-center gap-1.5"
          style={{
            background: C.navy,
            color: 'white',
            borderRadius: '4px',
            fontFamily: FONT.body,
            fontWeight: 700,
          }}
        >
          <Check size={14} /> 儲存
        </button>
      </div>

      <div
        style={{
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: '6px',
          padding: '20px',
        }}
        className="space-y-5"
      >
        <div>
          <label style={labelStyle}>設定檔（名稱 / 地點 / 描述）</label>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <select
              value={profileId}
              onChange={(e) => applyProfile(e.target.value)}
              className="flex-1 min-w-[140px] px-2 py-2 text-sm focus:outline-none"
              style={fieldStyle}
            >
              <option value="">— 揀一個已儲存設定檔 —</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              onClick={saveAsProfile}
              className="flex items-center gap-1 px-2.5 py-2 text-xs"
              style={{
                color: C.navy,
                fontFamily: FONT.body,
                fontWeight: 700,
                border: `1px solid ${C.navy}33`,
                borderRadius: '4px',
                background: C.card,
              }}
            >
              <Save size={13} /> 另存為設定檔
            </button>
            {profileId && (
              <button
                onClick={deleteProfile}
                className="flex items-center gap-1 px-2.5 py-2 text-xs"
                style={{
                  color: C.red,
                  fontFamily: FONT.body,
                  fontWeight: 700,
                  border: `1px solid ${C.red}33`,
                  borderRadius: '4px',
                  background: C.card,
                }}
              >
                <Trash2 size={13} /> 刪除
              </button>
            )}
          </div>
          <p
            className="text-xs mt-1"
            style={{ color: C.muted, fontFamily: FONT.body }}
          >
            套用後可再用下面 WhatsApp 貼上自動填入名單同時間。
          </p>
        </div>

        <div
          style={{
            background: C.yellowBg,
            border: `1px solid ${C.yellow}`,
            borderRadius: '6px',
            padding: '14px',
          }}
        >
          <button
            onClick={() => setPasteOpen((o) => !o)}
            className="flex items-center gap-1.5 w-full text-left"
            style={{
              fontFamily: FONT.body,
              color: C.navy,
              fontWeight: 800,
              fontSize: '13px',
            }}
          >
            <ClipboardPaste size={15} />
            貼上 WhatsApp 訊息，自動填表
            <span
              style={{ marginLeft: 'auto', color: C.muted, fontWeight: 400 }}
            >
              {pasteOpen ? '▲' : '▼'}
            </span>
          </button>
          {pasteOpen && (
            <>
              <textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder={
                  '貼上原本喺 WhatsApp 嘅活動帖文⋯⋯\n例：\n📚 盲盒讀書會\n6月20日 (五) 19:30-21:30\n地點：南洋中心1樓34室\n分享位\n1. 主持\n2.\n聆聽位\n1.'
                }
                rows={5}
                className="w-full px-3 py-2 mt-2 text-sm focus:outline-none resize-y"
                style={{ ...fieldStyle, lineHeight: '1.5' }}
              />
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={applyPaste}
                  disabled={!paste.trim()}
                  className="px-3 py-1.5 text-sm flex items-center gap-1.5"
                  style={{
                    background: C.navy,
                    color: 'white',
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    opacity: paste.trim() ? 1 : 0.5,
                  }}
                >
                  <Check size={13} /> 自動填入
                </button>
                <span
                  className="text-xs"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  填完可手動修改，確認後先儲存
                </span>
              </div>
            </>
          )}
        </div>

        <div>
          <label style={labelStyle}>活動類型</label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EVENT_TYPE_KEYS.map((k) => {
              const cfg = EVENT_TYPES[k];
              const Icon = cfg.icon;
              const active = draft.type === k;
              return (
                <button
                  key={k}
                  onClick={() =>
                    setDraft((d) => ({ ...d, type: k as EventType }))
                  }
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs transition-all"
                  style={{
                    background: active ? cfg.color : C.card,
                    color: active ? 'white' : C.inkSoft,
                    border: active
                      ? `1px solid ${cfg.color}`
                      : `1px solid ${C.border}`,
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  <Icon size={12} strokeWidth={2.5} />
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label style={labelStyle}>圖示 Emoji（選填）</label>
          <div className="flex items-center gap-3 mt-1.5">
            <input
              value={draft.emoji || ''}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  emoji: [...e.target.value.trim()].slice(0, 2).join(''),
                }))
              }
              placeholder="📖"
              className="w-16 px-3 py-2 text-center text-lg focus:outline-none"
              style={fieldStyle}
            />
            <span
              className="text-xs"
              style={{ color: C.muted, fontFamily: FONT.body }}
            >
              用手機 / 鍵盤打一個 emoji，會喺日曆同列表顯示。留空則用類型預設圖示。
            </span>
          </div>
        </div>

        <div>
          <label style={labelStyle}>活動名稱</label>
          <input
            value={draft.title}
            onChange={(e) =>
              setDraft((d) => ({ ...d, title: e.target.value }))
            }
            placeholder="例：盲盒讀書會"
            className="w-full px-3 py-2 mt-1.5 focus:outline-none"
            style={fieldStyle}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label style={labelStyle}>開始時間</label>
            <input
              type="datetime-local"
              value={toLocalInputValue(draft.startAt)}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  startAt: fromLocalInputValue(e.target.value),
                }))
              }
              className="w-full px-3 py-2 mt-1.5 focus:outline-none"
              style={fieldStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>結束時間</label>
            <input
              type="datetime-local"
              value={toLocalInputValue(draft.endAt)}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  endAt: fromLocalInputValue(e.target.value),
                }))
              }
              className="w-full px-3 py-2 mt-1.5 focus:outline-none"
              style={fieldStyle}
            />
          </div>
        </div>

        <div>
          <label style={labelStyle}>地點</label>
          <input
            value={draft.location}
            onChange={(e) =>
              setDraft((d) => ({ ...d, location: e.target.value }))
            }
            placeholder="例：南洋中心1樓34室"
            className="w-full px-3 py-2 mt-1.5 focus:outline-none"
            style={fieldStyle}
          />
        </div>

        <div>
          <label style={labelStyle}>描述（可貼 WhatsApp 原文）</label>
          <textarea
            value={draft.description}
            onChange={(e) =>
              setDraft((d) => ({ ...d, description: e.target.value }))
            }
            placeholder="費用、條件、付款方式等⋯⋯"
            rows={6}
            className="w-full px-3 py-2 mt-1.5 focus:outline-none resize-y"
            style={{ ...fieldStyle, lineHeight: '1.6' }}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label style={labelStyle}>分區與名額</label>
            <button
              onClick={addSection}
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
          <div className="space-y-2">
            {draft.sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="p-3"
                style={{
                  background: C.bgSoft,
                  border: `1px solid ${C.borderSoft}`,
                  borderRadius: '5px',
                }}
              >
                <div className="flex items-center gap-2">
                  <input
                    value={sec.name}
                    onChange={(e) =>
                      updateSection(idx, { name: e.target.value })
                    }
                    placeholder="分區名"
                    className="flex-1 px-2 py-1.5 text-sm focus:outline-none"
                    style={{ ...fieldStyle, fontWeight: 700 }}
                  />
                  <span
                    className="text-xs"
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
                    className="w-14 px-2 py-1.5 text-sm text-center focus:outline-none"
                    style={{ ...fieldStyle, fontWeight: 700 }}
                  />
                  {draft.sections.length > 1 && (
                    <button
                      onClick={() => removeSection(idx)}
                      className="p-1"
                      style={{ color: C.muted }}
                      title="移除此分區"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div
                  className="mt-2 flex items-center gap-2 px-2 py-1.5"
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
                    onChange={(e) => setHostName(idx, e.target.value)}
                    placeholder="例：主持 / KC（自動填入第 1 位）"
                    className="flex-1 px-2 py-0.5 text-sm bg-transparent focus:outline-none"
                    style={{ fontFamily: FONT.body, color: C.ink }}
                  />
                </div>

                <details className="mt-2">
                  <summary
                    className="text-xs cursor-pointer select-none py-0.5 hover:underline"
                    style={{ color: C.muted, fontFamily: FONT.body }}
                  >
                    ▸ 預填其他位置（選填）
                  </summary>
                  <div className="mt-2 space-y-1 pl-2">
                    {sec.slots.slice(1).map((slot) => (
                      <div
                        key={slot.position}
                        className="flex items-center gap-2"
                      >
                        <span
                          className="text-xs tabular-nums"
                          style={{
                            width: '22px',
                            color: C.muted,
                            fontFamily: FONT.body,
                          }}
                        >
                          {slot.position})
                        </span>
                        <input
                          value={slot.claimedBy || ''}
                          onChange={(e) =>
                            setPrefill(idx, slot.position, e.target.value)
                          }
                          placeholder="（空）"
                          className="flex-1 px-2 py-1 text-xs focus:outline-none"
                          style={fieldStyle}
                        />
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
