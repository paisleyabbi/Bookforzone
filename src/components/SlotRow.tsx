import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { C, FONT } from '../theme';
import { useModal } from './Modal';
import type { Slot } from '../types';

export function SlotRow({
  slot,
  isAdmin,
  isMine,
  eventTitle,
  eventWhen,
  claimHint = '',
  memberName = '',
  readOnly = false,
  onClaim,
  onUnclaim,
  onAdminClear,
}: {
  slot: Slot;
  isAdmin: boolean;
  isMine: boolean;
  eventTitle: string;
  eventWhen: string;
  claimHint?: string;
  memberName?: string;
  readOnly?: boolean;
  onClaim: (name: string) => Promise<void>;
  onUnclaim: () => void;
  onAdminClear: () => void;
}) {
  const modal = useModal();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  const submit = async () => {
    const v = val.trim();
    if (!v) {
      setEditing(false);
      setVal('');
      return;
    }
    const ok = await modal({
      title: '確認報名？',
      lines: [`活動：${eventTitle}`, `時間：${eventWhen}`, `名字：${v}`],
      confirmText: '確認報名',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await onClaim(v);
      setEditing(false);
      setVal('');
    } catch {
      /* parent shows the conflict message; keep the input open */
    } finally {
      setBusy(false);
    }
  };

  const confirmUnclaim = async () => {
    const ok = await modal({
      title: '確認取消報名？',
      lines: [
        `活動：${eventTitle}`,
        `時間：${eventWhen}`,
        `名字：${slot.claimedBy}`,
      ],
      confirmText: '取消報名',
      danger: true,
    });
    if (ok) onUnclaim();
  };

  // Read-only (preview) rendering.
  if (readOnly) {
    return (
      <div
        className="flex items-center gap-3 py-2 px-3"
        style={{ borderRadius: '5px' }}
      >
        <span
          className="text-sm tabular-nums"
          style={{ width: '22px', color: C.muted, fontFamily: FONT.body }}
        >
          {slot.position})
        </span>
        <span
          className="flex-1"
          style={{
            color: slot.claimedBy ? C.ink : C.muted,
            fontFamily: FONT.body,
            fontSize: '15px',
          }}
        >
          {slot.claimedBy || '（空位）'}
        </span>
      </div>
    );
  }

  if (editing) {
    return (
      <div
        className="flex items-center gap-2 py-2 px-3"
        style={{
          background: C.mine,
          border: `1px solid ${C.mineBorder}`,
          borderRadius: '5px',
        }}
      >
        <span
          className="text-sm tabular-nums"
          style={{
            width: '22px',
            color: C.navy,
            fontFamily: FONT.body,
            fontWeight: 700,
          }}
        >
          {slot.position})
        </span>
        <input
          ref={inputRef}
          value={val}
          disabled={busy}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            else if (e.key === 'Escape') {
              setEditing(false);
              setVal('');
            }
          }}
          placeholder={claimHint}
          className="flex-1 min-w-0 px-2 py-1 text-sm focus:outline-none"
          style={{
            background: 'white',
            border: `1px solid ${C.border}`,
            borderRadius: '3px',
            fontFamily: FONT.body,
            color: C.ink,
          }}
        />
        <button
          onClick={submit}
          disabled={busy}
          className="px-3 py-1 text-sm shrink-0"
          style={{
            background: C.navy,
            color: 'white',
            borderRadius: '3px',
            fontFamily: FONT.body,
            fontWeight: 700,
            opacity: busy ? 0.6 : 1,
          }}
        >
          {busy ? '⋯' : '確認'}
        </button>
        <button
          onClick={() => {
            setEditing(false);
            setVal('');
          }}
          className="text-sm px-1 shrink-0"
          style={{ color: C.muted, fontFamily: FONT.body }}
        >
          取消
        </button>
      </div>
    );
  }

  if (slot.claimedBy) {
    return (
      <div
        className="flex items-center gap-3 py-2 px-3 group"
        style={{
          background: isMine ? C.mine : 'transparent',
          border: isMine
            ? `1px solid ${C.mineBorder}`
            : '1px solid transparent',
          borderRadius: '5px',
        }}
      >
        <span
          className="text-sm tabular-nums"
          style={{
            width: '22px',
            color: isMine ? C.navy : C.muted,
            fontFamily: FONT.body,
            fontWeight: isMine ? 700 : 400,
          }}
        >
          {slot.position})
        </span>
        <span
          className="flex-1"
          style={{
            color: C.ink,
            fontFamily: FONT.body,
            fontSize: '15px',
            fontWeight: isMine ? 600 : 400,
          }}
        >
          {slot.claimedBy}
          {isAdmin && memberName && (
            <span
              className="ml-2 text-xs"
              style={{ color: C.muted, fontWeight: 600 }}
              title="已登入會員"
            >
              （{memberName}）
            </span>
          )}
          {isMine && (
            <span
              className="ml-2 text-xs px-1.5 py-0.5"
              style={{
                background: C.yellow,
                color: C.ink,
                borderRadius: '2px',
                fontWeight: 700,
              }}
            >
              你
            </span>
          )}
        </span>
        {isMine && (
          <button
            onClick={confirmUnclaim}
            title="取消報名"
            className="opacity-60 hover:opacity-100"
            style={{ color: C.navy }}
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        )}
        {isAdmin && !isMine && (
          <button
            onClick={onAdminClear}
            title="管理員清除"
            className="opacity-30 hover:opacity-100"
            style={{ color: C.inkSoft }}
          >
            <X size={16} />
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className="w-full flex items-center gap-3 py-2 px-3 text-left transition-all"
      style={{
        borderRadius: '5px',
        background: 'transparent',
        border: '1px dashed transparent',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = C.yellowBg;
        e.currentTarget.style.borderColor = C.yellow;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.borderColor = 'transparent';
      }}
    >
      <span
        className="text-sm tabular-nums"
        style={{ width: '22px', color: C.muted, fontFamily: FONT.body }}
      >
        {slot.position})
      </span>
      <span
        className="flex-1 text-sm"
        style={{ color: C.muted, fontFamily: FONT.body }}
      >
        ＋ 點擊報名
      </span>
    </button>
  );
}
