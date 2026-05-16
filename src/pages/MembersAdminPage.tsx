import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Upload, X } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { Header } from '../components/Header';
import type { Member } from '../types';

const norm = (u: string) => u.trim().toLowerCase();

function parseBulk(text: string): Member[] {
  const out: Member[] = [];
  for (const line of text.split(/\r?\n/)) {
    const raw = line.trim();
    if (!raw) continue;
    const cols = raw.split(/\t|,/).map((c) => c.trim());
    const username = cols[0] || '';
    if (!username) continue;
    if (
      out.length === 0 &&
      /user\s*name|用戶名|帳號|username/i.test(username)
    ) {
      continue; // skip a header row
    }
    out.push({
      username,
      phone: cols[1] || '',
      ig: cols[2] || '',
      note: cols[3] || '',
    });
  }
  return out;
}

export function MembersAdminPage() {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const modal = useModal();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<Member>({
    username: '',
    phone: '',
    ig: '',
    note: '',
  });
  const [bulk, setBulk] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [gateOn, setGateOn] = useState(false);
  const [gateBusy, setGateBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    Promise.all([api.getMembers(token), api.getAccessGate(token)])
      .then(([m, g]) => {
        setMembers(m);
        setGateOn(g.enabled);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const toggleGate = async () => {
    if (!token || gateBusy) return;
    const next = !gateOn;
    if (next) {
      const ok = await modal({
        title: '開啟會員登入保護？',
        lines: [
          '開啟後，三個頁面（書識圈／玩得書識／會員專頁）嘅訪客',
          '都要先輸入已登記用戶名先可以進入。',
        ],
        confirmText: '開啟',
      });
      if (!ok) return;
    }
    setGateBusy(true);
    try {
      const r = await api.setAccessGate(next, token);
      setGateOn(r.enabled);
      toast(r.enabled ? '已開啟會員登入保護' : '已關閉會員登入保護');
    } catch (err) {
      toast(err instanceof Error ? err.message : '更新失敗', 'error');
    } finally {
      setGateBusy(false);
    }
  };

  const persist = async (next: Member[], msg: string) => {
    if (!token) return;
    setSaving(true);
    try {
      const saved = await api.saveMembers(next, token);
      setMembers(saved);
      setSel(new Set());
      toast(msg);
    } catch (err) {
      toast(err instanceof Error ? err.message : '儲存失敗', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addOne = () => {
    const u = form.username.trim();
    if (!u) return;
    if (members.some((m) => norm(m.username) === norm(u))) {
      toast('呢個用戶名已經存在', 'error');
      return;
    }
    persist(
      [
        {
          username: u,
          phone: form.phone?.trim(),
          ig: form.ig?.trim(),
          note: form.note?.trim(),
        },
        ...members,
      ],
      `已新增 ${u}`,
    );
    setForm({ username: '', phone: '', ig: '', note: '' });
  };

  const addBulk = () => {
    const parsed = parseBulk(bulk);
    if (parsed.length === 0) {
      toast('冇可匯入嘅資料', 'error');
      return;
    }
    const map = new Map<string, Member>();
    for (const m of members) map.set(norm(m.username), m);
    let added = 0;
    for (const m of parsed) {
      const k = norm(m.username);
      if (!map.has(k)) added++;
      map.set(k, m);
    }
    persist([...map.values()], `已匯入 ${added} 個新用戶名`);
    setBulk('');
    setBulkOpen(false);
  };

  const removeOne = (username: string) =>
    persist(
      members.filter((m) => m.username !== username),
      `已刪除 ${username}`,
    );

  const removeSelected = async () => {
    if (sel.size === 0) return;
    const ok = await modal({
      title: `刪除 ${sel.size} 個用戶名？`,
      lines: ['佢哋將無法再進入會員頁面。'],
      confirmText: '刪除',
      danger: true,
    });
    if (!ok) return;
    persist(
      members.filter((m) => !sel.has(m.username)),
      `已刪除 ${sel.size} 個用戶名`,
    );
  };

  const toggle = (username: string) =>
    setSel((p) => {
      const n = new Set(p);
      if (n.has(username)) n.delete(username);
      else n.add(username);
      return n;
    });

  const card: React.CSSProperties = {
    background: C.card,
    border: `1px solid ${C.border}`,
    borderRadius: '6px',
    padding: '16px',
  };
  const labelStyle: React.CSSProperties = {
    fontFamily: FONT.body,
    color: C.navy,
    fontSize: '13px',
    fontWeight: 800,
    letterSpacing: '0.05em',
  };
  const inp: React.CSSProperties = {
    background: 'white',
    border: `1px solid ${C.border}`,
    borderRadius: '4px',
    fontFamily: FONT.body,
    color: C.ink,
    fontSize: '14px',
    padding: '8px 10px',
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
            會員帳號（{members.length}）
          </h2>
          <span style={{ width: 40 }} />
        </div>

        {loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : (
          <div className="space-y-5">
            <div style={card}>
              <div style={labelStyle}>會員登入保護（總開關）</div>
              <p
                className="text-xs mt-1 mb-3"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                關閉：書識圈／玩得書識／會員專頁任何人都可以直接進入（建議初期使用）。
                開啟：訪客要先輸入已登記用戶名先可以進入（如遇滋擾時先開啟）。
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleGate}
                  disabled={gateBusy}
                  className="px-4 py-2 text-sm shrink-0 whitespace-nowrap"
                  style={{
                    background: gateOn ? C.green : C.card,
                    color: gateOn ? 'white' : C.inkSoft,
                    border: `1px solid ${gateOn ? C.green : C.border}`,
                    borderRadius: '999px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    opacity: gateBusy ? 0.5 : 1,
                  }}
                >
                  {gateOn ? '保護中：開啟' : '保護：關閉'}
                </button>
                <span
                  className="text-sm"
                  style={{
                    color: gateOn ? C.green : C.muted,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  目前：{gateOn ? '開啟' : '關閉'}
                </span>
              </div>
            </div>

            <div style={card}>
              <div style={labelStyle}>新增單一用戶名</div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <input
                  placeholder="用戶名 *"
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                  style={inp}
                />
                <input
                  placeholder="電話（選填）"
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  style={inp}
                />
                <input
                  placeholder="IG（選填）"
                  value={form.ig}
                  onChange={(e) => setForm({ ...form, ig: e.target.value })}
                  style={inp}
                />
                <input
                  placeholder="備註（選填）"
                  value={form.note}
                  onChange={(e) =>
                    setForm({ ...form, note: e.target.value })
                  }
                  style={inp}
                />
              </div>
              <button
                onClick={addOne}
                disabled={saving || !form.username.trim()}
                className="flex items-center gap-1 text-sm px-4 py-2 mt-3"
                style={{
                  background: C.navy,
                  color: 'white',
                  borderRadius: '4px',
                  fontFamily: FONT.body,
                  fontWeight: 700,
                  opacity: saving || !form.username.trim() ? 0.5 : 1,
                }}
              >
                <Plus size={14} /> 新增
              </button>
            </div>

            <div style={card}>
              <div className="flex items-center justify-between">
                <div style={labelStyle}>批量匯入（Google Form）</div>
                <button
                  onClick={() => setBulkOpen((v) => !v)}
                  className="text-xs"
                  style={{
                    color: C.navy,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  {bulkOpen ? '收起' : '展開'}
                </button>
              </div>
              {bulkOpen && (
                <>
                  <p
                    className="text-xs mt-1 mb-2"
                    style={{ color: C.muted, fontFamily: FONT.body }}
                  >
                    每行一位，欄位用逗號或 Tab 分隔，順序：用戶名,
                    電話, IG, 備註。可直接貼 Google
                    試算表（會自動略過標題行，重複用戶名以最新一筆為準）。
                  </p>
                  <textarea
                    value={bulk}
                    onChange={(e) => setBulk(e.target.value)}
                    rows={6}
                    placeholder={
                      'mason, 91234567, @mason_ig, VIP\nkaki, , @kaki\n...'
                    }
                    className="w-full focus:outline-none"
                    style={{ ...inp, lineHeight: 1.6 }}
                  />
                  <button
                    onClick={addBulk}
                    disabled={saving || !bulk.trim()}
                    className="flex items-center gap-1 text-sm px-4 py-2 mt-2"
                    style={{
                      background: C.navy,
                      color: 'white',
                      borderRadius: '4px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                      opacity: saving || !bulk.trim() ? 0.5 : 1,
                    }}
                  >
                    <Upload size={14} /> 匯入
                  </button>
                </>
              )}
            </div>

            <div style={card}>
              <div className="flex items-center justify-between mb-2">
                <div style={labelStyle}>已登記用戶名</div>
                {sel.size > 0 && (
                  <button
                    onClick={removeSelected}
                    disabled={saving}
                    className="flex items-center gap-1 text-xs px-2.5 py-1.5"
                    style={{
                      background: C.red,
                      color: 'white',
                      borderRadius: '4px',
                      fontFamily: FONT.body,
                      fontWeight: 700,
                      opacity: saving ? 0.5 : 1,
                    }}
                  >
                    <Trash2 size={12} /> 刪除選取（{sel.size}）
                  </button>
                )}
              </div>
              {members.length === 0 ? (
                <p
                  className="text-sm py-6 text-center"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  仲未有任何用戶名。
                </p>
              ) : (
                <div className="space-y-1.5">
                  {members.map((m) => {
                    const on = sel.has(m.username);
                    return (
                      <div
                        key={m.username}
                        className="flex items-center gap-2 p-2"
                        style={{
                          background: on ? `${C.navy}10` : C.bgSoft,
                          border: `1px solid ${on ? C.navy : C.borderSoft}`,
                          borderRadius: '4px',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggle(m.username)}
                          style={{ accentColor: C.navy }}
                        />
                        <div className="flex-1 min-w-0">
                          <div
                            className="text-sm truncate"
                            style={{
                              fontFamily: FONT.body,
                              color: C.ink,
                              fontWeight: 700,
                            }}
                          >
                            {m.username}
                          </div>
                          {(m.phone || m.ig || m.note) && (
                            <div
                              className="text-xs truncate"
                              style={{
                                color: C.muted,
                                fontFamily: FONT.body,
                              }}
                            >
                              {[m.phone, m.ig, m.note]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => removeOne(m.username)}
                          disabled={saving}
                          className="p-1 shrink-0"
                          style={{ color: C.muted }}
                          title="刪除"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
