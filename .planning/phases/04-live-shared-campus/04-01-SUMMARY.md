---
phase: 04-live-shared-campus
plan: 01
subsystem: server
tags: [websocket, protocol, channels, names]
provides:
  - readClient, readServer, writeMessage, packPose, packPoses, readPose, readPoses
  - isOffensive
  - createCampus, attachSockets, /ws, /health with the number online
affects: [04-02, 04-03, 04-04, phase-5]
tech-stack:
  added: [ws 8.23.4, "@types/ws 8.18.2 (development)"]
  patterns: [the campus is plain logic with a clock and a send function given from outside; socket.ts only checks and forwards]
key-decisions:
  - "Both packages approved by the owner on 2026-12-26"
  - "A welcome is sent on every arrival: at first, after another channel, and on return from a match. The client only has to replace its list"
  - "The own host may always connect; other pages only if ALLOWED_ORIGINS names them"
requirements-completed: []
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 01: The Game Server

**The server lets people in, puts them in channels of 40, passes on who is where, and defends itself. Nothing of it is visible in the game yet.**

## Verified
- Unit tests for messages, positions, names, channels, and tests with real sockets (all plan criteria); server tests repeated four times
- 41 people make two channels; a leap across the campus arrives as a run; wrong page, silence, nonsense, floods and old versions are turned away without anybody else noticing
- The built server answers and ends cleanly; the development page passes `/ws` and `/health` on
- Browser run without a server: 190 passed, 17 skipped, 1 failed. The failure was a gap in a test for sound (a rally could end between two commands of the test); closed, and that test then passed 24 times. 30 s runs: 59.9 fps median, slowest frame 33 ms on the campus and 17 ms in the hall

## Deviations from Plan
- New message `go`: to another channel without a new connection. 04-04 needs it
- 1 s of running is saved up instead of 2 s: after a longer silence a person catches up at top speed instead of leaping
- The number of players goes out at most once a second

## For the Next Plans
- `npm run dev` starts page and server. With the page alone `/health` answers 502, which must count as no server
- ONL-01, ONL-02 and ONL-09 stay open until players can see them
- Somebody who only pings too much is cut off by `ws` itself (code 1006)
- The word lists in `nameFilter.ts` are a start: extend them when something slips through
