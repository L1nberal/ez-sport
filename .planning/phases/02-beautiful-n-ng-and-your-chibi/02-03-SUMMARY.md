---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 03
subsystem: client-world
tags: [dragon-bridge, fire, sun-wheel, night-lights]
provides:
  - DRAGON, dragonPoint, dragonAt, buildDragonBridge
  - firePhase, fireLevel, createFire
  - buildSunWheel, showTime, setShowTime, DRAGON_LIGHT
  - __game.setTime (debug only)
affects: [02-04, 02-07]
tech-stack:
  added: []
  patterns: [everything of the dragon follows one tested line, light shows share showTime which stands still under reduced motion]
key-files:
  created: [packages/client/src/world/dragonPath.ts, packages/client/src/world/dragonBridge.ts, packages/client/src/world/dragonGlow.ts, packages/client/src/world/fire.ts, packages/client/src/world/sunWheel.ts, e2e/landmarks.spec.ts]
  modified: [packages/client/src/world/river.ts, packages/client/src/world/buildCampus.ts, packages/client/src/game.ts]
key-decisions:
  - "The head turns towards the campus, so players see its face and not only its side"
  - "Phones get the same dragon and wheel with fewer triangles, 19k and 10k"
completed: 2026-12-24
status: complete
---

# Phase 2 Plan 03: Cầu Rồng and the Sun Wheel Summary

**A golden dragon with scales, mane and fangs carries the bridge over Sông Hàn and breathes fire, beside a turning Sun Wheel with 32 cabins and light shows at night.**

## Task Commits
1. **Bridge, fire and wheel (both tasks)** - `01637a2`
2. **Browser tests** - `e612309`

## Verified
- 147 unit tests and 71 browser tests pass, with typecheck and build
- Bridge: 54k triangles in 7 draw calls (limit 120k and 12), fire is one call. Wheel: 6 calls (limit 8)
- Heaviest view (the start): 213 calls and 1222k triangles on desktop (limit 350 and 1.6M), 174 and 882k on phones (limit 200 and 900k)
- 30 s of running from the north gate: 59.9 fps median at both sizes, slowest 50 ms (headless Chromium on the development Mac, not a real phone)
- Fire: a test sees flames during a burst and none in the pauses. Coloured lights stand still for people who prefer less motion
- Pictures viewed from the gate and from close by, in all moods and both presets, and set beside the prototype's code; sheet in `progress/02-03-landmarks.png`

## Problems Found and Fixed
- Scales were built mirror-inverted: first grey, then invisible.
- On phones overlapping flames burned out to white.
- The first fire test compared night colours, which change by themselves; it now runs by day.

## Deviations from Plan
- Flames are 13 m long instead of 9; from the gate, 85 m away, 9 m looked small.
- The path test allows 0.6 m between points half a metre apart, not 1.3 m; the arches would otherwise be almost flat.
- Water on phones shows dragon, deck and wheel through simple shapes in the shader.

## Known Limits
- The first camera drag after loading drops a frame (33 to 50 ms). Five fresh starts with and without this plan show the same, so it is older. Two attempts to fix it did not help and were removed; look at it in 02-07.
- Phones have 18k triangles and 26 calls left at the start view. 02-04 must save some before it adds cars and boats.
- At the gate a column can stand between camera and player and hide part of the view.

## Next Plan Readiness
02-04 can start. It asks the owner before every download.
