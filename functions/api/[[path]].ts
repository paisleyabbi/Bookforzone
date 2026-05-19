// Cloudflare Pages Functions — single API router (handover §7).
// All state lives in D1 so every visitor sees the same shared list.

interface D1Result<T = unknown> {
  results: T[];
  meta: { changes: number };
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = unknown>(): Promise<D1Result<T>>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<D1Result>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}
interface Env {
  DB: D1Database;
  ORGANIZER_TOKEN: string;
}
interface EventContext {
  request: Request;
  env: Env;
  params: { path: string | string[] };
}

type Json = Record<string, unknown>;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const err = (status: number, message: string) => json({ error: message }, status);

const uid = () => crypto.randomUUID().replace(/-/g, '');

// Channel slugs an event is released to: strings only, trimmed, non-empty,
// length- and count-capped, de-duped. Defends the DB from malformed input.
function cleanChannels(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const s = String(x ?? '').trim().slice(0, 40);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= 10) break;
  }
  return out;
}

// ---------- settings + notifications ----------
async function getSetting(db: D1Database, key: string): Promise<string> {
  const row = await db
    .prepare(`SELECT value FROM settings WHERE key = ?`)
    .bind(key)
    .first<{ value: string | null }>();
  return (row && row.value) || '';
}
async function setSetting(db: D1Database, key: string, value: string) {
  await db
    .prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .bind(key, value)
    .run();
}

type GateMap = { members: boolean; reading: boolean; games: boolean };

// Per-page login-required map. Prefer the new `access_gate` JSON; fall back
// to the legacy single `access_gate_enabled` ('1' ⇒ all three on). Default
// all OFF so the app ships open.
async function readGate(db: D1Database): Promise<GateMap> {
  const raw = await getSetting(db, 'access_gate');
  if (raw) {
    try {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        return {
          members: !!o.members,
          reading: !!o.reading,
          games: !!o.games,
        };
      }
    } catch {
      /* fall through to legacy */
    }
  }
  const legacy = (await getSetting(db, 'access_gate_enabled')) === '1';
  return { members: legacy, reading: legacy, games: legacy };
}

function readMembers(raw: string): Member[] {
  try {
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

type Member = {
  username?: string;
  displayName?: string;
  access?: string[];
};

// Mirrors src/lib/access.ts: missing `access` ⇒ full (會員專頁), which
// implies the two channel pages too.
function memberCanAccess(m: Member, page: string): boolean {
  const eff =
    m.access === undefined
      ? ['members']
      : m.access.filter((p) =>
          p === 'members' || p === 'reading' || p === 'games',
        );
  return eff.includes('members') || eff.includes(page);
}

// Fire-and-forget POST to the organizer-configured webhook. Failures are
// swallowed so a bad/missing webhook never breaks a sign-up.
async function notifyWebhook(db: D1Database, payload: Json): Promise<void> {
  try {
    const url = await getSetting(db, 'webhook_url');
    if (!url || !/^https?:\/\//i.test(url)) return;
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, sentAt: new Date().toISOString() }),
    });
  } catch {
    /* never let notification failure affect the request */
  }
}

// Total filled / total capacity across all sections of one event.
const DEFAULT_EVENT_MS = 2 * 60 * 60 * 1000;

function eventRange(
  startAt: string,
  endAt: string | null,
): { start: number; end: number } | null {
  const start = new Date(startAt).getTime();
  if (!Number.isFinite(start)) return null;
  let end = endAt ? new Date(endAt).getTime() : NaN;
  if (!Number.isFinite(end) || end <= start) end = start + DEFAULT_EVENT_MS;
  return { start, end };
}

function rangesOverlap(
  a: { start: number; end: number },
  b: { start: number; end: number },
): boolean {
  return a.start < b.end && b.start < a.end;
}

async function eventFill(
  db: D1Database,
  eventId: string,
): Promise<{ filled: number; capacity: number }> {
  const row = await db
    .prepare(
      `SELECT
         COUNT(s.id) AS capacity,
         SUM(CASE WHEN s.claimed_by IS NOT NULL THEN 1 ELSE 0 END) AS filled
       FROM slots s
       JOIN sections sec ON sec.id = s.section_id
       WHERE sec.event_id = ?`,
    )
    .bind(eventId)
    .first<{ capacity: number; filled: number | null }>();
  return {
    filled: (row && row.filled) || 0,
    capacity: (row && row.capacity) || 0,
  };
}

// ---------- demo sample data (relative dates) ----------
function nextWeekday(targetDay: number, hour: number, minute: number) {
  const now = new Date();
  const diff = (targetDay - now.getDay() + 7) % 7 || 7;
  const d = new Date(now);
  d.setDate(now.getDate() + diff);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}
