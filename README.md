# PUKU

React and TypeScript study app with a Node.js API and SQLite. Use Node 24 for the built-in SQLite module.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Open the URL printed by Vite. One process serves the frontend and the same-origin API. The database is created automatically. To check the app, run the following commands separately.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Tests use isolated databases. Preview runs the built frontend and the same API. Serving only the static files in `dist` leaves the API unavailable. This project uses Rollup's WebAssembly package for Windows compatibility.

## What persists

- New accounts save name, email and completed journal entries on the server. Logging in from another browser connected to the same server loads those entries. Refresh to see changes made elsewhere.
- Sign in with a registered SQLite account. Browser-only accounts and guest journals are no longer accessible through the app. Their browser data is untouched.
- Sound, volume, webcam controls and delay are per account and device. A pending session summary stays in the tab until the journal entry is saved. An active stopwatch or timer does not survive a reload.
- After login or registration, onboarding leads to seven live calibration steps. Choose **Skip for now** to browse the app, or **Use saved calibration** to reuse a successful setup. Starting a timer or stopwatch requires a valid calibration. If one is missing, **Calibrate now** opens the guided steps and returns to the same session settings. Profile lets you calibrate again. Only a successful result replaces the previous one. Calibration summaries are stored per account in this browser. Older shared calibration data is ignored. MediaPipe and XGBoost run in the browser using runtime files from jsDelivr. The journal stores estimated focus, distractions, drowsiness and reminder counts. The API receives no video or facial landmarks.

## Optional sample journal

Run `node server/seed.mjs user@example.com` with a registered email to add 18 sample entries from November 25 through December 9, 2026. If there is only one account, the email can be omitted. Existing sample IDs are skipped. Running the command again restores deleted samples. Normal startup and registration never seed data. Sample focus and distraction metrics are simulated.

## Backend structure

```text
React screens
  src/data/accounts.ts             Registration, login, profile and logout
  src/data/sessionRepository.ts    Journal storage adapter
  src/data/api.ts                  JSON requests and tab credentials
          |
          | /api
          v
  server/vite.mjs                  Mounts the API in dev and preview
  server/api.mjs                   HTTP routing, request limits and errors
  server/accounts.mjs              Passwords, authorization and profiles
  server/journal.mjs               Validation and owner-scoped journal operations
  server/database.mjs              SQLite connection, schema and indexes
          |
          v
  .puku/app.sqlite                 Local database, excluded from Git
```

The HTTP handler accepts a database connection and can also run under Node's HTTP server. The test suite in `server/api.test.mjs` exercises it independently of Vite.

| Table | Key | Contents |
| --- | --- | --- |
| users | id | Name, unique email, password salt and scrypt hash |
| logins | token_hash | User ID and seven-day expiry |
| study_sessions | user_id + id | Indexed calendar day and validated session JSON, including the reflection |

The server derives the owner from the login token. Each entry belongs to one account. Journal edits can change the notes, rating and distraction choices while preserving timing and session statistics.

## API

Requests use JSON. Registration and login return `{user, token}`. The client keeps the token in sessionStorage and sends it as `Authorization: Bearer <token>`. Logout revokes it. Errors return `{error}` with an HTTP error status.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Check the local API |
| POST | /api/register | Create an account with name, email and password |
| POST | /api/login | Sign in with email and password |
| POST | /api/logout | Revoke the current token |
| GET, PUT | /api/me | Read or change name and email |
| GET, POST | /api/sessions | List entries or save a completed StudySession |
| GET, PATCH, DELETE | /api/sessions/:id | Read, edit or delete an entry |

## Run the production build locally

Use Node 24. Install dependencies with `npm.cmd ci` on a fresh checkout. From the project directory run

```powershell
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:3000 and leave the terminal running. Stop with Ctrl+C. Rebuild and restart after code changes. The production server serves the built app and API together. After onboarding and calibration, Home lets you start a timer or stopwatch anytime. Tracking requires a saved calibration and enabling the camera during the session. Each tab needs a valid session to see private pages.

## Keep journals safe

SQLite stores accounts and their journal entries together. The default file is `.puku/app.sqlite`. Keep this folder private and outside the build. The production server takes a snapshot on startup if today's is missing and checks hourly for a new UTC day. Seven weekday slots rotate in `.puku/backups`. Run `npm.cmd run backup` for an additional timestamped snapshot before moving hosts. Snapshots include private notes and password hashes and exclude login sessions. Keep a separate protected copy off the server. A local backup cannot protect against loss of the disk.

To restore, stop the server, keep the original database and sidecars together, and copy a snapshot into a new empty private directory as `app.sqlite`. Set `PUKU_DB` to that new file before starting. Sign in and verify a known entry before retiring the original.

## Hosting later

Use one Node 24 instance behind HTTPS. Build with `npm ci && npm run build` and start with `npm start`. Mount a writable persistent volume at `/data` and set `PUKU_DB=/data/app.sqlite`. To migrate existing accounts and journals, securely transfer a fresh snapshot to that path before first boot. An empty volume starts with no accounts. Set `HOST=0.0.0.0` only behind the host's HTTPS proxy and use its assigned `PORT`. Use `/api/health` for a health check. Optionally point `PUKU_BACKUPS` at a second private volume. Never publish the database or backups in Git or dist.

Before opening registration broadly, configure proxy rate limits and review email verification and account recovery. The built-in login limit uses the direct socket address, which can be shared by visitors behind a proxy.
