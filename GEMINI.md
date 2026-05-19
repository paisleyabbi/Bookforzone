# Gemini Context — 書識圈 Bookfort Zone

This file provides context for Gemini CLI to handle synchronization and deployment of this project.

## Project Overview
- **Name:** 書識圈 Bookfort Zone (Event Sign-up App)
- **Repo:** [https://github.com/remtoec/Bookforzone](https://github.com/remtoec/Bookforzone)
- **Primary Branch:** `claude/review-handover-prototype-Utzeo`

## Cloudflare Configuration
- **Pages Project Name:** `bookfort-events`
- **D1 Database Name:** `bookfort-events`
- **D1 Database ID:** `935c3114-0ee7-47b5-9e21-b04f82ad9583`
- **Admin Secret (ORGANIZER_TOKEN):** `REDACTED`

## Database Migrations & Safety
**CRITICAL:** Never re-run `schema.sql` against a production database that contains real data, as it contains `DROP TABLE` statements that will wipe the database.

Always check the `migrations/` directory for new files before deploying. Migrations must be applied to the remote database using `npx wrangler d1 migrations apply`.

## Deployment Workflow
To update the live site from the latest GitHub code, run these commands in order:

1. **Pull latest code:**
   ```powershell
   git pull origin claude/review-handover-prototype-Utzeo
   ```

2. Review Project State & Migrations:
   - Read README.md, DEPLOY.md, and HANDOVER.md.
   - **Check and apply pending migrations:**
     ```powershell
     npx wrangler d1 migrations apply bookfort-events --remote
     ```
   - **Await user instruction before proceeding.**


3. **Install dependencies:**
   ```powershell
   npm install
   ```

4. **Build and Deploy to Production:**
   (Note: Always specify `--branch production` to update the main `*.pages.dev` URL).
   ```powershell
   npm run build
   npx wrangler pages deploy dist --project-name=bookfort-events --branch production --commit-message "Manual sync and deploy"
   ```

## Preview Testing Workflow
To test changes safely with production data before going live:
1. **Sync Preview DB:** (Optional)
   ```powershell
   npx wrangler d1 export bookfort-events --remote --output=prod-backup.sql
   npx wrangler d1 execute bookfort-events-preview --remote --file=prod-backup.sql
   ```
2. **Deploy Preview:**
   ```powershell
   npm run build
   npx wrangler pages deploy dist --project-name=bookfort-events
   ```
   *Wrangler will provide a unique preview URL using the `bookfort-events-preview` database.*

## Live URLs
- **Public:** [https://bookfort-events.pages.dev](https://bookfort-events.pages.dev)
- **Admin:** [https://bookfort-events.pages.dev/admin/REDACTED](https://bookfort-events.pages.dev/admin/REDACTED)