function withTime(iso: string, h: number, m: number) {
  const d = new Date(iso);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}
function sampleEvents() {
  const now = new Date().toISOString();
  const fri = nextWeekday(5, 19, 30);
  const mon = nextWeekday(1, 19, 30);
  const wed = nextWeekday(3, 19, 30);
  return [
    {
      id: uid(),
      type: 'bookclub',
      emoji: '📚',
      channels: ['reading'],
      title: '盲盒讀書會',
      startAt: fri,
      endAt: withTime(fri, 21, 30),
      location: '南洋中心1樓34室',
      description:
        '📚 會員優先報名表\n\n💲 參加費：\n分享位：Buy me a coffee（完咗歡迎隨心捐贈支持，助持續營運）\n聆聽位：會員免費 | 非會員 $100\n\n6-9 聆聽位將不用分享，只聽同隨心 part 3 討論',
      createdAt: now,
      sections: [
        {
          id: uid(),
          name: '分享位',
          slots: Array.from({ length: 5 }, (_, i) => ({
            position: i + 1,
            claimedBy: i === 0 ? '主持' : null,
            claimerToken: i === 0 ? '__host__' : null,
            claimedAt: i === 0 ? now : null,
          })),
        },
        {
          id: uid(),
          name: '聆聽位',
          slots: Array.from({ length: 4 }, (_, i) => ({
            position: i + 1,
            claimedBy: null,
            claimerToken: null,
            claimedAt: null,
          })),
        },
      ],
      notes: [],
    },
    {
      id: uid(),
      type: 'broadgame',
      emoji: '🎲',
      title: '盲盒桌遊',
      startAt: mon,
      endAt: withTime(mon, 22, 30),
      location: '尖沙咀南洋中心',
      description:
        '💲 費用：$45 or 90 積分 會員｜$90 非會員（包1x紙包嘢飲🧃）\n⚠️ 成團條件：4人或以上成團\n\nKC 將帶大家進入玩「盲盒桌遊」\n(類型：社交/解謎/陣營/合作/策略/派對)',
      createdAt: now,
      sections: [
        {
          id: uid(),
          name: '報名表',
          slots: Array.from({ length: 8 }, (_, i) => ({
            position: i + 1,
            claimedBy: i === 0 ? 'KC' : null,
            claimerToken: i === 0 ? '__host__' : null,
            claimedAt: i === 0 ? now : null,
          })),
        },
      ],
      notes: [],
    },
    {
      id: uid(),
      type: 'mystery_short',
      emoji: '🕵️',
      channels: ['games'],
      title: '短推理劇本殺',
      startAt: wed,
      endAt: withTime(wed, 22, 30),
      location: '尖沙咀南洋中心',
      description:
        '💲 費用：$65 or 130 積分 會員｜$130 非會員（包1x紙包嘢飲🧃）\n⚠️ 條件：4-7人成團，同需先繳付報名費，方確認出席',
      createdAt: now,
      sections: [
        {
          id: uid(),
          name: '報名表',
          slots: Array.from({ length: 7 }, (_, i) => ({
            position: i + 1,
            claimedBy: i === 0 ? 'KC' : null,
            claimerToken: i === 0 ? '__host__' : null,
            claimedAt: i === 0 ? now : null,
          })),
        },
      ],
      notes: [],
    },
  ];
}

// ---------- row shaping ----------
type EventRow = {
  id: string;
  type: string;
  emoji: string | null;
  title: string;
  start_at: string;
  end_at: string | null;
  location: string | null;
  description: string | null;
  channels: string | null;
  claim_hint: string | null;
  created_at: string;
};

