# 書識圈 Bookfort Zone — 活動報名 (demo)

A shared, real-time event sign-up app that replaces WhatsApp copy-paste for the
書識圈 community. This is the pitch demo: everyone who opens the link sees the
**same live list**, slots lock atomically (no double-booking), and organizers
create events from one admin link.

Stack: Vite + React + TypeScript · Cloudflare Pages Functions · Cloudflare D1
(SQLite) · Tailwind · lucide-react. Total hosting cost: **$0**.

## Status

- ✅ Prototype ported to a deployable full-stack app
- ✅ Shared backend + atomic claim built and tested locally (20 concurrent
  requests → exactly 1 winner)
- ✅ Channel structure shipped: 3 landing pages (書識圈 / 玩得書識 /
  會員專頁) + per-event release; admin member-access gate **with a master
  switch (OFF by default)**; calendar redesigned to the stacked
  icon-over-**event-name** layout; header now uses the Bookfort Zone logo
- ✅ 批量新增 now doubles as a participant-list updater (re-pasting an
  existing event refreshes its 報名名單 instead of duplicating); the
  landing page `/` can show an admin-set Instagram post
- ✅ Pushed to branch `claude/review-handover-prototype-Utzeo`
- ⏳ **Next step: deploy to get the shareable link** — follow
  [`DEPLOY.md`](./DEPLOY.md) (free Cloudflare account, ~10 min, no prior
  context needed). Then pitch the 4 organizers.

> Verification note: all features pass `npm run build` (tsc + vite) and
> `eslint` clean. Live end-to-end checks were done locally early in
> development; later backend changes that mirror already-verified handlers
> were validated by build + code review because the cloud sandbox blocks the
> `workerd` dev server (irrelevant on a normal local machine — see
> [`HANDOVER.md`](./HANDOVER.md)).

## Docs

- [`DEPLOY.md`](./DEPLOY.md) — step-by-step Cloudflare account setup → live URL
  (hand this to another agent or follow it yourself)
- [`HANDOVER.md`](./HANDOVER.md) — context + pickup guide for a Claude Code
  (or human) session continuing this project on a local machine
- [`schema.sql`](./schema.sql) — D1 database schema (fresh DBs only)
- [`migrations/`](./migrations) — run these against an **already-deployed**
  D1 DB after pulling new schema changes
- This file — overview, routes, local dev

## What works

- Three channel landing pages for the semi-invite WhatsApp structure:
  `/c/reading` (書識圈), `/c/games` (玩得書識) — public links; `/m/<token>`
  (會員專頁, all events) — token rotated monthly from the admin 頻道 page.
  `/` is a neutral landing (links are shared inside the WhatsApp groups) —
  it can optionally show a featured Instagram post the admin sets (see
  "Landing-page Instagram post" below).
  Each event carries a `channels` list (members always sees all); new events
  are members-only until the admin releases them — toggle in the editor's
  可見頻道 picker or one-tap on the admin event page. The 頻道 page also
  fine-tunes each channel's default types (pre-fills the picker by type)
- **Member access gate (per-page) + per-user permissions**: on the **會員**
  page the admin sets, **per page** (書識圈／玩得書識／會員專頁), whether a
  login is required — each toggle independent. **Default = all OFF** → app is
  fully open so it can launch first; turn any page **ON** later (e.g. if
  harassment starts). When a page requires login, the visitor enters a unique
  username the admin issued; each member record also stores **which pages it
  may open** (會員專頁 implies the two channel pages too; missing/legacy ⇒
  full). Username is remembered per-browser via `localStorage`; the gate
  fails open on a config error (soft gate). A legacy single-switch
  (`access_gate_enabled='1'`) migrates to all-three-ON. The 會員 page manages
  the access list — add one (username + 顯示名 + phone/IG/note + page
  checkboxes), per-row edit, delete, multi-select bulk delete, or **bulk
  import** by pasting a Google-Form/Sheets export (comma-/tab-separated,
  header auto-skipped, dupes de-duped case-insensitively; imported users
  default to full access, editable per row). Stored in the settings table —
  **no migration**. Note: `/e/<id>` detail links stay open so the WhatsApp
  share workflow keeps working — the gate covers the listing pages
