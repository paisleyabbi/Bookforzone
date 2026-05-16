import { C, FONT } from '../theme';
import { Header } from '../components/Header';
import { YellowHighlight } from '../components/common';

export function LandingPage() {
  return (
    <div className="min-h-screen" style={{ background: C.bg }}>
      <Header />
      <main className="max-w-md mx-auto px-4 py-16 text-center">
        <h1
          style={{
            fontFamily: FONT.body,
            color: C.ink,
            fontWeight: 900,
            fontSize: '24px',
            marginBottom: '12px',
          }}
        >
          書識圈 <YellowHighlight>Bookfort Zone</YellowHighlight>
        </h1>
        <p
          className="text-sm"
          style={{ color: C.inkSoft, fontFamily: FONT.body, lineHeight: 1.8 }}
        >
          活動報名連結會喺你所屬嘅 WhatsApp 群組 / 頻道內分享。
          <br />
          請使用群組內最新連結進入相應頁面。
        </p>
      </main>
    </div>
  );
}
