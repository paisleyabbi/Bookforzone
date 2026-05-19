# Deployment Guide — 書識圈 Bookfort Zone event sign-up

**Audience:** an AI coding agent (or a technically capable person) who has this
repository checked out and needs to put it online as a free, shareable link.
You do **not** need any prior context about the project to follow this. Work
top to bottom; do not skip steps.

---

## 0. What you are deploying

A small web app: a shared event sign-up board (replaces WhatsApp copy-paste for
a Hong Kong book club). It is a Vite + React front-end with a Cloudflare Pages
Functions backend and a Cloudflare D1 (SQLite) database. Everything runs on
Cloudflare's free tier. Expected traffic is tiny (~30 people/day).

When done, the owner gets:

- Two public channel URLs to post in the WhatsApp channels —
  `…/c/reading` (書識圈) and `…/c/games` (玩得書識) — plus a rotating
  members link `…/m/<token>` (會員專頁, every event). The bare `/` is a
  neutral landing on purpose; **don't share it** (it can optionally show a
  featured Instagram post the admin sets — see §8 step 9).
- A secret admin URL `https://bookfort-events.pages.dev/admin/<SECRET>` for the
  4 organizers to create/edit events, release events to channels, mint the
  members link, and manage member accounts.

The member-login gate ships **disabled** (all pages open) so you can launch
immediately; it can be switched on later from the admin 會員 page.

Total cost: **$0** (optionally ~HK$80/year if they later attach a custom
domain — out of scope here).

---

## 1. Prerequisites (install once)

Check versions first; install only what is missing.

```bash
node --version   # need v20 or newer (v22 is fine)
npm --version    # need v10 or newer
```

- **Node.js 20+**: if missing, install from https://nodejs.org (LTS) or via a
  version manager (`nvm install 22`).
