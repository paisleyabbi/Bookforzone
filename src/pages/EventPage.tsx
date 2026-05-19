import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { C } from '../theme';
import { api, ApiError } from '../lib/api';
import { getClaimerToken } from '../lib/identity';
import { getStoredMember } from '../lib/access';
import { CLAIM_ALERT, validateNewClaim } from '../lib/registrations';
import { useToast } from '../components/Toast';
import { Header } from '../components/Header';
import { EventDetail } from '../components/EventDetail';
import type { EventRecord } from '../types';

export function EventPage({ admin }: { admin: boolean }) {
  const { id, token } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [ev, setEv] = useState<EventRecord | null>(null);
  const [allEvents, setAllEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [notFound, setNotFound] = useState(false);
  const [userToken] = useState(getClaimerToken);
  const [regNames, setRegNames] = useState<Record<string, string>>({});
  const base = admin ? `/admin/${token}` : '';

  useEffect(() => {
    if (!admin || !token || !id) return;
    let alive = true;
    api
      .getRegistrations(token)
      .then((rows) => {
        if (!alive) return;
        const map: Record<string, string> = {};
        for (const r of rows)
          if (r.eventId === id)
            map[`${r.sectionId}|${r.position}`] = r.displayName;
        setRegNames(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [admin, token, id, ev]);

  const refresh = useCallback(async () => {
    if (!id) return;
    try {
      const [e, list] = await Promise.all([api.getEvent(id), api.listEvents()]);
      setEv(e);
      setAllEvents(list);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    Promise.all([api.getEvent(id), api.listEvents()])
      .then(([e, list]) => {
        if (!alive) return;
        setEv(e);
        setAllEvents(list);
      })
      .catch((err) => {
        if (alive && err instanceof ApiError && err.status === 404)
          setNotFound(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  // Keep the shared list live without a manual reload.
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 7000);
    const onVis = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refresh]);

  const claim = async (sectionId: string, position: number, name: string) => {
    if (!id || !ev) return;
    const member = getStoredMember() || undefined;
    const block = validateNewClaim(
      ev,
      allEvents.length ? allEvents : [ev],
      userToken,
      member,
      name,
    );
    if (block?.kind === 'duplicate') {
      window.alert(CLAIM_ALERT.duplicate);
      throw new Error('duplicate');
    }
    if (block?.kind === 'conflict') {
      window.alert(CLAIM_ALERT.conflict(block.title, block.when));
      throw new Error('conflict');
    }
    try {
      const updated = await api.claim(id, {
        sectionId,
        position,
        claimerToken: userToken,
        name,
        memberUsername: member,
      });
      setEv(updated);
      setAllEvents((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e)),
      );
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : '報名失敗，請再試';
      toast(msg, 'error');
      refresh();
      throw err;
    }
  };

  const unclaim = async (sectionId: string, position: number) => {
    if (!id) return;
    try {
      setEv(
        await api.unclaim(id, { sectionId, position, claimerToken: userToken }),
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : '取消失敗', 'error');
    }
  };

  const addNote = async (text: string) => {
    if (!id) return;
    try {
      setEv(await api.addNote(id, { claimerToken: userToken, text }));
    } catch (err) {
      toast(err instanceof Error ? err.message : '新增失敗', 'error');
    }
  };

  const removeNote = async (noteId: string) => {
    if (!id) return;
    try {
      setEv(
        await api.removeNote(id, noteId, { claimerToken: userToken }),
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : '刪除失敗', 'error');
    }
  };

  const adminClear = async (sectionId: string, position: number) => {
    if (!id || !token) return;
    try {
      setEv(
        await api.adminClearSlot(id, { sectionId, position }, token),
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : '清除失敗', 'error');
    }
  };

  const adminClearNote = async (noteId: string) => {
    if (!id || !token) return;
    try {
      setEv(await api.adminRemoveNote(id, noteId, token));
    } catch (err) {
      toast(err instanceof Error ? err.message : '清除失敗', 'error');
    }
  };

  const subscribe = async (contactStr: string) => {
    if (!id) return;
    try {
      setEv(await api.subscribe(id, { contact: contactStr }));
    } catch (err) {
      toast(err instanceof Error ? err.message : '登記失敗', 'error');
      throw err;
    }
  };

  const del = async () => {
    if (!id || !token) return;
    try {
      await api.deleteEvent(id, token);
      nav(base || '/');
    } catch (err) {
      toast(err instanceof Error ? err.message : '刪除失敗', 'error');
    }
  };

  const setChannels = async (channels: string[]) => {
    if (!id || !token) return;
    try {
      setEv(await api.setEventChannels(id, channels, token));
      toast('已更新發佈頻道');
    } catch (err) {
      toast(err instanceof Error ? err.message : '更新失敗', 'error');
    }
  };

  const goBack = () => {
    if (admin) nav(base);
    else nav(-1);
  };

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header adminToken={admin ? token : undefined} />
      <main className="max-w-2xl mx-auto px-4 py-5">
        {loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : notFound || !ev ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            <p>搵唔到此活動</p>
            <button
              onClick={() => nav(base || '/')}
              className="mt-3 underline"
              style={{ color: C.navy }}
            >
              返回活動表
            </button>
          </div>
        ) : (
          <EventDetail
            ev={ev}
            userToken={userToken}
            isAdmin={admin}
            regNames={regNames}
            onBack={goBack}
            onClaim={claim}
            onUnclaim={unclaim}
            onAdminClear={adminClear}
            onAddNote={addNote}
            onRemoveNote={removeNote}
            onAdminClearNote={adminClearNote}
            onEdit={() => nav(`${base}/e/${id}/edit`)}
            onDelete={del}
            onSubscribe={subscribe}
            onSetChannels={admin ? setChannels : undefined}
          />
        )}
      </main>
    </div>
  );
}
