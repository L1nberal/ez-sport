---
phase: 04-live-shared-campus
plan: 05
subsystem: client, server
tags: [updates, version, restart]
provides:
  - "`version.json` and BUILD, createVersionWatch, createRefreshCard"
  - Store.settle, Glide.meet, connection state `returning`
  - The server stops within 4 s on SIGTERM and SIGINT and tells everybody to come back
  - e2e/online.ts `world.restart`
affects: [04-06, 04-07, phase-5]
key-decisions:
  - "Every build has a new number, taken from the clock; the development server has none and never asks"
  - "People have a number of our own, so that they stay the same person when the server starts again; they are recognised by name, look and place"
  - "For 15 s after its start the server opens old channels again when somebody asks for theirs"
requirements-completed: [LNC-03, ONL-03]
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 05: Surviving Updates

**Old tabs are asked to load the new version, and a new start of the server is hardly noticed.**

## Verified
- Unit tests: 419 passed. Browser tests: 246 passed, 18 skipped, 0 failed; runs of 30 seconds: 8 passed, median 59.9 fps
- Restart with two pages: both back in one channel in less than 10 s, one person each all the time, never "alone" on the badge
- Pictures looked at: 04-VISUAL-CHECK.md

## Found and Fixed
- On a page open for longer than about a minute, people who had been standing slid about without moving their legs as soon as they walked: their clock was compared with one's own. There since 04-02; tests used fresh pages only. Now tested at 200 s as well

## Deviations from Plan
- The badge keeps the last number of players during a restart, for up to 6 s
- An offered version is only asked for while nothing else is open; the card does not stop the player from walking

## For the Next Plans
- The host must never keep `version.json` and `index.html` in a cache, or old tabs are not found (04-06)
- Publish the page before the server when the protocol changes; until both are new people play alone
- If only the page is updated, an open tab hears of it when it was away for 10 minutes, its line comes back, or the hall cannot be loaded
