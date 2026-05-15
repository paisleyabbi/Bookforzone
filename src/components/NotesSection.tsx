import { useState, useEffect, useRef } from 'react';
import { X, MessageSquare } from 'lucide-react';
import { C, FONT } from '../theme';
import type { Note } from '../types';

function NoteRow({
  note,
  isMine,
  isAdmin,
  onUnclaim,
  onAdminClear,
}: {
  note: Note;
  isMine: boolean;
  isAdmin: boolean;
  onUnclaim: () => void;
  onAdminClear: () => void;
}) {
  return (
    <div
      className="flex items-start gap-3 py-2 px-3 group"
      style={{
        background: isMine ? C.mine : 'transparent',
        border: isMine ? `1px solid ${C.mineBorder}` : '1px solid transparent',
        borderRadius: '5px',
      }}
    >
      <span
        style={{
          color: isMine ? C.navy : C.muted,
          fontFamily: FONT.body,
          fontSize: '15px',
          marginTop: '2px',
        }}
      >
        •
      </span>
      <span
        className="flex-1 break-words"
        style={{
          color: C.ink,
          fontFamily: FONT.body,
          fontSize: '14.5px',
          whiteSpace: 'pre-wrap',
        }}
      >
        {note.text}
        {isMine && (
          <span
            className="ml-2 text-xs px-1.5 py-0.5 inline-block"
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
          onClick={onUnclaim}
          title="刪除"
          className="opacity-60 hover:opacity-100 mt-0.5"
          style={{ color: C.navy }}
        >
          <X size={14} strokeWidth={2.5} />
        </button>
      )}
      {isAdmin && !isMine && (
        <button
          onClick={onAdminClear}
          title="管理員清除"
          className="opacity-30 hover:opacity-100 mt-0.5"
          style={{ color: C.inkSoft }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function NotesSection({
  notes,
  userToken,
  isAdmin,
  onAdd,
  onRemove,
  onAdminClear,
}: {
  notes: Note[];
  userToken: string;
  isAdmin: boolean;
  onAdd: (text: string) => void;
  onRemove: (id: string) => void;
  onAdminClear: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  const submit = () => {
    const v = val.trim();
    if (!v) {
      setEditing(false);
      setVal('');
      return;
    }
    onAdd(v);
    setEditing(false);
    setVal('');
  };

  return (
    <div>
      <div
        className="flex items-baseline justify-between mb-2 pb-1.5"
        style={{ borderBottom: `2px solid ${C.navy}` }}
      >
        <h3
          className="text-base flex items-center gap-1.5"
          style={{
            fontFamily: FONT.body,
            color: C.navy,
            fontWeight: 700,
            letterSpacing: '0.05em',
          }}
        >
          <MessageSquare size={14} /> 備註 / 其他
        </h3>
        <span
          className="text-xs tabular-nums"
          style={{ color: C.muted, fontFamily: FONT.body }}
        >
          {notes.length}
        </span>
      </div>

      <div className="space-y-0.5">
        {notes.map((n) => (
          <NoteRow
            key={n.id}
            note={n}
            isMine={n.claimerToken === userToken}
            isAdmin={isAdmin}
            onUnclaim={() => onRemove(n.id)}
            onAdminClear={() => onAdminClear(n.id)}
          />
        ))}

        {editing ? (
          <div
            className="flex items-start gap-2 py-2 px-3"
            style={{
              background: C.mine,
              border: `1px solid ${C.mineBorder}`,
              borderRadius: '5px',
            }}
          >
            <span
              style={{
                color: C.navy,
                fontFamily: FONT.body,
                fontSize: '15px',
                marginTop: '4px',
              }}
            >
              •
            </span>
            <textarea
              ref={inputRef}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setEditing(false);
                  setVal('');
                }
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
              }}
              placeholder="例：我會遲5分鐘到 / 想預先入group / 食素⋯⋯"
              rows={2}
              className="flex-1 px-2 py-1 text-sm focus:outline-none resize-y"
              style={{
                background: 'white',
                border: `1px solid ${C.border}`,
                borderRadius: '3px',
                fontFamily: FONT.body,
                color: C.ink,
                lineHeight: '1.5',
              }}
            />
            <div className="flex flex-col gap-1 mt-1">
              <button
                onClick={submit}
                className="px-2 py-1 text-xs"
                style={{
                  background: C.navy,
                  color: 'white',
                  borderRadius: '3px',
                  fontFamily: FONT.body,
                  fontWeight: 700,
                }}
              >
                新增
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setVal('');
                }}
                className="text-xs"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                取消
              </button>
            </div>
          </div>
        ) : (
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
              style={{ color: C.muted, fontFamily: FONT.body, fontSize: '15px' }}
            >
              ＋
            </span>
            <span
              className="flex-1 text-sm"
              style={{ color: C.muted, fontFamily: FONT.body }}
            >
              新增備註（自由文字）
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
