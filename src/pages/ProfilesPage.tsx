import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2, Sparkles } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { makeSlots, uid } from '../lib/events';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { useTypes } from '../components/TypesProvider';
import { Header } from '../components/Header';
import { SectionsEditor } from '../components/SectionsEditor';
import type { CustomEventType, Profile } from '../types';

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
  const {
    keys: typeKeys,
    map: typeMap,
    custom: customTypes,
    reload: reloadTypes,
  } = useTypes();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [form, setForm] = useState<Profile>(blank);
  const [loading, setLoading] = useState(true);

  const [ctLabel, setCtLabel] = useState('');
  const [ctEmoji, setCtEmoji] = useState('');
  const [ctColor, setCtColor] = useState('#3B5BBE');

  const saveCustomType = async () => {
    if (!token) return;
    if (!ctLabel.trim()) {
      toast('請輸入類型名稱', 'error');
      return;
    }
    const ok = await modal({
      title: '新增活動類型？',
      lines: [`名稱：${ctLabel}`, `圖示：${ctEmoji || '（無）'}`],
      confirmText: '新增',
    });
    if (!ok) return;
    const next: CustomEventType = {
      key: `custom_${uid()}`,
      label: ctLabel.trim(),
      emoji: [...ctEmoji.trim()].slice(0, 2).join(''),
      color: /^#[0-9a-fA-F]{6}$/.test(ctColor) ? ctColor : '#3B5BBE',
    };
    try {
      await api.saveEventTypes([...customTypes, next], token);
      await reloadTypes();
      setCtLabel('');
      setCtEmoji('');
      setCtColor('#3B5BBE');
      toast('已新增活動類型');
    } catch {
      toast('新增失敗', 'error');
    }
  };

  const deleteCustomType = async (key: string, label: string) => {
    if (!token) return;
    const ok = await modal({
      title: '刪除活動類型？',
      lines: [
        `「${label}」會被刪除。`,
        '已用此類型嘅活動會顯示為「其他活動」。',
      ],
      confirmText: '刪除',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.saveEventTypes(
        customTypes.filter((t) => t.key !== key),
        token,
      );
      await reloadTypes();
      toast('已刪除');
    } catch {
      toast('刪除失敗', 'error');
    }
  };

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
            <div
              style={{
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: '6px',
                padding: '16px',
              }}
              className="mb-5"
            >
              <div
                className="mb-2"
                style={{
                  fontFamily: FONT.body,
                  color: C.navy,
                  fontWeight: 800,
                  fontSize: '13px',
                  letterSpacing: '0.05em',
                }}
              >
                活動類型（自訂）
              </div>
              {customTypes.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {customTypes.map((t) => (
                    <span
                      key={t.key}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 text-xs"
                      style={{
                        background: t.color,
                        color: 'white',
                        borderRadius: '999px',
                        fontFamily: FONT.body,
                        fontWeight: 700,
                      }}
                    >
                      {t.emoji && <span>{t.emoji}</span>}
                      {t.label}
                      <button
                        onClick={() => deleteCustomType(t.key, t.label)}
                        title="刪除"
                        style={{
                          background: 'rgba(255,255,255,0.25)',
                          borderRadius: '999px',
                          width: 16,
                          height: 16,
                          lineHeight: '14px',
                          fontWeight: 800,
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <label style={labelStyle}>類型名稱</label>
                  <input
                    value={ctLabel}
                    onChange={(e) => setCtLabel(e.target.value)}
                    placeholder="例：工作坊"
                    className="block mt-1 px-2 py-1.5 text-sm focus:outline-none"
                    style={{ ...fieldStyle, width: '150px' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Emoji</label>
                  <input
                    value={ctEmoji}
                    onChange={(e) => setCtEmoji(e.target.value)}
                    placeholder="🛠️"
                    className="block mt-1 px-2 py-1.5 text-center text-base focus:outline-none"
                    style={{ ...fieldStyle, width: '56px' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>顏色</label>
                  <input
                    type="color"
                    value={ctColor}
                    onChange={(e) => setCtColor(e.target.value)}
                    className="block mt-1"
                    style={{
                      width: '44px',
                      height: '34px',
                      border: `1px solid ${C.border}`,
                      borderRadius: '4px',
                      background: 'white',
                      padding: '2px',
                    }}
                  />
                </div>
                <button
                  onClick={saveCustomType}
                  className="flex items-center gap-1 px-3 py-2 text-sm shrink-0 whitespace-nowrap"
                  style={{
                    background: C.navy,
                    color: 'white',
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  <Plus size={14} /> 新增類型
                </button>
              </div>
              <p
                className="text-xs mt-2"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                新類型會即時喺活動表 / 日曆 / 設定檔 / 新增活動嘅類型選擇出現。
              </p>
            </div>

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
                  {typeKeys.map((k) => {
                    const cfg = typeMap[k];
                    const Icon = cfg.icon || Sparkles;
                    const active = form.type === k;
                    return (
                      <button
                        key={k}
                        onClick={() => setForm({ ...form, type: k })}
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
