import { useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  MapPin,
  Users,
  Calendar as CalendarIcon,
  Link2,
  Check,
  BellRing,
  MessageSquare,
} from 'lucide-react';
import { eventToWhatsApp } from '../lib/whatsapp';
import { CHANNELS } from '../lib/channels';
import { C, FONT } from '../theme';
import { totalFillCount, totalCapacity, sectionFillCount } from '../lib/events';
import { formatEventTime } from '../lib/date';
import { TypeBadge, DescriptionText } from './common';
import { SlotRow } from './SlotRow';
import { NotesSection } from './NotesSection';
import { useModal } from './Modal';
import type { EventRecord } from '../types';

export function EventDetail({
  ev,
  userToken,
  isAdmin,
  previewMode = false,
  onBack,
  onClaim,
  onUnclaim,
  onAdminClear,
  onAddNote,
  onRemoveNote,
  onAdminClearNote,
  onEdit,
  onDelete,
  onSubscribe,
  onPublish,
  onSetChannels,
  regNames,
}: {
  ev: EventRecord;
  userToken: string;
  isAdmin: boolean;
  previewMode?: boolean;
  onBack: () => void;
  onClaim: (sectionId: string, position: number, name: string) => Promise<void>;
  onUnclaim: (sectionId: string, position: number) => void;
  onAdminClear: (sectionId: string, position: number) => void;
  onAddNote: (text: string) => void;
  onRemoveNote: (id: string) => void;
  onAdminClearNote: (id: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onSubscribe: (contact: string) => Promise<void>;
  onPublish?: () => void;
  onSetChannels?: (channels: string[]) => void;
  regNames?: Record<string, string>;
}) {
  const modal = useModal();
  const filled = totalFillCount(ev);
  const total = totalCapacity(ev);
  const isFull = total > 0 && filled >= total;
  const [copied, setCopied] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [contact, setContact] = useState('');
  const [subbing, setSubbing] = useState(false);
  const [subbed, setSubbed] = useState(false);

  const submitSub = async () => {
    const v = contact.trim();
    if (!v) return;
    setSubbing(true);
    try {
      await onSubscribe(v);
      setSubbed(true);
      setContact('');
    } catch {
      /* parent toasts */
    } finally {
      setSubbing(false);
    }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/e/${ev.id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('複製此連結', url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const copyWhatsApp = async () => {
    const text = eventToWhatsApp(ev);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('複製 WhatsApp 格式', text);
    }
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 1800);
  };

  const confirmDelete = async () => {
    const ok = await modal({
      title: '刪除此活動？',
      lines: [`「${ev.title || '(未命名)'}」會被永久刪除。`],
      confirmText: '刪除',
      danger: true,
    });
    if (ok) onDelete();
  };

  return (
    <div>
      {previewMode ? (
        <div className="mb-5">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm py-1 mb-3"
            style={{ color: C.navy, fontFamily: FONT.body, fontWeight: 700 }}
          >
            <ArrowLeft size={16} /> 返回編輯
          </button>
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs px-2 py-1 whitespace-nowrap"
              style={{
                background: C.yellow,
                color: C.ink,
                borderRadius: '3px',
                fontFamily: FONT.body,
                fontWeight: 800,
              }}
            >
              預覽 — 未發佈
            </span>
            <button
              onClick={onPublish}
              className="flex items-center gap-1 text-sm px-4 py-2 whitespace-nowrap"
              style={{
                background: C.navy,
                color: 'white',
                fontFamily: FONT.body,
                fontWeight: 700,
                borderRadius: '4px',
              }}
            >
              <Check size={14} /> 確認發佈
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-5">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm py-1 mb-3"
            style={{ color: C.navy, fontFamily: FONT.body, fontWeight: 700 }}
          >
            <ArrowLeft size={16} /> 返回
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={copyLink}
              className="flex items-center gap-1 text-sm px-3 py-2 shrink-0 whitespace-nowrap"
              style={{
                color: copied ? C.green : C.navy,
                fontFamily: FONT.body,
                fontWeight: 700,
                border: `1px solid ${C.navy}33`,
                borderRadius: '4px',
                background: C.card,
              }}
              title="複製活動連結，貼去 WhatsApp"
            >
              {copied ? <Check size={14} /> : <Link2 size={14} />}
              {copied ? '已複製' : '複製連結'}
            </button>
            <button
              onClick={copyWhatsApp}
              className="flex items-center gap-1 text-sm px-3 py-2 shrink-0 whitespace-nowrap"
              style={{
                color: copiedWa ? C.green : C.navy,
                fontFamily: FONT.body,
                fontWeight: 700,
                border: `1px solid ${C.navy}33`,
                borderRadius: '4px',
                background: C.card,
              }}
              title="複製成 WhatsApp 訊息格式"
            >
              {copiedWa ? <Check size={14} /> : <MessageSquare size={14} />}
              {copiedWa ? '已複製' : '複製成 WhatsApp'}
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={onEdit}
                  className="flex items-center gap-1 text-sm px-3 py-2 shrink-0 whitespace-nowrap"
                  style={{
                    color: C.navy,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    border: `1px solid ${C.navy}33`,
                    borderRadius: '4px',
                    background: C.card,
                  }}
                >
                  <Edit3 size={14} /> 編輯
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex items-center gap-1 text-sm px-3 py-2 shrink-0 whitespace-nowrap"
                  style={{
                    color: C.red,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    border: `1px solid ${C.red}33`,
                    borderRadius: '4px',
                    background: C.card,
                  }}
                >
                  <Trash2 size={14} /> 刪除
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div
        style={{
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: '6px',
          padding: '22px',
        }}
      >
        <div className="flex items-center gap-2.5 mb-3">
          <TypeBadge type={ev.type} emoji={ev.emoji} size="lg" />
        </div>

        <h1
          className="leading-tight mb-4"
          style={{
            fontFamily: FONT.body,
            color: C.ink,
            fontWeight: 900,
            fontSize: '24px',
            letterSpacing: '-0.01em',
          }}
        >
          {ev.title || '(未命名)'}
        </h1>

        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5 text-sm"
          style={{ color: C.inkSoft, fontFamily: FONT.body }}
        >
          <div className="flex items-center gap-1.5">
            <CalendarIcon size={14} />
            {formatEventTime(ev.startAt, ev.endAt)}
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin size={14} />
            {ev.location || '—'}
          </div>
          <div className="flex items-center gap-1.5">
            <Users size={14} />
            {filled} / {total}
          </div>
        </div>

        {isAdmin && !previewMode && onSetChannels && (
          <div
            className="flex flex-wrap items-center gap-1.5 mb-5 p-2.5"
            style={{
              background: C.bgSoft,
              border: `1px solid ${C.borderSoft}`,
              borderRadius: '6px',
            }}
          >
            <span
              className="text-xs whitespace-nowrap"
              style={{ color: C.muted, fontFamily: FONT.body, fontWeight: 700 }}
            >
              發佈頻道：
            </span>
            <span
              className="px-2 py-0.5 text-xs whitespace-nowrap"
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
              const on = (ev.channels || []).includes(ch.slug);
              return (
                <button
                  key={ch.slug}
                  onClick={() => {
                    const cur = new Set(ev.channels || []);
                    if (cur.has(ch.slug)) cur.delete(ch.slug);
                    else cur.add(ch.slug);
                    onSetChannels([...cur]);
                  }}
                  className="px-2 py-0.5 text-xs shrink-0 whitespace-nowrap"
                  style={{
                    background: on ? C.green : C.card,
                    color: on ? 'white' : C.inkSoft,
                    border: `1px solid ${on ? C.green : C.border}`,
                    borderRadius: '999px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                  title={on ? '撳一下收回' : '撳一下發佈'}
                >
                  {ch.name} {on ? '✓ 已發佈' : '發佈'}
                </button>
              );
            })}
          </div>
        )}

        {ev.description && (
          <div
            className="mb-6 pb-6"
            style={{ borderBottom: `1px solid ${C.borderSoft}` }}
          >
            <DescriptionText text={ev.description} />
          </div>
        )}

        <div className="space-y-6">
          {ev.sections.map((sec) => {
            const cnt = sectionFillCount(sec);
            return (
              <div key={sec.id}>
                <div
                  className="flex items-baseline justify-between mb-2 pb-1.5"
                  style={{ borderBottom: `2px solid ${C.navy}` }}
                >
                  <h3
                    style={{
                      fontFamily: FONT.body,
                      color: C.navy,
                      fontWeight: 800,
                      fontSize: '15px',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {sec.name}
                  </h3>
                  <span
                    className="text-xs tabular-nums"
                    style={{ color: C.muted, fontFamily: FONT.body }}
                  >
                    {cnt} / {sec.slots.length}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {sec.slots.map((slot) => (
                    <SlotRow
                      key={slot.position}
                      slot={slot}
                      isAdmin={isAdmin}
                      isMine={slot.claimerToken === userToken}
                      eventTitle={ev.title || '(未命名)'}
                      eventWhen={formatEventTime(ev.startAt, ev.endAt)}
                      claimHint={ev.claimHint || ''}
                      memberName={
                        regNames?.[`${sec.id}|${slot.position}`] || ''
                      }
                      readOnly={previewMode}
                      onClaim={(name) => onClaim(sec.id, slot.position, name)}
                      onUnclaim={() => onUnclaim(sec.id, slot.position)}
                      onAdminClear={() => onAdminClear(sec.id, slot.position)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {!previewMode && isFull && (
            <div
              style={{
                background: C.yellowBg,
                border: `1px solid ${C.yellow}`,
                borderRadius: '6px',
                padding: '14px 16px',
              }}
            >
              <div
                className="flex items-center gap-1.5 mb-1"
                style={{
                  fontFamily: FONT.body,
                  color: C.navy,
                  fontWeight: 800,
                  fontSize: '14px',
                }}
              >
                <BellRing size={14} /> 已滿 — 候補通知
              </div>
              {subbed ? (
                <p
                  className="text-sm"
                  style={{ color: C.inkSoft, fontFamily: FONT.body }}
                >
                  ✓ 已登記。有人取消時主辦會透過你留低嘅方法通知你。
                </p>
              ) : (
                <>
                  <p
                    className="text-xs mb-2"
                    style={{ color: C.inkSoft, fontFamily: FONT.body }}
                  >
                    留低聯絡方法（IG / WhatsApp / Email
                    皆可），有位空出時會通知你。
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitSub();
                      }}
                      placeholder="例：@my_ig / 9123 4567"
                      className="flex-1 px-2 py-1.5 text-sm focus:outline-none"
                      style={{
                        background: 'white',
                        border: `1px solid ${C.border}`,
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        color: C.ink,
                      }}
                    />
                    <button
                      onClick={submitSub}
                      disabled={subbing || !contact.trim()}
                      className="px-3 py-1.5 text-sm"
                      style={{
                        background: C.navy,
                        color: 'white',
                        borderRadius: '4px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                        opacity: subbing || !contact.trim() ? 0.6 : 1,
                      }}
                    >
                      {subbing ? '⋯' : '通知我'}
                    </button>
                  </div>
                </>
              )}
              {isAdmin && (ev.subscriberCount || 0) > 0 && (
                <p
                  className="text-xs mt-2"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  候補人數：{ev.subscriberCount}
                </p>
              )}
            </div>
          )}

          {!previewMode && (
            <NotesSection
              notes={ev.notes || []}
              userToken={userToken}
              isAdmin={isAdmin}
              onAdd={onAddNote}
              onRemove={onRemoveNote}
              onAdminClear={onAdminClearNote}
            />
          )}
        </div>
      </div>
    </div>
  );
}
