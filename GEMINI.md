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

## Deployment Workflow
To update the live site from the latest GitHub code, run these commands in order:

1. **Pull latest code:**
   ```powershell
   git pull origin claude/review-handover-prototype-Utzeo
   ```

2. **Install dependencies:**
   ```powershell
   npm install
   ```

3. **Build and Deploy to Production:**
   (Note: Always specify `--branch production` to update the main `*.pages.dev` URL).
   ```powershell
   npm run build
   npx wrangler pages deploy dist --project-name=bookfort-events --branch production --commit-message "Manual sync and deploy"
   ```

## Live URLs
- **Public:** [https://bookfort-events.pages.dev](https://bookfort-events.pages.dev)
- **Admin:** [https://bookfort-events.pages.dev/admin/REDACTED](https://bookfort-events.pages.dev/admin/REDACTED)
