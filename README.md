# 書識圈 Bookfort Zone — 活動報名 (demo)

A shared, real-time event sign-up app that replaces WhatsApp copy-paste for the
書識圈 community. This is the pitch demo: everyone who opens the link sees the
**same live list**, slots lock atomically (no double-booking), and organizers
create events from one admin link.

Stack: Vite + React + TypeScript · Cloudflare Pages Functions · Cloudflare D1
(SQLite) · Tailwind · lucide-react. Total hosting cost: **$0**.

## What works

- Public event list + month calendar (9 event types, brand visuals)
- Event detail with numbered slots, free-text claim ("Mason 唔食"), notes
- **Atomic claim** — verified: 20 concurrent requests → exactly 1 winner, rest get 409
- Anonymous identity (per-browser token) → un-claim your own slot / notes, no login
- Admin via secret link `/admin/<token>`: create / edit / delete events, clear any slot, prefill host
- Copy-link button on each event (paste into WhatsApp)
- Live refresh: open it on two phones, watch a claim appear within seconds
- "重設示範資料" admin button to reset to 3 sample events between demo runs

## Routes

| URL | Who |
|---|---|
| `/` | public event list |
| `/e/<event_id>` | public event detail (this is what you paste into WhatsApp) |
| `/admin/<organizer_token>` | organizer dashboard |
| `/admin/<organizer_token>/new` | new event |
| `/admin/<organizer_token>/e/<id>` | organizer event view |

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

## Deploy a shareable link (Cloudflare, free, ~3 min)

Requires a free Cloudflare account (`npx wrangler login` once).

```bash
# 1. Create the D1 database, then paste the returned database_id
#    into wrangler.toml -> [[d1_databases]].database_id
npx wrangler d1 create bookfort-events

# 2. Apply the schema to the REMOTE database
npx wrangler d1 execute bookfort-events --remote --file=schema.sql

# 3. Set a real organizer secret (don't ship the demo one)
#    Use a long random string; this is the admin "password".
npx wrangler pages secret put ORGANIZER_TOKEN

# 4. Build & deploy
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
```

Wrangler prints a `https://bookfort-events.pages.dev` URL. Share `/` with
participants; keep `/admin/<your-secret>` for the 4 organizers (share it like a
Wi-Fi password). After deploy, open the admin link once and click
**重設示範資料** to load sample events for the pitch.

## Notes / open questions (from handover §9)

Deferred for the demo, decide if you adopt: pre-event claim lockout,
capacity-decrease safety, section-deletion confirm, organizer-token rotation.
Admin edit currently replaces the whole event tree (a claim made during an open
edit session can be overwritten) — fine at this scale, revisit if adopted.
