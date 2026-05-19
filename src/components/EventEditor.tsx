import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ClipboardPaste, Eye, Sparkles } from 'lucide-react';
import { C, FONT } from '../theme';
import { useTypes } from './TypesProvider';
import { makeSlots, uid } from '../lib/events';
import { toLocalInputValue, fromLocalInputValue } from '../lib/date';
import { parseWhatsApp } from '../lib/parseWhatsApp';
import { api } from '../lib/api';
import { useToast } from './Toast';
import { SectionsEditor } from './SectionsEditor';
import { EventDetail } from './EventDetail';
import { CHANNELS } from '../lib/channels';
import type {
  ChannelConfig,
  EventRecord,
  Profile,
  Section,
} from '../types';

const cloneSections = (secs: Section[]): Section[] =>
  secs.map((s) => ({
    ...s,
    id: uid(),
    slots: s.slots.map((sl) => ({ ...sl })),
  }));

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
  const toast = useToast();
  const { keys: typeKeys, map: typeMap } = useTypes();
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
          channels: [],
          createdAt: new Date().toISOString(),
        },
  );
  const [chCfg, setChCfg] = useState<ChannelConfig>({
    reading: [],
    games: [],
  });

  const [paste, setPaste] = useState('');
  const [pasteOpen, setPasteOpen] = useState(isNew);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileId, setProfileId] = useState('');
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    if (!organizerToken) return;
    api
      .getProfiles(organizerToken)
      .then(setProfiles)
      .catch(() => {});
    api
      .getChannelConfig(organizerToken)
      .then((c) =>
        setChCfg({ reading: c.reading || [], games: c.games || [] }),
      )
      .catch(() => {});
  }, [organizerToken]);

  const channels = draft.channels || [];
  const toggleChannel = (slug: string) =>
    setDraft((d) => {
      const cur = new Set(d.channels || []);
      if (cur.has(slug)) cur.delete(slug);
      else cur.add(slug);
      return { ...d, channels: [...cur] };
    });
  const suggested = CHANNELS.filter((ch) =>
    (chCfg[ch.slug as 'reading' | 'games'] || []).includes(draft.type),
  ).map((ch) => ch.slug);
  const applySuggested = () =>
    setDraft((d) => ({ ...d, channels: suggested }));

  // Profile only applies on explicit button click — prefills type/emoji/
  // title/location/description and the default sections.
  const applyProfile = () => {
    const p = profiles.find((x) => x.id === profileId);
    if (!p) {
      toast('請先揀一個設定檔', 'error');
      return;
    }
    setDraft((d) => ({
      ...d,
      type: p.type,
      emoji: p.emoji,
      title: p.title,
      location: p.location,
      description: p.description,
      sections:
        p.sections && p.sections.length
          ? cloneSections(p.sections)
          : d.sections,
    }));
    toast('已套用設定檔');
  };

  // Pasting a WhatsApp list only updates timing + the participant list
  // (names / slot counts / section names). Profile-provided
  // type/emoji/title/location/description are kept.
  const applyPaste = () => {
    if (!paste.trim()) return;
    const parsed = parseWhatsApp(paste);
    setDraft((d) => ({
      ...d,
      startAt: parsed.startAt || d.startAt,
      endAt: parsed.endAt ?? d.endAt,
      sections:
        parsed.sections && parsed.sections.length
          ? parsed.sections
          : d.sections,
    }));
    toast('已更新時間同名單');
  };

  const handlePreview = () => {
    if (!draft.title.trim()) {
      toast('請輸入活動名稱', 'error');
      return;
    }
    if (!draft.startAt) {
      toast('請選擇開始時間', 'error');
      return;
    }
    setPreviewing(true);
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

  if (previewing) {
    const noop = async () => {};
    return (
      <EventDetail
        ev={draft}
        userToken=""
        isAdmin={false}
        previewMode
        onBack={() => setPreviewing(false)}
        onClaim={noop}
        onUnclaim={() => {}}
        onAdminClear={() => {}}
        onAddNote={() => {}}
        onRemoveNote={() => {}}
        onAdminClearNote={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onSubscribe={noop}
        onPublish={() => onSave(draft)}
      />
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5 gap-2">
        <button
          onClick={onCancel}
          className="flex items-center gap-1.5 text-sm py-1 shrink-0 whitespace-nowrap"
          style={{ color: C.navy, fontFamily: FONT.body, fontWeight: 700 }}
        >
          <ArrowLeft size={16} /> 取消
        </button>
        <h2
          className="whitespace-nowrap"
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
          onClick={handlePreview}
          className="px-4 py-2 text-sm flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          style={{
            background: C.navy,
            color: 'white',
            borderRadius: '4px',
            fontFamily: FONT.body,
            fontWeight: 700,
          }}
        >
          <Eye size={14} /> 預覽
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
          <label style={labelStyle}>套用設定檔</label>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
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
              onClick={applyProfile}
              className="px-3 py-2 text-sm"
              style={{
                background: C.navy,
                color: 'white',
                borderRadius: '4px',
                fontFamily: FONT.body,
                fontWeight: 700,
              }}
            >
              套用
            </button>
          </div>
          <p
            className="text-xs mt-1"
            style={{ color: C.muted, fontFamily: FONT.body }}
          >
            設定檔喺管理員「設定檔」分頁建立。套用後再貼 WhatsApp
            名單只會更新時間同名單。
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
            貼上 WhatsApp 名單，更新時間同名單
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
                  '貼上 WhatsApp 名單⋯⋯\n例：\n🕢時間: 6月1日 (一) 1930 - 2130\n1) 主持\n2) Thomas\n3)\n6-9 聆聽位\n6) 主持\n7) Mason'
                }
                rows={5}
                className="w-full px-3 py-2 mt-2 text-sm focus:outline-none resize-y"
                style={{ ...fieldStyle, lineHeight: '1.5' }}
              />
              <div className="flex flex-wrap items-center gap-2 mt-2">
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
                  <Check size={13} /> 更新時間同名單
                </button>
                <span
                  className="text-xs"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  只覆寫時間同分區名單，其餘維持設定檔內容
                </span>
              </div>
            </>
          )}
        </div>

        <div>
          <label style={labelStyle}>可見頻道</label>
          <p
            className="text-xs mt-1 mb-2"
            style={{ color: C.muted, fontFamily: FONT.body }}
          >
            會員專頁永遠睇到。下面揀邊個公開頻道睇到（預設只限會員，稍後可發佈）。
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="px-2.5 py-1 text-xs whitespace-nowrap"
              style={{
                background: C.navy,
                color: 'white',
                borderRadius: '999px',
                fontFamily: FONT.body,
                fontWeight: 700,
              }}
            >
              會員專頁 ✓
            </span>
            {CHANNELS.map((ch) => {
              const on = channels.includes(ch.slug);
              return (
                <button
                  key={ch.slug}
                  onClick={() => toggleChannel(ch.slug)}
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
                  {ch.name} {on ? '✓' : ''}
                </button>
              );
            })}
            {suggested.length > 0 && (
              <button
                onClick={applySuggested}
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
                依類型建議：
                {suggested
                  .map((s) => CHANNELS.find((c) => c.slug === s)?.name)
                  .join('、')}
              </button>
            )}
          </div>
        </div>

        <div>
          <label style={labelStyle}>活動類型</label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {typeKeys.map((k) => {
              const cfg = typeMap[k];
              const Icon = cfg.icon || Sparkles;
              const active = draft.type === k;
              return (
                <button
                  key={k}
                  onClick={() => setDraft((d) => ({ ...d, type: k }))}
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
                  {cfg.emoji ? (
                    <span style={{ fontSize: '13px', lineHeight: 1 }}>
                      {cfg.emoji}
                    </span>
                  ) : (
                    <Icon size={12} strokeWidth={2.5} />
                  )}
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
              className="text-xs flex-1"
              style={{ color: C.muted, fontFamily: FONT.body }}
            >
              打一個 emoji，會喺日曆同列表顯示；留空則用類型預設圖示。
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <label style={labelStyle}>名單輸入提示（選填）</label>
          <input
            value={draft.claimHint || ''}
            onChange={(e) =>
              setDraft((d) => ({ ...d, claimHint: e.target.value }))
            }
            placeholder="留空＝唔顯示提示；例：Mason 唔食"
            maxLength={80}
            className="w-full px-3 py-2 mt-1.5 focus:outline-none"
            style={fieldStyle}
          />
        </div>

        <SectionsEditor
          sections={draft.sections}
          onChange={(sections) => setDraft((d) => ({ ...d, sections }))}
        />
      </div>
    </div>
  );
}
