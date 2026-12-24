---
phase: 03-c-u-l-ng-against-bots
plan: 05
subsystem: client-match
tags: [lobby, scoreboard, pause, results, guide, coins]
provides:
  - matchCoins, Save.guided, Save.matchMode, Save.matchLevel
  - Lobby, scoreboard, calls, serve meter, pause, results, guide
  - MatchFlow: what stops, resumes and ends a match
affects: [03-06, 03-07, phase-5]
tech-stack:
  added: []
  patterns: [panels say what was chosen and scenes decide, a match stands still while anything covers it]
key-decisions:
  - "Coins 60/30, 90/40 and 140/50 for a win/loss; nothing for giving up or practice"
  - "The guide judges a serve by its strength, so a short tap does not pass"
requirements-completed: [MAT-01, MAT-04, MAT-05, MAT-07, MAT-08, MAT-10, BOT-04]
completed: 2026-12-25
status: complete
---

# Phase 3 Plan 05: A complete singles match

**Walk in, choose, learn, play to the end, earn coins, play again.**

## Verified
- match.spec.ts and matchPause.spec.ts on both projects: guide and skipping it, a whole match, coins once, rematch, pause with countdown, giving up, background tab, turned phone, lost graphics
- Full browser run with 03-05 to 03-07 together: 177 passed, 17 skipped, 0 failed; all unit tests, typecheck and build pass
- All panels viewed at 1440x900, 844x390 and 667x331

## Deviations from Plan
- Plans 03-05, 03-06 and 03-07 share one commit with 03-08: their edits to the same files overlapped, so there was never a tree with only one of them that had been tested
- The door of the hall opens the lobby instead of the old info panel; interaction.spec.ts was changed accordingly

## Known Limits
- Whether Dễ is easy enough and hitting feels good is for the owner (03-08)
