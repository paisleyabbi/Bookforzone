# HANDOVER — for a Claude Code (or human) session on a local machine

You are picking up an in-progress project that was built using **Claude Code on
the web** (a sandboxed cloud environment). This file gives you the context and a
clean pickup path. Read it fully before changing code.

---

## 1. What this project is

**書識圈 Bookfort Zone** — a shared, real-time event sign-up web app that
replaces WhatsApp copy-paste for a Hong Kong book club. Everyone opening a link
sees the same live list; slots lock atomically (no double-booking); organizers
manage everything from one secret admin link. UI strings are **Cantonese
(zh-HK)** by design — keep that voice.

**Stack:** Vite + React + TypeScript (SPA) · Cloudflare Pages Functions
(single catch-all worker) · Cloudflare D1 (SQLite) · Tailwind (inline-style
heavy) · lucide-react. Hosting cost target: **$0** (Cloudflare free tier).

`README.md` = feature/route overview + local dev. `DEPLOY.md` = step-by-step
go-live. This file = architecture + conventions + pickup.

---

## 2. Repo / branch state

- **All work is on branch `claude/review-handover-prototype-Utzeo`.** Continue
  on it (or branch from it); don't assume `main` is current.
- Latest commits (newest first): per-user page access + per-page login
  toggles + member→event registration log + 顯示名 + `/my` + retro-link ·
  per-event 名單輸入提示 · admin-managed Instagram post embed on the
  landing page · 批量新增 upserts existing events' rosters by
  title+date+time · calendar shows the event name (not the type label) ·
  extract useEventBrowsing hook + de-dup Home/EventBrowser logic · admin
  master switch for the member-login gate · header logo swap · calendar
  redesign · lint sweep · member access gate + admin management · per-event
  channel visibility · 3 channel landing pages · custom event types · batch
  creation · WhatsApp parser/profiles.
- Pushed and up to date with `origin`.

---

## 3. CRITICAL environment difference (read this)

In the cloud build environment, `npx wrangler pages dev` was **killed with exit
144 (SIGSTKFLT)** because that sandbox's kernel/seccomp + "Forbidden" network
policy blocks the `workerd` runtime from binding a port. Pure-Node tooling
(`vite build`, `tsc`, `eslint`, and even `wrangler d1 execute`) worked fine, so
later backend changes were verified by **build + lint + code review** against
already-proven handlers rather than a live server.

**On a normal local PC this limitation does NOT apply.** You can and should run
the full local dev server and do real end-to-end testing. The first thing worth
doing is exactly the verification the cloud couldn't: spin up
`wrangler pages dev` and exercise the newer endpoints (see §7).

---

## 4. Get running locally (do this first)

```bash
git fetch origin
git checkout claude/review-handover-prototype-Utzeo
npm install
npm run build
# fresh local D1 from the schema:
npx wrangler d1 execute bookfort-events --local --file=schema.sql
# (already-populated local DB from an older schema? also run every
#  migrations/*.sql in filename order — dup-column error = already applied:)
npx wrangler d1 execute bookfort-events --local \
  --file=migrations/0001_add_channels_to_events.sql
npx wrangler d1 execute bookfort-events --local \
  --file=migrations/0002_add_claim_hint_to_events.sql
npx wrangler d1 execute bookfort-events --local \
  --file=migrations/0003_add_claim_username_to_slots.sql
npx wrangler pages dev dist --compatibility-date=2024-11-01
# → http://localhost:8788
# admin: http://localhost:8788/admin/demo-organizer-token
```

Local admin token is `demo-organizer-token` (set in `wrangler.toml` `[vars]`;
production uses the `ORGANIZER_TOKEN` secret instead). After it's up, open the
admin URL → **重設示範資料** to seed 3 sample events.

`npm run dev` (Vite only) serves the SPA but **not** the `/api/*` Functions —
use `wrangler pages dev dist` for anything touching the backend.

---

## 5. Architecture map

- **`functions/api/[[path]].ts`** — the *entire* backend: one catch-all Pages
  Function. Routing is manual via `parts = path.split('/')`. Pattern:
  `isAdminReq = parts[0] === 'admin'`; admin requests require header
  `X-Organizer-Token === env.ORGANIZER_TOKEN` (one central check). Generic
  key/value config lives in a **`settings`** table via `getSetting` /
  `setSetting` helpers. The atomic slot claim is a conditional D1 UPDATE.
  Public `GET /api/ig-embed` returns the landing-page Instagram permalink;
  admin `PUT /api/admin/ig-embed` normalises any IG post/reel link to a
  canonical permalink before storing it.
