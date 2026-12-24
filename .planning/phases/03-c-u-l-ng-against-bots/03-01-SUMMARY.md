---
phase: 03-c-u-l-ng-against-bots
plan: 01
subsystem: shared-match
tags: [court, shuttle, aiming, scoring]
provides:
  - COURT, isIn, serviceCourt, netTop
  - stepShuttle, predictFlight
  - aimShot, shotFrom
  - RULES_3X15, newScore, awardRally, serverOf, receiverOf, winnerOf
  - MATCH_ABILITY, CAMPUS_ABILITY
affects: [03-02, 03-03, 03-04, phase-5-server]
tech-stack:
  added: []
  patterns: [aiming searches with longer steps and finishes with the steps of the game]
key-decisions:
  - "Who serves is never stored: it follows from the score and from who has the right service court"
  - "A finished match keeps the points of its last game, for the results"
requirements-completed: []
completed: 2026-12-24
status: complete
---

# Phase 3 Plan 01: Court, Flight, Aiming and Scoring Summary

**The parts of cầu lông that need no picture: where the lines are, how a shuttle flies, how each shot is aimed, and who serves when.**

## Verified
- All unit tests, typecheck and build pass; browser tests were not run, since nothing visible changed
- No flight at 20, 40 or 75 m/s gets through the net below the tape
- Every shot from 250 contact points passes the net and lands where it says
- A doubles game of 20 rallies written out by hand, and 5000 random matches

## Deviations from Plan
- `aimShot` also returns `landing`, which later plans need for bots and for the ring on the floor.
- A clear from nearer than 2 m to the net passes it lower than 1.5 m; otherwise it went high and fell short.
- Clears leave at 25 degrees or more, drops are never hit downwards. Without this, both became smashes when played high at the net.
- Times in the air are wider than the table in 03-RESEARCH.md for shots from right at the net.
- `Shuttle` events of the net carry `over`.

## Known Limits
- `aimShot` uses sine and cosine, so its last digits may differ between browsers. The server decides in Phase 5.
- The terminal speed of 6.8 m/s is a tuning value, not a sourced one.
- Requirements stay open: nothing can be played yet.
