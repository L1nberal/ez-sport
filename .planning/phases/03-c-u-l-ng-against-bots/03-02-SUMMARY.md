---
phase: 03-c-u-l-ng-against-bots
plan: 02
subsystem: shared-match
tags: [match, swing, serve, faults, session]
provides:
  - createMatch, stepMatch, MatchConfig, MatchState, MatchInput, MatchEvent
  - contactOf, qualityOf, strike, stretch
  - createLocalSession, MatchSession
affects: [03-03, 03-04, 03-05, phase-5-server]
tech-stack:
  added: []
  patterns: [wishes in and state plus events out, the seed of the random numbers is part of the state]
key-decisions:
  - "A swing waits for the shuttle up to 0.35 s and meets it at the first point within reach, so nothing has to be predicted"
  - "The point is written down at once; players change ends in the break after it"
requirements-completed: []
completed: 2026-12-24
status: complete
---

# Phase 3 Plan 02: The Match Summary

**A whole match, singles or doubles, runs in code from the first serve to the last point.**

## Verified
- All unit tests, typecheck and build pass; browser tests were not run, since nothing visible changed
- Whole matches with rallies played by scripted players, six in singles and six in doubles: places, serving order, nobody over the net, no two hits by one side
- A match without any input ends 15-0; the same seed and inputs give the same state after 20,000 ticks

## Deviations from Plan
- There is no reason "double": the game does not let a side touch its own shuttle, so the fault cannot happen. The same is true for the receiver's partner on a serve. Both belong to C-07.
- The meeting point is found tick by tick instead of being fixed when the button is pressed. It follows a player who is still running.
- A serve held 0.35 to 0.65 s goes exactly where it should; only clearly shorter or longer presses are faults.
- `Seat` has `player`, 0 or 1, for the place in a pair.

## Known Limits
- A shuttle hit past the outside of a post is not judged separately.