- **`schema.sql`** — fresh-DB schema: `events` (incl. `channels` TEXT/JSON
  and `claim_hint` TEXT — the optional per-event slot-input placeholder),
  `sections`, `slots` (incl. `claim_username` TEXT — logged-in member who
  claimed it), `notes`, `subscribers`, `settings(key,value)`.
- **`migrations/`** — additive `ALTER TABLE` files for **already-deployed**
  DBs (never re-run `schema.sql` on live data); apply every new one in
  filename order. Currently `0001_add_channels_to_events.sql`,
  `0002_add_claim_hint_to_events.sql`,
  `0003_add_claim_username_to_slots.sql`.
- **`src/lib/api.ts`** — typed client. `req()` adds `X-Organizer-Token` when an
  `organizerToken` is passed; public calls omit it.
- **`src/App.tsx`** — routes. `AdminGate` guards `/admin/:token/*`;
  `AccessGate` wraps the public landing pages `/c/:slug` and `/m/:token`;
  public `/my` (MyEventsPage) is ungated.
- **`src/lib/access.ts`** — single source of truth for access: `AccessPage`,
  `ACCESS_PAGES`, `effectiveAccess`/`canAccess` (missing `access` ⇒ full,
  會員專頁 implies the channels), `memberLabel`, and the stored-member
  helpers (`MEMBER_KEY='bfz_member'`, `getStoredMember`/`setStoredMember`).
  The backend mirrors the rule inline.
- **`src/components/AccessGate.tsx`** — per-page member-login gate. Derives
  its page from the route, consults `GET /api/access-config` (per-page map);
  if that page's toggle is OFF it renders children immediately; else checks
  the stored username via `accessCheck(user,page)`. Fails **open** on a
  config error (soft gate by design).
- **Pages:** `Home` (admin dashboard + list/calendar), `ChannelPage`,
  `MembersPage`, `LandingPage`, `EventPage`, `EditorPage`, `BatchPage`,
  `ChannelsPage` (members-link rotation + per-channel default types),
  `MembersAdminPage` (access list w/ per-user page access + 顯示名 + per-page
  login toggles + per-member 已報名 list), `MyEventsPage` (`/my` —
  name-filter + self-service retro-link), `ProfilesPage`.
- **`src/components/`** — `EventBrowser` (shared list/calendar+filters used by
  Home/Channel/Members), `CalendarView` (reference-style stacked icon+name),
  `EventCard`, `EventDetail`, `EventEditor`, `Header` (Bookfort Zone logo),
  `Modal`/`Toast` (context + colocated hook), `TypesProvider`,
  `InstagramEmbed` (renders the minimal `blockquote.instagram-media` +
  loads Instagram `embed.js`; `LandingPage` fetches `GET /api/ig-embed`
  and renders it when set).
- **`src/lib/`** — `eventTypes` (builtin + custom type registry),
  `channels.ts` (the 2 public channel slugs/labels), `parseWhatsApp`,
  `events`, `date`, `identity` (per-browser claim token), `whatsapp` export.
- **`src/theme.ts`** — `C` colour tokens + `FONT`. Styling is mostly inline
  `style={{...}}` using these tokens; match that convention.

### Settings keys in use (all in the `settings` table, no migration each)
`profiles`, `event_types`, `channel_config`, `member_token` (rotating
members-link), `members` (access list JSON — each row may carry
`displayName` + `access:('members'|'reading'|'games')[]`; missing access ⇒
full), `access_gate` (JSON `{members,reading,games}` per-page login toggles;
legacy `access_gate_enabled='1'` ⇒ all-three-ON fallback), `webhook_url`,
`ig_embed_url` (landing-page Instagram permalink; empty ⇒ no embed).

---

## 6. Conventions / gotchas

- **Commit + push to `claude/review-handover-prototype-Utzeo`.** Clear messages.
- **Keep the docs in sync with every code change.** Update `README.md`,
  `DEPLOY.md` and `HANDOVER.md` in the *same* change as any code edit that
  affects behaviour, routes, settings keys, or deploy steps — don't let them
  drift.
- **ESLint is strict** (React 19 `react-hooks` rules). The repo is currently
  clean — keep it so. Two patterns to follow:
  - No impure calls in render → derive once with a lazy
    `useState(() => …)` initializer (see `Home`/`EventBrowser` `dayAgo`).
  - No synchronous `setState` in an effect → set initial state lazily and do
    all effect `setState` inside async `.then`/`.catch` with an `alive`
    guard (see `AccessGate`, `MembersPage`, `ChannelPage`). For
    provider+hook files (`Modal`/`Toast`/`TypesProvider`) the hook export
    keeps a targeted `// eslint-disable-next-line
    react-refresh/only-export-components`.
