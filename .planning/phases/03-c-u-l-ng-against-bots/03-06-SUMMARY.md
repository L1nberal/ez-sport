---
phase: 03-c-u-l-ng-against-bots
plan: 06
subsystem: doubles
tags: [doubles, bots, partner]
provides:
  - planTeam, giveWay, MatchSession.helper
  - Three named bots for each level
  - Court marks: own ring, service court; "Của tôi!" bubble
affects: [03-08, phase-5]
tech-stack:
  added: []
  patterns: [one plan for each side says who plays the shuttle]
key-decisions:
  - "A bot takes over only when the person has had time to react and stands still, away from the flight"
  - "Partners never stand in one line, so that the camera sees the own character"
requirements-completed: [MAT-06, BOT-03, BOT-04]
completed: 2026-12-25
status: complete
---

# Phase 3 Plan 06: Doubles

**Four on the court, and partners who do not fight over the shuttle.**

## Verified
- `npm run bots -- 24 doubles`: medium beats easy 100 %, hard beats medium 92 % (target 75 %); partners closer than 0.8 m in 0.00 % of rally ticks; two swings at once: 0
- A bot took 2 of 336 shuttles from a partner who plays well, and returned 31 of 52 reachable ones left by a partner who stands still
- doubles.spec.ts on both projects: a whole match, and before every point the board marks the right server
- Most draw calls and triangles: see 03-08-SUMMARY.md
- Full browser run with 03-05 to 03-07 together: 177 passed, 17 skipped, 0 failed; all unit tests, typecheck and build pass

## Deviations from Plan
- Plans 03-05, 03-06 and 03-07 share one commit with 03-08: their edits to the same files overlapped, so there was never a tree with only one of them that had been tested
- The bubble is part of the page and not of the 3D world

## Known Limits
- The balance was measured with bots standing in for people
