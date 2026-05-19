import { Settings, CalendarCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { C, FONT } from '../theme';

export function Header({ adminToken }: { adminToken?: string }) {
  const nav = useNavigate();
  const isAdmin = !!adminToken;
  return (
    <header
      className="sticky top-0 z-10"
      style={{ background: C.navy, borderBottom: `3px solid ${C.yellow}` }}
    >
      <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between">
        <button
          onClick={() => nav(isAdmin ? `/admin/${adminToken}` : '/')}
          className="flex items-center gap-2"
        >
          <div
            className="flex items-center justify-center shrink-0"
            style={{
              width: '34px',
              height: '34px',
              background: '#FFFFFF',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            <img
              src="/bookfort-zone-logo.png"
              alt="Bookfort Zone"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          </div>
          <div className="text-left leading-tight">
            <div
              style={{
                fontFamily: FONT.body,
                color: 'white',
                fontWeight: 900,
                fontSize: '15px',
                letterSpacing: '0.05em',
              }}
            >
              書識圈
            </div>
            <div
              style={{
                fontFamily: FONT.body,
                color: C.yellow,
                fontSize: '9px',
                fontWeight: 700,
                letterSpacing: '0.15em',
              }}
            >
              BOOKFORT ZONE
            </div>
          </div>
        </button>
        <div className="flex items-center gap-2">
          {!isAdmin && (
            <button
              onClick={() => nav('/my')}
              className="px-2.5 py-1.5 text-xs flex items-center gap-1.5"
              style={{
                color: 'white',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '3px',
                fontFamily: FONT.body,
                fontWeight: 700,
              }}
            >
              <CalendarCheck size={12} />
              我的活動
            </button>
          )}
          <div
            className="px-2.5 py-1.5 text-xs flex items-center gap-1.5"
            style={{
              color: isAdmin ? C.navy : 'white',
              background: isAdmin ? C.yellow : 'transparent',
              border: `1px solid ${isAdmin ? C.yellow : 'rgba(255,255,255,0.3)'}`,
              borderRadius: '3px',
              fontFamily: FONT.body,
              fontWeight: 700,
            }}
          >
            <Settings size={12} />
            {isAdmin ? '管理員' : '參加者'}
          </div>
        </div>
      </div>
    </header>
  );
}
