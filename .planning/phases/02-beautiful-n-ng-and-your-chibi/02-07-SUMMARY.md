---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 07
subsystem: client-performance
tags: [automatic-detail, polish, camera]
provides:
  - DetailControl, DETAIL_LEVELS, detailLevels
  - onDetail, setWorldDetail, simpler, standIn, withStandIn, seeThrough, opening (world/stage.ts)
  - "?detail=N in the address keeps one level; __game detail, setDetail"
key-files:
  created: [packages/client/src/engine/detail.ts, packages/client/src/world/softShadow.ts, e2e/detail.spec.ts]
  modified: [packages/client/src/game.ts, packages/client/src/engine/renderer.ts, packages/client/src/engine/followCamera.ts, packages/client/src/world/*]
requirements-completed: []
status: waiting-for-owner
---

# Phase 2 Plan 07: Automatic Detail and Polish Summary

**The game lowers its own detail when frames are slow and raises it again when there is room. Tasks 1 and 2 are done. The owner finds it "mượt và đẹp" (smooth and beautiful), but postponed Task 3, the check on a real phone, on 2026-12-24, so this plan, CTL-06 and WLD-03 are not complete.**

## Task Commits
1. **Automatic detail and polish** - `8b897c4`
2. **Tests** - `3be740d`

## Verified (headless Chromium on the development Mac)
- Typecheck, build, 200 unit tests
- Browser tests: 139 passed, 15 skipped by design. An earlier full run had one failure: the character code test, which opens three games at once, passed its 30 s limit. Alone it takes 7 s (6.4 s before this plan); its limit is now 60 s
- 30 s runs at 1440x900, full detail: day, sunset and night each 59.9 fps median, slowest frame 33 ms. The mixed 30 s test through all moods had a slowest frame of 50 ms in one run and 33 ms in the last
- Lowest phone level at the start view: 128 draw calls, 378k triangles (limits 130 and 400k); full phone detail 168 and 852k
- A frame-by-frame measurement of switching detail showed no flash
- A visitor on 1.6 Mbit/s with a 4x slower processor walks the first metre after about 5 s
- 18 pairs of pictures viewed: `02-VISUAL-CHECK.md`, `progress/02-07-*.png`

## Not verified
Real phones, Safari, a real Vietnamese keyboard, heat. Steps and empty table: `02-DEVICE-CHECK.md`.

## Deviations from Plan
- A level that proved too slow rests for 5 minutes, then twice as long each time; the plan said 3. Its own criterion of at most two changes in 5 minutes needs this.
- The lowest level also swaps in simpler shapes, because fewer plants and cars alone did not reach 400k triangles.
- The level test makes every frame take 40 ms in the page instead of slowing the processor, so it does not depend on the computer.
- Browser tests keep detail level 0, so their results do not depend on how busy the computer is.