- **Registration log + 我嘅報名**: when a logged-in member claims a slot,
  their username is recorded (`slots.claim_username` — needs
  `migrations/0003_add_claim_username_to_slots.sql` on existing DBs). The
  admin **會員** page shows, per member, a 已報名 list, and the admin event
  view shows the member's 顯示名 beside each claimed slot. Public event
  payloads never expose the username. A public **`/my`** page lets anyone
  type the name they put on forms to see the events they're in; a logged-in
  member can one-tap **retro-link** those past (pre-login) claims to their
  account (idempotent, only fills unlinked slots)
- Public event list + month calendar. The calendar event block matches the
  supplied reference: a centered type-coloured icon row above the **event
  name (活動名稱)** — falls back to the type label if a title is blank —
  (2-line clamp, no in-cell time); busy days show `+N 更多`; weekend dates in
  orange. Header shows the Bookfort Zone logo (`public/bookfort-zone-logo.png`)
- List filters (admin + participant): multi-select category toggle
  (讀書會 = 盲盒讀書會/靜靜品啡讀書會/English Book Club · 桌遊 = 盲盒
  BROAD-GAME/特色桌遊 · 劇本殺 = 劇本殺/短推理劇本殺 · 全部 clears;
  書友聚會 always shown), and a month pager with a 本月 indicator /
  quick-jump (全部月份 to clear). Active filters are visually highlighted
- Event detail with numbered slots, free-text claim ("Mason 唔食"), notes
- **Atomic claim** — verified: 20 concurrent requests → exactly 1 winner, rest get 409
- Anonymous identity (per-browser token) → un-claim your own slot / notes, no login
- Admin via secret link `/admin/<token>`: create / edit / delete events, clear any slot, prefill host
- **WhatsApp paste → auto-fill** (list/timing focused): admin pastes an
  existing WhatsApp post; the parser splits the numbered list into sections —
  a non-numbered line between numbered blocks becomes the next section's name,
  capacity = `lastNumber − previousSection'sLastNumber`, positions remapped,
  free text after a number prefills that slot. Same-day timing
  (`6月1日 1930 - 2130`). Title/location/timing are stripped from the
  description, leaving only the price/details text. Always reviewable
- **Saved profiles**: admin can store reusable name/location/description/type/
  emoji presets (shared across the 4 organizers) and apply one before pasting
