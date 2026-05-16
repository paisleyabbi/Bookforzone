import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Link2, RefreshCw, Check } from 'lucide-react';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { uid } from '../lib/events';
import { CHANNELS } from '../lib/channels';
import { useToast } from '../components/Toast';
import { useModal } from '../components/Modal';
import { useTypes } from '../components/TypesProvider';
import { Header } from '../components/Header';
import type { ChannelConfig } from '../types';

export function ChannelsPage() {
  const { token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const modal = useModal();
  const { keys: typeKeys, map: typeMap } = useTypes();
  const [memberToken, setMemberToken] = useState('');
  const [config, setConfig] = useState<ChannelConfig>({
    reading: [],
    games: [],
  });
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api.getMemberToken(token),
      api.getChannelConfig(token),
    ])
      .then(([mt, cfg]) => {
        setMemberToken(mt.token);
        setConfig({
          reading: cfg.reading || [],
          games: cfg.games || [],
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const memberUrl = memberToken
    ? `${window.location.origin}/m/${memberToken}`
    : '';

  const rotate = async () => {
    if (!token) return;
    const ok = await modal({
      title: '重設會員連結？',
      lines: ['舊連結會即時失效，需要喺群組分享新連結。'],
      confirmText: '重設',
      danger: true,
    });
    if (!ok) return;
    const t = `m${uid()}${uid()}`.slice(0, 24);
    try {
      const r = await api.setMemberToken(t, token);
      setMemberToken(r.token);
      toast('已更新會員連結');
    } catch {
      toast('更新失敗', 'error');
    }
  };

  const copy = async () => {
    if (!memberUrl) return;
    try {
      await navigator.clipboard.writeText(memberUrl);
    } catch {
      window.prompt('複製連結', memberUrl);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const toggleType = (ch: 'reading' | 'games', key: string) =>
    setConfig((c) => {
      const cur = new Set(c[ch]);
      if (cur.has(key)) cur.delete(key);
      else cur.add(key);
      return { ...c, [ch]: [...cur] };
    });

  const saveConfig = async () => {
    if (!token) return;
    try {
      await api.saveChannelConfig(config, token);
      toast('已儲存頻道設定');
    } catch {
      toast('儲存失敗', 'error');
    }
  };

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
            頻道與會員連結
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
              <div style={labelStyle}>會員專頁連結（每月更新）</div>
              <p
                className="text-xs mt-1 mb-2"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                會員專頁顯示所有活動。每月撳「重設」換新連結，舊連結即時失效。
              </p>
              {memberToken ? (
                <div
                  className="text-xs break-all mb-2 p-2"
                  style={{
                    background: C.bgSoft,
                    borderRadius: '4px',
                    color: C.ink,
                    fontFamily: FONT.body,
                  }}
                >
                  {memberUrl}
                </div>
              ) : (
                <p
                  className="text-sm mb-2"
                  style={{ color: C.red, fontFamily: FONT.body }}
                >
                  仲未設定連結，撳「重設」產生。
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={copy}
                  disabled={!memberToken}
                  className="flex items-center gap-1 text-sm px-3 py-2 shrink-0 whitespace-nowrap"
                  style={{
                    color: copied ? C.green : C.navy,
                    border: `1px solid ${C.navy}33`,
                    borderRadius: '4px',
                    background: C.card,
                    fontFamily: FONT.body,
                    fontWeight: 700,
                    opacity: memberToken ? 1 : 0.5,
                  }}
                >
                  {copied ? <Check size={14} /> : <Link2 size={14} />}
                  {copied ? '已複製' : '複製連結'}
                </button>
                <button
                  onClick={rotate}
                  className="flex items-center gap-1 text-sm px-3 py-2 shrink-0 whitespace-nowrap"
                  style={{
                    background: C.navy,
                    color: 'white',
                    borderRadius: '4px',
                    fontFamily: FONT.body,
                    fontWeight: 700,
                  }}
                >
                  <RefreshCw size={14} /> 重設連結
                </button>
              </div>
            </div>

            <div style={card}>
              <div style={labelStyle}>頻道預設活動類型</div>
              <p
                className="text-xs mt-1 mb-3"
                style={{ color: C.muted, fontFamily: FONT.body }}
              >
                只係新增活動時建議發佈邊個頻道。實際可見頻道仍以每個活動嘅設定為準。
              </p>
              {CHANNELS.map((ch) => (
                <div key={ch.slug} className="mb-4">
                  <div
                    className="mb-1.5 text-sm"
                    style={{
                      fontFamily: FONT.body,
                      color: C.ink,
                      fontWeight: 800,
                    }}
                  >
                    {ch.name}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {typeKeys
                      .filter((k) => k !== 'other')
                      .map((k) => {
                        const on = config[
                          ch.slug as 'reading' | 'games'
                        ].includes(k);
                        const cfg = typeMap[k];
                        return (
                          <button
                            key={k}
                            onClick={() =>
                              toggleType(
                                ch.slug as 'reading' | 'games',
                                k,
                              )
                            }
                            className="px-2.5 py-1 text-xs shrink-0 whitespace-nowrap"
                            style={{
                              background: on ? cfg.color : C.card,
                              color: on ? 'white' : C.inkSoft,
                              border: `1px solid ${
                                on ? cfg.color : C.border
                              }`,
                              borderRadius: '999px',
                              fontFamily: FONT.body,
                              fontWeight: 700,
                            }}
                          >
                            {cfg.label}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
              <button
                onClick={saveConfig}
                className="flex items-center gap-1 text-sm px-4 py-2 mt-1"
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
          </div>
        )}
      </main>
    </div>
  );
}