async function loadEvents(db: D1Database, eventId?: string) {
  const where = eventId ? 'WHERE id = ?' : '';
  const evStmt = db.prepare(
    `SELECT id, type, emoji, title, start_at, end_at, location, description, channels, claim_hint, created_at
     FROM events ${where} ORDER BY start_at ASC`,
  );
  const evRes = await (eventId ? evStmt.bind(eventId) : evStmt).all<EventRow>();
  const events = evRes.results;
  if (events.length === 0) return [];
  const ids = events.map((e) => e.id);
  const ph = ids.map(() => '?').join(',');

  const secRes = await db
    .prepare(
      `SELECT id, event_id, name, sort_order FROM sections
       WHERE event_id IN (${ph}) ORDER BY sort_order ASC`,
    )
    .bind(...ids)
    .all<{ id: string; event_id: string; name: string; sort_order: number }>();

  const secIds = secRes.results.map((s) => s.id);
  const secPh = secIds.map(() => '?').join(',') || 'NULL';
  const slotRes = secIds.length
    ? await db
        .prepare(
          `SELECT section_id, position, claimed_by, claimer_token, claimed_at
           FROM slots WHERE section_id IN (${secPh}) ORDER BY position ASC`,
        )
        .bind(...secIds)
        .all<{
          section_id: string;
          position: number;
          claimed_by: string | null;
          claimer_token: string | null;
          claimed_at: string | null;
        }>()
    : { results: [] as never[] };

  const noteRes = await db
    .prepare(
      `SELECT id, event_id, text, claimer_token, claimed_at FROM notes
       WHERE event_id IN (${ph}) ORDER BY claimed_at ASC`,
    )
    .bind(...ids)
    .all<{
      id: string;
      event_id: string;
      text: string;
      claimer_token: string;
      claimed_at: string;
    }>();

  const subRes = await db
    .prepare(
      `SELECT event_id, COUNT(*) AS c FROM subscriptions
       WHERE event_id IN (${ph}) GROUP BY event_id`,
    )
    .bind(...ids)
    .all<{ event_id: string; c: number }>();
  const subCount: Record<string, number> = {};
  subRes.results.forEach((r) => {
    subCount[r.event_id] = r.c;
  });

  return events.map((e) => ({
    id: e.id,
    type: e.type,
    emoji: e.emoji || '',
    title: e.title,
    startAt: e.start_at,
    endAt: e.end_at || '',
    location: e.location || '',
    description: e.description || '',
    claimHint: e.claim_hint || '',
    channels: ((): string[] => {
      try {
        const v = e.channels ? JSON.parse(e.channels) : [];
        return Array.isArray(v) ? v : [];
      } catch {
        return [];
      }
    })(),
    subscriberCount: subCount[e.id] || 0,
    createdAt: e.created_at,
    sections: secRes.results
      .filter((s) => s.event_id === e.id)
      .map((s) => ({
        id: s.id,
        name: s.name,
        slots: slotRes.results
          .filter((sl) => sl.section_id === s.id)
          .map((sl) => ({
            position: sl.position,
            claimedBy: sl.claimed_by,
            claimerToken: sl.claimer_token,
            claimedAt: sl.claimed_at,
          })),
      })),
    notes: noteRes.results
      .filter((n) => n.event_id === e.id)
      .map((n) => ({
        id: n.id,
        text: n.text,
        claimerToken: n.claimer_token,
        claimedAt: n.claimed_at,
      })),
  }));
}

async function loadOne(db: D1Database, id: string) {
  const r = await loadEvents(db, id);
  return r[0] || null;
}

