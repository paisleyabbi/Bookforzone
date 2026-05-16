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

- A public URL like `https://bookfort-events.pages.dev` to share with members.
- A secret admin URL `https://bookfort-events.pages.dev/admin/<SECRET>` for the
  4 organizers to create/edit events.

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
   events.
3. Open the public URL `https://<your-site>.pages.dev/` in a second
   browser/phone. You should see the same 3 events.
4. Tap an event → tap an empty slot → type a name → 確認. Refresh the other
   device within a few seconds: the claimed slot shows there too. This proves
   shared live data + no double-booking (the whole point of the app).
5. To hand to organizers: give them the `/admin/<secret>` URL. To hand to
   members: give them the plain `/` URL, or a specific event's
   `/e/<id>` URL (there is a **複製連結** button on each event for this).
6. (Optional) Notifications: in the admin page footer there is a
   **通知 Webhook** field. Paste a Zapier/Make catch-hook or Telegram bot URL
   to receive `event_full` / `spot_opened` POSTs (payload shapes are in
   `README.md` → "Notifications webhook"). Leave blank to disable — everything
   else still works.

---

## 9. Redeploying after code changes

```bash
npm run build
npx wrangler pages deploy dist --project-name=bookfort-events
```

The database and secret persist across deploys — you do **not** repeat steps
4–6. Only re-run `d1 execute --remote` if `schema.sql` itself changed (that
would wipe data — avoid once real sign-ups exist).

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
```

Done — share the public URL with members and the `/admin/<secret>` URL with
the 4 organizers.
