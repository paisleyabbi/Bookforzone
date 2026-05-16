import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { makeSlots, uid } from '../lib/events';
import { EVENT_TYPE_KEYS, EVENT_TYPES } from '../lib/eventTypes';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { Header } from '../components/Header';
import { SectionsEditor } from '../components/SectionsEditor';
import type { EventType, Profile } from '../types';

const blank = (): Profile => ({
  id: uid(),
  label: '',
  title: '',
  location: '',
  description: '',
  type: 'bookclub',
  emoji: '',
  sections: [{ id: uid(), name: '報名表', slots: makeSlots(8) }],
});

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

export function ProfilesPage() {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const modal = useModal();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [form, setForm] = useState<Profile>(blank);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    api
      .getProfiles(token)
      .then((p) => setProfiles(p.map(normalize)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  function normalize(p: Profile): Profile {
    return {
      ...p,
      sections:
        p.sections && p.sections.length
          ? p.sections
          : [{ id: uid(), name: '報名表', slots: makeSlots(8) }],
    };
  }

  const isExisting = profiles.some((p) => p.id === form.id);

  const persist = async (list: Profile[]) => {
    if (!token) return;
    const saved = await api.saveProfiles(list, token);
    setProfiles(saved.map(normalize));
  };

  const save = async () => {
    if (!form.label.trim()) {
      toast('請輸入設定檔名稱', 'error');
      return;
    }
    const ok = await modal({
      title: isExisting ? '更新設定檔？' : '儲存新設定檔？',
      lines: [`名稱：${form.label}`],
      confirmText: '儲存',
    });
    if (!ok) return;
    const list = isExisting
      ? profiles.map((p) => (p.id === form.id ? form : p))
      : [...profiles, form];
    try {
      await persist(list);
      toast('設定檔已儲存');
    } catch {
      toast('儲存失敗', 'error');
    }
  };

  const del = async () => {
    const ok = await modal({
      title: '刪除設定檔？',
      lines: [`「${form.label}」會被永久刪除。`],
      confirmText: '刪除',
      danger: true,
    });
    if (!ok) return;
    try {
      await persist(profiles.filter((p) => p.id !== form.id));
      setForm(blank());
      toast('設定檔已刪除');
    } catch {
      toast('刪除失敗', 'error');
    }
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
            活動設定檔
          </h2>
          <button
            onClick={() => setForm(blank())}
            className="flex items-center gap-1 text-xs px-2.5 py-1.5 shrink-0 whitespace-nowrap"
            style={{
              background: C.navy,
              color: 'white',
              borderRadius: '4px',
              fontFamily: FONT.body,
              fontWeight: 700,
            }}
          >
            <Plus size={13} /> 新增
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : (
          <>
            {profiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-5">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setForm(normalize(p))}
                    className="px-3 py-1.5 text-sm"
                    style={{
                      background: p.id === form.id ? C.navy : C.card,
                      color: p.id === form.id ? 'white' : C.inkSoft,
                      border: `1px solid ${
                        p.id === form.id ? C.navy : C.border
                      }`,
                      borderRadius: '4px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                    }}
                  >
                    {p.emoji ? `${p.emoji} ` : ''}
                    {p.label}
                  </button>
                ))}
              </div>
            )}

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
                <label style={labelStyle}>設定檔名稱</label>
                <input
                  value={form.label}
                  onChange={(e) =>
                    setForm({ ...form, label: e.target.value })
                  }
                  placeholder="例：盲盒讀書會（標準）"
                  className="w-full px-3 py-2 mt-1.5 focus:outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>活動類型</label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {EVENT_TYPE_KEYS.map((k) => {
                    const cfg = EVENT_TYPES[k];
                    const Icon = cfg.icon;
                    const active = form.type === k;
                    return (
                      <button
                        key={k}
                        onClick={() =>
                          setForm({ ...form, type: k as EventType })
                        }
                        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
                        style={{
                          background: active ? cfg.color : C.card,
                          color: active ? 'white' : C.inkSoft,
                          border: `1px solid ${
                            active ? cfg.color : C.border
                          }`,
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
                <input
                  value={form.emoji}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      emoji: [...e.target.value.trim()].slice(0, 2).join(''),
                    })
                  }
                  placeholder="📖"
                  className="w-16 px-3 py-2 mt-1.5 text-center text-lg focus:outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>活動名稱</label>
                <input
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="例：盲盒讀書會"
                  className="w-full px-3 py-2 mt-1.5 focus:outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>地點</label>
                <input
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                  placeholder="例：南洋中心1樓34室"
                  className="w-full px-3 py-2 mt-1.5 focus:outline-none"
                  style={fieldStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>描述（可貼 WhatsApp 原文）</label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="費用、條件、付款方式等⋯⋯"
                  rows={5}
                  className="w-full px-3 py-2 mt-1.5 focus:outline-none resize-y"
                  style={{ ...fieldStyle, lineHeight: '1.6' }}
                />
              </div>

              <SectionsEditor
                sections={form.sections}
                onChange={(sections) => setForm({ ...form, sections })}
              />

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={save}
                  className="px-4 py-2 text-sm flex items-center gap-1.5"
                  style={{
                    background: C.navy,
                    color: 'white',
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  <Save size={14} /> {isExisting ? '更新設定檔' : '儲存設定檔'}
                </button>
                {isExisting && (
                  <button
                    onClick={del}
                    className="px-4 py-2 text-sm flex items-center gap-1.5"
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
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
