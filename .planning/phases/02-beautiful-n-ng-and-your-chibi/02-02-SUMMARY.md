---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 02
subsystem: client-world
tags: [river, reflections, skyline, streets, performance]
provides:
  - BACKDROP (roads, promenade, southPavement, river, bridge, wheel, towers)
  - buildRiver, buildStreets, buildLawn, buildSkyline
  - mirrored and MIRROR_LAYER, repeat, moodLight, lightPools, halos, Quality.mirror
affects: [02-03, 02-04, 02-07]
tech-stack:
  added: []
  patterns: [objects marked with mirrored() appear in the river, repeated objects split into north and south halves]
key-files:
  created: [packages/shared/src/campus/backdrop.ts, packages/client/src/world/river.ts, packages/client/src/world/streets.ts, packages/client/src/world/skyline.ts, e2e/backdrop.spec.ts]
  modified: [packages/client/src/world/plants.ts, packages/client/src/world/ground.ts, packages/client/src/world/fence.ts, packages/client/src/world/stage.ts, packages/client/src/world/signs.ts]
key-decisions:
  - "The owner chose to go on without a phone measurement (2026-12-24); built inside the limits of 02-RESEARCH.md"
  - "Phones get no mirror: the water works out sky, towers and lamps with a ray in the shader"
completed: 2026-12-24
status: complete
---

# Phase 2 Plan 02: River, Streets and Skyline Summary

**The campus now stands between two palm-lined streets on Sông Hàn, facing five named towers whose lights shine in the water.**

## Task Commits
1. **Streets, river and skyline (all three tasks)** - `3e51a96`
2. **Browser tests** - `de7fcd9`

## Verified
- 143 unit tests and 65 browser tests pass, with typecheck and build
- Heaviest view (the start): 189 calls and 1053k triangles on desktop (limit 350 and 1.6M), 162 and 850k on phones (limit 200 and 900k)
- 30 s of running from the north gate through all moods: 59.9 fps median at both sizes, slowest 16.8 ms desktop, 33.4 ms phone size (headless Chromium on the development Mac, not a real phone)
- The mirror is not drawn while the river is out of view; city and river return after lost graphics
- Pictures viewed on both presets in all moods, and nine in a row while turning; sheet in `progress/02-02-city.png`

## Problems Found and Fixed
- The phone version did not start at all: the water asked for a mirror that phones do not have.
- The mirror was redrawn even when facing away, because the usual visibility check uses a ball around the 640 m river.
- Waves were so sharp that reflections broke into sparkle.
- Phones were 65k triangles over the limit; palms, far trees, knobs and petals are now simpler, and only the half in front of the camera is drawn.

## Deviations from Plan
- No `engine/mirror.ts`: the Reflector that ships with three does this job, limited to one layer.
- The fountain follows the light of the mood but keeps its own water shader.
- Added a pavement with lamps and palms on the south street as well.

## Known Limits
- The river is seen across the street; players cannot walk to it.
- Streets are empty until 02-04; the bridge and wheel come in 02-03.
- The camera can still end up behind a gate column or a tree.

## Next Plan Readiness
02-03 can start. Phones have about 50k triangles and 38 calls left at the start view, so Cầu Rồng and the Sun Wheel must stay lean there.
