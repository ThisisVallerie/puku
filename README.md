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
- The welcome and profile calibration demos run without a camera. For optional focus tracking, enable the camera during a session and complete live calibration. MediaPipe and XGBoost run in the browser using runtime files from jsDelivr. The journal stores estimated focus, distractions, drowsiness and reminder counts. The API receives no video or facial landmarks.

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

## Deployment boundary

This is a local development setup. Keep the database private. Set `PUKU_DB` to choose a different SQLite file outside publicly served folders. For a file backup, stop the server first and copy the database directory including any SQLite sidecar files.

Before public deployment, run the API behind HTTPS with a production HTTP server, use persistent storage with tested backups, and add account recovery, email verification and a migration process. Keep Vite development and preview servers local.