// Build insert statements for a full event payload (create / replace).
function eventInsertBatch(db: D1Database, ev: Json, organizerToken: string) {
  const now = new Date().toISOString();
  const id = String(ev.id || uid());
  const stmts: D1PreparedStatement[] = [];
  stmts.push(
    db
      .prepare(
        `INSERT INTO events (id, type, emoji, title, start_at, end_at, location, description, channels, claim_hint, organizer_token, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id,
        String(ev.type || 'other'),
        (ev.emoji as string) || null,
        String(ev.title || ''),
        String(ev.startAt || ''),
        (ev.endAt as string) || null,
        (ev.location as string) || null,
        (ev.description as string) || null,
        JSON.stringify(cleanChannels(ev.channels)),
        ((ev.claimHint as string) || '').trim().slice(0, 80) || null,
        organizerToken,
        String(ev.createdAt || now),
        now,
      ),
  );
  const sections = Array.isArray(ev.sections) ? (ev.sections as Json[]) : [];
  sections.forEach((sec, si) => {
    const secId = String(sec.id || uid());
    stmts.push(
      db
        .prepare(
          `INSERT INTO sections (id, event_id, name, sort_order) VALUES (?,?,?,?)`,
        )
        .bind(secId, id, String(sec.name || ''), si),
    );
    const slots = Array.isArray(sec.slots) ? (sec.slots as Json[]) : [];
    slots.forEach((sl, idx) => {
      stmts.push(
        db
          .prepare(
            `INSERT INTO slots (id, section_id, position, claimed_by, claimer_token, claimed_at, claim_username)
             VALUES (?,?,?,?,?,?,?)`,
          )
          .bind(
            uid(),
            secId,
            (sl.position as number) || idx + 1,
            (sl.claimedBy as string) || null,
            (sl.claimerToken as string) || null,
            (sl.claimedAt as string) || null,
            (sl.claimUsername as string) || null,
          ),
      );
    });
  });
  const notes = Array.isArray(ev.notes) ? (ev.notes as Json[]) : [];
  notes.forEach((n) => {
    stmts.push(
      db
        .prepare(
          `INSERT INTO notes (id, event_id, text, claimer_token, claimed_at) VALUES (?,?,?,?,?)`,
        )
        .bind(
          String(n.id || uid()),
          id,
          String(n.text || ''),
          String(n.claimerToken || ''),
          String(n.claimedAt || now),
        ),
    );
  });
  return { id, stmts };
}

export const onRequest = async (ctx: EventContext): Promise<Response> => {
  const { request, env } = ctx;
  const raw = ctx.params.path;
  const parts = Array.isArray(raw) ? raw : [raw];
  const method = request.method;

  // Reject unauthenticated admin requests before reading/parsing the body.
  const isAdminReq = parts[0] === 'admin';
  if (isAdminReq) {
    const tok = request.headers.get('X-Organizer-Token') || '';
    if (!env.ORGANIZER_TOKEN || tok !== env.ORGANIZER_TOKEN) {
      return err(401, '管理員權杖無效');
    }
  }

  let body: Json = {};
  if (
    method === 'POST' ||
    method === 'PATCH' ||
    method === 'PUT' ||
    method === 'DELETE'
  ) {
    try {
      const t = await request.text();
      body = t ? JSON.parse(t) : {};
    } catch {
      body = {};
    }
  }

  try {
    // ---------- public ----------
    // GET /api/event-types  — admin-defined custom event types
    if (!isAdminReq && parts[0] === 'event-types' && method === 'GET') {
      const raw = await getSetting(env.DB, 'event_types');
      let list: unknown = [];
      try {
        list = raw ? JSON.parse(raw) : [];
      } catch {
        list = [];
      }
      return json(Array.isArray(list) ? list : []);
    }

    // GET /api/member/:token — validate the rotating members link token
    if (!isAdminReq && parts[0] === 'member' && parts[1] && method === 'GET') {
      const tok = await getSetting(env.DB, 'member_token');
      return json({ ok: !!tok && parts[1] === tok });
    }

    // GET /api/access-config — per-page login-required map
    if (!isAdminReq && parts[0] === 'access-config' && method === 'GET') {
      return json({ enabled: await readGate(env.DB) });
    }

    // GET /api/ig-embed — Instagram post permalink shown on the landing page
    if (!isAdminReq && parts[0] === 'ig-embed' && method === 'GET') {
      return json({ url: await getSetting(env.DB, 'ig_embed_url') });
    }

    // GET /api/access/:username?page=members|reading|games — may this
    // username open that page (會員專頁 implies the channels).
    if (!isAdminReq && parts[0] === 'access' && parts[1] && method === 'GET') {
      const list = readMembers(await getSetting(env.DB, 'members'));
      const u = decodeURIComponent(parts[1]).trim().toLowerCase();
      const pageRaw = new URL(request.url).searchParams.get('page') || '';
      const page =
        pageRaw === 'reading' || pageRaw === 'games' ? pageRaw : 'members';
      const m = u
        ? list.find(
            (x) => String(x.username || '').trim().toLowerCase() === u,
          )
        : undefined;
      return json({ ok: !!m && memberCanAccess(m, page) });
    }

    // POST /api/registrations/link — self-service: a logged-in member
    // attaches past (pre-login) name-matching claims to their account.
    if (
      !isAdminReq &&
      parts[0] === 'registrations' &&
      parts[1] === 'link' &&
      method === 'POST'
    ) {
      const b = body as { username?: string; name?: string };
      const uname = String(b.username || '').trim();
      const name = String(b.name || '').trim();
      if (!uname || !name) return err(400, '資料不完整');
      const list = readMembers(await getSetting(env.DB, 'members'));
      const member = list.find(
        (x) =>
          String(x.username || '').trim().toLowerCase() ===
          uname.toLowerCase(),
      );
      if (!member) return err(404, '搵唔到呢個用戶名');
      const res = await env.DB.prepare(
        `UPDATE slots SET claim_username = ?
         WHERE claim_username IS NULL
           AND claimed_by IS NOT NULL
           AND lower(trim(claimed_by)) = lower(trim(?))`,
      )
        .bind(String(member.username), name)
        .run();
      return json({ linked: res.meta.changes || 0 });
    }

    if (!isAdminReq && parts[0] === 'events') {
      // GET /api/events
      if (parts.length === 1 && method === 'GET') {
        return json(await loadEvents(env.DB));
      }
      const eid = parts[1];
      if (!eid) return err(404, 'not found');

      // GET /api/events/:id
      if (parts.length === 2 && method === 'GET') {
        const ev = await loadOne(env.DB, eid);
        return ev ? json(ev) : err(404, '搵唔到此活動');
      }

      // POST /api/events/:id/claim  (atomic)
      if (parts[2] === 'claim' && method === 'POST') {
        const { sectionId, position, claimerToken, name, memberUsername } =
          body as {
            sectionId: string;
            position: number;
            claimerToken: string;
            name: string;
            memberUsername?: string;
          };
        if (
          !sectionId ||
          !Number.isInteger(position) ||
          position <= 0 ||
          !claimerToken ||
          !String(name).trim()
        )
          return err(400, '資料不完整');
        const mu = String(memberUsername || '').trim().slice(0, 100) || null;

        const dup = await env.DB.prepare(
          `SELECT 1 AS x FROM slots s
           JOIN sections sec ON sec.id = s.section_id
           WHERE sec.event_id = ?
             AND (s.claimer_token = ?
                  OR (? IS NOT NULL AND s.claim_username = ?))
           LIMIT 1`,
        )
          .bind(eid, claimerToken, mu, mu)
          .first<{ x: number }>();
        if (dup) return err(409, '你已經報名此活動');

        const target = await env.DB.prepare(
          `SELECT start_at, end_at, title FROM events WHERE id = ?`,
        )
          .bind(eid)
          .first<{
            start_at: string;
            end_at: string | null;
            title: string;
          }>();
        const targetRange = target
          ? eventRange(target.start_at, target.end_at)
          : null;
        if (targetRange) {
          const others = await env.DB.prepare(
            `SELECT DISTINCT e.id, e.title, e.start_at, e.end_at
             FROM events e
             JOIN sections sec ON sec.event_id = e.id
             JOIN slots s ON s.section_id = sec.id
             WHERE e.id != ?
               AND (s.claimer_token = ?
                    OR (? IS NOT NULL AND s.claim_username = ?))`,
          )
            .bind(eid, claimerToken, mu, mu)
            .all<{
              id: string;
              title: string;
              start_at: string;
              end_at: string | null;
            }>();
          for (const o of others.results) {
            const r = eventRange(o.start_at, o.end_at);
            if (r && rangesOverlap(targetRange, r)) {
              return err(
                409,
                `此活動時間與你已報名的「${o.title || '(未命名)'}」重疊，請先取消原有報名再報名。`,
              );
            }
          }
        }

        const res = await env.DB.prepare(
          `UPDATE slots SET claimed_by = ?, claimer_token = ?, claimed_at = ?, claim_username = ?
           WHERE section_id = ? AND position = ? AND claimed_by IS NULL`,
        )
          .bind(
            String(name).trim(),
            claimerToken,
            new Date().toISOString(),
            mu,
            sectionId,
            position,
          )
          .run();
        if (res.meta.changes !== 1) {
          return err(409, '呢個位啱啱畀人搶咗，揀第個位啦');
        }
        const ev = await loadOne(env.DB, eid);
        // Fire once on the transition into "full".
        const fill = await eventFill(env.DB, eid);
        if (fill.capacity > 0 && fill.filled >= fill.capacity) {
          await notifyWebhook(env.DB, {
            type: 'event_full',
            eventId: eid,
            title: ev?.title || '',
            startAt: ev?.startAt || '',
            url: `/e/${eid}`,
          });
        }
        return json(ev);
      }

      // POST /api/events/:id/unclaim
      if (parts[2] === 'unclaim' && method === 'POST') {
        const { sectionId, position, claimerToken } = body as {
          sectionId: string;
          position: number;
          claimerToken: string;
        };
        const before = await eventFill(env.DB, eid);
        const wasFull =
          before.capacity > 0 && before.filled >= before.capacity;
        const upd = await env.DB.prepare(
          `UPDATE slots SET claimed_by = NULL, claimer_token = NULL, claimed_at = NULL, claim_username = NULL
           WHERE section_id = ? AND position = ? AND claimer_token = ?`,
        )
          .bind(sectionId, position, claimerToken)
          .run();

        if (wasFull && upd.meta.changes === 1) {
          // A spot opened in a previously-full event: tell the waitlist,
          // then clear it (one-shot — they should claim quickly).
          const subs = await env.DB.prepare(
            `SELECT contact FROM subscriptions WHERE event_id = ? ORDER BY created_at ASC`,
          )
            .bind(eid)
            .all<{ contact: string }>();
          if (subs.results.length > 0) {
            const ev = await loadOne(env.DB, eid);
            await notifyWebhook(env.DB, {
              type: 'spot_opened',
              eventId: eid,
              title: ev?.title || '',
              startAt: ev?.startAt || '',
              url: `/e/${eid}`,
              subscribers: subs.results.map((s) => s.contact),
            });
            await env.DB.prepare(
              `DELETE FROM subscriptions WHERE event_id = ?`,
            )
              .bind(eid)
              .run();
          }
        }
        return json(await loadOne(env.DB, eid));
      }

      // POST /api/events/:id/subscribe  — join the waitlist (public)
      if (parts[2] === 'subscribe' && method === 'POST') {
        const contact = String((body as { contact?: string }).contact || '')
          .trim()
          .slice(0, 120);
        if (!contact) return err(400, '請輸入聯絡方法');
        await env.DB.prepare(
          `INSERT INTO subscriptions (id, event_id, contact, created_at) VALUES (?,?,?,?)`,
        )
          .bind(uid(), eid, contact, new Date().toISOString())
          .run();
        return json(await loadOne(env.DB, eid));
      }

      // POST /api/events/:id/notes
      if (parts[2] === 'notes' && parts.length === 3 && method === 'POST') {
        const { claimerToken, text } = body as {
          claimerToken: string;
          text: string;
        };
        if (!claimerToken || !String(text).trim()) return err(400, '資料不完整');
        await env.DB.prepare(
          `INSERT INTO notes (id, event_id, text, claimer_token, claimed_at) VALUES (?,?,?,?,?)`,
        )
          .bind(
            uid(),
            eid,
            String(text).trim(),
            claimerToken,
            new Date().toISOString(),
          )
          .run();
        return json(await loadOne(env.DB, eid));
      }

      // DELETE /api/events/:id/notes/:noteId  (own note only)
      if (parts[2] === 'notes' && parts[3] && method === 'DELETE') {
        const { claimerToken } = body as { claimerToken: string };
        await env.DB.prepare(
          `DELETE FROM notes WHERE id = ? AND event_id = ? AND claimer_token = ?`,
        )
          .bind(parts[3], eid, claimerToken)
          .run();
        return json(await loadOne(env.DB, eid));
      }
    }

    // ---------- admin ----------
    if (isAdminReq) {
      if (parts[1] === 'verify' && method === 'GET') return json({ ok: true });

      // GET/PUT /api/admin/settings  — notification webhook URL
      if (parts[1] === 'settings') {
        if (method === 'GET') {
          return json({ webhookUrl: await getSetting(env.DB, 'webhook_url') });
        }
        if (method === 'PUT') {
          const url = String(
            (body as { webhookUrl?: string }).webhookUrl || '',
          ).trim();
          if (url && !/^https?:\/\//i.test(url))
            return err(400, 'Webhook URL 必須以 http(s):// 開頭');
          await setSetting(env.DB, 'webhook_url', url);
          return json({ webhookUrl: url });
        }
      }

      // PUT /api/admin/ig-embed — set/clear the landing-page IG post.
      // Accepts any Instagram post/reel link and normalises it to a
      // canonical permalink (the only thing embed.js needs).
      if (parts[1] === 'ig-embed' && method === 'PUT') {
        const raw = String((body as { url?: string }).url || '').trim();
        if (!raw) {
          await setSetting(env.DB, 'ig_embed_url', '');
          return json({ url: '' });
        }
        const m = raw.match(
          /instagram\.com\/(?:[^/?#]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i,
        );
        if (!m) return err(400, '請貼上有效嘅 Instagram 帖子連結');
        const type =
          m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
        const url = `https://www.instagram.com/${type}/${m[2]}/`;
        await setSetting(env.DB, 'ig_embed_url', url);
        return json({ url });
      }

      // GET/PUT /api/admin/profiles — reusable name/location/desc presets
      if (parts[1] === 'profiles') {
        if (method === 'GET') {
          const raw = await getSetting(env.DB, 'profiles');
          let list: unknown = [];
          try {
            list = raw ? JSON.parse(raw) : [];
          } catch {
            list = [];
          }
          return json(Array.isArray(list) ? list : []);
        }
        if (method === 'PUT') {
          const list = (body as { profiles?: unknown }).profiles;
          if (!Array.isArray(list)) return err(400, '格式錯誤');
          await setSetting(
            env.DB,
            'profiles',
            JSON.stringify(list.slice(0, 50)),
          );
          return json(list);
        }
      }

      // GET/PUT /api/admin/members — member usernames (access list)
      if (parts[1] === 'members') {
        if (method === 'GET') {
          const raw = await getSetting(env.DB, 'members');
          let list: unknown = [];
          try {
            list = raw ? JSON.parse(raw) : [];
          } catch {
            list = [];
          }
          return json(Array.isArray(list) ? list : []);
        }
        if (method === 'PUT') {
          const list = (body as { members?: unknown }).members;
          if (!Array.isArray(list)) return err(400, '格式錯誤');
          const seen = new Set<string>();
          const cap = (v: unknown, n: number) =>
            String(v || '').trim().slice(0, n);
          const cleanAccess = (v: unknown): string[] => {
            if (!Array.isArray(v)) return ['members'];
            const set = new Set<string>();
            for (const x of v)
              if (x === 'members' || x === 'reading' || x === 'games')
                set.add(x);
            if (set.has('members')) return ['members'];
            return [...set];
          };
          const clean = list
            .map((m) => {
              const o = (m || {}) as Record<string, unknown>;
              return {
                username: cap(o.username, 100),
                displayName: cap(o.displayName, 100),
                phone: cap(o.phone, 50),
                ig: cap(o.ig, 100),
                note: cap(o.note, 300),
                access: cleanAccess(o.access),
              };
            })
            .filter((m) => {
              const k = m.username.toLowerCase();
              if (!m.username || seen.has(k)) return false;
              seen.add(k);
              return true;
            })
            .slice(0, 5000);
          await setSetting(env.DB, 'members', JSON.stringify(clean));
          return json(clean);
        }
      }

      // GET/PUT /api/admin/event-types — custom event types
      if (parts[1] === 'event-types') {
        if (method === 'GET') {
          const raw = await getSetting(env.DB, 'event_types');
          let list: unknown = [];
          try {
            list = raw ? JSON.parse(raw) : [];
          } catch {
            list = [];
          }
          return json(Array.isArray(list) ? list : []);
        }
        if (method === 'PUT') {
          const list = (body as { types?: unknown }).types;
          if (!Array.isArray(list)) return err(400, '格式錯誤');
          await setSetting(
            env.DB,
            'event_types',
            JSON.stringify(list.slice(0, 40)),
          );
          return json(list);
        }
      }

      // GET/PUT /api/admin/member-token — rotating members-page link token
      if (parts[1] === 'member-token') {
        if (method === 'GET') {
          return json({ token: await getSetting(env.DB, 'member_token') });
        }
        if (method === 'PUT') {
          const t = String((body as { token?: string }).token || '').trim();
          await setSetting(env.DB, 'member_token', t);
          return json({ token: t });
        }
      }

      // GET/PUT /api/admin/access-gate — per-page login-required map
      if (parts[1] === 'access-gate') {
        if (method === 'GET') {
          return json({ enabled: await readGate(env.DB) });
        }
        if (method === 'PUT') {
          const e = ((body as { enabled?: unknown }).enabled || {}) as Record<
            string,
            unknown
          >;
          const next = {
            members: e.members === true,
            reading: e.reading === true,
            games: e.games === true,
          };
          await setSetting(env.DB, 'access_gate', JSON.stringify(next));
          return json({ enabled: next });
        }
      }

      // GET /api/admin/registrations — who registered for what (members
      // who claimed a slot while logged in). Joined with member display
      // names. Never exposed on public reads.
      if (parts[1] === 'registrations' && method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT s.claim_username AS username, s.section_id AS sectionId,
                  s.position AS position, e.id AS eventId, e.title AS eventTitle,
                  e.start_at AS startAt
           FROM slots s
           JOIN sections sec ON sec.id = s.section_id
           JOIN events e ON e.id = sec.event_id
           WHERE s.claim_username IS NOT NULL
           ORDER BY e.start_at ASC`,
        ).all<{
          username: string;
          sectionId: string;
          position: number;
          eventId: string;
          eventTitle: string;
          startAt: string;
        }>();
        const members = readMembers(await getSetting(env.DB, 'members'));
        const nameOf = new Map<string, string>();
        for (const m of members)
          nameOf.set(
            String(m.username || '').toLowerCase(),
            (m.displayName && String(m.displayName).trim()) ||
              String(m.username || ''),
          );
        return json(
          rows.results.map((r) => ({
            ...r,
            displayName:
              nameOf.get(String(r.username).toLowerCase()) || r.username,
          })),
        );
      }

      // GET/PUT /api/admin/channel-config — per-channel default type lists
      if (parts[1] === 'channel-config') {
        const DEFAULT = {
          reading: ['bookclub', 'coffee', 'english'],
          games: ['mystery_long', 'mystery_short'],
        };
        if (method === 'GET') {
          const raw = await getSetting(env.DB, 'channel_config');
          let cfg: unknown = null;
          try {
            cfg = raw ? JSON.parse(raw) : null;
          } catch {
            cfg = null;
          }
          return json(cfg && typeof cfg === 'object' ? cfg : DEFAULT);
        }
        if (method === 'PUT') {
          const cfg = (body as { config?: unknown }).config;
          if (!cfg || typeof cfg !== 'object') return err(400, '格式錯誤');
          const serialized = JSON.stringify(cfg);
          if (serialized.length > 5000) return err(400, '設定過大');
          await setSetting(env.DB, 'channel_config', serialized);
          return json(cfg);
        }
      }

      // POST /api/admin/events/:id/channels — release / hold per channel
      if (
        parts[1] === 'events' &&
        parts[2] &&
        parts[3] === 'channels' &&
        method === 'POST'
      ) {
        const chans = (body as { channels?: unknown }).channels;
        if (!Array.isArray(chans)) return err(400, '格式錯誤');
        await env.DB.prepare(`UPDATE events SET channels = ? WHERE id = ?`)
          .bind(JSON.stringify(cleanChannels(chans)), parts[2])
          .run();
        return json(await loadOne(env.DB, parts[2]));
      }

      // POST /api/admin/seed  — wipe + load demo data (for re-running the pitch)
      if (parts[1] === 'seed' && method === 'POST') {
        await env.DB.prepare(`DELETE FROM events`).run();
        for (const ev of sampleEvents()) {
          const { stmts } = eventInsertBatch(
            env.DB,
            ev as unknown as Json,
            env.ORGANIZER_TOKEN,
          );
          await env.DB.batch(stmts);
        }
        return json(await loadEvents(env.DB));
      }

      if (parts[1] === 'events') {
        // POST /api/admin/events
        if (parts.length === 2 && method === 'POST') {
          const { id, stmts } = eventInsertBatch(
            env.DB,
            body,
            env.ORGANIZER_TOKEN,
          );
          await env.DB.batch(stmts);
          return json(await loadOne(env.DB, id), 201);
        }

        // POST /api/admin/events/batch  — create many at once
        if (parts[2] === 'batch' && method === 'POST') {
          const list = (body as { events?: unknown }).events;
          if (!Array.isArray(list)) return err(400, '格式錯誤');
          if (list.length > 60) return err(400, '一次最多 60 個活動');
          for (const ev of list) {
            const { stmts } = eventInsertBatch(
              env.DB,
              ev as Json,
              env.ORGANIZER_TOKEN,
            );
            await env.DB.batch(stmts);
          }
          return json({ created: list.length }, 201);
        }

        const eid = parts[2];
        if (!eid) return err(404, 'not found');

        // PATCH /api/admin/events/:id  (replace event tree)
        if (parts.length === 3 && method === 'PATCH') {
          await env.DB.prepare(`DELETE FROM events WHERE id = ?`)
            .bind(eid)
            .run();
          const payload = { ...body, id: eid };
          const { stmts } = eventInsertBatch(
            env.DB,
            payload,
            env.ORGANIZER_TOKEN,
          );
          await env.DB.batch(stmts);
          return json(await loadOne(env.DB, eid));
        }

        // DELETE /api/admin/events/:id
        if (parts.length === 3 && method === 'DELETE') {
          await env.DB.prepare(`DELETE FROM events WHERE id = ?`)
            .bind(eid)
            .run();
          return json({ ok: true });
        }

        // POST /api/admin/events/:id/clear-slot
        if (parts[3] === 'clear-slot' && method === 'POST') {
          const { sectionId, position } = body as {
            sectionId: string;
            position: number;
          };
          await env.DB.prepare(
            `UPDATE slots SET claimed_by = NULL, claimer_token = NULL, claimed_at = NULL, claim_username = NULL
             WHERE section_id = ? AND position = ?`,
          )
            .bind(sectionId, position)
            .run();
          return json(await loadOne(env.DB, eid));
        }

        // DELETE /api/admin/events/:id/notes/:noteId
        if (parts[3] === 'notes' && parts[4] && method === 'DELETE') {
          await env.DB.prepare(`DELETE FROM notes WHERE id = ? AND event_id = ?`)
            .bind(parts[4], eid)
            .run();
          return json(await loadOne(env.DB, eid));
        }
      }
    }

    return err(404, 'not found');
  } catch (e) {
    console.error('API error:', e);
    return err(500, '伺服器發生錯誤，請稍後再試');
  }
};
