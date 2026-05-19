import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Upload, X } from 'lucide-react';
import { C, FONT } from '../theme';
import { api, type GateMap, type Registration } from '../lib/api';
import {
  ACCESS_PAGES,
  effectiveAccess,
  memberLabel,
  type AccessPage,
} from '../lib/access';
import { formatEventTime } from '../lib/date';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { Header } from '../components/Header';
import type { Member } from '../types';

const norm = (u: string) => u.trim().toLowerCase();
const PAGE_LABEL: Record<AccessPage, string> = {
  members: '會員專頁',
  reading: ACCESS_PAGES.find((p) => p.key === 'reading')!.label,
  games: ACCESS_PAGES.find((p) => p.key === 'games')!.label,
};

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
      access: ['members'],
    });
  }
  return out;
}

// Derive the 3 checkbox states from a member's effective access.
function boxes(m: Member) {
  const eff = effectiveAccess(m);
  const members = eff.includes('members');
  return {
    members,
    reading: members || eff.includes('reading'),
    games: members || eff.includes('games'),
  };
}

function nextAccess(
  cur: ReturnType<typeof boxes>,
  page: AccessPage,
  on: boolean,
): AccessPage[] {
  const b = { ...cur, [page]: on };
  if (page === 'members' && on) return ['members'];
  if (b.members && page !== 'members' && !on) {
    // Downgrading from full: keep only the channels still ticked.
    const keep: AccessPage[] = [];
    if (page !== 'reading' ? cur.reading : false) keep.push('reading');
    if (page !== 'games' ? cur.games : false) keep.push('games');
    return keep;
  }
  if (b.members) return ['members'];
  const out: AccessPage[] = [];
  if (b.reading) out.push('reading');
  if (b.games) out.push('games');
  return out;
}