- **Wrangler** (Cloudflare's CLI): no separate install needed — every command
  below uses `npx wrangler ...`, which fetches it on demand. (Optionally
  `npm install -g wrangler` for a faster repeat experience.)
- This Git repository, checked out locally, with dependencies installed:

```bash
npm install
```

---

## 2. Create / prepare the Cloudflare account

1. Go to https://dash.cloudflare.com/sign-up and create a **free** account
   (email + password). No credit card is required for the free tier used here.
2. Verify the email address (Cloudflare sends a confirmation link).
3. Log in to https://dash.cloudflare.com at least once so the account is
   fully initialized. You do **not** need to add a domain or a website — this
   project uses the free `*.pages.dev` subdomain.

That's the entire account setup. Pages, Functions, and D1 are all enabled by
default on a new free account.

---

## 3. Authenticate Wrangler with the account

From the repository root:

```bash
npx wrangler login
```

This opens a browser window asking you to authorize Wrangler. Click **Allow**.
If you are on a headless machine (no browser), instead create an API token:

1. Dashboard → top-right profile → **My Profile** → **API Tokens** →
   **Create Token**.
2. Use the **"Edit Cloudflare Workers"** template (it includes Pages, D1, and
   Workers permissions). Create the token, copy it.
3. In your shell:

   ```bash
   export CLOUDFLARE_API_TOKEN=the_token_you_copied
   ```

Verify auth works:

```bash
npx wrangler whoami
```

It should print the account email and an **Account ID**. Note the Account ID;
if you have multiple accounts you may later need
`export CLOUDFLARE_ACCOUNT_ID=...`.

---

## 4. Create the D1 database

```bash
npx wrangler d1 create bookfort-events
```

Output ends with a block like:

```
[[d1_databases]]
binding = "DB"
database_name = "bookfort-events"
database_id = "abc123-...-def"
```

Copy the `database_id` value. Open the file `wrangler.toml` in the repo and
replace the placeholder so it reads (keep `binding = "DB"` exactly):

```toml
[[d1_databases]]
binding = "DB"
database_name = "bookfort-events"
database_id = "abc123-...-def"   # <-- the real id from the command above
```

Save the file.

---

## 5. Create the database tables (remote)

The repo contains `schema.sql`. Apply it to the **remote** D1 database (note
the `--remote` flag — without it you'd only set up a local test DB):

```bash
npx wrangler d1 execute bookfort-events --remote --file=schema.sql
```

It should report several successful statements. If it complains the database
doesn't exist, re-check step 4 (the `database_id` in `wrangler.toml`).

> **Upgrading an existing deployment** (a DB created before a later schema
> change): `schema.sql` only creates fresh tables — it will not add new
> columns to an existing `events` table, so you'd hit e.g.
> `D1_ERROR: no such column: channels` / `claim_hint`. Run every migration
> you haven't applied yet, in filename order:
>
> ```bash
> npx wrangler d1 execute bookfort-events --remote \
>   --file=migrations/0001_add_channels_to_events.sql
> npx wrangler d1 execute bookfort-events --remote \
>   --file=migrations/0002_add_claim_hint_to_events.sql
> npx wrangler d1 execute bookfort-events --remote \
>   --file=migrations/0003_add_claim_username_to_slots.sql
> ```
>
> Re-running one is safe — a "duplicate column name" error just means it was
> already applied. (The member-access list, gate switch and landing-page IG
> post use the existing settings table and need **no** migration.)

---

## 6. Set the organizer secret (admin password)

The 4 organizers share one secret string that is part of their admin URL.
Treat it like a Wi-Fi password. Generate a long random one:

```bash
# prints a random 32-char token — copy the output
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Store it as a Pages secret (do **not** reuse the demo value in the repo):

```bash
npx wrangler pages secret put ORGANIZER_TOKEN --project-name=bookfort-events
```

It will prompt `Enter a secret value:` — paste the random string and press
Enter. **Write this string down** — the admin URL will be
`https://<site>/admin/<this string>`. There is no recovery; if lost, just set
a new secret and the admin URL changes.

> If the command errors that the project does not exist yet, that's expected
> the very first time — do step 7 once (it creates the project), then come
> back and run this step 6 command, then deploy again (step 7).

---

## 7. Build and deploy

```bash
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
```

- The first deploy creates the Pages project automatically.
- It prints a live URL, e.g. `https://bookfort-events.pages.dev` (and a
  per-deploy preview URL — share the short `bookfort-events.pages.dev` one).

If step 6 had to be skipped because the project didn't exist: now run the
step 6 `pages secret put` command, then run step 7's two commands again so the
secret is picked up.

---

## 8. Load demo data and smoke-test

1. Open `https://<your-site>.pages.dev/admin/<your-secret>` in a browser.
   - You should see the app with a "管理員" badge (top right).
   - If you see "管理員連結無效", the secret in the URL does not match the
     `ORGANIZER_TOKEN` secret — re-check step 6, redeploy, try again.
2. Scroll to the bottom, click **重設示範資料** → **確定**. This loads 3 sample
   events (already released to channels for the demo).
3. Open **頻道** in the admin page → click **重設連結（每月）** to mint the
   first 會員專頁 link; copy the full `…/m/<token>` URL it shows.
4. Open `https://<your-site>.pages.dev/c/reading` in a second browser/phone —
   you should see the events released to 書識圈. The `…/m/<token>` link
   shows every event. (The bare `/` is intentionally a neutral landing.)
5. Tap an event → tap an empty slot → type a name → 確認. Refresh the other
   device within a few seconds: the claimed slot shows there too. This proves
   shared live data + no double-booking (the whole point of the app).
6. To hand out: give organizers the `/admin/<secret>` URL; post
   `…/c/reading` in the 書識圈 WhatsApp channel, `…/c/games` in 玩得書識,
   and the monthly `…/m/<token>` link in the members group. Individual
   events also have a **複製連結** button (`/e/<id>`) for WhatsApp.
7. (Optional) Member-login gate: every page is **open by default**. In admin
   **會員** → 登入保護, toggle login per page (書識圈／玩得書識／會員專頁)
   independently; add usernames there (single, per-row page-access + 顯示名,
   or bulk Google-Form paste). Members can later look up / retro-link their
   own sign-ups at `https://<your-site>.pages.dev/my`. Leave all toggles OFF
   to launch openly.
8. (Optional) Notifications: in the admin page footer there is a
   **通知 Webhook** field. Paste a Zapier/Make catch-hook or Telegram bot URL
   to receive `event_full` / `spot_opened` POSTs (payload shapes are in
   `README.md` → "Notifications webhook"). Leave blank to disable — everything
   else still works.
9. (Optional) Featured Instagram post: in the admin page footer there is a
   **首頁 Instagram 帖子** field. Paste any Instagram post/reel link and
   儲存; open `https://<your-site>.pages.dev/` and the post should render.
   Paste a new link to swap it, or clear the field to remove it. No
   migration needed (it uses the settings table).

---

## 9. Redeploying after code changes

```bash
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
```

The database and secret persist across deploys — you do **not** repeat steps
4–6. **Do not** re-run `d1 execute --remote --file=schema.sql` once real
sign-ups exist (it recreates tables / wipes data). If a code change adds a
schema change, apply each new file in [`migrations/`](./migrations) you
haven't run yet, in filename order (additive `ALTER TABLE`, safe on live
data), e.g.:

```bash
npx wrangler d1 execute bookfort-events --remote \
  --file=migrations/0001_add_channels_to_events.sql
npx wrangler d1 execute bookfort-events --remote \
  --file=migrations/0002_add_claim_hint_to_events.sql
npx wrangler d1 execute bookfort-events --remote \
  --file=migrations/0003_add_claim_username_to_slots.sql
```

---

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| `wrangler whoami` shows not logged in | Redo step 3 (`npx wrangler login` or set `CLOUDFLARE_API_TOKEN`). |
| Deploy error: multiple accounts | `export CLOUDFLARE_ACCOUNT_ID=<id from whoami>` then redeploy. |
| Site loads but events fail / "D1_ERROR no such table" | Step 5 not done against `--remote`, or wrong `database_id` in `wrangler.toml`. Re-do steps 4–5, redeploy. |
| `/admin/<secret>` says 連結無效 | The URL secret ≠ `ORGANIZER_TOKEN`. Redo step 6, redeploy, use the exact string. |
| `pages secret put` says project not found | Run step 7 once to create the project, then step 6, then step 7 again. |
| Want to change the admin secret | Re-run step 6 with a new value, redeploy. Old admin URL stops working. |
| Need to wipe and restart demo | Open admin URL → 重設示範資料. (Or re-run `d1 execute --remote --file=schema.sql` to fully reset — destroys all data.) |

---

## 11. Quick reference (all commands in order)

```bash
npm install
npx wrangler login                 # or: export CLOUDFLARE_API_TOKEN=...
npx wrangler whoami
npx wrangler d1 create bookfort-events
#   -> paste database_id into wrangler.toml [[d1_databases]]
npx wrangler d1 execute bookfort-events --remote --file=schema.sql
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
npx wrangler pages secret put ORGANIZER_TOKEN --project-name=bookfort-events
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
#   -> open https://bookfort-events.pages.dev/admin/<secret>, click 重設示範資料
#   -> 頻道 page: mint the /m/<token> members link
# UPGRADING an existing DB only (not fresh deploys) — run all pending:
#   npx wrangler d1 migrations apply bookfort-events --remote
```

Done ??post the `/c/reading` & `/c/games` links in the WhatsApp channels, the
`/m/<token>` link in the members group, and give the `/admin/<secret>` URL to
the 4 organizers.

---

## 12. Preview Deployments (for testing)

To test new features safely without touching production data, use a Preview
Deployment. These use a dedicated `bookfort-events-preview` database.

**1. Deploy to a preview URL:**
```bash
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
```
*Note: Omit the `--branch production` flag to create a preview.*

**2. Refresh preview data from production (optional):**
If you need the latest production data in your preview environment:
```bash
# Export production
npx wrangler d1 export bookfort-events --remote --output=prod-backup.sql
# Import to preview
npx wrangler d1 execute bookfort-events-preview --remote --file=prod-backup.sql
```
