import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
} from 'react-router-dom';
import { C, FONT } from './theme';
import { api } from './lib/api';
import { storeOrganizerToken } from './lib/identity';
import { ToastProvider } from './components/Toast';
import { ModalProvider } from './components/Modal';
import { TypesProvider } from './components/TypesProvider';
import { Header } from './components/Header';
import { Home } from './pages/Home';
import { EventPage } from './pages/EventPage';
import { EditorPage } from './pages/EditorPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { BatchPage } from './pages/BatchPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { LandingPage } from './pages/LandingPage';
import { ChannelPage } from './pages/ChannelPage';
import { MembersPage } from './pages/MembersPage';
import { MembersAdminPage } from './pages/MembersAdminPage';
import { MyEventsPage } from './pages/MyEventsPage';
import { AccessGate } from './components/AccessGate';

function AdminGate({ children }: { children: React.ReactNode }) {
  const { token } = useParams();
  const [state, setState] = useState<'checking' | 'ok' | 'bad'>(() =>
    token ? 'checking' : 'bad',
  );

  useEffect(() => {
    if (!token) return;
    api
      .verifyAdmin(token)
      .then(() => {
        storeOrganizerToken(token);
        setState('ok');
      })
      .catch(() => setState('bad'));
  }, [token]);

  if (state === 'checking') {
    return (
      <div className="min-h-screen" style={{ background: C.bg }}>
        <Header />
        <div className="text-center py-12" style={{ color: C.muted }}>
          驗證中⋯⋯
        </div>
      </div>
    );
  }
  if (state === 'bad') {
    return (
      <div className="min-h-screen" style={{ background: C.bg }}>
        <Header />
        <div
          className="max-w-md mx-auto mt-16 text-center px-6 py-10"
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: '8px',
            fontFamily: FONT.body,
            color: C.inkSoft,
          }}
        >
          <p style={{ fontWeight: 800, color: C.ink, fontSize: '17px' }}>
            管理員連結無效
          </p>
          <p className="text-sm mt-2">請向主辦人索取正確嘅管理員連結。</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ModalProvider>
          <TypesProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/c/:slug"
              element={
                <AccessGate>
                  <ChannelPage />
                </AccessGate>
              }
            />
            <Route
              path="/m/:token"
              element={
                <AccessGate>
                  <MembersPage />
                </AccessGate>
              }
            />
            <Route path="/my" element={<MyEventsPage />} />
            <Route path="/e/:id" element={<EventPage admin={false} />} />

            <Route
              path="/admin/:token"
              element={
                <AdminGate>
                  <Home admin />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/channels"
              element={
                <AdminGate>
                  <ChannelsPage />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/members"
              element={
                <AdminGate>
                  <MembersAdminPage />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/profiles"
              element={
                <AdminGate>
                  <ProfilesPage />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/batch"
              element={
                <AdminGate>
                  <BatchPage />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/new"
              element={
                <AdminGate>
                  <EditorPage />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/e/:id"
              element={
                <AdminGate>
                  <EventPage admin />
                </AdminGate>
              }
            />
            <Route
              path="/admin/:token/e/:id/edit"
              element={
                <AdminGate>
                  <EditorPage />
                </AdminGate>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </TypesProvider>
        </ModalProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
