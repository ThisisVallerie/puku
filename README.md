# Fokus app

React + TypeScript starter for the `-FINAL` Figma screens. This first milestone includes Home, Journal calendar, and Journal entry detail.

## Run

From this folder:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite. Use `npm.cmd run build` to type-check and build for production. `npm.cmd` works in PowerShell even when its script execution policy blocks `npm.ps1`.

## Current behavior

- Home shows sample totals, a calendar, and recent sessions.
- Journal lets you change months and select dates with study sessions.
- Session rows open their detail page. You can edit notes and rating or delete an entry after confirmation.
- Changes are saved in browser `localStorage` and survive a refresh on that browser.

The app currently uses **sample sessions dated December 2026**. The account name, greeting, and day totals reflect that sample data. The Start study session and Profile controls are intentionally disabled until those screens are built. The mascot in the UI is a small temporary SVG based on the design; replace it with an exported Figma asset when available.

## Data boundary

`src/types.ts` defines `StudySession` and `SessionRepository`. `src/data/sessionRepository.ts` is the current local implementation. The pages call this repository rather than reading `localStorage` directly. A future backend implementation can provide the same methods and switch the app to asynchronous data loading.

For a shared, authenticated deployment, the next backend step is to store users, sessions, distraction events, and journal entries in a database with per-user access rules. No webcam video or facial landmarks are stored by these screens.

## Build note

This project uses Rollup's WebAssembly package because native Rollup binaries were blocked by Windows application control in the development environment.
