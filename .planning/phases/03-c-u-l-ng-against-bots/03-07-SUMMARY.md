---
phase: 03-c-u-l-ng-against-bots
plan: 07
subsystem: snacks
tags: [coins, shop, effects]
provides:
  - buySnack, passTime, abilityWith, Save.snacks
  - Stall panel, badge with the time left, puffs and drops
affects: [phase-4]
tech-stack:
  added: []
  patterns: [abilities are data given to stepPlayer]
key-decisions:
  - "Time runs only while walking in the campus: panels, matches and a closed game stop it"
  - "What is left is written down every 5 s and on leaving"
requirements-completed: [WLD-08, MAT-10]
completed: 2026-12-25
status: complete
---

# Phase 3 Plan 07: Snacks for coins

**Fish balls for speed, iced tea for jumps, two minutes each, and no help in a match.**

## Verified
- snacks.spec.ts on both projects: 12.4 m/s after fish balls and 9.2 m/s when they wear off, also across a reload; jumps about 1.56 times as high; too few coins; in a match nobody runs faster than 5.2 m/s and the time stands still
- All 30 runs between places still arrive at the higher speed without touching a solid
- Full browser run with 03-05 to 03-07 together: 177 passed, 17 skipped, 0 failed; all unit tests, typecheck and build pass

## Deviations from Plan
- Plans 03-05, 03-06 and 03-07 share one commit with 03-08: their edits to the same files overlapped, so there was never a tree with only one of them that had been tested
- "Too few coins" also offers the way to the arena

## Known Limits
- Up to 5 s of a snack may come back when the game is closed at the wrong moment
- The seller stands behind the cart, so the wave is hard to see