- **Custom emoji per event**: admin types any keyboard emoji; it shows on the
  card, calendar chip and detail badge. Adding new event styles needs no code
  change (falls back to the type's icon if left blank)
- **Per-section progress bars**: multi-section events (e.g. 分享位 / 聆聽位)
  show one bar each, so vacancies are visible at a glance in the list
- **Notifications (webhook)**: organizer sets a webhook URL once; the server
  POSTs `event_full` when an event fills, and `spot_opened` (with the waitlist
  contacts) when a spot frees up in a previously-full event. Participants can
  leave a contact ("通知我有位") on full events — one-shot waitlist, no accounts
- In-page confirmation modals (consistent UI; no browser popups) on reserve /
  opt-out (shows event title, time, the name), delete, and profile save/delete
- Admin editor: 2-step publish (儲存 → 預覽 → 確認發佈), expanded prefill list,
  mobile-friendly layout (stacked date fields, no 名額 overflow)
- **Per-event 名單輸入提示**: each event can carry an optional placeholder
  for the slot claim input (editor field, max 80 chars). Left blank → the
  input shows no example text. Adds a `claim_hint` column —
  run `migrations/0002_add_claim_hint_to_events.sql` on existing DBs
- Admin-only **批量新增 (batch)** page, two modes:
  - **盲盒讀書會**: one long post, shared header (title/location/price) +
    many 🕢時間 blocks → one event per date
  - **桌遊 / 劇本殺**: many independent posts, each with its own
    title/emoji/時間/地點/description; `0) X` folds into the description as
    「主持：X」 and `1)…N)` become the report list
  Both preview every event (title + date + per-section fill), allow dropping
  any, then 全部發佈 creates them in one request
  - **Doubles as a participant-list updater**: if a parsed event matches an
    existing one by 活動名稱 + date + time, it **refreshes that event's
    報名名單 instead of creating a duplicate** (roster-only — keeps the
    existing channels visibility, 留言 notes, description, id). Preview cards
    are tagged 新活動 / 更新名單, and a danger confirm modal lists every
    overwritten event with its current headcount before publishing. So the
    organizer can keep re-pasting the same WhatsApp post as people sign up
- Custom event types: admins add their own type (name + emoji + colour) in
  the 設定檔 page; it persists server-side and immediately appears everywhere
  the type is used — event list, calendar (chips + 類型一覽 legend), the
  新增/編輯 and 設定檔 type pickers — for admins and participants alike
- Admin-only **設定檔 (profiles)** page: presets for type / emoji / title /
  location / description / default sections + capacity + prefill. The editor
  has a profile picker with an explicit 套用 button; pasting a WhatsApp list
  afterwards only overwrites timing + the participant list (keeps the
  profile's type/emoji/title/location/description)
- List view weekday shown as 星期一 / 星期四 / 星期六 (HK-friendly)
- "複製成 WhatsApp" button: exports the event back to a WhatsApp-style post
  (title / 地點 / 時間 / details / continuous numbered list) so organizers can
  fall back to the old workflow anytime
- Copy-link button on each event (paste into WhatsApp)
- Live refresh: open it on two phones, watch a claim appear within seconds
- **Landing-page Instagram post**: admin pastes any Instagram post/reel link
  in the admin Home **首頁 Instagram 帖子** field; the server normalises it to
  a canonical permalink and the landing page `/` renders it via Instagram's
  `embed.js`. Swapping the featured post is just pasting a new link; clearing
  the field removes it. Uses the settings table — **no migration**
- "重設示範資料" admin button to reset to 3 sample events between demo runs

## Routes

| URL | Who |
|---|---|
| `/` | neutral landing (no event list; real links live in the WhatsApp groups) — optionally shows a featured Instagram post set by the admin |
| `/c/reading` | 書識圈 channel page — events released to 書識圈 (public link) |
| `/c/games` | 玩得書識 channel page — events released to 玩得書識 (public link) |
| `/m/<member_token>` | 會員專頁 — every event; token rotated monthly by admin |
| `/my` | 我嘅報名 — type the name you used on forms → your events (public; logged-in members can retro-link them) |
| `/e/<event_id>` | event detail (this is what you paste into WhatsApp) |
| `/admin/<organizer_token>` | organizer dashboard (all events, any visibility) |
| `/admin/<organizer_token>/new` | new event |
| `/admin/<organizer_token>/e/<id>` | organizer event view (one-tap channel release) |
| `/admin/<organizer_token>/channels` | rotate the 會員專頁 link + per-channel default types |
| `/admin/<organizer_token>/members` | member access list: add / delete / bulk import usernames |
| `/admin/<organizer_token>/profiles` | saved presets + custom event types |
| `/admin/<organizer_token>/batch` | batch event creation |

## Local development

```bash
npm install
npm run build
npx wrangler d1 execute bookfort-events --local --file=schema.sql
npx wrangler pages dev dist --compatibility-date=2024-11-01
# open http://localhost:8788  (admin: http://localhost:8788/admin/demo-organizer-token)
```

The demo organizer token for local dev is `demo-organizer-token` (set in
`wrangler.toml` `[vars]`).

## Deploy a shareable link

Full, beginner-safe instructions (create the Cloudflare account → D1 → secret →
live `*.pages.dev` URL) are in **[`DEPLOY.md`](./DEPLOY.md)**. Condensed:

```bash
npx wrangler login
npx wrangler d1 create bookfort-events            # paste id into wrangler.toml
npx wrangler d1 execute bookfort-events --remote --file=schema.sql
npx wrangler pages secret put ORGANIZER_TOKEN --project-name=bookfort-events
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
```

**Upgrading an existing deployment** (DB created before a schema change):
`schema.sql` won't alter an existing table, so run every `migrations/*.sql`
you haven't applied yet, in filename order, then redeploy:

```bash
npx wrangler d1 execute bookfort-events --remote \
  --file=migrations/0001_add_channels_to_events.sql
npx wrangler d1 execute bookfort-events --remote \
  --file=migrations/0002_add_claim_hint_to_events.sql
npx wrangler d1 execute bookfort-events --remote \
  --file=migrations/0003_add_claim_username_to_slots.sql
npm run build && npx wrangler pages deploy dist --project-name=bookfort-events
```

(`D1_ERROR: no such column: channels` means this step was skipped. Re-running
the migration is safe — a "duplicate column name" error just means it already
applied.)

Wrangler prints a `https://bookfort-events.pages.dev` URL. Don't share `/`
(it's a neutral landing): post **`/c/reading`** in the 書識圈 WhatsApp channel,
**`/c/games`** in 玩得書識, and the monthly **`/m/<member_token>`** link in the
members group (generate/rotate it on the admin 頻道 page). Keep
`/admin/<your-secret>` for the 4 organizers (share it like a Wi-Fi password).
After deploy, open the admin link once, click **重設示範資料** to load sample
events, then open **頻道** to mint the first 會員專頁 link. The member-login
gate ships **OFF** (pages open to anyone) — leave it off to launch; later turn
it on from the admin **會員** page if you need it. See `DEPLOY.md` §10
for troubleshooting.

## Notifications webhook

Set the URL in the admin page footer (通知 Webhook). On the configured triggers
the server sends `POST <url>` with JSON:

```jsonc
// when an event fills up
{ "type": "event_full", "eventId": "...", "title": "...",
  "startAt": "ISO", "url": "/e/<id>", "sentAt": "ISO" }

// when a spot frees up in a previously-full event
{ "type": "spot_opened", "eventId": "...", "title": "...",
  "startAt": "ISO", "url": "/e/<id>",
  "subscribers": ["@some_ig", "9123 4567"], "sentAt": "ISO" }
```

Point it at a Zapier/Make catch-hook, a Telegram bot endpoint, or any service
that can message the organizers / waitlist. The waitlist is one-shot: contacts
are sent once then cleared, so people re-subscribe if they miss it. Delivery is
fire-and-forget — a down webhook never blocks a sign-up. (Could not be tested
against a real external endpoint in the sandbox; verified locally end-to-end.)

## Landing-page Instagram post

The bare `/` page can feature one Instagram post. In the admin dashboard
footer there is a **首頁 Instagram 帖子（選填）** field — paste any Instagram
post/reel link (e.g. `https://www.instagram.com/p/XXXX/`, with or without the
username, query string, or `/reel/`). The server normalises it to a canonical
permalink (`PUT /api/admin/ig-embed`) and stores it in the settings table
(`ig_embed_url`) — **no migration**. The landing page reads it via the public
`GET /api/ig-embed` and renders the minimal `blockquote.instagram-media`,
which Instagram's `embed.js` swaps for the real post. To change the featured
post just paste a new link and 儲存; clear the field to remove the embed. The
post only renders in a real browser that can reach instagram.com (so it shows
on the deployed site, not in offline/sandbox checks).

## Notes / open questions (from handover §9)

Deferred for the demo, decide if you adopt: pre-event claim lockout,
capacity-decrease safety, section-deletion confirm, organizer-token rotation.
Admin edit currently replaces the whole event tree (a claim made during an open
edit session can be overwritten) — fine at this scale, revisit if adopted.