- Run `npm run build` **and** `npx eslint src ...` before committing.
- Don't re-run `schema.sql` against a DB with real data — use `migrations/`.
- Visibility model: members page shows ALL events; channel pages show events
  whose `channels` array includes that slug; new events default members-only.
- `/e/:id` detail pages are intentionally **not** gated (WhatsApp share links
  must keep working) — the gate only covers the listing pages.
- Mobile-first; keep calendar/list legible at ~375px.

---

## 7. Suggested first actions (verify what the cloud couldn't)

1. Run §4, then with `wrangler pages dev` up, curl the newer endpoints:
   - `GET /api/access-config` → `{"enabled":false}` (default).
   - `PUT /api/admin/access-gate` `{"enabled":true}` with header
     `X-Organizer-Token: demo-organizer-token` → `{"enabled":true}`; no
     header → `401`.
   - `PUT /api/admin/members` with a list incl. a duplicate + blank →
     server de-dupes/cleans; `GET /api/access/<name>` case-insensitive.
2. Click-through: `/c/reading` open by default; flip the master switch ON in
   admin **會員**; revisit in a fresh browser → username prompt; a registered
   name passes, an unknown one is rejected; flip OFF → open again.
3. Eyeball the calendar (admin Home → 日曆, and a channel page) at desktop and
   ~375px — stacked icon-over-name, `+N 更多`, orange weekend dates.
4. Confirm the header shows `public/bookfort-zone-logo.png`.
5. Admin Home → **首頁 Instagram 帖子** → paste an IG post link → open `/`
   and confirm the post renders (needs a real browser with network access to
   instagram.com — the cloud sandbox can't verify this; do it locally or on
   the live site). Clearing the field removes the embed.
6. Batch upsert: 批量新增 a post, publish, claim a slot on one event, then
   re-paste the *same* post with an extra name — confirm the preview tags it
   更新名單, the confirm modal lists it with its headcount, and after publish
   the roster updates **without** duplicating the event or losing notes.
7. Access: admin **會員** → set 書識圈 login ON only; add a member with just
   the 書識圈 box; confirm `/c/reading` prompts and that username passes but
   is rejected on `/c/games` & `/m/<token>`; legacy member (no access) passes
   everywhere. A logged-in claim shows the 顯示名 beside the slot on the
   admin event view and in the per-member 已報名 list; public `/api/events`
   has no username.
8. `/my`: claim a slot anonymously with a name, open `/my`, type that name →
   the event lists; logged in, tap 連結到我帳號 → re-open shows it linked
   (admin per-member list); re-tapping links 0 more.

---

## 8. Done vs. open

**Done:** atomic sign-up; admin CRUD; WhatsApp paste→event + export; profiles;
custom event types; batch creation; webhook notifications; 3-channel landing
structure + per-event release; rotating members link; member access list +
**master switch (default OFF)**; calendar redesign (now shows the event
name, not the type label); logo; 批量新增 roster upsert by
title+date+time; admin-managed landing-page Instagram post embed;
optional per-event 名單輸入提示 (slot-input placeholder, `claim_hint`);
per-user page access + per-page login toggles; member→event registration
log (`slots.claim_username`) with admin per-member 已報名 list + 顯示名;
public `/my` name-filter + self-service retro-link.

**Deferred / open (decide if you adopt):**
- The browser **favicon** (`public/favicon.svg`) is still the old navy/yellow
  「書」 mark — intentionally not swapped (the detailed logo is illegible at
  16px). Make a simplified favicon if desired.
- The member gate is **soft** security (username only, no password, fails
  open). Fine for anti-nuisance; not real auth.
- From the original handover: pre-event claim lockout, capacity-decrease
  safety, section-deletion confirm, organizer-token rotation. Admin edit
  replaces the whole event tree (a claim during an open edit can be
  overwritten) — acceptable at this scale.
- End-to-end live testing of the newest backend endpoints
  (`access-config`/`access-gate`) was build+review only in the cloud — do the
  real run locally (§7).

---

## 9. Deploy

Follow `DEPLOY.md` end to end (Cloudflare free account → D1 → secret → live
`*.pages.dev`). For an **existing** deployment, the only upgrade chore is
running every new `migrations/*.sql` in order (currently `channels`,
`claim_hint`, then `claim_username`); the members list (incl. access +
顯示名), per-page gate and IG-post need no migration.
Post `/c/reading` & `/c/games` in the WhatsApp channels,
`/m/<token>` in the members group, keep `/admin/<secret>` for the organizers.
