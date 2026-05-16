import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { C, FONT } from '../theme';
import { api } from '../lib/api';
import { channelName, CHANNELS } from '../lib/channels';
import { useToast } from '../components/Toast';
import { Header } from '../components/Header';
import { YellowHighlight } from '../components/common';
import { EventBrowser } from '../components/EventBrowser';
import type { EventRecord } from '../types';

export function ChannelPage() {
  const { slug } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const known = CHANNELS.some((c) => c.slug === slug);

  useEffect(() => {
    if (!known) {
      setLoading(false);
      return;
    }
    let alive = true;
    api
      .listEvents()
      .then((all) => {
        if (alive)
          setEvents(all.filter((e) => (e.channels || []).includes(slug!)));
      })
      .catch((err) => toast(err.message || '載入失敗', 'error'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [slug, known, toast]);

  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header />
      <main className="max-w-2xl mx-auto px-4 py-5">
        {!known ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            搵唔到呢個頻道
          </div>
        ) : loading ? (
          <div className="text-center py-12" style={{ color: C.muted }}>
            載入中⋯⋯
          </div>
        ) : (
          <>
            <h2
              className="mb-4"
              style={{
                fontFamily: FONT.body,
                color: C.ink,
                fontWeight: 900,
                fontSize: '22px',
                letterSpacing: '-0.01em',
              }}
            >
              <YellowHighlight>{channelName(slug!)}</YellowHighlight> 活動
            </h2>
            <EventBrowser
              events={events}
              openEvent={(id) => nav(`/e/${id}`)}
              showCategoryFilter={false}
            />
          </>
        )}
      </main>
    </div>
  );
}
