import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardPaste, X, Check } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { parseWhatsAppBatch } from '../lib/parseWhatsApp';
import { formatEventTime } from '../lib/date';
import { sectionFillCount } from '../lib/events';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { Header } from '../components/Header';
import type { EventRecord } from '../types';

export function BatchPage() {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const modal = useModal();
  const [raw, setRaw] = useState('');
  const [events, setEvents] = useState<Partial<EventRecord>[]>([]);
  const [parsed, setParsed] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const doParse = () => {
    if (!raw.trim()) return;
    const list = parseWhatsAppBatch(raw);
    setEvents(list);
    setParsed(true);
    if (list.length === 0)
      toast('解析唔到任何活動，請檢查格式', 'error');
  };

  const removeAt = (idx: number) =>
    setEvents((e) => e.filter((_, i) => i !== idx));

  const publishAll = async () => {
    if (events.length === 0 || !token) return;
    const ok = await modal({
      title: '確認批量發佈？',
      lines: [`會建立 ${events.length} 個活動，全部即時公開。`],
      confirmText: `發佈 ${events.length} 個`,
    });
    if (!ok) return;
    setPublishing(true);
    try {
      const r = await api.createEventsBatch(events, token);
      toast(`已建立 ${r.created} 個活動`);
      nav(`/admin/${token}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : '建立失敗', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const fieldStyle: React.CSSProperties = {
    background: 'white',
    border: `1px solid ${C.border}`,
    borderRadius: '4px',
    color: C.ink,
    fontFamily: FONT.body,
  };

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header adminToken={token} />
      <main className="max-w-2xl mx-auto px-4 py-5">
        <div className="flex items-center justify-between mb-5 gap-2">
          <button
            onClick={() => nav(`/admin/${token}`)}
            className="flex items-center gap-1.5 text-sm py-1 shrink-0 whitespace-nowrap"
            style={{ color: C.navy, fontFamily: FONT.body, fontWeight: 700 }}
          >
            <ArrowLeft size={16} /> 返回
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
            批量新增（讀書會）
          </h2>
          <span style={{ width: 40 }} />
        </div>

        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: '6px',
            padding: '20px',
          }}
          className="space-y-4"
        >
          <p
            className="text-sm"
            style={{ color: C.inkSoft, fontFamily: FONT.body }}
          >
            貼上一個包含多個「🕢時間」日子嘅「盲盒讀書會」長帖文。最上面嘅標題 /
            地點 / 費用會套用到每一場，每段時間會建立一個獨立活動。
          </p>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={
              '「盲盒讀書會」會員優先報名表📚\n📍 地點: ...\n💲參加費：...\n\n🕢時間: 6月1日 (一) 1930 - 2130\n1) 主持\n2) Thomas\n...\n\n🕢時間: 6月3日 (三) 1930 - 2130\n1) 主持\n...'
            }
            rows={10}
            className="w-full px-3 py-2 text-sm focus:outline-none resize-y"
            style={{ ...fieldStyle, lineHeight: '1.5' }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              onClick={doParse}
              disabled={!raw.trim()}
              className="px-4 py-2 text-sm flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              style={{
                background: C.navy,
                color: 'white',
                borderRadius: '4px',
                fontFamily: FONT.body,
                fontWeight: 700,
                opacity: raw.trim() ? 1 : 0.5,
              }}
            >
              <ClipboardPaste size={14} /> 解析
            </button>
            {parsed && events.length > 0 && (
              <button
                onClick={publishAll}
                disabled={publishing}
                className="px-4 py-2 text-sm flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                style={{
                  background: C.navy,
                  color: 'white',
                  borderRadius: '4px',
                  fontFamily: FONT.body,
                  fontWeight: 700,
                  opacity: publishing ? 0.6 : 1,
                }}
              >
                <Check size={14} />{' '}
                {publishing ? '建立中⋯' : `全部發佈 (${events.length})`}
              </button>
            )}
          </div>

          {parsed && (
            <div className="space-y-2 pt-1">
              {events.length === 0 ? (
                <p
                  className="text-sm"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  未有可建立嘅活動。
                </p>
              ) : (
                events.map((ev, idx) => (
                  <div
                    key={ev.id || idx}
                    className="flex items-start gap-2 p-3"
                    style={{
                      background: C.bgSoft,
                      border: `1px solid ${C.borderSoft}`,
                      borderRadius: '5px',
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <div
                        style={{
                          fontFamily: FONT.body,
                          color: C.ink,
                          fontWeight: 800,
                          fontSize: '14px',
                        }}
                      >
                        {formatEventTime(ev.startAt || '', ev.endAt || '')}
                      </div>
                      <div
                        className="text-xs mt-1 flex flex-wrap gap-x-3 gap-y-0.5"
                        style={{ color: C.inkSoft, fontFamily: FONT.body }}
                      >
                        {(ev.sections || []).map((s) => (
                          <span key={s.id}>
                            {s.name}：{sectionFillCount(s)}/{s.slots.length}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => removeAt(idx)}
                      title="移除呢場"
                      className="shrink-0"
                      style={{ color: C.muted }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
