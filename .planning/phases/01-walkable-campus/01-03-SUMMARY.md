---
phase: 01-walkable-campus
plan: 03
subsystem: client-rendering
tags: [three, camera, animation, campus, performance]
provides:
  - buildCampus, createChibi, FollowCamera, cameraRelative, KeyboardMouse, createView
  - quality presets high and phone, vi strings, window.__game with ?debug=1
affects: [01-04, 01-05, phase-2]
tech-stack:
  added: []
  patterns: [coloured shapes merged per finish, instanced plants and fence, frame-rate independent springs, warm-up before first frame]
key-files:
  created: [packages/client/src/game.ts, packages/client/src/engine/, packages/client/src/input/, packages/client/src/world/, packages/client/src/i18n/vi.ts, e2e/campus.spec.ts]
  modified: [packages/client/src/main.ts, packages/client/src/styles.css]
key-decisions:
  - "Shapes are merged with baked vertex colours, so a building costs a few draw calls"
  - "People who only stand have no separate limbs, which saves about 40 draw calls"
completed: 2026-12-24
status: complete
---

# Phase 1 Plan 03: Campus in 3D Summary

**The whole campus is on screen with soft light and shadows, and the chibi runs around it at a steady 60 fps.**

## Task Commits
1. **Renderer, camera, input** - `edabbc5`
2. **Campus, chibi and NPCs** - `30025ae`
3. **Game loop and browser tests** - `86f0fc4`

## Measured
| | Desktop size, high preset | Phone size, phone preset |
|---|---|---|
| 30 s of running, median | 59.9 fps | 59.9 fps |
| 99% of frames under | 16.8 ms | 16.8 ms |
| Slowest frame, over repeated runs | 33.3 ms | 50.0 ms |

Both were measured in headless Chromium on the development Mac, which caps at 60 fps. The phone column is a phone-sized window, **not a real phone**.
Spawn view: 136 draw calls (limit 150), about 790,000 triangles including the shadow pass.

## Verified
- 105 unit tests and 12 browser tests pass, with typecheck and build
- Camera motion agrees at 30, 60 and 120 fps to within 5 cm
- Every collider outline seen from above has its visible object in the same place (`?debug=1`, key C)

## What the Visual Review Changed
- Bloom made the whole high-preset picture blank: the zone rings produced invalid pixels that the blur spread. Fixed in the ring shader; a browser test now checks that a picture is drawn.
- The first frame took 2.5 s because shaders were compiled for the wrong target. They are now prepared before the game starts.
- The trophy hid the player north of the fountain; the camera now moves in front of it.
- Next to a wall the camera looked straight down; it now looks over the shoulder.
- Hair looked like a sea urchin and the headband floated; both rebuilt.
- Sky and paving were pale, shaded walls were cold grey, and sign text was blurred by glow.
- Fewer triangles in small boxes, distant trees and lawn; trees no longer block the view at the gates.

## Deviations from Plan
- Extra files: `world/stage.ts` (shape merging), `world/zoneRings.ts`, `engine/colliderOutlines.ts`.
- The three tasks were built together, so the commits are split by area.
- The strict 58 fps and 50 ms targets are not asserted in the test, which shares the machine; the numbers above are from the recorded runs.

## Known Limits
- The triangle count is high for a weak phone. Plan 01-05 measures a real one.
- Tree crowns and stalls can still pass between camera and player.
- Outside the gates there is only lawn, trees and hills; roads and the river come in Phase 2.

## Next Plan Readiness
01-04 can start. Click-to-run exists in shared code but is not connected yet.
