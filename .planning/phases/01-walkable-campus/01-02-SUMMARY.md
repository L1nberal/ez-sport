---
phase: 01-walkable-campus
plan: 02
subsystem: simulation
tags: [movement, collision, pathfinding, fixed-timestep]
provides:
  - FixedLoop and TICK
  - CAMPUS layout data with derived colliders
  - createPlayer, stepPlayer, resolveCollisions, clearance
  - NavGrid and AutoRun
affects: [01-03, 01-04, 01-05, phase-4]
tech-stack:
  added: []
  patterns: [pure state in and state out, caller supplies time, solids derived from placements]
key-files:
  created: [packages/shared/src/sim/fixedLoop.ts, packages/shared/src/campus/layout.ts, packages/shared/src/sim/movement/collision.ts, packages/shared/src/sim/movement/movement.ts, packages/shared/src/sim/movement/pathfinding.ts, packages/shared/src/sim/movement/autoRun.ts]
  modified: [packages/shared/src/index.ts, tsconfig.json]
key-decisions:
  - "A step that would leave the player wedged between solids is undone, so an illegal position is impossible"
  - "Pathfinding is a NavGrid class built once per world, instead of a free findPath function"
completed: 2026-12-24
status: complete
---

# Phase 1 Plan 02: Movement, Collision and Click-to-Run Summary

**Movement is the same at every refresh rate, nothing solid can be entered, and click-to-run goes around obstacles and always ends.**

## Task Commits
1. **Tasks 1 and 2: Loop, layout, movement and collisions** - `e1d333a`
2. **Task 3: Pathfinding and click-to-run** - `9c9d74c`

## Verified
- 84 unit tests pass, 82 of them in the shared package; typecheck, build and browser tests pass
- All tests were written first and seen to fail
- 20 random one-minute walks and runs at every solid from up to 16 directions never enter a solid
- All 30 trips between named places arrive, and so do 300 trips between scattered places
- Route finding: 33 ms once to prepare, then 0.5 ms on average and 5 ms at worst

## Deviations from Plan
- Tasks 1 and 2 share a commit, because the layout tests use the collision code.
- `findPath` is a method of `NavGrid`, not a separate function.
- Added the 300-trip test; it was not in the plan.
- Test files are now typechecked through the root tsconfig.
- The "no performance.now" rule holds for the simulation code; one test uses it to print timing, as Task 3 asked.

## Notes for Later Plans
- `facing` 0 means south (+z), so it can be used directly as `rotation.y` for a model that faces +z.
- Build one NavGrid at load time and pass it to AutoRun.
- AutoRun reports arrived, cancelled or blocked once, then idle.
- Nothing here is connected to the screen yet; plan 01-03 does that.

## Next Plan Readiness
01-03 can start.