export function MembersAdminPage() {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const modal = useModal();
  const [members, setMembers] = useState<Member[]>([]);
  const [regs, setRegs] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<Member>({
    username: '',
    displayName: '',
    phone: '',
    ig: '',
    note: '',
    access: ['members'],
  });
  const [bulk, setBulk] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [gate, setGate] = useState<GateMap>({
    members: false,
    reading: false,
    games: false,
  });
  const [gateBusy, setGateBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api.getMembers(token),
      api.getAccessGate(token),
      api.getRegistrations(token),
    ])
      .then(([m, g, r]) => {
        setMembers(m);
        setGate(g.enabled);
        setRegs(r);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const regsByUser = new Map<string, Registration[]>();
  for (const r of regs) {
    const k = norm(r.username);
    const arr = regsByUser.get(k) || [];
    arr.push(r);
    regsByUser.set(k, arr);
  }

  const toggleGate = async (page: AccessPage) => {
    if (!token || gateBusy) return;
    const next = { ...gate, [page]: !gate[page] };
    if (next[page]) {
      const ok = await modal({
        title: `開啟「${PAGE_LABEL[page]}」登入保護？`,
        lines: [
          `開啟後，${PAGE_LABEL[page]}嘅訪客都要先輸入`,
          '已登記、且有權限嘅用戶名先可以進入。',
        ],
        confirmText: '開啟',
      });
      if (!ok) return;
    }
    setGateBusy(true);
    try {
      const r = await api.setAccessGate(next, token);
      setGate(r.enabled);
      toast(
        r.enabled[page]
          ? `已開啟「${PAGE_LABEL[page]}」登入保護`
          : `已關閉「${PAGE_LABEL[page]}」登入保護`,
      );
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

  const patchMember = (username: string, patch: Partial<Member>) =>
    persist(
      members.map((m) =>
        m.username === username ? { ...m, ...patch } : m,
      ),
      '已更新',
    );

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
          displayName: form.displayName?.trim() || undefined,
          phone: form.phone?.trim(),
          ig: form.ig?.trim(),
          note: form.note?.trim(),
          access: form.access && form.access.length ? form.access : [],
        },
        ...members,
      ],
      `已新增 ${u}`,
    );
    setForm({
      username: '',
      displayName: '',
      phone: '',
      ig: '',
      note: '',
      access: ['members'],
    });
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

  const toggleSel = (username: string) =>
    setSel((p) => {
      const n = new Set(p);
      if (n.has(username)) n.delete(username);
      else n.add(username);
      return n;
    });

  const toggleExpand = (username: string) =>
    setExpanded((p) => {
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
  const pill = (text: string) => (
    <span
      key={text}
      className="px-1.5 py-0.5"
      style={{
        background: `${C.navy}12`,
        color: C.navy,
        borderRadius: '3px',
        fontSize: '10px',
        fontWeight: 800,
        fontFamily: FONT.body,
      }}
    >
      {text}
    </span>
  );

  const accessChecks = (
    b: ReturnType<typeof boxes>,
    onToggle: (p: AccessPage, on: boolean) => void,
  ) => (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {ACCESS_PAGES.map((p) => {
        const checked = b[p.key];
        const locked = p.key !== 'members' && b.members;
        return (
          <label
            key={p.key}
            className="flex items-center gap-1 text-xs"
            style={{
              color: locked ? C.muted : C.ink,
              fontFamily: FONT.body,
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={locked || saving}
              onChange={(e) => onToggle(p.key, e.target.checked)}
              style={{ accentColor: C.navy }}
            />
            {p.label}
          </label>
        );
      })}
    </div>
  );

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
              <div style={labelStyle}>登入保護（逐頁設定）</div>
              <p
                className="text-xs mt-1 mb-3"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                關閉：任何人都可以直接進入呢一頁（建議初期使用）。
                開啟：訪客要先輸入已登記、而且有權限嘅用戶名先可以進入。
              </p>
              <div className="space-y-2">
                {ACCESS_PAGES.map((p) => {
                  const on = gate[p.key];
                  return (
                    <div
                      key={p.key}
                      className="flex items-center justify-between gap-3"
                    >
                      <span
                        className="text-sm"
                        style={{
                          color: C.ink,
                          fontFamily: FONT.body,
                          fontWeight: 700,
                        }}
                      >
                        {p.label}
                      </span>
                      <button
                        onClick={() => toggleGate(p.key)}
                        disabled={gateBusy}
                        className="px-3 py-1.5 text-xs shrink-0 whitespace-nowrap"
                        style={{
                          background: on ? C.green : C.card,
                          color: on ? 'white' : C.inkSoft,
                          border: `1px solid ${on ? C.green : C.border}`,
                          borderRadius: '999px',
                          fontFamily: FONT.body,
                          fontWeight: 700,
                          opacity: gateBusy ? 0.5 : 1,
                        }}
                      >
                        {on ? '需要登入' : '開放進入'}
                      </button>
                    </div>
                  );
                })}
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
                  placeholder="顯示名（報名顯示，選填）"
                  value={form.displayName}
                  onChange={(e) =>
                    setForm({ ...form, displayName: e.target.value })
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
                  style={{ ...inp, gridColumn: '1 / -1' }}
                />
              </div>
              <div className="mt-3">
                <div
                  className="text-xs mb-1"
                  style={{ color: C.muted, fontFamily: FONT.body }}
                >
                  可進入頁面（剔「會員專頁」＝全部）
                </div>
                {accessChecks(boxes(form), (p, on) =>
                  setForm({
                    ...form,
                    access: nextAccess(boxes(form), p, on),
                  }),
                )}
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
                    匯入後預設可進入全部頁面，可喺下面逐個調整。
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
                    const myRegs = regsByUser.get(norm(m.username)) || [];
                    const isOpen = expanded.has(m.username);
                    return (
                      <div
                        key={m.username}
                        className="p-2"
                        style={{
                          background: on ? `${C.navy}10` : C.bgSoft,
                          border: `1px solid ${on ? C.navy : C.borderSoft}`,
                          borderRadius: '4px',
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleSel(m.username)}
                            style={{ accentColor: C.navy }}
                          />
                          <div className="flex-1 min-w-0">
                            <div
                              className="text-sm truncate flex items-center gap-1.5"
                              style={{
                                fontFamily: FONT.body,
                                color: C.ink,
                                fontWeight: 700,
                              }}
                            >
                              {memberLabel(m)}
                              {m.displayName && m.displayName.trim() && (
                                <span
                                  style={{
                                    color: C.muted,
                                    fontWeight: 500,
                                    fontSize: '11px',
                                  }}
                                >
                                  @{m.username}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              {effectiveAccess(m).map((p) =>
                                pill(PAGE_LABEL[p]),
                              )}
                              {effectiveAccess(m).length === 0 &&
                                pill('冇權限')}
                            </div>
                            {(m.phone || m.ig || m.note) && (
                              <div
                                className="text-xs truncate mt-0.5"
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

                        <div
                          className="mt-2 pt-2"
                          style={{ borderTop: `1px solid ${C.borderSoft}` }}
                        >
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            {accessChecks(boxes(m), (p, onv) =>
                              patchMember(m.username, {
                                access: nextAccess(boxes(m), p, onv),
                              }),
                            )}
                            <input
                              defaultValue={m.displayName || ''}
                              placeholder="顯示名"
                              onBlur={(e) => {
                                const v = e.target.value.trim();
                                if (v !== (m.displayName || ''))
                                  patchMember(m.username, {
                                    displayName: v || undefined,
                                  });
                              }}
                              style={{
                                ...inp,
                                fontSize: '12px',
                                padding: '4px 8px',
                                maxWidth: '160px',
                              }}
                            />
                          </div>
                          {myRegs.length > 0 && (
                            <div className="mt-1.5">
                              <button
                                onClick={() => toggleExpand(m.username)}
                                className="text-xs"
                                style={{
                                  color: C.navy,
                                  fontFamily: FONT.body,
                                  fontWeight: 700,
                                }}
                              >
                                已報名 {myRegs.length} 項{' '}
                                {isOpen ? '▲' : '▼'}
                              </button>
                              {isOpen && (
                                <div className="mt-1 space-y-0.5">
                                  {myRegs.map((r, i) => (
                                    <div
                                      key={`${r.eventId}-${r.sectionId}-${r.position}-${i}`}
                                      className="text-xs"
                                      style={{
                                        color: C.inkSoft,
                                        fontFamily: FONT.body,
                                      }}
                                    >
                                      • {r.eventTitle || '(未命名)'}（
                                      {formatEventTime(r.startAt, '')}）
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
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
