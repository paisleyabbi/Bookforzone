import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { C } from '../theme';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import { Header } from '../components/Header';
import { EventEditor } from '../components/EventEditor';
import type { EventRecord } from '../types';

export function EditorPage() {
  const { token, id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const isEdit = !!id;
  const [initial, setInitial] = useState<EventRecord | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const base = `/admin/${token}`;

  useEffect(() => {
    if (!isEdit || !id) return;
    api
      .getEvent(id)
      .then(setInitial)
      .catch((e) => toast(e.message || '載入失敗', 'error'))
      .finally(() => setLoading(false));
  }, [id, isEdit, toast]);

  const save = async (draft: EventRecord) => {
    if (!token) return;
    try {
      const saved = isEdit
        ? await api.updateEvent(draft, token)
        : await api.createEvent(draft, token);
      nav(`${base}/e/${saved.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : '儲存失敗', 'error');
    }
  };

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header adminToken={token} />
      <main className="max-w-2xl mx-auto px-4 py-5">
        {loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : (
          <EventEditor
            initial={initial}
            organizerToken={token || ''}
            onSave={save}
            onCancel={() =>
              nav(isEdit && id ? `${base}/e/${id}` : base)
            }
          />
        )}
      </main>
    </div>
  );
}
